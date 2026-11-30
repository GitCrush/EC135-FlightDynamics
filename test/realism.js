/* (2.23.0) Realism: hunting the edge cases the scripted tests do not reach.

   node test/realism.js            the regressions below and a short random campaign (CI)
   node test/realism.js --long     a long campaign (20 flights of 2 minutes)
   node test/realism.js --seed N   one flight, every finding printed

   1. Random flights in Realistic, flown the way a person flies: the gamepad's thumb sticks and triggers
      through the whole device chain, attitudes and climbs that change every few seconds, the trim
      pressed with the stick held, pedals held through speed changes, wind. Guards watch every frame:
      G1  the controls are the pilot's: datum + stick share + the SAS damper (limited authority), and
          nothing else (no law that turns, coordinates, holds or anticipates on its own)
      G2  the datum moves only when the pilot trims
      G3  the physics has no steps: with the controls moving smoothly, the angular acceleration does not
          jump between two frames (a model switching regime without a blend, a solver chattering)
      G4  finite numbers, rotor speed in its range
   2. Regressions, one for each finding the campaign made (test first, then the fix).
   Every finding prints the flight (seed) and the moment, so it can be flown again with --seed. */
const {loadFull}=require('./loadfull.js');
const args=process.argv.slice(2),LONG=args.includes('--long'),ONE=args.includes('--seed')?+args[args.indexOf('--seed')+1]:0;
let errors=0;
function check(name,val,lo,hi,unit=''){const ok=val>=lo&&val<=hi;if(!ok)errors++;console.log(`${ok?'  ok ':'  FAIL'} ${name}: ${typeof val==='number'?val.toFixed(3):val}${unit} [${lo}..${hi}]`);}
const R2D=180/Math.PI,cl=(v,a)=>Math.max(-a,Math.min(a,v)),sat=v=>Math.max(-1,Math.min(1,v));
function rng(seed){let s=seed>>>0;return()=>{s=(s*1664525+1013904223)>>>0;return s/4294967296;};}
function newPad(){return {index:0,id:'Xbox (STANDARD GAMEPAD)',mapping:'standard',connected:true,timestamp:0,axes:[0,0,0,0],buttons:Array.from({length:17},()=>({value:0,pressed:false}))};}
function realistic(kind,wind){const F=loadFull();F.WIND.spd=wind?wind.spd:0;F.WIND.dir=wind?wind.dir:0;F.WIND.turb=0;F.WIND.gust=0;F.cfg.mass=2500;
  Object.assign(F.cfg,{sas:true,attHold:true,hdgHold:true,hoverAssist:false,mouse:false,kbdCol:'metered',kbdPed:'heading',pedRate:25});F.uiReset(kind);
  Object.assign(F.cfg,{attHold:false,hdgHold:false,cycLaw:'auto',predict:false});F.padPreset('gamepad');const pad=newPad();F.pads[0]=pad;return [F,pad];}
function frame(F){F.inputStep(F.DT);F.afcsStep(F.DT);F.step(F.DT);}

