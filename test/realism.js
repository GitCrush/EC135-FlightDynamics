/* (2.23.0) Realism: hunting the edge cases the scripted tests do not reach. (2.24.0) Every level, every device, at random.

   node test/realism.js                       the regressions and a fixed campaign over every level and device (CI)
   node test/realism.js --random [--flights N --dur S --jobs J]
                                              a sample: N flights from a seed drawn now (printed), J processes
   node test/realism.js --modes realistic,assisted --devices pad,mouse --flights N
   node test/realism.js --seed N --mode M --device D     one flight again, every finding printed
   --out DIR   keeps the log of every flight with a finding (CSV, read with test/loganalyze.js); default test/out

   The flights and their guards: test/lib/campaign.js. The regressions below, one for each finding (test first,
   then the fix). The findings and what became of them: docs/REALISM_AUDIT.md. */
const {loadFull}=require('./loadfull.js');
const {fly,plan,MODES,DEVICES}=require('./lib/campaign.js');
const path=require('path'),{fork}=require('child_process');
const args=process.argv.slice(2),arg=(k,d)=>args.includes(k)?args[args.indexOf(k)+1]:d;
let errors=0;
function check(name,val,lo,hi,unit=''){const ok=val>=lo&&val<=hi;if(!ok)errors++;console.log(`${ok?'  ok ':'  FAIL'} ${name}: ${typeof val==='number'?val.toFixed(3):val}${unit} [${lo}..${hi}]`);}
const R2D=180/Math.PI,cl=(v,a)=>Math.max(-a,Math.min(a,v)),sat=v=>Math.max(-1,Math.min(1,v));
function rng(seed){let s=seed>>>0;return()=>{s=(s*1664525+1013904223)>>>0;return s/4294967296;};}
function newPad(){return {index:0,id:'Xbox (STANDARD GAMEPAD)',mapping:'standard',connected:true,timestamp:0,axes:[0,0,0,0],buttons:Array.from({length:17},()=>({value:0,pressed:false}))};}
/* (2.27.0) the gamepad's layout before 2.27: the triggers the pedals, the left stick up and down the collective (the regressions
   R1–R29 were written for it; it can still be set on the mapping screen) */
function trigPedals(F){Object.assign(F.PAD.map,{pedL:{d:0,b:6},pedR:{d:0,b:7},colU:null,colD:null,ped:null,col:{d:0,a:1,inv:true,mode:'rate'}});}
function realistic(kind,wind,layout){const F=loadFull();F.WIND.spd=wind?wind.spd:0;F.WIND.dir=wind?wind.dir:0;F.WIND.turb=0;F.WIND.gust=0;F.cfg.mass=2500;
  Object.assign(F.cfg,{sas:true,attHold:true,hdgHold:true,hoverAssist:false,mouse:false,kbdCol:'metered',kbdPed:'heading',pedRate:25});F.uiReset(kind);
  Object.assign(F.cfg,{attHold:false,hdgHold:false,cycLaw:'auto',predict:false});F.padPreset('gamepad');if(layout!=='new')trigPedals(F);const pad=newPad();F.pads[0]=pad;return [F,pad];}
function frame(F){F.inputStep(F.DT);F.afcsStep(F.DT);F.step(F.DT);}

/* ---------- (2.26.0) sweeps over speed: steps between neighbouring speeds a single flight does not cross ----------
   Trimmed by the autopilot at 0 to 140 kt, then Realistic: the trim (cyclic, pedal, collective, pitch) and the response to a
   small step of each control. Physics is smooth in speed; a value that jumps against both its neighbours (the second
   difference far beyond the curve's own) is a regime switching without a blend. */