/* ---------- 1. the campaign ---------- */
function campaign(seeds,dur,verbose){
  const finds={};const flag=(k,msg)=>{(finds[k]=finds[k]||{n:0,ex:[]}).n++;if(finds[k].ex.length<(verbose?20:3))finds[k].ex.push(msg);};
  let flown=0,crashes=0,vmax=0;
  for(const seed of seeds){
    const rnd=rng(seed*7919),U=(a,b)=>a+(b-a)*rnd();
    const [F,pad]=realistic(seed%2?'high':'cruise',seed%3===0?null:{spd:U(3,13),dir:U(0,360)});
    const DT=F.DT,n=Math.round(dur/DT),tgt={th:0,ph:0,vs:0,ped:0};let nextT=0,relT=0,trimDue=false,mx=0,lowT=0,prevW=null,prevWd=null;const hist=[];
    const ctx=()=>{const s=F.S;return `seed ${seed} t ${s.t.toFixed(2)} s: ${(s.ias/F.KT).toFixed(0)} kt, ${s.hAGL.toFixed(0)} m, pitch ${(s.eul[1]*R2D).toFixed(1)}°, bank ${(s.eul[0]*R2D).toFixed(1)}°, p/q/r ${s.om.map(v=>(v*R2D).toFixed(0)).join('/')} °/s, NR ${s.NR.toFixed(1)} %, fan Vax ${s.fen.Vax.toFixed(1)} m/s`;};
    for(let i=0;i<n;i++){const s=F.S,t=i*DT;
      if(s.crash){crashes++;if(verbose)console.log('   crash: '+ctx());break;}
      if(t>=nextT){nextT=t+U(2,7);
        tgt.th=U(-15,12)/R2D;tgt.ph=(rnd()<0.4?0:U(-45,45))/R2D;
        tgt.vs=s.hAGL<15?U(0,4):s.hAGL<60&&rnd()<0.5?U(-2,1):s.hAGL>800?U(-10,0):U(-10,8);
        tgt.ped=rnd()<0.25?U(-1,1):0;trimDue=rnd()<0.35;}
      const [p,q,r]=s.om;
      let lon=2.2*(s.eul[1]-tgt.th)+0.9*q,lat=2.6*(tgt.ph-s.eul[0])-0.9*p;if(t<relT){lon=0;lat=0;}
      pad.axes[3]=-sat(lon);pad.axes[2]=sat(lat);pad.axes[1]=-sat(0.25*(tgt.vs-s.vs));
      const ped=tgt.ped||sat(-1.5*r);pad.buttons[6].value=ped<0?-ped:0;pad.buttons[7].value=ped>0?ped:0;
      let trimmed=false;if(trimDue&&t>=relT){F.trimKey();trimmed=true;trimDue=false;relT=t+0.3;}
      const T0={lon:F.TRIM.lon,lat:F.TRIM.lat,ped:F.TRIM.ped};
      F.inputStep(DT);F.afcsStep(DT);
      const raw=F.IN.raw,dK=raw.dK||1;
      if(F.SAS.mode==='damp'){
        const e={lon:sat(F.TRIM.lon+raw.lon*dK+cl(0.35*q,0.15)),lat:sat(F.TRIM.lat+raw.lat*dK-cl(0.35*p,0.15)),ped:sat(F.TRIM.ped+F.pedReach(raw.ped,raw.pK||1,F.TRIM.ped)-cl(0.4*r,0.15)),col:raw.col};
        for(const k of ['lon','lat','ped','col'])if(Math.abs(F.IN[k]-e[k])>1e-6)flag('G1 '+k+' not the pilot\'s',`out ${F.IN[k].toFixed(3)}, pilot + damper ${e[k].toFixed(3)} | ${ctx()}`);
      }else flag('G1 law',`${F.SAS.mode} instead of the damper | ${ctx()}`);
      if(!trimmed)for(const k of ['lon','lat','ped'])if(Math.abs(F.TRIM[k]-T0[k])>1e-9)flag('G2 datum moved by itself: '+k,`${T0[k].toFixed(4)} -> ${F.TRIM[k].toFixed(4)} | ${ctx()}`);
      const c0={col:s.ctl.col,lon:s.ctl.lon,lat:s.ctl.lat,ped:s.ctl.ped},gnd0=s.onGround;
      F.step(DT);const s2=F.S;if(s2.crash)continue;
      const w=s2.om.slice();
      if(prevW){const wd=w.map((v,k)=>(v-prevW[k])/DT);
        if(prevWd&&!s2.onGround&&!gnd0&&!s2.gear.contact&&s2.hAGL>1.5){   // the skids on the ground are an impact, not a step in the aerodynamicsconst dd=Math.max(...wd.map((v,k)=>Math.abs(v-prevWd[k])));hist.push(dd);if(hist.length>360)hist.shift();
          const med=[...hist].sort((a,b)=>a-b)[hist.length>>1]||0;if(hist.length>100)mx=Math.max(mx,dd/Math.max(med,1e-3));
          if(hist.length>100&&dd>Math.max(12*med,0.5))flag('G3 step in the angular acceleration',`${dd.toFixed(2)} rad/s² between two frames (usual ${med.toFixed(3)}), controls moved ${Math.max(...['col','lon','lat','ped'].map(k=>Math.abs(s2.ctl[k]-c0[k]))).toFixed(4)} | ${ctx()}`);}
        prevWd=wd;}
      prevW=w;vmax=Math.max(vmax,s2.ias/F.KT);
      if(!w.every(Number.isFinite)||!Number.isFinite(s2.NR))flag('G4 not a number',ctx());
      /* the rotor speed may droop when the pilot asks for more than the engines give (an overpitch, the robot's doing); the
         governor must hold it whenever they have power left */
      const idle=s2.NR<97&&s2.eng.mode==='twin'&&s2.eng.Pdemand<0.9*s2.eng.Pavail;lowT=idle?lowT+DT:0;   // recovering from a droop the demand falls with the load: allowed for a second
      if(lowT>1||s2.NR>112)flag('G4 rotor speed with power in hand',`${s2.NR.toFixed(1)} %, engines ${(s2.eng.Pdemand/1e3).toFixed(0)} of ${(s2.eng.Pavail/1e3).toFixed(0)} kW for ${lowT.toFixed(1)} s | ${ctx()}`);
      flown+=DT;}
  }
  return {finds,flown,crashes,vmax};
}