function sweep(){
  const sp=[0,30,40,50,60,70,80,90,100,110,120,130,140],rows=[];   // below 30 kt the autopilot's trim holds the spot
  for(const kt of sp){const F=loadFull();F.WIND.spd=0;F.WIND.turb=0;F.WIND.gust=0;F.cfg.mass=2500;Object.assign(F.cfg,{sas:true,attHold:true,hdgHold:true,hoverAssist:false,mouse:false});
    F.uiReset(kt?'cruise':'high');if(kt){F.placeAt(F.S.pos[0],F.S.pos[1],400,0,kt);F.trimNow(30);}else{F.trimNow(20);}
    Object.assign(F.cfg,{attHold:false,hdgHold:false,pedSet:'stay'});frame(F);
    const S0=F.S,base={lon:F.IN.lon,ped:F.IN.ped,col:F.IN.col,th:S0.eul[1]*R2D},snap=JSON.stringify;
    /* the response is the step's flight less the same flight without it: the autopilot's trim is not quite steady at low
       speed (4 °/s of yaw left at 30 kt), and that drift is not the response */
    const fly1=(axis,amp,T,meas)=>{const G=loadFull();Object.assign(G.cfg,F.cfg);G.WIND.spd=0;G.WIND.turb=0;G.WIND.gust=0;
      G.S=structuredClone(F.S);Object.assign(G.TRIM,structuredClone(F.TRIM));Object.assign(G.SAS,structuredClone(F.SAS));G.DEV.kbd.col=F.DEV.kbd.col;frame(G);
      for(let i=0;i<Math.round(T/G.DT);i++){if(axis==='col')G.DEV.kbd.col=F.DEV.kbd.col+amp;else G.TRIM[axis]=F.TRIM[axis]+amp;frame(G);}return meas(G);};
    const resp=(axis,amp,T,meas)=>fly1(axis,amp,T,meas)-fly1(axis,0,T,meas);
    rows.push({kt,...base,
      q:resp('lon',0.05,0.5,G=>G.S.om[1]*R2D),p:resp('lat',0.05,0.5,G=>G.S.om[0]*R2D),r:resp('ped',0.05,1.0,G=>G.S.om[2]*R2D),vs:resp('col',0.03,2.0,G=>G.S.vs/G.FPM)});}
  console.log('■ S1 (2.26.0) Sweep over speed, Realistic: trim and step responses');
  console.log('   kt  '+['lon','ped','col','th','q','p','r','vs'].map(k=>k.padStart(7)).join(''));
  for(const r of rows)console.log('  '+String(r.kt).padStart(4)+' '+['lon','ped','col','th','q','p','r','vs'].map(k=>r[k].toFixed(k==='vs'?0:k.length>2||['lon','ped','col'].includes(k)?3:2).padStart(7)).join(''));
  for(const k of ['lon','ped','col','th','q','p','r','vs']){const v=rows.map(r=>r[k]),d2=[];for(let i=1;i<v.length-1;i++)d2.push(Math.abs(v[i+1]-2*v[i]+v[i-1]));
    const span=Math.max(...v)-Math.min(...v),med=[...d2].sort((a,b)=>a-b)[d2.length>>1];let worst=0,at=0;d2.forEach((x,i)=>{if(x>worst){worst=x;at=rows[i+1].kt;}});
    check(`${k}: largest kink against its neighbours (at ${at} kt), share of the curve's span`,span>1e-9?worst/span:0,0,0.6);}
}
/* (2.26.1) S2: static longitudinal stability as the certification rule asks it (CS 27.173 / FAR 27.173, flown as 27.175: the
   collective fixed at its trim, the speed changed with the cyclic): the cyclic must go forward for a faster speed and back for
   a slower one. The speed is held by the autopilot's IAS mode (the collective stays the pilot's, fixed), from a trim at 1500 m;
   climb at Vy with the lever raised 0.15, cruise at 100 kt, and near Vne. */