if(ONE){const c=campaign([ONE],120,true);for(const [k,v] of Object.entries(c.finds)){console.log(`${k}: ${v.n}`);for(const e of v.ex)console.log('   '+e);}
  console.log(`flown ${c.flown.toFixed(0)} s, fastest ${c.vmax.toFixed(0)} kt`);process.exit(0);}

/* ---------- 2. regressions ---------- */
console.log('■ R1 Realistic, slowing through 35 kt in a turn with the left pedal held: the pedal is the pilot\'s (found in a flight log, 2.22.1)');
{const [F,pad]=realistic('cruise');frame(F);F.TRIM.lon-=0.45;F.TRIM.lat+=0.06;let worst=0,i35=false,step=0,prev=null;
 for(let i=0;i<Math.round(14/F.DT);i++){pad.buttons[6].value=0.5;F.inputStep(F.DT);F.afcsStep(F.DT);const s=F.S,raw=F.IN.raw;
   const e=sat(F.TRIM.ped+F.pedReach(raw.ped,raw.pK||1,F.TRIM.ped)-cl(0.4*s.om[2],0.15));worst=Math.max(worst,Math.abs(F.IN.ped-e));
   if(prev!==null)step=Math.max(step,Math.abs(F.IN.ped-prev));prev=F.IN.ped;F.step(F.DT);if(F.S.ias<35*F.KT)i35=true;}
 check('slowed below 35 kt',i35?1:0,1,1);check('pedal = datum + pilot + damper (until 2.22.1 a yaw law switched)',worst,0,1e-6);
 check('largest pedal change in one frame (2.22.1: 0.17)',step,0,0.01);}
console.log('■ R2 Realistic: the collective does not move the pedal (until 2.22.1 an anticipation did)');
{const [F]=realistic('high');for(let i=0;i<200;i++)frame(F);const p0=F.TRIM.ped;F.DEV.kbd.col+=0.1;for(let i=0;i<360;i++)frame(F);F.inputStep(F.DT);
 check('pedal 1 s after +10 % collective, less the damper: the datum',Math.abs(F.IN.ped+cl(0.4*F.S.om[2],0.15)-p0)*1e6,0,1,' ppm');
 check('… so the torque yaws the nose, for the pilot to catch',F.S.om[2]*R2D,2,40,' °/s');}
console.log('■ R3 Realistic: trim with a trigger held takes the pedal as the datum, the trigger counts again once let go');
{const [F,pad]=realistic('high');for(let i=0;i<100;i++)frame(F);pad.buttons[6].value=0.7;for(let i=0;i<100;i++)frame(F);
 const held=F.SAS.stkPed,d0=F.TRIM.ped;F.trimKey();frame(F);check('datum = the held pedal',F.TRIM.ped-held,-1e-9,1e-9);check('… moved by the trigger',d0-F.TRIM.ped,0.05,1);
 check('trigger still squeezed: ignored',F.PAD.trimHoldP?1:0,1,1);pad.buttons[6].value=0;frame(F);frame(F);check('let go: counts again',F.PAD.trimHoldP?1:0,0,0);}
console.log('■ R4 Realistic: a trigger squeezed fully reaches the pedal stop wherever the datum is (found by the campaign)');
{const [F,pad]=realistic('high');for(let i=0;i<100;i++)frame(F);F.TRIM.ped=0.7;pad.buttons[6].value=1;frame(F);check('left trigger full, datum right: pedal',F.SAS.stkPed,-1,-0.999);
 pad.buttons[6].value=0;pad.buttons[7].value=1;F.TRIM.ped=-0.7;frame(F);check('right trigger full, datum left: pedal',F.SAS.stkPed,0.999,1);}
console.log('■ R5 Fenestron at a fast yaw against its thrust: no chatter (found by the campaign: 22 Hz, 0 to 150 N)');
{const [F,pad]=realistic('high');let rmax=0,jump=0,prev=null;
 for(let i=0;i<Math.round(8/F.DT);i++){pad.buttons[7].value=1;frame(F);rmax=Math.max(rmax,Math.abs(F.S.om[2])*R2D);if(prev!==null&&F.S.fen.Vax<-5)jump=Math.max(jump,Math.abs(F.S.fen.Tfan-prev));prev=F.S.fen.Tfan;}
 check('yaw rate reached',rmax,60,400,' °/s');check('largest change of fan thrust in one frame with the flow against it',jump,0,25,' N');}
console.log('■ R6 Assisted levels: slowing through 35 kt in a turn, the yaw law changes without a kick (2.22.1: a third of the pedal in 30 ms)');
{const F=loadFull();F.WIND.spd=0;F.WIND.turb=0;F.cfg.mass=2500;Object.assign(F.cfg,{sas:true,attHold:true,hdgHold:true,hoverAssist:false,mouse:false,kbdPed:'heading'});F.uiReset('cruise');
 frame(F);F.TRIM.th=14/R2D;F.SAS.refTh=F.TRIM.th;F.TRIM.phi=15/R2D;F.SAS.refPhi=F.TRIM.phi;let sw=null,step=0,prev=null,fwd=true;
 for(let i=0;i<Math.round(25/F.DT);i++){frame(F);if(prev!==null)step=Math.max(step,Math.abs(F.IN.ped-prev));prev=F.IN.ped;if(fwd&&!F.SAS.fwd){fwd=false;sw=F.S.t;}}
 check('the forward-flight law handed over',sw===null?0:1,1,1);check('largest pedal change in one frame',step,0,0.03);}
console.log('■ R7 Assisted levels: at speed a part pedal is a part of the sideslip (2.22.1: any pedal 8°)');
{const slip=k=>{const F=loadFull();F.WIND.spd=0;F.WIND.turb=0;F.cfg.mass=2500;Object.assign(F.cfg,{sas:true,attHold:true,hdgHold:true,hoverAssist:false,mouse:false,kbdPed:'heading'});F.uiReset('cruise');
   F.padPreset('gamepad');const pad=newPad();F.pads[0]=pad;frame(F);const b0=Math.atan2(F.S.vb[1],F.S.vb[0]);for(let i=0;i<Math.round(6/F.DT);i++){pad.buttons[7].value=k;frame(F);}return (Math.atan2(F.S.vb[1],F.S.vb[0])-b0)*R2D;};
 const a=slip(0.45),b=slip(1);check('change of sideslip in 6 s, trigger at 45 % / fully',a/b,0.1,0.6);}
console.log('■ R8 Realistic: the SAS damper has limited authority');
{const [F]=realistic('high');frame(F);F.S.om[1]=1.5;F.inputStep(F.DT);check('damper share of the cyclic at 86 °/s of pitch',F.IN.lon-F.TRIM.lon-F.IN.raw.lon*(F.IN.raw.dK||1),0.149,0.151);}

/* ---------- 1 run ---------- */
const seeds=LONG?Array.from({length:20},(_,i)=>i+1):[1,2,3,4,5,6],dur=LONG?120:45;
console.log(`■ Campaign: ${seeds.length} random flights of ${dur} s in Realistic, gamepad, guards every frame`);
const c=campaign(seeds,dur,false);
console.log(`  flown ${c.flown.toFixed(0)} s, up to ${c.vmax.toFixed(0)} kt, ${c.crashes} flown into the ground by the robot pilot (not judged)`);
for(const [k,v] of Object.entries(c.finds)){errors++;console.log(`  FAIL ${k}: ${v.n} frames`);for(const e of v.ex)console.log('       '+e);}
if(!Object.keys(c.finds).length)console.log('  ok  no guard tripped');
console.log(errors?`\n${errors} realism check(s) failed`:'\nall realism checks passed');process.exit(errors?1:0);