function longStab(){
  const hold=(F0,kt,col,T)=>{const F=loadFull();Object.assign(F.cfg,F0.cfg);F.WIND.spd=0;F.WIND.turb=0;F.WIND.gust=0;
    F.S=structuredClone(F0.S);Object.assign(F.TRIM,structuredClone(F0.TRIM));Object.assign(F.SAS,structuredClone(F0.SAS));F.DEV.kbd.col=col;frame(F);
    F.afcsToggle('ias',true);F.afcsToggle('hdg',true);F.AFCS.tIas=kt;let lon=0,v=0,n=0;
    for(let i=0;i<Math.round(T/F.DT);i++){F.DEV.kbd.col=col;frame(F);if(i*F.DT>T-10){lon+=F.IN.lon;v+=F.S.ias/F.KT;n++;}}
    return {lon:lon/n,v:v/n,held:!!F.AFCS.ias&&!F.AFCS.alt&&!F.AFCS.vs};};
  console.log('■ S2 (2.26.1) static longitudinal stability, collective fixed (CS 27.173): cyclic against speed');
  for(const [name,vt,dc,sp] of [['climb at Vy, lever +0.15',65,0.15,[50,65,80]],['cruise',100,0,[80,100,120]],['near Vne',140,0,[125,140,150]]]){
    const F=loadFull();F.WIND.spd=0;F.WIND.turb=0;F.WIND.gust=0;F.cfg.mass=2500;Object.assign(F.cfg,{sas:true,attHold:true,hdgHold:true,hoverAssist:false,mouse:false});
    F.uiReset('cruise');F.placeAt(F.S.pos[0],F.S.pos[1],1500,0,vt);F.trimNow(30);frame(F);const col=F.DEV.kbd.col+dc;
    const r=sp.map(kt=>({kt,...hold(F,kt,col,70)}));
    console.log(`   ${name}: `+r.map(x=>`${x.v.toFixed(0)} kt ${x.lon.toFixed(3)}`).join(', ')+' (cyclic, forward positive)');
    for(let i=1;i<r.length;i++)check(`${name}: ${r[i-1].kt} to ${r[i].kt} kt, cyclic forward per knot`,r[i].held&&r[i-1].held&&Math.abs(r[i].v-r[i].kt)<1?(r[i].lon-r[i-1].lon)/(r[i].kt-r[i-1].kt):-1,0.0015,0.02);}
}
/* ---------- the campaign ---------- */
function report(results,label){
  const all={};let flown=0,crashes=0;
  for(const r of results){flown+=r.flown;for(const [k,v] of Object.entries(r.finds)){if(k.startsWith('crash')){crashes++;continue;}const a=all[k]||(all[k]={n:0,flights:new Set(),ex:[]});a.n+=v.n;a.flights.add(`${r.seed} ${r.mode}/${r.device}`);for(const e of v.ex)if(a.ex.length<4)a.ex.push(e);}}
  console.log(`■ ${label}: ${results.length} flights, ${(flown/60).toFixed(0)} min flown, ${crashes} ended by the robot pilot in the ground (not judged)`);
  for(const [k,v] of Object.entries(all)){errors++;console.log(`  FAIL ${k}: ${v.n} frames in ${v.flights.size} flight(s): ${[...v.flights].slice(0,6).join(', ')}`);for(const e of v.ex)console.log('       '+e);}
  if(!Object.keys(all).length)console.log('  ok  nothing found');}
function runPlan(list,dur,jobs,out){
  if(jobs<=1)return Promise.resolve(list.map(f=>fly({...f,dur,out})));
  const parts=Array.from({length:jobs},(_,j)=>list.filter((_,i)=>i%jobs===j));
  return Promise.all(parts.map(part=>new Promise(res=>{const c=fork(__filename,['--worker']);c.send({part,dur,out});c.on('message',m=>{res(m);c.kill();});}))).then(a=>a.flat());}
if(args.includes('--worker')){process.on('message',({part,dur,out})=>{process.send(part.map(f=>{const r=fly({...f,dur,out});for(const v of Object.values(r.finds))v.ex=v.ex.slice(0,4);return r;}));});}
else{
if(args.includes('--sweep')){sweep();longStab();console.log(errors?`\n${errors} sweep check(s) failed`:'\nall sweep checks passed');process.exit(errors?1:0);}
const out=arg('--out',path.join(__dirname,'out')),jobs=+arg('--jobs',1);
if(args.includes('--seed')){const r=fly({seed:+arg('--seed'),mode:arg('--mode','realistic'),device:arg('--device','pad'),dur:+arg('--dur',120),out,trace:args.includes('--trace')?arg('--trace').split(':').map(Number):null});
  for(const [k,v] of Object.entries(r.finds)){console.log(`${k}: ${v.n}`);for(const e of v.ex)console.log('   '+e);}console.log(`flown ${r.flown.toFixed(0)} s`);process.exit(0);}
const modes=arg('--modes','all')==='all'?Object.keys(MODES):arg('--modes').split(','),devices=arg('--devices','all')==='all'?DEVICES:arg('--devices').split(',');
const random=args.includes('--random');
if(!random&&!args.includes('--flights')){
/* ---------- 2. regressions ---------- */
console.log('■ R1 Realistic, slowing through 35 kt in a turn with the left pedal held: the pedal is the pilot\'s (found in a flight log, 2.22.1)');
{const [F,pad]=realistic('cruise');F.cfg.pedSet='spring';frame(F);F.TRIM.lon-=0.45;F.TRIM.lat+=0.06;let worst=0,i35=false,step=0,prev=null;
 for(let i=0;i<Math.round(14/F.DT);i++){pad.buttons[6].value=0.5;F.inputStep(F.DT);F.afcsStep(F.DT);const s=F.S,raw=F.IN.raw;
   const e=sat(F.TRIM.ped+F.pedReach(raw.ped,raw.pK||1,F.TRIM.ped)-cl(0.4*s.om[2],0.15));worst=Math.max(worst,Math.abs(F.IN.ped-e));
   if(prev!==null)step=Math.max(step,Math.abs(F.IN.ped-prev));prev=F.IN.ped;F.step(F.DT);if(F.S.ias<35*F.KT)i35=true;}
 check('slowed below 35 kt',i35?1:0,1,1);check('pedal = datum + pilot + damper (until 2.22.1 a yaw law switched)',worst,0,1e-6);
 check('largest pedal change in one frame (2.22.1: 0.17)',step,0,0.01);}
console.log('■ R2 Realistic: the collective does not move the pedal (until 2.22.1 an anticipation did)');
{const [F]=realistic('high');for(let i=0;i<200;i++)frame(F);const p0=F.TRIM.ped;F.DEV.kbd.col+=0.1;for(let i=0;i<360;i++)frame(F);F.inputStep(F.DT);
 check('pedal 1 s after +10 % collective, less the damper: the datum',Math.abs(F.IN.ped+cl(0.4*F.S.om[2],0.15)-p0)*1e6,0,1,' ppm');
 check('… so the torque yaws the nose, for the pilot to catch',F.S.om[2]*R2D,2,40,' °/s');}
console.log('■ R3 (2.33.1) Realistic, springing pedals: the trim is the cyclic\'s, a trigger held through it keeps flying the pedal from the datum it had');
{const [F,pad]=realistic('high');F.cfg.pedSet='spring';for(let i=0;i<100;i++)frame(F);pad.buttons[6].value=0.7;for(let i=0;i<100;i++)frame(F);
 const held=F.SAS.stkPed,d0=F.TRIM.ped;F.trimKey();frame(F);check('the pedals\' datum unchanged (2.33.0: it took the held pedal)',F.TRIM.ped-d0,-1e-9,1e-9);check('… the held pedal unchanged',Math.abs(F.SAS.stkPed-held),0,1e-6);
 check('the trigger still counts',F.PAD.trimHoldP?1:0,0,0);pad.buttons[6].value=0;for(let i=0;i<60;i++)frame(F);check('let go: the pedal back at the datum',Math.abs(F.SAS.stkPed-d0),0,0.005);}
console.log('■ R4 Realistic, springing pedals: a trigger squeezed fully reaches the pedal stop wherever the datum is (found by the campaign)');
{const [F,pad]=realistic('high');F.cfg.pedSet='spring';F.PAD.trigAn={0:true};for(let i=0;i<100;i++)frame(F);F.TRIM.ped=0.7;pad.buttons[6].value=1;frame(F);check('left trigger full, datum right: pedal',F.SAS.stkPed,-1,-0.999);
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
   F.padPreset('gamepad');trigPedals(F);const pad=newPad();F.pads[0]=pad;frame(F);const b0=Math.atan2(F.S.vb[1],F.S.vb[0]);for(let i=0;i<Math.round(6/F.DT);i++){pad.buttons[7].value=k;frame(F);}return (Math.atan2(F.S.vb[1],F.S.vb[0])-b0)*R2D;};
 const a=slip(0.45),b=slip(1);check('change of sideslip in 6 s, trigger at 45 % / fully',a/b,0.1,0.6);}
console.log('■ R8 Realistic: the SAS damper has limited authority');
{const [F]=realistic('high');frame(F);F.S.om[1]=1.5;F.inputStep(F.DT);check('damper share of the cyclic at 86 °/s of pitch',F.IN.lon-F.TRIM.lon-F.IN.raw.lon*(F.IN.raw.dK||1),0.149,0.151);}
sweep();longStab();
console.log('■ R21 (2.25.0) Realistic, analog triggers: pedals that stay where they are left; both triggers bring them back to the datum; (2.33.1) the trim leaves them, L3 takes them');
{const [F,pad]=realistic('high');F.PAD.trigAn={0:true};for(let i=0;i<100;i++)frame(F);const d0=F.TRIM.ped,p0=F.SAS.stkPed;
 for(let i=0;i<Math.round(0.5/F.DT);i++){pad.buttons[6].value=1;frame(F);}pad.buttons[6].value=0;const p1=F.SAS.stkPed;for(let i=0;i<Math.round(2/F.DT);i++)frame(F);
 check('left trigger fully for 0.5 s: the pedal at the left stop (1 travel a second)',p1,-1,-0.999);check('… let go: it stays (2 s later)',Math.abs(F.SAS.stkPed-p1),0,1e-9);
 for(let i=0;i<Math.round(1/F.DT);i++){pad.buttons[6].value=0.8;pad.buttons[7].value=0.8;frame(F);}pad.buttons[6].value=pad.buttons[7].value=0;frame(F);
 check('both triggers 1 s: back at the datum',Math.abs(F.SAS.stkPed-d0),0,1e-6);
 for(let i=0;i<Math.round(0.3/F.DT);i++){pad.buttons[7].value=0.6;frame(F);}pad.buttons[7].value=0;const p2=F.SAS.stkPed,d2=F.TRIM.ped;F.trimKey();frame(F);
 check('(2.33.1) trim: the pedals\' datum stays, the pedal stays where it was left',Math.abs(F.TRIM.ped-d2)+Math.abs(F.SAS.stkPed-p2),0,1e-6);
 F.pedTrim();frame(F);check('… the pedal trim (L3): the datum takes the pedal, which stays',Math.abs(F.TRIM.ped-p2)+Math.abs(F.SAS.stkPed-p2),0,1e-6);
 check('the right stick\'s press trims (gamepad template)',F.PAD.map.btn.trim.b,11,11);}
console.log('■ R29 (2.26.2) Realistic, buttons (digital triggers, keys): the pedal goes over while pressed, a tap a little, and comes back when let go; (2.26.3) both together trim it');
{const [F,pad]=realistic('hover');const run=(T,fn)=>{for(let i=0;i<Math.round(T/F.DT);i++){fn&&fn();frame(F);}};run(0.5);const d0=F.TRIM.ped;
 check('the default is by the device (auto)',F.cfg.pedSet==='auto'?1:0,1,1);
 let pk=0;pad.buttons[6].value=1;run(0.15);pad.buttons[6].value=0;run(0.5,()=>{pk=Math.min(pk,F.SAS.stkPed-d0);});
 check('left trigger (0 or 1 only) tapped 0.15 s: the pedal goes over by (of the travel; 2.25.0 stay: 0.3 and it stayed)',-pk,0.08,0.18);
 check('… and is back at the datum half a second later',Math.abs(F.SAS.stkPed-d0),0,0.005);
 pad.buttons[6].value=1;run(1);check('held a second: 0.6 of the travel',d0-F.SAS.stkPed,0.5,0.65);
 run(1);check('held two: at the stop',F.SAS.stkPed,-1.01,-0.999);pad.buttons[6].value=0;run(0.5);check('let go: back at the datum',Math.abs(F.SAS.stkPed-d0),0,0.005);
 pad.buttons[7].value=1;run(0.6);const dp=F.TRIM.ped;F.trimKey();frame(F);run(0.3);pad.buttons[7].value=0;run(1);
 check('(2.33.1) trim while held, then let go: the pedals\' datum unchanged, the pedal back at it',Math.abs(F.TRIM.ped-dp)+Math.abs(F.SAS.stkPed-dp),0,0.005);
 const d1=F.TRIM.ped;let mx=0;F.DEV.keys.KeyA=true;run(0.5);F.DEV.keys.KeyA=false;run(0.6,()=>{});check('A for 0.5 s and let go: back at the datum',Math.abs(F.SAS.stkPed-d1),0,0.005);
 /* (2.26.3) both together trim the pedals alone */
 {const dA=F.TRIM.ped,c0=F.TRIM.lon;pad.buttons[6].value=1;run(0.6);const p=F.SAS.stkPed;pad.buttons[7].value=1;run(0.3);
  check('(2.26.3) left held, then right too for 0.3 s: the datum took the pedal (difference)',Math.abs(F.TRIM.ped-p),0,0.002);check('… it had moved',dA-F.TRIM.ped,0.2,0.6);
  check('… the cyclic\'s datum untouched',Math.abs(F.TRIM.lon-c0),0,1e-9);pad.buttons[6].value=0;run(0.2);check('… one let go: still ignored, the pedal stays',Math.abs(F.SAS.stkPed-p),0,0.002);
  pad.buttons[7].value=0;run(0.5);check('… both let go: the pedal stays at the new datum',Math.abs(F.SAS.stkPed-p),0,0.002);
  const dB=F.TRIM.ped;pad.buttons[6].value=1;run(0.5);pad.buttons[7].value=1;run(0.1);pad.buttons[7].value=0;run(0.3);pad.buttons[6].value=0;run(0.5);
  check('rolling from one to the other (both for 0.1 s) is not a trim',Math.abs(F.TRIM.ped-dB),0,1e-9);
  F.DEV.keys.KeyD=true;run(0.5);const pk=F.SAS.stkPed;F.DEV.keys.KeyA=true;run(0.3);F.DEV.keys.KeyA=F.DEV.keys.KeyD=false;run(0.5);
  check('the keys: D held, then A too: the datum took the pedal, which stays',Math.abs(F.TRIM.ped-pk)+Math.abs(F.SAS.stkPed-pk),0,0.004);}
 const [G,pd]=realistic('hover');let r0=null,rm=0;for(let i=0;i<360;i++)frame(G);r0=G.S.om[2];pd.buttons[6].value=1;for(let i=0;i<Math.round(0.2/G.DT);i++){frame(G);rm=Math.max(rm,Math.abs(G.S.om[2]-r0));}
 pd.buttons[6].value=0;for(let i=0;i<Math.round(3/G.DT);i++){frame(G);rm=Math.max(rm,Math.abs(G.S.om[2]-r0));}
 check('the hover, a tap of 0.2 s: the largest yaw rate (°/s)',rm*R2D,2,10);check('… 3 s later the yaw has stopped by itself (°/s)',Math.abs(G.S.om[2]-r0)*R2D,0,1);}
console.log('■ R30 (2.27.0) The gamepad: the pedals on the left stick across, the collective on the triggers, the left stick\'s press trims the pedals');
{const [F,pad]=realistic('hover',null,'new');const run=(T,fn)=>{for(let i=0;i<Math.round(T/F.DT);i++){fn&&fn();F.padButtonsStep(F.DT);frame(F);}};run(0.5);const d0=F.TRIM.ped,M=F.PAD.map;
 check('the template: pedals on axis 0, collective up on ZR / RT (7), down on ZL / LT (6), pedal trim on L3 (10), trim on R3 (11)',M.ped&&M.ped.a===0&&M.colU.b===7&&M.colD.b===6&&M.btn.pedTrim.b===10&&M.btn.trim.b===11&&!M.col&&!M.pedL?1:0,1,1);
 run(0.4,()=>{pad.axes[0]=-1;});check('left stick fully left: the left pedal on its stop',F.SAS.stkPed,-1.01,-0.999);
 run(0.4,()=>{pad.axes[0]=-0.5;});check('half left: the push from the datum (2.27.1: the cubic blend, 0.18)',d0-F.SAS.stkPed,0.14,0.22);
 run(0.4,()=>{pad.axes[0]=0;});check('let go: back at the datum',Math.abs(F.SAS.stkPed-d0),0,0.005);
 run(0.4,()=>{pad.axes[0]=-0.4;});const p=F.SAS.stkPed,c0=F.TRIM.lon;run(0.1,()=>{pad.buttons[10].value=1;pad.buttons[10].pressed=true;});pad.buttons[10].value=0;pad.buttons[10].pressed=false;run(0.3);
 check('held, the left stick pressed: the datum took the pedal',Math.abs(F.TRIM.ped-p),0,0.003);check('… the cyclic\'s datum untouched',Math.abs(F.TRIM.lon-c0),0,1e-9);
 run(0.6,()=>{pad.axes[0]=-0.4*Math.max(0,1-F.S.t);});run(0.5,()=>{pad.axes[0]=0;});check('… the stick back to the centre: the pedal stays',Math.abs(F.SAS.stkPed-p),0,0.004);
 const runK=(T,on)=>{const G=realistic('hover',null,'new');const [H,pd]=G;let c0=null;for(let i=0;i<180;i++)frame(H);c0=H.DEV.kbd.col;for(let i=0;i<Math.round(T/H.DT);i++){on(H,pd);frame(H);}return H.DEV.kbd.col-c0;};
 const up1=runK(1,(H,pd)=>{pd.buttons[7].value=1;}),w1=runK(1,H=>{H.DEV.keys.KeyW=true;});
 check('ZR (digital) held a second: the collective up as W does (difference)',Math.abs(up1-w1),0,0.001);check('… by (of the lever)',up1,0.02,0.05);
 const tap=runK(0.1,(H,pd)=>{pd.buttons[7].value=1;});check('a tap of 0.1 s: one step, half a percent (2.47.0; a quarter until then)',tap,0.00499,0.00501);
 const dn=runK(1,(H,pd)=>{pd.buttons[6].value=1;});check('ZL held a second: down',dn,-0.05,-0.005);
 const an=runK(1,(H,pd)=>{H.PAD.trigAn={0:true};pd.buttons[7].value=0.5;});check('an analog trigger half squeezed a second: up in fine steps, as W (2.47.0; until then a rate by the square of the squeeze)',Math.abs(an-w1),0,0.0005);
 const home=runK(1,(H,pd)=>{H.PAD.trigAn={0:true};pd.buttons[7].value=1;});check('… pressed home a second: a step, then 0.7 s at the coarse 10 %/s',home,0.074,0.076);
 const light=runK(1,(H,pd)=>{H.PAD.trigAn={0:true};pd.buttons[7].value=0.1;});check('… barely touched (10 %): nothing',Math.abs(light),0,1e-9);
 const sq=runK(0.2,(H,pd)=>{H.PAD.trigAn={0:true};pd.buttons[7].value=1;});check('… pressed home and let go within 0.2 s: one step',sq,0.00499,0.00501);
 const ly=runK(1,(H,pd)=>{pd.axes[1]=-1;});check('the left stick up: nothing (the collective is on the triggers)',Math.abs(ly),0,1e-9);}
console.log('■ R28 (2.26.1) the droop stop holds the slow rotor\'s blades and does not catch them in flight');
{const F=loadFull();F.WIND.spd=0;F.WIND.turb=0;F.uiReset('high');for(let i=0;i<360;i++)F.step(F.DT);
 const st=F.S.rot;st.beta[0]=-0.06;st.betad[0]=-8;const T=[];for(let i=0;i<40;i++){F.step(F.DT);T.push(st.T);}
 let m=0;for(let i=1;i<T.length-1;i++)m=Math.max(m,Math.abs(T[i+1]-2*T[i]+T[i-1]));
 check('100 % NR, a blade flapping down past -6° at 8 rad/s: the largest change of the thrust\'s slope between frames (N; 8,600 with the rigid stop)',m,0,3000);
 const G=loadFull();G.uiReset('cold');for(let i=0;i<360*3;i++)G.step(G.DT);check('the rotor stopped: the blades\' droop (°)',G.S.rot.beta[0]*R2D,-6.5,-5.5);}
console.log('■ R9–R26 (2.24.0 to 2.25.1) the campaign\'s flights that found something fly clean now (flown by the robot pilot as he was then)');
for(const [seed,mode,device,dur,what] of [
  [17,'assisted-acah','mouse',20,'lift-off with the stick held: the attitude law takes over without a step (was 0.24 of cyclic), the yaw law stays the level\'s (was a pedal jump of 0.17)'],
  [24,'assisted-acah','keys',20,'collective down, then up: the governor\'s integrator held at idle (NR was 3 % low with 560 kW in hand)'],
  [11,'assisted-rcah','stick',20,'the forward heading hold let go: the bank it flew stays in the reference (was 0.19 of cyclic in one frame); a pedal let go at the stop comes back (was held, then 1.16 at once)'],
  [23,'assisted','keys',20,'a pedal key\'s pedal through the 0.04 edge of the hold: no step'],
  [28,'no-sas','keys',20,'deep blade stall at 90 °/s: no steps but the buffet of separating sections'],
  [131,'assisted-acah','pad',40,'the heading hold let go by a touch of the pedal: its rate carries on (was 3 × the heading error in one frame)'],
  [251,'assisted','keys',40,'slowing through 35 kt with the stick held: the rate command\'s share stays (was 0.12 of cyclic in one frame)'],
  [247,'assisted-nohdg','mouse',40,'a fast roll at 93 kt: the pedal follows a filtered ball (was 0.06 a frame)'],
  [26,'assisted-nohdg','keys',40,'IAS let go in a pitch of 10 °/s: the integrator takes the output less the rate term (was 0.15 of cyclic in one frame)'],
  [661936,'hover-assist','mouse',60,'the hover assist taken at 40 kt with the cyclic near the stop: its integrators not clamped in one frame (was 0.45 of cyclic), and a band of 35 to 40 kt'],
  [661894,'hover-assist','pad',60,'HOV let go with the stick held: the stick goes into the reference (was 0.17 of cyclic in one frame)'],
  [20,'hover-assist','mouse',40,'the hover assist not entered at 52° of bank (pulled to 17° with the whole cyclic in one frame)'],
  [27,'hover-assist','keys',40,'HDG let go at 49 kt: the forward yaw law starts from the pedal it left (was 0.16 in one frame)'],
  [886742,'assisted-acah','mouse',60,'a trim in a roll of 90 °/s: the integrator not clamped at its stop in the next frame (was 0.04)'],
  [886731,'hover-assist','pad',60,'IAS let go at 106 kt with the stick held, rate command: the stick folds back with the hand (was 0.044)'],
  [224649,'hover-assist','keys',60,'a collective handed back far from the datum: what the pedal integrator cannot take washes out (was 0.07)'],
  [224607,'hover-assist','stick',60,'the hover assist not entered in a 71 °/s roll (was 0.06)'],
  [5008,'hover-assist','keys',60,'skids bouncing at the touchdown: the integrators eased to the datum, not set every other frame (the pedal chattered 0.5 a frame)'],
  [990239,'assisted-nohdg','stick',60,'HDG gives the bank back below 35 kt from what it put out (was 0.62 of cyclic), its pedal law changes without a step (0.05)'],
  [102,'assisted','pad',44,'V/S hands the collective back: the roll mix and the pedal anticipation keep their values (were 0.04 and 0.18 in one frame)']]){
  const r=fly({seed,mode,device,dur,pilot:1});const bad=Object.entries(r.finds).filter(([k])=>!k.startsWith('crash'));
  check(`seed ${seed} ${mode}/${device}: ${what}`,bad.length,0,0);if(bad.length)for(const [k,v] of bad)console.log(`       ${k}: ${v.ex[0]}`);}
console.log('■ R27– (2.26.1) and those since, flown by the present robot pilot');
for(const [seed,mode,device,dur,what] of [
  [547629,'assisted-nohdg','pad',60,'V/S lets go of the collective at 100 kt with HDG on: the pedal\'s torque anticipation comes in from where it was (was 0.042 in one frame)']]){
  const r=fly({seed,mode,device,dur,layout:'trig'});const bad=Object.entries(r.finds).filter(([k])=>!k.startsWith('crash'));
  check(`seed ${seed} ${mode}/${device}: ${what}`,bad.length,0,0);if(bad.length)for(const [k,v] of bad)console.log(`       ${k}: ${v.ex[0]}`);}

}
const base=random?(Date.now()%1000000)+1000:+arg('--base',1),n=+arg('--flights',random?28:modes.length*devices.length),dur=+arg('--dur',random?90:40);
if(random)console.log(`(sample from seed ${base}: fly one again with --seed N --mode M --device D, as printed)`);
runPlan(plan(n,base,modes,devices),dur,jobs,out).then(res=>{report(res,`Campaign over ${modes.join(', ')} with ${devices.join(', ')}`);
  console.log(errors?`\n${errors} realism check(s) failed`:'\nall realism checks passed');process.exit(errors?1:0);});
}
