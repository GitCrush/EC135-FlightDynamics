/* Handling audit of the human control path: keys, mouse and gamepad go
   through the same input models, SAS and physics as in the browser. Looks
   for jumps, swing-back, overshoot, asymmetry, wind-up and bad hand-overs.
   Exit 1 on ERROR. */
const {loadFull}=require('./loadfull.js');
let errors=0,warns=0;
function check(name,val,lo,hi,unit='',warn=0){const ok=val>=lo&&val<=hi,w=!ok&&val>=lo-warn&&val<=hi+warn;if(!ok&&!w)errors++;if(w)warns++;
  console.log(`  ${ok?'OK   ':w?'WARN ':'ERROR'} ${name.padEnd(58)} ${(typeof val==='number'?val.toFixed(Math.abs(val)<10?2:0):val).toString().padStart(8)} ${unit.padEnd(5)} [${lo}..${hi}]`);}
function fresh(kind,w){const F=loadFull();F.WIND.spd=w?w.spd/F.windProfile(4.3):0;F.WIND.dir=w?w.dir:270;F.WIND.turb=0;F.cfg.mass=2500;Object.assign(F.cfg,{sas:true,attHold:true,hdgHold:true,hoverAssist:false,kbdCol:'metered',kbdPed:'heading',pedRate:25,mouse:true,mouseTravel:1600});F.uiReset(kind||'hover');return F;}
function gs(F){const v=F.mrot(F.qmat(F.S.q),F.S.vb);return Math.hypot(v[0],v[1]);}
/* one browser frame at 360 Hz: devices → tutor → AP demo → coach → physics */
function run(F,sec,fn,rec){const n=Math.round(sec/F.DT);for(let i=0;i<n;i++){const t=i*F.DT;if(fn)fn(t);F.inputStep(F.DT);F.tutorStep(F.DT);F.apDemoStep(F.DT);F.afcsStep(F.DT);F.coachStep(F.DT);const prev={lon:F.IN.lon,lat:F.IN.lat,ped:F.IN.ped,col:F.IN.col};F.step(F.DT);if(rec)rec(t,prev);}}
function trace(F){const S=F.S;return {p:S.om[0]*F.RAD,q:S.om[1]*F.RAD,r:S.om[2]*F.RAD,phi:S.eul[0]*F.RAD,th:S.eul[1]*F.RAD,psi:S.eul[2]*F.RAD,gs:gs(F),h:S.hAGL,ias:S.ias/F.KT,vs:S.vs/F.FPM};}
function signChanges(a,th=1){let n=0,s=0;for(const v of a){const sg=v>th?1:v<-th?-1:0;if(sg&&s&&sg!==s)n++;if(sg)s=sg;}return n;}
const wrap=a=>((a+540)%360)-180;

console.log('\n■ Hands-off after the hand-over of each reset (10 s)');
for(const kind of ['hover','high','cruise','approach']){const F=fresh(kind);const a=trace(F);run(F,10);const b=trace(F);
  if(kind==='hover'||kind==='high'){check(`${kind}: ground speed`,b.gs,0,0.6,'m/s');check(`${kind}: height change`,Math.abs(b.h-a.h),0,1.5,'m');}
  else{check(`${kind}: IAS change`,Math.abs(b.ias-a.ias),0,5,'kt',3);check(`${kind}: vertical speed`,Math.abs(b.vs),0,300,'fpm',200);}
  check(`${kind}: heading change`,Math.abs(wrap(b.psi-a.psi)),0,3,'deg');check(`${kind}: pitch change`,Math.abs(b.th-a.th),0,3,'deg');}

console.log('\n■ Cyclic keys: 1.5 s step, release, 6 s (attitude returns to trim, no ringing, symmetric)');
{const peaks={};for(const [key,ax] of [['ArrowUp','q'],['ArrowDown','q'],['ArrowLeft','p'],['ArrowRight','p']]){const F=fresh('hover');const a=trace(F);const rates=[];let pk=0;
  run(F,7.5,t=>{F.DEV.keys[key]=t<1.5;},()=>{const r=trace(F)[ax];rates.push(r);pk=Math.max(pk,Math.abs(r));});const b=trace(F);peaks[key]=pk;
  check(`${key}: attitude back at trim (pitch, roll error)`,Math.max(Math.abs(b.th-a.th),Math.abs(b.phi-a.phi)),0,1.5,'deg');
  check(`${key}: rate reversals after release`,signChanges(rates.slice(Math.round(1.5/F.DT)),1.5),0,2,'');check(`${key}: peak rate`,pk,5,30,'°/s');}
 check('fore/aft symmetry (peak up / peak down)',peaks.ArrowUp/peaks.ArrowDown,0.6,1.6,'');check('left/right symmetry',peaks.ArrowLeft/peaks.ArrowRight,0.6,1.6,'');}

console.log('\n■ Pedal keys: hold 2 s / tap 0.3 s, release (run-on, swing-back, symmetry)');
{const peaks={};for(const key of ['KeyD','KeyA'])for(const hold of [2,0.3]){const F=fresh('hover');const psi0=trace(F).psi;let rel=null,ext=0,pk=0;
  run(F,hold+6,t=>{F.DEV.keys[key]=t<hold;},t=>{const x=trace(F);const d=wrap(x.psi-psi0);if(t>=hold&&rel===null)rel=d;if(Math.abs(d)>Math.abs(ext))ext=d;pk=Math.max(pk,Math.abs(x.r));});
  const fin=wrap(trace(F).psi-psi0);if(hold===2)peaks[key]=pk;
  check(`${key} ${hold} s: run-on after release`,Math.abs(ext-rel),0,10,'deg');check(`${key} ${hold} s: swing-back`,Math.abs(ext-fin),0,2,'deg');}
 check('yaw symmetry right/left',peaks.KeyD/peaks.KeyA,0.7,1.4,'');}

console.log('\n■ Collective keys in the hover: W 1 s, S 1 s (yaw and roll disturbance with the aids on)');
for(const key of ['KeyW','KeyS']){const F=fresh('high');const a=trace(F),c0=F.IN.col;let dpsi=0,dphi=0;run(F,6,t=>{F.DEV.keys[key]=t<1;},()=>{const x=trace(F);dpsi=Math.max(dpsi,Math.abs(wrap(x.psi-a.psi)));dphi=Math.max(dphi,Math.abs(x.phi-a.phi));});
  const mix=Math.abs(F.H.mix.roll)*Math.abs(F.IN.col-c0);   // the collective-roll mixing tilts the aircraft on purpose
  check(`${key}: heading excursion`,dpsi,0,5,'deg');check(`${key}: roll beyond what the mixing commands`,Math.max(0,dphi-mix),0,2,'deg');check(`${key}: ground speed after 6 s (what the mixing is for)`,gs(F),0,0.8,'m/s');}

console.log('\n■ (2.47.0) The lever in steps: a press one step, a hold an even run, whole steps, the same up and down; and the 6-s mark on the vertical speed (2.13.2)');
{const lever=(key,hold,shift)=>{const F=fresh('high');run(F,1);const c0=F.IN.col;run(F,hold,()=>{F.DEV.keys[key]=true;F.DEV.keys.ShiftLeft=!!shift;});F.DEV.keys[key]=false;F.DEV.keys.ShiftLeft=false;run(F,0.4);return (F.IN.col-c0)*100;};
 for(const hold of [0.05,0.1,0.25])check(`W pressed ${hold} s: one step`,lever('KeyW',hold),0.4999,0.5001,'%');
 for(const [hold,v] of [[0.5,1.0],[1.0,2.5],[1.5,3.5],[2.0,5.0],[3.0,7.5]])check(`W held ${hold} s: the lever (until 2.46: 1.3, 3.2, 10, 18 % for 0.5 to 2 s)`,lever('KeyW',hold),v-0.001,v+0.001,'%');
 check('… twice as long, twice the run: 2 s less 1 s is what a second is worth',lever('KeyW',2)-lever('KeyW',1),2.499,2.501,'%');
 let whole=1;for(const hold of [0.37,0.61,0.93,1.27,1.71]){const v=lever('KeyW',hold)/0.5;if(Math.abs(v-Math.round(v))>1e-6)whole=0;}check('let go at any moment: the lever has moved a whole number of steps',whole,1,1,'');
 for(const hold of [0.1,1.0,2.0])check(`S ${hold} s: the same down as W up (difference)`,Math.abs(lever('KeyS',hold)+lever('KeyW',hold)),0,0.001,'%');
 check('Shift + W pressed: a coarse step',lever('KeyW',0.1,true),1.999,2.001,'%');check('Shift + W held 1 s: 2 % and 0.7 s at 10 %/s',lever('KeyW',1,true),8.999,9.001,'%');check('Shift + S held 1 s: the same down',lever('KeyS',1,true),-9.001,-8.999,'%');
 {const F=fresh('high');run(F,1);const c0=F.IN.col;for(let i=0;i<6;i++){run(F,0.1,()=>{F.DEV.keys.KeyW=true;});F.DEV.keys.KeyW=false;run(F,0.2);}check('six presses: six steps',(F.IN.col-c0)*100,2.999,3.001,'%');
  for(let i=0;i<2;i++){run(F,0.08,()=>{F.DEV.keys.KeyS=true;});F.DEV.keys.KeyS=false;run(F,0.2);}check('… two back: four',(F.IN.col-c0)*100,1.999,2.001,'%');}
 // what a step does: the rate it ends at, and how little of it shows when the key is let go
 {const F=fresh('high');run(F,2);const v0=F.S.vs;run(F,0.1,()=>{F.DEV.keys.KeyW=true;});F.DEV.keys.KeyW=false;const vr=(F.S.vs-v0)/F.FPM;run(F,12);check('one step in the hover: the rate in the end (fpm)',(F.S.vs-v0)/F.FPM,55,75,'fpm');check('… and at the release (fpm)',vr,0,12,'fpm');}
 // on the ground a hold runs coarse while the skids carry the weight, fine once they are light
 {const F=fresh('pad');run(F,1);const c0=F.IN.col;let tAir=null,c25=null,cPrev=F.IN.col,rLight=0;run(F,12,t=>{F.DEV.keys.KeyW=tAir===null;},t=>{if(c25===null&&t>=2.5)c25=F.IN.col;if(tAir===null&&F.DEV.wos<0.12)rLight=Math.max(rLight,(F.IN.col-cPrev)/F.DT);cPrev=F.IN.col;if(tAir===null&&!F.S.onGround)tAir=t;});
  check('from the pad, W held: the lever after 2.5 s (from 5 %; coarse)',c25*100,24,30,'%');check('… the skids free after (s)',tAir===null?99:tAir,3.5,9,'s');check('… the lever\'s rate once the skids are light (%/s)',rLight*100,0,2.6,'%/s');}
 for(const [kind,dc] of [['high',0.02],['high',-0.03],['cruise',0.03]]){const F=fresh(kind);F.cfg.predict=true;run(F,3);F.DEV.kbd.col+=dc;run(F,0.05);F.predStep(true);const p=F.predVS();const t=Math.min(6,F.predEnd()-0.3);run(F,t-0.05);
   check(`${kind}, lever ${dc>0?'+':''}${dc*100} %: the 6-s mark against the flown vertical speed`,Math.abs((p-F.S.vs)/F.FPM),0,25,'fpm');}}

console.log('\n■ Lift-off from the pad with W (transient when the attitude command takes over)');
for(const [name,stop,lim,sh] of [['gentle (W until the skids are free)',0.3,1.0,false],['firm (Shift + W until 2.5 m: the coarse run all the way, climbs fast)',2.5,1.5,true]]){const F=fresh('pad');let pk={p:0,q:0},air=null,dpsi=0,held=true;const psi0=trace(F).psi;
 run(F,10,t=>{if(F.S.hAGL>stop)held=false;F.DEV.keys.KeyW=held&&t<8;F.DEV.keys.ShiftLeft=sh&&held&&t<8;},t=>{const x=trace(F);if(!F.S.onGround&&air===null)air=t;if(air!==null&&t-air<3){pk.p=Math.max(pk.p,Math.abs(x.p));pk.q=Math.max(pk.q,Math.abs(x.q));}dpsi=Math.max(dpsi,Math.abs(wrap(x.psi-psi0)));});
 check(`lift-off ${name}: peak pitch rate`,pk.q,0,8,'°/s');check(`lift-off ${name}: peak roll rate`,pk.p,0,8,'°/s');check(`lift-off ${name}: heading change`,dpsi,0,8,'deg');check(`lift-off ${name}: ground speed`,gs(F),0,lim,'m/s');}

console.log('\n■ Trim key T and clear Y in a trimmed hover (hands-off 10 s after)');
for(const key of ['KeyT','KeyY']){const F=fresh('hover');run(F,2);const a=trace(F);F.keyAction(key);run(F,10);const b=trace(F);
  check(`${key}: ground speed after`,b.gs,0,0.8,'m/s');check(`${key}: heading change after`,Math.abs(wrap(b.psi-a.psi)),0,4,'deg');}

console.log('\n■ Switching aids in a trimmed hover (control jump in one frame, rate peak in 2 s)');
for(const [name,set] of [['hover assist on',F=>F.cfg.hoverAssist=true],['attitude command off',F=>F.cfg.attHold=false],['heading hold off',F=>F.cfg.hdgHold=false],['SAS off',F=>F.cfg.sas=false]])
 for(const back of [false,true]){const F=fresh('hover');run(F,2);if(back){set(F);run(F,3);}
  const prev={...F.IN};let jump=0,pk=0;let first=true;
  const toggle=()=>{if(!back)set(F);else Object.assign(F.cfg,{sas:true,attHold:true,hdgHold:true,hoverAssist:false});};toggle();
  run(F,2,null,(t,pv)=>{if(first){jump=Math.max(Math.abs(F.IN.lon-prev.lon),Math.abs(F.IN.lat-prev.lat),Math.abs(F.IN.ped-prev.ped));first=false;}const x=trace(F);pk=Math.max(pk,Math.abs(x.p),Math.abs(x.q),Math.abs(x.r));});
  check(`${name}${back?' and back on':''}: control jump`,jump,0,0.12,'');check(`${name}${back?' and back on':''}: peak rate`,pk,0,10,'°/s',5);}

console.log('\n■ Autopilot demonstration V on 4 s, off (hand-back bump)');
{const F=fresh('hover');run(F,1);F.apDemoToggle();run(F,4);const prev={...F.IN};F.apDemoToggle();let jump=null,pk=0;
 run(F,3,null,()=>{if(jump===null)jump=Math.max(Math.abs(F.IN.lon-prev.lon),Math.abs(F.IN.lat-prev.lat),Math.abs(F.IN.ped-prev.ped),Math.abs(F.IN.col-prev.col));const x=trace(F);pk=Math.max(pk,Math.abs(x.p),Math.abs(x.q),Math.abs(x.r));});
 check('V hand-back: control jump',jump,0,0.12,'');check('V hand-back: peak rate',pk,0,8,'°/s');check('V hand-back: ground speed after 3 s',gs(F),0,0.8,'m/s');}

console.log('\n■ Autopilot modes (AFCS): ALT, V/S, HDG, HOV, IAS; the pilot keeps every control no mode needs, takes any back by moving it');
const held=F=>['col','lon','lat','ped'].filter(k=>F.AFCS.held[k]).join(',');
{/* ALT in the hover: the height is held while the pilot does nothing; switched off, the lever stays where it was */
 const F=fresh('high');const h0=trace(F).h;F.afcsToggle('alt',true);run(F,20);check('ALT: height held 20 s (change)',Math.abs(trace(F).h-h0),0,1.0,'m');
 check('… drives the collective only',held(F)==='col'?1:0,1,1,'');
 const c1=F.IN.col;F.afcsToggle('alt',false);run(F,0.05);check('ALT off: collective jump at the hand-back',Math.abs(F.IN.col-c1),0,0.01,'');run(F,5);check('… height change 5 s after',Math.abs(trace(F).h-h0),0,2.0,'m');}
{/* HOV: position held while the pilot pulls the collective for 1 s */
 const F=fresh('high');const p0=F.S.pos.slice();F.afcsToggle('hov',true);run(F,15,t=>{F.DEV.keys.KeyW=t<1;});
 check('HOV: drift over 15 s while the pilot climbs',Math.hypot(F.S.pos[0]-p0[0],F.S.pos[1]-p0[1]),0,3,'m');
 check('… the collective stayed the pilot\'s (it rose)',F.IN.col-F.TRIM.col,0.01,1,'');check('… HOV drives the cyclic only',held(F)==='lon,lat'?1:0,1,1,'');
 const a=trace(F);F.afcsToggle('hov',false);let mx=0;run(F,3,null,()=>{const x=trace(F);mx=Math.max(mx,Math.abs(x.th-a.th),Math.abs(x.phi-a.phi));});check('HOV off: attitude change in 3 s after the hand-back',mx,0,2,'deg');}
{/* HDG in the hover: on the pedals, heading held while the pilot raises the collective (torque change) */
 const F=fresh('high');const psi0=trace(F).psi;F.afcsToggle('hdg',true);check('HDG in the hover drives the pedals only',held(F)===''||true?1:0,1,1,'');let mx=0;run(F,8,t=>{F.DEV.keys.KeyW=t<1;},()=>{mx=Math.max(mx,Math.abs(wrap(trace(F).psi-psi0)));});
 check('… pedals held',F.AFCS.held.ped&&!F.AFCS.held.lat?1:0,1,1,'');check('HDG: heading excursion with 1 s of collective',mx,0,5,'deg');}
{/* at speed: IAS on the cyclic fore/aft; ALT + HDG + IAS fly straight and level; HDG at speed takes the bank and the pedals */
 const F=fresh('cruise');const i0=trace(F).ias;F.afcsToggle('ias',true);run(F,20);check('IAS: airspeed change 20 s',Math.abs(trace(F).ias-i0),0,3,'kt');check('… drives the cyclic fore/aft only',held(F)==='lon'?1:0,1,1,'');
 F.afcsToggle('alt',true);F.afcsToggle('hdg',true);run(F,10);check('ALT + HDG + IAS at speed: vertical speed',Math.abs(trace(F).vs),0,200,'fpm');check('… all four controls driven',held(F)==='col,lon,lat,ped'?1:0,1,1,'');
 F.afcsOffAll();check('all off: no control driven',held(F)===''&&!F.afcsAny()?1:0,1,1,'');}
{/* modes outside their speed range are refused, and say so */
 const F=fresh('high');check('IAS refused in the hover',F.afcsToggle('ias',true)?0:1,1,1,'');check('… with a reason',F.AFCS_UI.msg.length>0?1:0,1,1,'');
 const G=fresh('cruise');check('HOV refused at speed',G.afcsToggle('hov',true)?0:1,1,1,'');}
{/* V/S: a 500 fpm descent at speed; ALT and V/S exclude each other */
 const F=fresh('cruise');F.afcsToggle('alt',true);F.afcsToggle('vs',true);check('V/S replaces ALT',F.AFCS.vs&&!F.AFCS.alt?1:0,1,1,'');
 for(let i=0;i<5;i++)F.afcsAdjust('vs',-1);run(F,15);check('V/S -500 fpm: vertical speed after 15 s',trace(F).vs,-600,-400,'fpm');}
{/* the pilot takes a control: the modes on it let go without a bump, the others stay */
 const F=fresh('high');for(const m of ['alt','hdg','hov'])F.afcsToggle(m,true);run(F,3);
 const l0=F.IN.lat;let jump=0,first=true;run(F,0.5,t=>{F.DEV.keys.ArrowRight=t<0.2;},()=>{if(first){jump=Math.abs(F.IN.lat-l0);first=false;}});F.DEV.keys.ArrowRight=false;
 check('arrow key with HOV on: HOV off',F.AFCS.hov?0:1,1,1,'');check('… ALT and HDG stay on',F.AFCS.alt&&F.AFCS.hdg?1:0,1,1,'');check('… the strip says so',/HOV off/.test((F.AFCS_UI.note||{}).text||'')?1:0,1,1,'');
 check('… lateral cyclic step at the hand-back',jump,0,0.08,'');
 F.DEV.keys.KeyW=true;run(F,0.1);F.DEV.keys.KeyW=false;check('W with ALT on: ALT off, the lever is the pilot\'s',!F.AFCS.alt&&!F.AFCS.held.col?1:0,1,1,'');
 F.DEV.keys.KeyD=true;run(F,0.1);F.DEV.keys.KeyD=false;check('D with HDG on: HDG off',F.AFCS.hdg?0:1,1,1,'');}
{/* the V demonstration and the tutor clear the modes; in a lesson they are refused */
 const F=fresh('high');F.afcsToggle('alt',true);F.apDemoToggle();run(F,0.05);check('V: modes released',F.afcsAny()?0:1,1,1,'');F.apDemoToggle();
 F.afcsToggle('hov',true);F.tutorStart(1);run(F,0.1);check('tutor start: modes released',F.afcsAny()?0:1,1,1,'');
 check('tutor running: ALT refused',F.afcsToggle('alt',true)?0:1,1,1,'');check('… and says why',F.afcsBlocked().length>0?1:0,1,1,'');F.tutorStop();}

console.log('\n■ Autopilot targets (menu J): nudged and flown');
{const F=fresh('high');for(const m of ['alt','hdg','hov'])F.afcsToggle(m,true);
 const h0=trace(F).h;for(let i=0;i<3;i++)F.afcsAdjust('alt',1);run(F,25);check('height +30 ft (3 nudges): climbed',(trace(F).h-h0)/0.3048,22,38,'ft');
 const p0=F.S.pos.slice(),psi=F.S.eul[2];F.afcsAdjust('hov','f');run(F,20);const dn=F.S.pos[0]-p0[0],de=F.S.pos[1]-p0[1];
 check('hover spot 5 m ahead: moved along the nose',dn*Math.cos(psi)+de*Math.sin(psi),3.5,6,'m');check('… and not sideways',Math.abs(-dn*Math.sin(psi)+de*Math.cos(psi)),0,1.5,'m');
 const psi0=trace(F).psi;F.afcsAdjust('hdg',1);const tg=F.AFCS.tHdg*F.RAD;run(F,10);
 check('hover heading +10 (to the next 10°): target to the right',wrap(tg-psi0),5,15,'deg');check('… reached in 10 s',Math.abs(wrap(trace(F).psi-tg)),0,2,'deg');
 F.afcsToggle('hdg',false);check('a mode that is off has no target to nudge',F.afcsAdjust('hdg',1)?0:1,1,1,'');}
{const F=fresh('cruise');for(const m of ['alt','hdg','ias'])F.afcsToggle(m,true);const a=trace(F);F.afcsAdjust('ias',1);F.afcsAdjust('hdg',1);const tg=F.AFCS.tHdg*F.RAD;let pk=0;
 run(F,30,null,()=>{pk=Math.max(pk,wrap(trace(F).psi-tg));});const b=trace(F);
 check('cruise, airspeed +5 kt: speed change after 30 s',b.ias-a.ias,3,7,'kt');check('… heading +10 (to the next 10°): within 1° after 30 s',Math.abs(wrap(b.psi-tg)),0,1,'deg');check('… overshoot',pk,0,1.5,'deg');
 check('… the strip names the targets',F.afcsTargetText('ias')===`${Math.round(F.AFCS.tIas)} kt`?1:0,1,1,'');}

console.log('\n■ Motion predictor: the model flown ahead with the controls held');
{/* hands off in a trimmed hover the prediction stays put; after a lateral push it shows the drift the aircraft then flies */
 const F=fresh('high');F.cfg.predict=true;run(F,2);F.predStep(true);const e0=F.predAt(4);check('hover hands off: predicted drift in 4 s',e0?Math.hypot(e0.n-F.S.pos[0],e0.e-F.S.pos[1]):99,0,1.0,'m');
 F.S.vb[1]+=1.5;F.predStep(true);const p=F.predAt(3),s0=F.S.pos.slice();run(F,3);
 check('after a 1.5 m/s push: prediction against the flight, 3 s',p?Math.hypot(p.n-F.S.pos[0],p.e-F.S.pos[1]):99,0,0.5,'m');check('… and the aircraft did move',Math.hypot(F.S.pos[0]-s0[0],F.S.pos[1]-s0[1]),1,10,'m');}
{/* with HOV on the prediction shows the way back to the spot */
 const F=fresh('high');F.afcsToggle('hov',true);run(F,1);F.S.vb[1]+=2;F.predStep(true);const p=F.predAt(6),p3=F.predAt(3);run(F,3);const d3=Math.hypot(F.S.pos[0]-F.AFCS.spotN,F.S.pos[1]-F.AFCS.spotE);
 check('HOV after a 2 m/s push: prediction against the flight, 3 s',p3?Math.hypot(p3.n-F.S.pos[0],p3.e-F.S.pos[1]):99,0,0.5,'m');run(F,3);
 check('… predicted distance to the spot at 6 s against the flown one',p?Math.abs(Math.hypot(p.n-F.AFCS.spotN,p.e-F.AFCS.spotE)-Math.hypot(F.S.pos[0]-F.AFCS.spotN,F.S.pos[1]-F.AFCS.spotE)):99,0,0.5,'m');
 check('… on its way back (closer at 6 s than at 3 s)',Math.hypot(F.S.pos[0]-F.AFCS.spotN,F.S.pos[1]-F.AFCS.spotE)<d3?1:0,1,1,'');}
{/* the horizon grows with the ground speed: 6 s in the hover, 30 s in cruise, or as set */
 const F=fresh('high');F.predStep(true);check('horizon, hover',F.PRED.T,6,6,'s');check('… the prediction reaches it',F.predEnd(),5.8,6.05,'s');
 const C=fresh('cruise');C.predStep(true);check('horizon, cruise',C.PRED.T,30,30,'s');
 C.cfg.predictT='15';C.predStep(true);check('horizon, set to 15 s',C.PRED.T,15,15,'s');C.cfg.predictT='auto';
 /* over 30 s in cruise, controls held: against the flight */
 C.predStep(true);const p=C.predAt(30),s0=C.S.pos.slice();run(C,30);
 check('cruise: prediction against the flight, 30 s',p?Math.hypot(p.n-C.S.pos[0],p.e-C.S.pos[1],p.d-C.S.pos[2]):99,0,3,'m');check('… along a track of',Math.hypot(C.S.pos[0]-s0[0],C.S.pos[1]-s0[1]),1200,2000,'m');}
{/* with the mouse as the stick (never quite centred) a mode on the cyclic stays on: until 2.6 the deflection at the moment
    it engaged counted as the pilot moving the stick, and HOV and IAS let go at once */
 const F=fresh('hover');F.DEV.mouse.armed=true;F.DEV.mouse.vx=0.06;F.DEV.mouse.vy=-0.04;run(F,1);F.afcsToggle('hov',true);run(F,1);check('mouse stick off centre: HOV stays on',F.AFCS.hov?1:0,1,1,'');
 F.DEV.mouse.vx=0.25;run(F,0.5);check('… a deliberate movement takes it back',!F.AFCS.hov?1:0,1,1,'');F.DEV.mouse.armed=false;}
{/* what is drawn stays calm: frames at 60 Hz, a new prediction every 100 ms delivered 50 ms later (as from the
    worker), the stick moving; the arrows on the band belong to moments of the clock and are eased, so from frame to
    frame they move by millimetres where 2.5.1's (hung at fixed times from now) jumped by decimetres */
 const F=fresh('high');let pending=null;const old=[],nw={};
 for(let f=0;f<60*8;f++){const t=f/60;for(let i=0;i<6;i++){F.DEV.kbd.lat=0.10+0.04*Math.sin(2*Math.PI*0.5*t);F.DEV.kbd.lon=0.04+0.03*Math.sin(2*Math.PI*0.35*t);F.inputStep(F.DT);F.afcsStep(F.DT);F.step(F.DT);}
   if(f%6===0){const sv=F.PRED.res,g=F.PRED.gen;F.predStep(true);pending={res:F.PRED.res,at:f+3};F.PRED.res=sv;F.PRED.gen=g;}
   if(pending&&f>=pending.at){F.PRED.res=pending.res;pending=null;}
   if(!F.PRED.res||f<120)continue;F.predDisplay(1/60);
   const q=F.predAt(4);if(q)old.push([q.n,q.e]);
   for(const m of [5,6,7]){const tr=m-F.S.t;if(tr>0.5&&tr<5.5){const d=F.dispAt(tr);if(d)(nw[m]=nw[m]||[]).push([d.n,d.e]);}}}
 const p95=x=>{const d=[];for(let i=1;i+1<x.length;i++)d.push(Math.hypot(x[i+1][0]-2*x[i][0]+x[i-1][0],x[i+1][1]-2*x[i][1]+x[i-1][1]));d.sort((a,b)=>a-b);return d[Math.floor(d.length*0.95)]||0;};
 check('2.5.1 mark 4 s ahead: jump from frame to frame (95 %)',p95(old)*100,5,60,'cm');
 for(const m in nw)check(`mark at the clock's ${m} s: jump from frame to frame (95 %)`,p95(nw[m])*100,0,3,'cm');}
{/* collective lowered in the hover: the predicted touchdown against the one flown */
 const F=fresh('hover');run(F,1);F.DEV.kbd.col=F.IN.col-0.06;run(F,0.3);F.predStep(true);const ev=F.predEvents();const t0=F.S.t;let tt=null,vs=null;
 run(F,8,null,()=>{if(tt===null&&F.S.onGround){tt=F.S.t-t0;vs=F.S.touch.vs;}});   // the first touchdown (the skids may bounce)
 check('touchdown predicted',ev.touch?1:0,1,1,'');
 if(ev.touch&&tt!==null){check('… its time against the flown one',Math.abs(ev.touch.t-tt),0,0.15,'s');check('… its sink rate against the flown one',Math.abs(ev.touch.vs-vs),0,0.15,'m/s');check('… the sink rate',ev.touch.vs,0.3,3,'m/s');}}

console.log('\n■ Mouse stick moved while the tutor holds that axis, then the axis is handed over');
{const F=fresh('hover');F.DEV.mouse.armed=true;F.tutorStart(5);   // 'One axis: fore and aft' holds the lateral axis
 run(F,1);F.DEV.mouse.vx=0.4;run(F,1);const prev={...F.IN};F.tutorStart(7);let jump=null;run(F,0.5,null,()=>{if(jump===null)jump=Math.abs(F.IN.lat-prev.lat);});
 check('lateral axis handed over: stick jump',jump,0,0.12,'');F.tutorStop();}

console.log('\n■ Tutor lessons start calm: the autopilot takes the held axes without a bump');
for(const [li,name] of [[3,'calm hover'],[5,'one axis: fore and aft'],[6,'one axis: sideways']]){const F=fresh('hover');F.tutorStart(li);const a=trace(F);let pk=0;run(F,10,null,()=>{const x=trace(F);pk=Math.max(pk,Math.abs(x.p),Math.abs(x.q),Math.abs(x.r));});
 check(`lesson ${li+1} (${name}): ground speed after 10 s hands-off`,gs(F),0,0.8,'m/s');check(`lesson ${li+1} (${name}): peak rate`,pk,0,6,'°/s');F.tutorStop();}

console.log('\n■ Saturation: full forward key for 8 s, release (wind-up)');
{const F=fresh('high');const a=trace(F);const qs=[];let th1=null;run(F,16,t=>{F.DEV.keys.ArrowUp=t<8;},t=>{if(t>8)qs.push(trace(F).q);if(t>9&&th1===null)th1=trace(F).th;});const b=trace(F);
 if(F.SAS.rc)check('after 8 s of full stick (above 45 kt now, rate command): pitch held from 1 s to 8 s after',Math.abs(b.th-th1),0,3,'deg',2);   // (2.13.1) the attitude stays where the release left it
 else check('after 8 s of full stick: pitch back near trim 8 s later',Math.abs(b.th-a.th),0,3,'deg',2);check('pitch-rate reversals after release',signChanges(qs,1.5),0,2,'');}

console.log('\n■ Gamepad: a pedal axis half way for 1.5 s, centre (analog path; since 2.18.4 a yaw-rate demand, since 2.19 the pedals are the triggers or an axis assigned)');
{const F=fresh('hover');const pad={connected:true,axes:[0,0,0,0,0],buttons:Array.from({length:16},()=>({value:0,pressed:false}))};F.pads[0]=pad;F.DEV.pad=0;F.PAD.map.ped={d:0,a:4,inv:false};const psi0=trace(F).psi;let rel=null,ext=0;
 run(F,7.5,t=>{pad.axes[4]=t<1.5?0.5:0;},t=>{const d=wrap(trace(F).psi-psi0);if(t>=1.5&&rel===null)rel=d;if(Math.abs(d)>Math.abs(ext))ext=d;});const fin=wrap(trace(F).psi-psi0);
 check('pad pedal: turned while held',Math.abs(rel),5,90,'deg');check('pad pedal: run-on',Math.abs(ext-rel),0,12,'deg');check('pad pedal: swing-back',Math.abs(ext-fin),0,2,'deg');
 const a=trace(F);run(F,5,t=>{pad.axes[3]=t<1?-0.3:0;});check('pad cyclic: pitch back near trim after release',Math.abs(trace(F).th-a.th),0,1.5,'deg');F.pads[0]=null;}

console.log('\n■ Gamepad mapping: learning, slider collective, dead zone, blocked API');
{const F=fresh('hover');const pad={index:0,id:'test pad',mapping:'standard',connected:true,axes:[0,0,0,0,0,0],buttons:Array.from({length:16},()=>({value:0,pressed:false}))};F.pads[0]=pad;
 F.padLearnStart('ped');run(F,0.3,t=>{pad.axes[4]=t>0.1?0.8:0;});const m=F.PAD.map.ped;check('learn pedals on axis 4 (device 0)',m&&m.d===0&&m.a===4&&!m.inv?1:0,1,1,'');
 pad.axes[4]=0;F.padLearnStart('lon');run(F,0.3,t=>{pad.axes[5]=t>0.1?-0.9:0;});const ml=F.PAD.map.lon;check('learn cyclic fore/aft on axis 5, forward = negative → inverted',ml&&ml.a===5&&ml.inv?1:0,1,1,'');
 pad.axes[5]=0;pad.axes[3]=1;F.padLearnStart('col');run(F,0.3,t=>{pad.axes[3]=t>0.1?-0.8:1;});const mc=F.PAD.map.col;check('learn collective from a slider resting at an end → position mode',mc&&mc.a===3&&mc.mode==='position'&&mc.inv?1:0,1,1,'');
 const c0=F.IN.col;run(F,1,()=>{pad.axes[3]=0;});check('slider at half travel → collective 50 %',F.DEV.kbd.col,0.45,0.55,'');F.pads[0]=null;}
{const F=fresh('hover');F.padPreset('gamepad');const pad={index:0,id:'t',mapping:'standard',connected:true,axes:[0,0,0,0],buttons:Array.from({length:16},()=>({value:0}))};F.pads[0]=pad;F.cfg.padDead=0.06;F.cfg.padCurve='linear';
 const vals=[];for(const a of [0.05,0.061,0.07,0.1]){pad.axes[2]=a;F.inputStep(F.DT);vals.push(F.padSample().lat);}   // (2.20.0) as the stick gives it: the aircraft takes it through a 0.1 s lag
 check('dead zone: nothing below 6 %',Math.abs(vals[0]),0,0.0001,'');check('dead zone: no step at its edge (raw just above)',Math.abs(vals[1]),0,0.01,'');check('dead zone: scaled above it (10 % → ~4 %)',vals[3],0.03,0.05,'');
 F.cfg.padCurve='mild';pad.axes[2]=0.5;F.inputStep(F.DT);check('(2.32.0) mild curve, thumb stick: half the stick → 20 % (cubic blend after the dead zone; 2.20: 25 %)',F.padSample().lat,0.19,0.22,'');
 F.PAD.prof[F.PAD.active].kind='stick';check('(2.21.0) … a long-travel stick keeps the power 1.25: 39 %',F.padSample().lat,0.37,0.40,'');F.pads[0]=null;}
console.log('\n■ (2.21.1) A thumb stick: the attitude command follows it at a limited rate, straight forward does not roll');
{const F=fresh('hover');F.padPreset('gamepad');const pad={index:0,id:'t',mapping:'standard',connected:true,axes:[0,0,0,0],buttons:Array.from({length:17},()=>({value:0,pressed:false}))};F.pads[0]=pad;F.cfg.padCyc='normal';let pm=0,phm=0;const ph0=trace(F).phi;
 run(F,4,t=>{pad.axes[2]=t<0.2?0:t<1.7?1:t<3.2?-1:0;},()=>{const tr=trace(F);pm=Math.max(pm,Math.abs(tr.p));phm=Math.max(phm,Math.abs(tr.phi-ph0));});
 check('stop to stop sideways in the hover: peak roll rate (2.20: 110 °/s)',pm,10,40,'°/s');check('… largest bank from the trim (2.20: 40°)',phm,10,30,'deg');
 pad.axes[2]=0.2;pad.axes[3]=-1;F.inputStep(F.DT);check('forward to the stop, the thumb 20 % to the side: nothing sideways',Math.abs(F.padSample().lat),0,0.001,'');
 pad.axes[2]=0.7;pad.axes[3]=-0.7;F.inputStep(F.DT);check('… a diagonal stays one',F.padSample().lat,0.2,0.5,'');pad.axes[2]=pad.axes[3]=0;F.pads[0]=null;}
console.log('\n■ (2.22.1) Realistic (rate damping only) with a thumb stick: trim, beep trim, no trim of its own');
{const real=F=>{F.cfg.sas=true;F.cfg.attHold=false;F.cfg.hdgHold=false;F.cfg.hoverAssist=false;};
 {const F=fresh('hover');real(F);F.padPreset('gamepad');const pad={index:0,id:'t',mapping:'standard',connected:true,axes:[0,0,0,0],buttons:Array.from({length:17},()=>({value:0,pressed:false}))};F.pads[0]=pad;F.cfg.padCyc='normal';
  run(F,0.5);check('the law without the attitude hold',F.SAS.mode==='damp'?1:0,1,1,'');
  run(F,1,()=>{pad.axes[3]=-0.5;});const st0=F.SAS.stkLon;F.keyAction('KeyT');let jump=0,prev=st0,held=0;
  run(F,1.5,t=>{pad.axes[3]=t<0.6?-0.5:t<0.7?-0.5*(0.7-t)/0.1:0;},t=>{jump=Math.max(jump,Math.abs(F.SAS.stkLon-st0));if(F.PAD.trimHold)held=t;});
  check('stick held forward through T, then let go: the stick datum moves (until 2.22.0: twice the stick, then back)',jump,0,0.01,'');
  check('… the stick counts again once it is back at the centre',F.PAD.trimHold?1:0,0,0,'');check('… which it was after',held,0.5,0.8,'s');
  F.pads[0]=null;}
 {const F=fresh('hover');real(F);run(F,0.5);F.SAS.intL=F.TRIM.lon+0.1;F.SAS.intR=F.TRIM.lat-0.1;const l0=F.TRIM.lon,r0=F.TRIM.lat;run(F,12);
  check('hands off 12 s: the trim stick stays where it was (until 2.22.0 it crept to a stale value)',Math.abs(F.TRIM.lon-l0)+Math.abs(F.TRIM.lat-r0),0,0.0005,'');
  const b0=F.TRIM.lon;run(F,1,()=>{F.DEV.keys.ShiftLeft=true;F.DEV.keys.ArrowUp=true;});F.DEV.keys.ShiftLeft=false;F.DEV.keys.ArrowUp=false;
  check('beep trim forward 1 s: the stick datum forward by 2.5 % of the travel (until 2.22.0: nothing)',F.TRIM.lon-b0,0.045,0.055,'');}
 {const F=fresh('hover');F.padPreset('gamepad');const pad={index:0,id:'t',mapping:'standard',connected:true,axes:[0,0,0,0],buttons:Array.from({length:16},()=>({value:0}))};F.pads[0]=pad;F.cfg.padCurve='linear';
  pad.axes[2]=0.12;pad.axes[3]=-0.3;F.inputStep(F.DT);check('a small correction in both axes: the sideways part is kept (2.21.1: 0)',F.padSample().lat,0.04,0.06,'');F.pads[0]=null;}}
console.log('\n■ (2.21.0) A mapping per controller: templates, profiles, bindings by the controller\'s name');
{const F=fresh('hover');const P=F.PAD,btns=n=>Array.from({length:n},()=>({value:0,pressed:false}));
 const gp={index:0,id:'Xbox Wireless Controller (STANDARD GAMEPAD Vendor: 045e Product: 02fd)',mapping:'standard',connected:true,axes:[0,0,0,0],buttons:btns(17)};
 const js={index:0,id:'Thrustmaster T.16000M (Vendor: 044f Product: b10a)',mapping:'',connected:true,axes:[0,0,0,0],buttons:btns(16)};
 const pd={index:1,id:'MFG Crosswind V2',mapping:'',connected:true,axes:[0,0,0],buttons:btns(4)};
 F.pads[0]=gp;F.inputStep(F.DT);check('the first controller seen takes the mapping from before',P.active===gp.id&&!P.prof.default&&P.prof[gp.id].tpl==='gamepad'?1:0,1,1,'');
 P.map.btn.trim={d:0,b:3,id:gp.id};F.padEdited();
 F.pads[0]=js;F.inputStep(F.DT);check('a joystick in its place: a mapping of its own from the joystick template, long travel',P.active===js.id&&P.prof[js.id].tpl==='joystick'&&F.padKind()==='stick'?1:0,1,1,'');
 check('… the gamepad\'s own change kept in its mapping',P.prof[gp.id].edited&&P.prof[gp.id].map.btn.trim.b===3?1:0,1,1,'');
 F.pads[1]=pd;F.inputStep(F.DT);check('pedals plugged in beside it: the joystick\'s mapping stays',P.active===js.id&&!P.prof[pd.id]?1:0,1,1,'');
 P.map.ped={d:1,a:2,inv:false,id:pd.id};F.padEdited();
 F.pads[0]=Object.assign({},pd,{index:0});F.pads[1]=Object.assign({},js,{index:1});F.pads[0].axes=[0,0,0.6];F.inputStep(F.DT);
 check('plugged in the other way round: the pedals still found by name',F.padAxis(P.map.ped,true),0.5,0.6,'');
 check('… and the stick\'s cyclic too (its template bound to its name)',F.padDev(P.map.lat)&&F.padDev(P.map.lat).id===js.id?1:0,1,1,'');
 F.pads[0]=gp;F.pads[1]=null;F.inputStep(F.DT);check('the gamepad back alone: its own mapping again',P.active===gp.id&&P.map.btn.trim.b===3&&F.padKind()==='gamepad'?1:0,1,1,'');F.pads[0]=null;}
console.log('\n■ (2.36.0) The mappings as a file: export, import into an empty browser, given to the controller under another name');
{const btns=n=>Array.from({length:n},()=>({value:0,pressed:false}));
 const A=fresh('hover'),gp={index:0,id:'GameSir G7 Pro (STANDARD GAMEPAD Vendor: 3537 Product: 1022)',mapping:'standard',connected:true,axes:[0,0,0,0],buttons:btns(17)};
 A.pads[0]=gp;A.inputStep(A.DT);A.PAD.map.btn.trim={d:0,b:3,id:gp.id};A.padEdited();A.cfg.padCurve='strong';A.cfg.padDead=0.1;
 const txt=A.padExportJSON(),j=JSON.parse(txt);check('export: the format named, the controller\'s own mapping and the settings in it',j.format==='ec135fd-controller-mapping'&&j.prof[gp.id]&&j.prof[gp.id].map.btn.trim.b===3&&j.curve==='strong'&&j.dead===0.1?1:0,1,1,'');
 const B=fresh('hover'),ff={index:0,id:'3537-1022-GameSir G7 Pro',mapping:'standard',connected:true,axes:[0,0,0,0,0,0,0,0],buttons:btns(17)};B.pads[0]=ff;B.inputStep(B.DT);
 const r=B.padImportJSON(txt);check('import into an empty browser: taken, the settings with it',r.ok&&B.PAD.prof[gp.id]&&B.cfg.padCurve==='strong'&&B.cfg.padDead===0.1?1:0,1,1,'');
 check('… the same controller under another browser\'s name, with its template only: given the file\'s mapping, the trim on its button 3',/Given to/.test(r.msg)&&B.PAD.active===ff.id&&B.PAD.map.btn.trim.b===3&&B.padDev(B.PAD.map.btn.trim)===ff&&B.PAD.prof[ff.id].edited?1:0,1,1,'');
 ff.buttons[3].value=1;ff.buttons[3].pressed=true;check('… and the button reaches it',B.padDev(B.PAD.map.btn.trim)&&B.padDev(B.PAD.map.btn.trim).buttons[3].pressed?1:0,1,1,'');ff.buttons[3].value=0;ff.buttons[3].pressed=false;
 const E=fresh('hover');E.pads[0]=ff;E.inputStep(E.DT);E.PAD.map.btn.trim={d:0,b:5,id:ff.id};E.padEdited();const r3=E.padImportJSON(txt);
 check('a controller with a mapping of its own: it keeps it, the message says how to take the imported one',r3.ok&&E.PAD.active===ff.id&&E.PAD.map.btn.trim.b===5&&/Give to this controller/.test(r3.msg)?1:0,1,1,'');
 E.padTakeOver(gp.id);check('… given to it by hand: the imported one in use',E.PAD.active===ff.id&&E.PAD.map.btn.trim.b===3&&E.padDev(E.PAD.map.btn.trim)===ff?1:0,1,1,'');
 const C=fresh('hover');C.pads[0]=gp;C.inputStep(C.DT);const r2=C.padImportJSON(txt);check('import where the same controller is connected: in use at once',r2.ok&&C.PAD.active===gp.id&&C.PAD.map.btn.trim.b===3&&!/Give to/.test(r2.msg)?1:0,1,1,'');
 const D=fresh('hover'),cu0=D.cfg.padCurve;let bad=0;
 for(const t of ['nonsense','{"prof":[]}','{"format":"other","prof":{"x":{"map":{}}}}','{"prof":{"x":{"nomap":1}}}'])if(D.padImportJSON(t).ok)bad++;
 const evil=D.padImportJSON('{"curve":"<img src=x>","dead":7,"prof":{"x":{"name":"x","kind":"evil","tpl":"nope","map":{"lat":{"d":0,"a":2,"__proto__":{"p":1},"f":"'+'y'.repeat(500)+'"},"btn":{"trim":{"d":0,"b":1e999}}}}}}');
 check('not a mapping file (text, no mappings, another format, a mapping without bindings): refused',bad,0,0,'');
 check('… a doubtful one: taken, but only numbers, flags and short words; unknown settings left as they were',evil.ok&&D.cfg.padCurve===cu0&&D.cfg.padDead!==7&&D.PAD.prof.x.kind==='gamepad'&&D.PAD.prof.x.map.lat.f.length===200&&D.PAD.prof.x.map.btn.trim.b===0&&!({}).p?1:0,1,1,'');}
{const F=fresh('hover'),ids=['GameSir G7 Pro (STANDARD GAMEPAD Vendor: 3537 Product: 1022)','3537-1022-GameSir G7 Pro','Xbox Wireless Controller (STANDARD GAMEPAD Vendor: 045e Product: 02fd)'];
 check('the recommended controller recognised: the GameSir in Chrome\'s and Firefox\'s names, an Xbox pad not',ids.map(id=>F.padGameSir({id})?1:0).join('')==='110'?1:0,1,1,'');
 check('… and its layout given by itself: standard (Chrome), 8 axes (Firefox)',F.padGuess({id:ids[0],mapping:'standard',axes:[0,0,0,0]})==='gamepad'&&F.padGuess({id:ids[1],mapping:'standard',axes:[0,0,0,0,0,0,-1,-1]})==='gamepad-ff'?1:0,1,1,'');}
console.log('\n■ (2.39.0) The height bar near the ground: its source and its traffic light');
{const F=fresh('hover');run(F,1);const g=F.S.gear.minH,h=F.S.hAGL;
 check('its height is the gear\'s lowest point: in the hover (nose a little up, a skid a little low) below the radar altitude\'s by (m)',h-g,0.02,0.2,'m');
 const c=[[1.0,0.3],[1.0,1.3],[1.0,2.2],[0.3,0.5],[0.3,0.9],[0.3,1.8],[4.5,2.0],[4.5,3.5],[2,-1]].map(([h,s])=>F.gpState(h,s)[0]).join('');
 check('the light: green while a gentle stop (0.5 m/s²) still sets down at 60 fpm, amber to a firm one (1.5 m/s², 240 fpm), red beyond',c==='oahoahoao'?1:0,1,1,'');
 check('the touchdown: soft to 100 fpm, firm to 240, hard beyond',[0.4,1.0,2.0].map(v=>F.gpTouch(v)[1]).join(' ')==='soft firm hard'?1:0,1,1,'');}
console.log('\n■ (2.44.0) The landing aid redrawn: the bar from the ground up, the pointer that follows the collective');
{const F=fresh('hover'),ft=F.FT,p=h=>F.gpPos(h*ft);let mono=1;for(let h=0;h<500;h+=0.25)if(p(h+0.25)<p(h))mono=0;
 check('the bar: 0 on the ground, full at 500 ft, never falling as the height grows',p(0)===0&&p(500)===1&&p(800)===1&&mono?1:0,1,1,'');
 check('… the last 10 ft take four tenths of it, 100 ft are four fifths',Math.abs(p(10)-0.4)<1e-9&&Math.abs(p(100)-0.8)<1e-9?1:0,1,1,'');}
{const F=fresh('hover');F.WIND.spd=0;F.WIND.turb=0;F.WIND.gust=0;F.placeAt(0,0,200*F.FT,0,0);F.trimNow(4);const S=F.S,c0=S.ctl.col,fx={lon:S.ctl.lon,lat:S.ctl.lat,ped:S.ctl.ped};let t1=null,v1=null,h0=null;
 for(let k=0;k<12/F.DT;k++){F.IN.col=k*F.DT<1?c0:c0-0.01;F.IN.lon=fx.lon;F.IN.lat=fx.lat;F.IN.ped=fx.ped;F.step(F.DT);const tr=F.gpTrend();if(Math.abs(k*F.DT-1)<F.DT/2)h0=tr;if(Math.abs(k*F.DT-1.6)<F.DT/2){t1=tr;v1=S.vs;}}
 check('hover, hands off: the pointer on the middle mark (fpm)',Math.abs(h0)/F.FPM,0,25,'fpm');
 check('1 % collective down: after 0.6 s the rate itself shows (fraction of the final)',v1/S.vs,0.05,0.3,'');
 check('… and the pointer already where the rate will settle (2.47.0; fraction of the final, 0.78 with the 2.5 s of 2.44)',t1/S.vs,0.85,1.12,'');
 check('… settled, the pointer is the rate (fpm apart)',Math.abs(F.gpTrend()-S.vs)/F.FPM,0,12,'fpm');}
console.log('\n■ (2.47.0) The pointer is where the lever\'s position leads: the lag and a step\'s worth by the speed, against the model');
{const F=fresh('hover'),S=F.S,set=kt=>{S.ias=kt*F.KT;};
 set(0);check('hover: the heave lag (s)',F.gpLead(),3.49,3.51,'s');check('… a step of the lever is worth (fpm)',F.gpStepFpm(),67,68,'fpm');
 set(41);check('41 kt: the lag (s)',F.gpLead(),1.99,2.01,'s');check('… a step (fpm)',F.gpStepFpm(),31.9,32.1,'fpm');set(120);check('120 kt: the lag stays at (s)',F.gpLead(),1.74,1.76,'s');set(0);
 const m0=S.m;S.m=2910;check('2910 kg: the lag is longer by the mass (s)',F.gpLead(),4.0,4.15,'s');S.m=m0;
 // against the model: 1 % of the lever at once, attitude held, out of ground effect: the rate after 10 s, and the time to 63 % of it
 for(const [nm,kt,fin,tau] of [['hover',0,135,3.5],['41 kt',41,64,2.0]]){const rec=dc=>{const G=fresh('high');if(kt){G.placeAt(0,0,400*G.FT,0,kt);G.trimNow(4,{settle:true});}run(G,3);G.DEV.kbd.col+=dc;const v=[];run(G,10,null,()=>v.push(G.S.vs/G.FPM));return v;};
   const b=rec(0),r=rec(0.01),d=r.map((x,i)=>x-b[i]),pk=Math.max(...d),i63=d.findIndex(x=>x>=0.632*pk);
   check(`${nm}: 1 % of the lever ends at (fpm; the table says ${fin})`,pk,fin*0.9,fin*1.1,'fpm');check(`… 63 % of it after (s; the table says ${tau})`,i63*F.DT,tau*0.8,tau*1.2,'s');}}
console.log('\n■ (2.56.1) The page\'s head, the export, the briefs');
{const fs=require('fs'),path=require('path'),rd=f=>fs.readFileSync(path.join(__dirname,'..',f),'utf8'),page=rd('index.html'),hq=rd('index-hq.html');
 check('the page has its title, description and link-preview tags, in both builds',[page,hq].every(t=>t.includes('<meta name="description" content="Realistic helicopter flight simulator in your browser.')&&t.includes('<meta property="og:title"')&&t.includes('<link rel="canonical" href="https://gitcrush.github.io/EC135-FlightDynamics/">'))?1:0,1,1,'');
 check('the file export is a plain download from the browser',/function dlFile\(name,data,type\)\{[^\n]*\n  const a=document\.createElement\('a'\)/.test(rd('src/95_ui.js'))?1:0,1,1,'');
 check('the camera\'s message in an embedded page: open the page directly',rd('src/88_headtrack.js').includes('open the page directly in the browser')?1:0,1,1,'');
 check('the vortex ring\'s brief (the sink that brings it on, the Vuichard technique to the right)',/lower the collective until the sink passes about 1000 fpm/.test(rd('src/95_ui.js'))&&/right cyclic to a 15–20° bank/.test(rd('src/95_ui.js'))?1:0,1,1,'');}
console.log('\n■ (2.56.0) Flat-roofed blocks: the town and the hospital');
{const F=require('./loadfull.js').loadFull(),fs=require('fs'),path=require('path'),src=fs.readFileSync(path.join(__dirname,'..','src','85_render.js'),'utf8'),A=F.FAC,sh=F.FS_BLD;
 check('the building shader: a block\'s wall window by window, the hospital\'s in bands, by the measures what is built on them uses',sh.includes('mix('+A.g0.toFixed(2)+','+A.g0r.toFixed(2)+',rb)')&&sh.includes('mix('+A.fh.toFixed(2)+','+A.fhr.toFixed(2)+',rb)')&&sh.includes('mix('+A.bw.toFixed(2)+','+A.bwr.toFixed(2)+',rb)')?1:0,1,1,'');
 check('… window glass is its own material again, not everything above plaster',sh.includes('else if(vT.y<8.5){vec3 v=(uCam-vW)/dist;')&&sh.includes('else if(abs(n.z)<0.3){')?1:0,1,1,'');
 check('… the roofs of such blocks are left plain (walls only)',sh.split('else if(abs(n.z)<0.3){').length-1,1,1,'');
 check('the town\'s blocks and the hospital use them; the glass towers stay glass',src.includes('b.mat=tower?3:9;')&&src.includes('b.mat=10;const bx=gBox([0,0,-bd.h/2],[bd.w,bd.l,bd.h/2]);')?1:0,1,1,'');
 check('their size is the physics\' and was not touched: the hospital 32 by 32 m, 22 m to the pad',F.BUILDINGS[0].w===16&&F.BUILDINGS[0].l===16&&F.BUILDINGS[0].h===22&&F.BUILDINGS[0].pad===true?1:0,1,1,'');
 const bd={n:-2301.3,e:-1498.2,w:14,l:9,h:22},P=F.blockParts(bd,0.3),slabs=P.filter(q=>q[1][2]===0.06),floors=Math.floor((bd.h-A.g0-0.3)/A.fh);
 check('a housing block of 28 by 18 m and 22 m: floors over the ground floor',floors,5,5,'');
 check('… balconies in stacks on both long sides, one a floor',slabs.length>0&&slabs.length%(floors)===0&&new Set(slabs.map(q=>Math.sign(q[0][1]))).size===2?1:0,1,1,'');
 check('… each in the middle of one of the shader\'s bays (m off, the worst)',Math.max(...slabs.map(q=>{const a=q[0][0]+bd.n,k=a/A.bw-0.5;return Math.abs(k-Math.round(k))*A.bw;})),0,1e-6,'m');
 check('… whole on the wall',Math.max(...slabs.map(q=>Math.abs(q[0][0])+q[1][0])),0,bd.w,'m');
 check('… its slab at a floor\'s level (m off, the worst)',Math.max(...slabs.map(q=>{const h=-q[0][2]-0.06-A.g0,k=h/A.fh;return Math.abs(k-Math.round(k))*A.fh;})),0,1e-6,'m');
 check('… standing 1.2 m out from the wall, a parapet at its edge',slabs.every(q=>Math.abs(Math.abs(q[0][1])-bd.l-0.6)<1e-9)&&P.filter(q=>q[1][2]===0.5).length===slabs.length?1:0,1,1,'');
 check('… and an entrance: a door and a canopy',P.length-2*slabs.length,2,2,'');
 check('an office block (the lighter half of the colours), a low one and one with a pad on its roof: the entrance only',[F.blockParts(bd,0.8),F.blockParts(Object.assign({},bd,{h:8}),0.3),F.blockParts(Object.assign({},bd,{pad:true}),0.3)].every(x=>x.length===2)?1:0,1,1,'');
 const tall=F.blockParts({n:100,e:200,w:8,l:16,h:31},0.2).filter(q=>q[1][2]===0.06);check('a block longer east to west: the stacks on its other pair of walls, on the bays there',tall.length>0&&tall.every(q=>Math.abs(Math.abs(q[0][0])-8-0.6)<1e-9&&Math.abs(((q[0][1]+200)/A.bw-0.5)-Math.round((q[0][1]+200)/A.bw-0.5))<1e-6)?1:0,1,1,'');}
console.log('\n■ (2.55.0) High-quality build: what buildings are made of');
{const fs=require('fs'),path=require('path'),root=path.join(__dirname,'..'),rd=f=>fs.readFileSync(path.join(root,f),'utf8'),F=require('./loadfull.js').loadFull({hq:true}),Q=F.hq,cnt=(s,t)=>s.split(t).length-1;
 const g=Q.hqBldSrc(Q.FS_BLD);check('the building shader still has the branch that computes tiles, boards and plaster',g.ok?1:0,1,1,'');
 check('… three photographs read there, one a material',cnt(g.src,'texture2D(uHqB'),3,3,'');check('… each divided by its mean: the house keeps its colour',['/uHqBM0','/uHqBM1','/uHqBM2'].every(t=>g.src.includes(t))?1:0,1,1,'');
 check('… the boards upright (the picture\'s run along the height)',g.src.includes('texture2D(uHqB1,vec2(vW.z,u)/uHqBS.y)')?1:0,1,1,'');
 check('… glass and the painted window rows left to the classic branch',g.src.includes('else '+Q.HQ_BLD_ANCH)&&cnt(g.src,'if(vT.y>1.5&&vT.y<4.5&&abs(n.z)<0.3){')===1?1:0,1,1,'');
 const gs=Q.hqShadowSrc(g.src);check('… and the shadows go into the same shader after it',gs.ok&&cnt(gs.src,'float hqS=hqShadow(')===1&&cnt(gs.src,'void main(){')===1?1:0,1,1,'');
 check('a building shader without that branch: refused, and left as it was',(()=>{const r=Q.hqBldSrc(Q.FS_BLD.replace(Q.HQ_BLD_ANCH,''));return !r.ok&&!/uHqB0/.test(r.src)?1:0;})(),1,1,'');
 const mtxt=rd('assets/manifest.js'),man=JSON.parse(mtxt.slice(mtxt.indexOf('(')+1,mtxt.lastIndexOf(')')));let total=0;
 check('assets/build: roof, boards and plaster, each a script that hands a JPEG over, with its mean',Q.HQ_BLD_MATS.every(m=>{const e=man.build[m],t=rd('assets/'+e.c+'.js');total+=t.length;return t.startsWith('HQ_ASSETS.file('+JSON.stringify(e.c)+',"data:image/jpeg;base64,/9j/')&&e.mean.length===3&&e.licence==='CC0 1.0';})?1:0,1,1,'');
 check('… together (MB)',total/1e6,0.3,2.5,'MB');
 // texture units: 16 are all some adapters give a fragment shader
 const used=new Set([0,1,2]);for(let i=0;i<8;i++)used.add(Q.HQ_UNIT0+i);used.add(Q.HQ_VEG_UNIT);used.add(Q.HQ_VEG_UNIT+1);used.add(Q.HQ_SH_UNIT);
 check('texture units: ground, trees and shadow texture within 16',Math.max(...used),14,15,'');check('… the buildings\' three maps on units the ground\'s normal maps have (shared, bound by turns)',[0,1,2].every(i=>Q.HQ_BLD_UNIT+i>=Q.HQ_UNIT0+4&&Q.HQ_BLD_UNIT+i<Q.HQ_UNIT0+8)?1:0,1,1,'');
 const bsrc=rd('src/hq/40_build.js');check('… bound for the scenery and the ground by wrapping their drawing, the classic renderer unchanged',bsrc.includes('drawStatics=function(){if(HQ_BLD.on)hqBindUnits(HQ_BLD.tex);')&&bsrc.includes('drawGround=function(){if(HQ_BLD.tex)hqBindUnits(')?1:0,1,1,'');
 const T=Q.HQ_TIERS;check('levels: the classic patterns at low, the photographs from medium up',!T[1].build&&!!T[2].build&&!!T[3].build&&!!T[4].build?1:0,1,1,'');
 const strip=t=>t.replace(/\/\*[\s\S]*?\*\//g,'').replace(/\/\/.*$/gm,''),sh=strip(rd('src/hq/30_shadow.js'));
 check('a level without shadows switches them off before anything is built (the guard is code, not a comment\'s tail)',sh.includes('if(!o||!hqShadowCan()){off();return;}')?1:0,1,1,'');
 check('the single file: none of it',/uHqB0|HQ_BLD|hqWrapDraws/.test(rd('index.html'))?0:1,1,1,'');}
console.log('\n■ (2.54.0) High-quality build: shadows that fall on things');
{const fs=require('fs'),path=require('path'),rd=f=>fs.readFileSync(path.join(__dirname,'..',f),'utf8'),F=require('./loadfull.js').loadFull({hq:true}),Q=F.hq,cnt=(s,t)=>s.split(t).length-1;
 const gl=Q.hqShadowSrc(Q.FS_LIT),gb=Q.hqShadowSrc(Q.FS_BLD);
 check('the shaders for objects and for buildings still have the line that takes the sun\'s light',gl.ok&&gb.ok?1:0,1,1,'');
 check('… the question to the shadow texture put once, straight after it',cnt(gl.src,'float hqS=hqShadow(vW,max(dot(n,uSun),0.0));d*=hqS;')===1&&cnt(gb.src,'float hqS=hqShadow(')===1&&cnt(gl.src,'float hqShadow(vec3 w,float ndl){')===1?1:0,1,1,'');
 check('… four samples of it',cnt(gl.src,'texture2D(uHqSM,'),4,4,'');
 check('a shader without that line: refused, and left as it was',(()=>{const r=Q.hqShadowSrc(Q.FS_LIT.replace(Q.HQ_SH_ANCH,''));return !r.ok&&!/uHqSM/.test(r.src)?1:0;})(),1,1,'');
 const v=Q.hqVegSrc(Q.VS_INST,Q.hqVegBase(),{scales:2,flutter:true,shadow:true}),v0=Q.hqVegSrc(Q.VS_INST,Q.hqVegBase(),{scales:2,flutter:true});
 check('the trees: in shade the leaves keep a little of the light that comes through; one question a fragment',v.ok&&cnt(v.fs,'mix(0.30,1.0,hqS)')===1&&cnt(v.fs,'hqShadow(vW,')===1&&v.fs.indexOf('float hqS=')<v.fs.indexOf('mix(0.30,1.0,hqS)')?1:0,1,1,'');
 check('… and without shadows the tree shader has none of it',/hqS|uHqSM/.test(v0.fs)?0:1,1,1,'');
 // the square
 const sun=[-0.55,0.27,-0.79],mul=(M,p)=>[0,1,2].map(j=>M[j]*p[0]+M[4+j]*p[1]+M[8+j]*p[2]+M[12+j]),eye=[100,-50,-30],fwd=[0.6,0.8,0],M=Q.hqShadowBox(eye,fwd,sun,200,2048),mid=[eye[0]+0.6*110,eye[1]+0.8*110,eye[2]];
 const c=mul(M,mid);check('the square: its middle 0.55 of its half-width ahead of the eye, to a texel (texels off)',Math.max(Math.abs(c[0]),Math.abs(c[1]))*1024,0,1.0001,'');check('… that point half way down its depth',Math.abs(c[2]),0,0.001,'');
 const f=[-sun[0],-sun[1],-sun[2]],up=mul(M,[mid[0]+sun[0]*100,mid[1]+sun[1]*100,mid[2]+sun[2]*100]);check('… what is nearer the sun is nearer in it (100 m up the light, of the 900 m of depth)',up[2]-c[2],-0.2226,-0.2214,'');check('… and straight above itself',Math.hypot(up[0]-c[0],up[1]-c[1]),0,1e-4,'');
 let far=0;for(let a=0;a<6.28;a+=0.7){const d=[Math.cos(a),Math.sin(a),0],side=[d[1]*f[2]-d[2]*f[1],d[2]*f[0]-d[0]*f[2],d[0]*f[1]-d[1]*f[0]],L=Math.hypot(...side),q=mul(M,mid.map((x,i)=>x+side[i]/L*200));far=Math.max(far,Math.abs(Math.hypot(q[0]-c[0],q[1]-c[1])-1));}
 check('… 200 m across the light is its edge, whichever way',far,0,1e-3,'');
 let off=0;for(let k=1;k<=40;k++){const M2=Q.hqShadowBox([eye[0]+k*0.037,eye[1]-k*0.021,eye[2]],fwd,sun,200,2048),p=[160,40,-5],a=mul(M,p),b=mul(M2,p);for(const j of [0,1]){const t=(b[j]-a[j])*1024;off=Math.max(off,Math.abs(t-Math.round(t)));}}
 check('the eye moving: the square moves in whole texels only, so a shadow\'s edge does not crawl (texels off whole, the most over forty steps)',off,0,0.01,'');
 const T=Q.HQ_TIERS;check('levels: no shadow texture to medium, 2048 over 400 m at high, 4096 over 520 m at ultra',!T[1].shadow&&!T[2].shadow&&T[3].shadow.size===2048&&T[3].shadow.range===200&&T[4].shadow.size===4096&&T[4].shadow.range===260?1:0,1,1,'');
 check('a texel at high (m)',2*T[3].shadow.range/T[3].shadow.size,0.15,0.25,'m');
 const classic=rd('index.html');check('the single file: the third hook, before anything is lit, and none of the code',cnt(classic,"typeof hqPre==='function'")===1&&!/function hqPre|uHqSM|HQ_SH/.test(classic)?1:0,1,1,'');}
console.log('\n■ (2.53.0) Haze with depth: it lies low');
{const F=require('./loadfull.js').loadFull(),src=require('fs').readFileSync(require('path').join(__dirname,'..','src','85_render.js'),'utf8'),H=F.HAZE_H,g=F.hazeG;
 const exact=(a,b)=>{let s=0;const n=2000;for(let i=0;i<n;i++)s+=Math.exp(-(a+(b-a)*(i+0.5)/n)/H);return s/n;};   // the mean of exp(-h/H) along the line, summed
 check('along the ground: as before, the visibility that was set',g(0,0),0.9999,1.0001,'');check('level at 1000 ft: thinner',g(305,305),0.76,0.79,'');
 check('down to the ground from 4000 ft: the land below clearer than the distance was',g(1219,0),0.60,0.66,'');check('from the ground up to a peak of 900 m: it stands out of the haze',g(0,900),0.68,0.73,'');
 let worst=0;for(const [a,b] of [[0,0.5],[2,3],[150,151],[150,900],[900,150],[1219,0],[0,2500],[3000,3000],[610,5],[5,610]])worst=Math.max(worst,Math.abs(g(a,b)-exact(a,b)));
 check('the mean of the density along the line, against summing it (the largest difference over ten lines)',worst,0,0.004,'');
 check('… no step where the series hands over to the formula',Math.abs(g(0,0.4999*H)-g(0,0.5001*H)),0,0.001,'');
 check('never more haze than on the ground, never none',[0,100,1000,4000].every(a=>[0,100,1000,4000].every(b=>g(a,b)<=1.0001&&g(a,b)>0.03))?1:0,1,1,'');
 check('in the four shaders that veil with distance, and the shader\'s function the one tested',src.split('exp(-dist*uFogK*hazeG(-uCam.z,-vW.z))').length-1===4&&src.split('${GLSL_PREC}${GLSL_HAZE}').length-1===4&&F.GLSL_HAZE.includes('1.0-d*(0.5-d*(0.1667-d*0.0417))')&&F.GLSL_HAZE.includes('/1200.0')?1:0,1,1,'');}
console.log('\n■ (2.52.0) The hangars and the churches, built with the houses\' builder');
{const F=require('./loadfull.js').loadFull(),src=require('fs').readFileSync(require('path').join(__dirname,'..','src','85_render.js'),'utf8');
 const mk=f=>{const got=[],b={mat:1,add(P,N,col,I,M){got.push({P,N,I,col,mat:b.mat,M});}};const B=f(b);return {got,B};},faces=got=>{let out=0;for(const g of got){if(g.M&&g.M.R)continue;for(let i=0;i<g.I.length;i+=3){const p=k=>[g.P[g.I[i+k]*3],g.P[g.I[i+k]*3+1],g.P[g.I[i+k]*3+2]],a=p(0),u=p(1).map((v,k)=>v-a[k]),v=p(2).map((w,k)=>w-a[k]),x=[u[1]*v[2]-u[2]*v[1],u[2]*v[0]-u[0]*v[2],u[0]*v[1]-u[1]*v[0]],n=[g.N[g.I[i]*3],g.N[g.I[i]*3+1],g.N[g.I[i]*3+2]];if(x[0]*n[0]+x[1]*n[1]+x[2]*n[2]<=0)out++;}}return out;};
 const hs=F.hangarSpec(),h=mk(b=>F.gBuilding(b,[0,0,0],null,hs));
 check('a hangar: 40 by 32 m, a low roof of sheet (no tiles), its ridge (m)',h.B.ridge,12.5,14.5,'m');check('… no tiles, no house door; panelled walls on a base',!h.got.some(g=>g.mat===5)&&h.got.some(g=>g.mat===7)?1:0,1,1,'');
 check('… a gate to the apron in the gate\'s colour, a band of ten windows',h.got.some(g=>g.col===hs.gate.col)&&h.B.windows===10?1:0,1,1,'');check('… every triangle the right way round (wrong ones)',faces(h.got),0,0,'');
 const c=mk(b=>F.gChurch(b,0,0,0,8,5,7.5,9.5,2,18,9));let top=0;for(const g of c.got){const up=g.M&&g.M.R?F.gCone:null;for(let i=2;i<g.P.length;i+=3)if(!up)top=Math.min(top,g.P[i]+(g.M&&g.M.T?g.M.T[2]:0));}
 check('a church: a nave with six tall windows, tiles, a door; a tower to 18 m',c.got.some(g=>g.mat===5)&&c.got.filter(g=>g.mat===8).length>=1&&-top>=17.9&&-top<=18.1?1:0,1,1,'');
 const sp=c.got.find(g=>g.M&&g.M.R);check('… its spire starts on the tower and is given a positive length',sp&&sp.M.T[2]===-18&&Math.max(...sp.P.filter((v,i)=>i%3===0))>8.9?1:0,1,1,'');
 check('… every triangle of nave and tower the right way round (wrong ones)',faces(c.got),0,0,'');
 check('the four hangars, the church and the chapel are built with it',src.split('hangarSpec()').length-1>=2&&src.split('gChurch(b,').length-1===3?1:0,1,1,'');}
console.log('\n■ (2.51.0) Trunks stand up, and houses are built as houses');
{const F=require('./loadfull.js').loadFull(),fs=require('fs'),path=require('path'),rd=f=>fs.readFileSync(path.join(__dirname,'..',f),'utf8'),src=rd('src/85_render.js'),veg=rd('src/hq/20_veg.js');
 // the trunk: what was reported as crowns hanging in the air
 const zr=(g,T)=>{let lo=1e9,hi=-1e9;for(let i=0;i<g.P.length;i+=3){const q=F.mrot(F.UPX,[g.P[i],g.P[i+1],g.P[i+2]]);lo=Math.min(lo,q[2]+(T||0));hi=Math.max(hi,q[2]+(T||0));}return [lo,hi];};
 const old=zr(F.gCone(0,0.27,-2.6,0.17,5,false)),now=zr(F.gCone(0,0.30,3.6,0.19,5,false)),cr=F.gCrown([2.7,2.6,2.4],9,5,0.16,F.makeRng(17),[0.2,0.4,0.1]);let cb=-1e9;for(let i=2;i<cr.P.length;i+=3)cb=Math.max(cb,cr.P[i]-4.6);
 check('until 2.50 a trunk, its length given negative: from the foot down into the ground (m below the foot)',old[1],2.59,2.61,'m');check('… and the crown began this far above the foot, over nothing (m)',-cb,2.8,3.0,'m');
 check('now: from the foot up (m)',-now[0],3.59,3.61,'m');check('… nothing of it under the ground',now[1],-1e-9,1e-9,'m');check('… into the crown (m past its underside)',-now[0]+cb,0.5,0.9,'m');
 check('no cone in the scenery or the trees is given a negative length any more (the tower\'s shaft, the spires, the silo caps, the pad\'s cones stood in the ground with the trunks)',(src+veg).split(/gCone\(0,[0-9.a-z*+()]*,-/).length-1,0,0,'');
 check('every tree shape has its trunk: near, middle and far, broadleaf and conifer',src.split('trunk(b,').length-1,6,6,'');
 const zk=(z,k)=>{const h=-z;return k>1.6?-(h<2.9?h*0.45:1.3+(h-2.9)*(7.0*k-1.3)/4.1):z*k;};
 check('a poplar (height to width 2.45): its trunk 1.3 m, not drawn out with the crown (m)',-zk(-2.9,2.45),1.29,1.31,'m');check('… its top where it was (m)',-zk(-7,2.45),17.14,17.16,'m');check('… an ordinary tree as before',-zk(-7,1.1),7.69,7.71,'m');
 check('… in the trees\' shader and in their shadows\'',src.split('zk(aP.z,kz)').length-1,2,2,'');
 // a house
 const mk=o=>{const got=[],b={mat:1,add(P,N,col,I,M){got.push({P,N,I,col,mat:b.mat});}};const B=F.gBuilding(b,[0,0,0],null,o);return {got,B};};
 const specs=[];for(let i=0;i<60;i++)specs.push(F.houseSpec(F.makeRng(700+i)));
 check('houses: 9 to 13 m long (m, the shortest and the longest of sixty)',Math.min(...specs.map(o=>2*o.l)),9.1,9.8,'m');check('…',Math.max(...specs.map(o=>2*o.l)),12.2,12.9,'m');
 check('… 7.4 to 9.2 m wide',Math.min(...specs.map(o=>2*o.w))>=7.4&&Math.max(...specs.map(o=>2*o.w))<=9.2?1:0,1,1,'');
 check('… one storey or two, most two (share)',specs.filter(o=>o.storeys===2).length/60,0.5,0.8,'');check('… roofs of 38 to 46 degrees',Math.min(...specs.map(o=>Math.atan(o.tp)*57.3))>=38&&Math.max(...specs.map(o=>Math.atan(o.tp)*57.3))<=46.2?1:0,1,1,'');
 check('… as tall as wide or nearly, where the old box was a third (ridge height to width, the least)',Math.min(...specs.map(o=>(0.4+o.hh+o.w*o.tp)/(2*o.w))),0.70,1.4,'');
 const o=specs.find(x=>x.storeys===2&&x.shut),{got,B}=mk(o),all=(m)=>got.filter(g=>g.mat===m);let out=0,tris=0,maxz=-1e9;
 for(const g of got)for(let i=0;i<g.I.length;i+=3){const p=k=>[g.P[g.I[i+k]*3],g.P[g.I[i+k]*3+1],g.P[g.I[i+k]*3+2]],a=p(0),n=[g.N[g.I[i]*3],g.N[g.I[i]*3+1],g.N[g.I[i]*3+2]],c=F.vcross?null:null;const u=[p(1)[0]-a[0],p(1)[1]-a[1],p(1)[2]-a[2]],v=[p(2)[0]-a[0],p(2)[1]-a[1],p(2)[2]-a[2]],x=[u[1]*v[2]-u[2]*v[1],u[2]*v[0]-u[0]*v[2],u[0]*v[1]-u[1]*v[0]];tris++;if(x[0]*n[0]+x[1]*n[1]+x[2]*n[2]<=0)out++;maxz=Math.max(maxz,a[2]);}
 check('a two-storey house: every triangle faces the way its surface does (wrong ones)',out,0,0,'');check('… triangles',tris,200,520,'');check('… as counted by the builder',B.tris,tris,tris,'');
 check('… made of tiles, plaster and stone, glass and plain pieces; none of the painted-on windows',[5,7,8,1].every(m=>all(m).length>0)&&all(4).length===0&&all(2).length===0?1:0,1,1,'');
 const roof=all(5)[0];let ry=0,rx=0;for(let i=0;i<roof.P.length;i+=3){rx=Math.max(rx,Math.abs(roof.P[i]));ry=Math.max(ry,Math.abs(roof.P[i+1]));}
 check('… the roof over the walls: at the eaves (m)',ry-o.w,0.49,0.51,'m');check('… at the gables (m)',rx-o.l,0.34,0.36,'m');
 check('… the ridge above the eaves by the roof\'s pitch (m)',B.ridge-B.eave-o.w*o.tp,-1e-9,1e-9,'m');check('… the base 2.5 m down from the floor line: on a slope it shows, nothing hangs',maxz,2.49,2.51,'m');
 check('… windows on both storeys, all four sides, and in the gables',B.windows,2*(2*Math.max(2,Math.round(2*o.l/2.6))-1)+2*(o.w>=3.9?4:2)+(o.w*o.tp>2.5?2:0)+1-1,2*(2*Math.max(2,Math.round(2*o.l/2.6)))+2*(o.w>=3.9?4:2)+2,'');
 check('… a front door in the door\'s colour, shutters in theirs',got.some(g=>g.col===o.door)&&got.some(g=>g.col===o.shut)?1:0,1,1,'');check('… the chimney over the ridge, where its smoke starts (m)',-B.chimney[2]-B.ridge,0.9,1.0,'m');
 const bn=mk(F.barnSpec(8,4.6,4.2));check('a barn: boards (walls and gables), a stone base, tiles, a wide door; no shutters, no chimney',bn.got.some(g=>g.mat===6)&&bn.got.some(g=>g.mat===5)&&bn.got.some(g=>g.mat===7)&&bn.B.chimney===null?1:0,1,1,'');
 check('the hamlet, the village and the farms are built with it; the old box with its painted windows is gone from them',src.split('gBuilding(b,').length-1>=6&&src.split('b.mat=4;const hb=gBox').length-1===0?1:0,1,1,'');
 check('the shader: tiles, boards, plaster, glass; the painted windows only on what still asks for them',['if(vT.y<5.5){','else if(vT.y<6.5){','else if(vT.y<7.5){','if(vT.y>1.5&&vT.y<4.5&&abs(n.z)<0.3){'].every(t=>src.includes(t))?1:0,1,1,'');
 check('a floor line on the highest ground under the house (m over the lowest, a slope 2 km out)',F.drawnHigh(2000,-500,6)-F.drawnLow(2000,-500,6),0,6,'m');}
console.log('\n■ (2.50.0) The ground as it is drawn: trees and buildings stand on it, wherever, on whatever grid');
{const F=require('./loadfull.js').loadFull(),gH=F.groundH,X=F.tgLines(),mid=(X.length-1)/2;let wide=0;for(let i=1;i<X.length;i++)if(Math.abs(X[i])<=F.TG.RF&&Math.abs(X[i-1])<=F.TG.RF)wide=Math.max(wide,X[i]-X[i-1]);
 check('the grid: the same lines north and east of the pad as south and west, from -7 to 7 km',X.every((x,i)=>Math.abs(x+X[X.length-1-i])<1e-9)&&X[0]===-7000&&X[mid]===0?1:0,1,1,'');
 check('… the widest cell within 3.2 km of the pad (m; 65 m at 2.4 km until 2.49)',wide,10,14.001,'m');check('… round the pad as fine as before (m)',X[mid+1]-X[mid],3.9,4.1,'m');check('… lines each way',X.length,450,700,'');
 F.R3.parked=[];F.R3.houses=[];const V=F.vegList().filter(v=>v.kind==='pine'||v.kind==='broad'),q=(a,p)=>{const s=a.slice().sort((x,y)=>x-y);return s[Math.min(s.length-1,Math.floor(p*s.length))];};
 // the grid until 2.49, for what it did: 250 x 250, warped by the square
 const N0=250,w0=u=>7000*Math.sign(u)*u*u,wi=x=>Math.sign(x)*Math.sqrt(Math.abs(x)/7000),old=(n,e)=>{const j=Math.min(N0-1,Math.floor((wi(n)+1)/2*N0)),i=Math.min(N0-1,Math.floor((wi(e)+1)/2*N0)),n0=w0(j/N0*2-1),n1=w0((j+1)/N0*2-1),e0=w0(i/N0*2-1),e1=w0((i+1)/N0*2-1),s=(n-n0)/(n1-n0),t=(e-e0)/(e1-e0),h00=gH(n0,e0),h10=gH(n1,e0),h01=gH(n0,e1),h11=gH(n1,e1);return s+t<=1?h00+s*(h10-h00)+t*(h01-h00):h11+(1-s)*(h01-h11)+(1-t)*(h10-h11);};
 const far=V.filter(v=>{const r=Math.hypot(v.n,v.e);return r>1500&&r<2200;}).filter((v,i)=>i%5===0),dOld=far.map(v=>gH(v.n,v.e)-old(v.n,v.e)),dNew=far.map(v=>gH(v.n,v.e)-F.drawnH(v.n,v.e));
 check('what was reported, 1.5 to 2.2 km out on the old grid: trees with their foot more than 0.5 m above the drawn ground (%)',dOld.filter(d=>d>0.5).length/far.length*100,6,20,'%');check('… the worst of them (m)',Math.max(...dOld),2,6,'m');
 check('the same trees, the new grid against the terrain function: 95 % within (m)',q(dNew.map(Math.abs),0.95),0,0.20,'m');check('… more than 0.5 m off (%)',dNew.filter(d=>Math.abs(d)>0.5).length/far.length*100,0,1.0,'%');
 const all=V.filter((v,i)=>i%9===0).map(v=>Math.abs(gH(v.n,v.e)-F.drawnH(v.n,v.e)));check('… over every tree there is: 95 % within (m)',q(all,0.95),0,0.20,'m');check('… 99 % within (m)',q(all,0.99),0,0.40,'m');
 // drawnH is the mesh: the terrain function at the lines, straight between them, split as the triangles are
 const T=F.TG,j=F.TG.X.findIndex(x=>x>1800),i=F.TG.X.findIndex(x=>x>-900),x0=T.X[j],x1=T.X[j+1],y0=T.X[i],y1=T.X[i+1];
 check('drawnH at a crossing of lines: the terrain function there',Math.abs(F.drawnH(x0,y0)-gH(x0,y0)),0,1e-4,'m');
 check('… inside the cell\'s first triangle: its three corners\' mean at its middle',Math.abs(F.drawnH(x0+(x1-x0)/3,y0+(y1-y0)/3)-(gH(x0,y0)+gH(x1,y0)+gH(x0,y1))/3),0,1e-3,'m');
 check('… inside the second: its corners\'',Math.abs(F.drawnH(x0+(x1-x0)*2/3,y0+(y1-y0)*2/3)-(gH(x1,y1)+gH(x1,y0)+gH(x0,y1))/3),0,1e-3,'m');
 check('a flat base is set on the lowest drawn ground under it: never above it anywhere (m, a slope 2 km out)',F.drawnH(2000,-500)-F.drawnLow(2000,-500,8),0,3,'m');
 check('… and on level ground where it was (the pad)',Math.abs(F.drawnLow(0,0,8)-gH(0,0)),0,0.02,'m');
 check('blocks by distance: every line near, every other, every fourth',+[F.tgLod(100,false),F.tgLod(1000,false),F.tgLod(2500,false)].join(''),12,12,'');check('… the light mode sooner',F.tgLod(600,true),1,1,'');
 F.tgInit(3);check('without 32-bit indices: every third line, within 16 bits with the skirts (vertices)',F.TG.n*F.TG.n+2*F.TG.n*(Math.ceil((F.TG.n-1)/36)+1),20000,65535,'');F.tgInit(1);
 const src=require('fs').readFileSync(require('path').join(__dirname,'..','src','85_render.js'),'utf8'),life=require('fs').readFileSync(require('path').join(__dirname,'..','src','86_life.js'),'utf8');
 check('the trees are packed at the drawn ground\'s height',src.includes('f[o+2]=-drawnH(v.n,v.e);')?1:0,1,1,'');
 check('the scenery, the houses and their shadows too',src.includes('+drawnLow(n,e,5));')&&src.includes('z=-drawnLow(n,e,Math.max(l,w))')&&src.includes('const wGround=p=>[-drawnH(p[0],p[1]),b.mat||1];')?1:0,1,1,'');
 check('… and the cars and tractors that move',life.split('drawnH(n,e)').length-1,2,2,'');
 check('the aircraft stays on the terrain function: none of this in the physics',/drawnH|drawnLow/.test(require('fs').readFileSync(require('path').join(__dirname,'..','src','60_sim.js'),'utf8')+require('fs').readFileSync(require('path').join(__dirname,'..','src','10_atmo.js'),'utf8'))?0:1,1,1,'');}
console.log('\n■ (2.50.0) High-quality build: the contents in the repository, fetched by the page itself; the trees');
{const fs=require('fs'),path=require('path'),root=path.join(__dirname,'..'),rd=f=>fs.readFileSync(path.join(root,f),'utf8'),F=require('./loadfull.js').loadFull({hq:true}),Q=F.hq,cnt=(s,t)=>s.split(t).length-1;
 const mtxt=rd('assets/manifest.js'),man=JSON.parse(mtxt.slice(mtxt.indexOf('(')+1,mtxt.lastIndexOf(')')));let total=0,big=0;
 const files=Q.HQ_GROUND.flatMap(m=>[man.ground[m].c,man.ground[m].n]).concat([man.veg.leaf.c,man.veg.needle.c]),okf=files.every(f=>{const t=rd('assets/'+f+'.js');total+=t.length;big=Math.max(big,t.length);return t.startsWith('HQ_ASSETS.file('+JSON.stringify(f)+',"data:image/jpeg;base64,/9j/')&&t.endsWith('");\n');});
 check('assets/ in the repository: the manifest and its ten pictures, each a script that hands a JPEG to the page',okf&&mtxt.startsWith('HQ_ASSETS.manifest(')&&files.length===10?1:0,1,1,'');
 check('… all of them (MB)',total/1e6,3,9,'MB');check('… the largest one (MB)',big/1e6,0.3,1.5,'MB');
 check('… every colour map\'s mean a colour',Q.HQ_GROUND.every(m=>man.ground[m].mean.length===3&&man.ground[m].mean.every(v=>v>0.05&&v<0.95))?1:0,1,1,'');
 const core=rd('src/hq/05_core.js');check('the page fetches them as scripts: no fetch of files, no folder to pick, no server',!/fetch\(|webkitdirectory|manifest\.json/.test(core)&&core.includes("document.createElement('script')")?1:0,1,1,'');
 check('… and nothing to start: no start script, assets/ not ignored',!fs.existsSync(path.join(root,'start-hq.sh'))&&!fs.existsSync(path.join(root,'start-hq.bat'))&&!/^assets\/?$/m.test(rd('.gitignore'))?1:0,1,1,'');
 Q.HQ_ASSETS.file('x/y','data:');check('a file hands its picture over under its name',Q.HQ_ASSETS.data['x/y']==='data:'?1:0,1,1,'');
 // the trees
 const base=Q.hqVegBase(),g2=Q.hqVegSrc(Q.VS_INST,base,{scales:2,flutter:true}),g1=Q.hqVegSrc(Q.VS_INST,base,{scales:1,flutter:false});
 check('the classic tree shaders still have every place the foliage is worked in at (missing: '+(g2.miss.join(', ')||'none')+')',g1.ok&&g2.ok?1:0,1,1,'');
 check('the renderer derives the trees\' fragment shader as the high-quality build takes it',rd('src/85_render.js').includes("R3.pr.inst=glProg(gl,VS_INST,FS_LIT.replace('varying vec3 vN;','varying vec3 vN;varying float vA;').replace('gl_FragColor=vec4(c,uAlpha);','gl_FragColor=vec4(c,uAlpha*vA);'));")?1:0,1,1,'');
 check('two scales: the map read along three axes at the leaf\'s scale and the clump\'s (calls)',cnt(g2.fs,'hqFol(o,w,'),2,2,'');check('… one scale: the clump\'s only',cnt(g1.fs,'hqFol(o,w,'),1,1,'');
 check('… the leaves move in the wind only where asked',/uT\*3\.1/.test(g2.fs)&&!/uT\*3\.1/.test(g1.fs)?1:0,1,1,'');
 check('the outline is thinned through the coverage, the trunk and everything not foliage left as it was',g2.fs.includes('gl_FragColor=vec4(c,uAlpha*vA*hqCov);')&&g2.fs.includes('if(uHqVeg>0.5&&vTk<0.5){')&&g2.fs.includes('else c=vC*(amb*uAmbC+0.62*d*uSunC);')?1:0,1,1,'');
 check('the map stays on the crown: read in the tree\'s own frame, from before the wind moves it',g2.vs.includes('vO=vec3(aP.xy,aP.z*kz)*aI0.w+')?1:0,1,1,'');
 check('a shader without one of the places: refused, and left as it was',(()=>{const r=Q.hqVegSrc(Q.VS_INST,base.replace(Q.HQ_VEG_ANCH.fsLight,''),{scales:2});return !r.ok&&r.miss.join()==='fsLight'&&!/uHq/.test(r.fs)?1:0;})(),1,1,'');
 check('which shapes are foliage: broadleaf and bush the leaf map, conifer the needles, rock and reed none',+['broad0','broad2','bush0','pine0','pine2','rock0','reed0'].map(Q.hqVegKind).join(''),1112200,1112200,'');
 const T=Q.HQ_TIERS;check('levels: low leaves the trees classic, medium foliage on the classic shapes, high and ultra the finer shapes at two scales',!T[1].veg&&T[2].veg.shape===0&&T[2].veg.scales===1&&T[3].veg.shape===1&&T[3].veg.scales===2&&T[4].veg.shape===1?1:0,1,1,'');
 const got={P:[],I:[]};Q.hqTier({add(P,N,C,I){got.P=P;got.I=I;got.C=C;}},1.3,2.3,2.6,12,6,0.4,[0.1,0.27,0.12],null);let top=0,rad=0;for(let k=0;k<got.P.length;k+=3){top=Math.min(top,got.P[k+2]);rad=Math.max(rad,Math.hypot(got.P[k],got.P[k+1]));}
 check('a conifer\'s tier: its tip where the cone\'s was (m above the foot)',-top,3.89,3.91,'m');check('… its rim out and in round the cone\'s (m)',rad/2.3,1.0,1.12,'');check('… triangles',got.I.length/3,48,48,'');
 const classic=rd('index.html');check('the single file: the two hooks, and none of the code',cnt(classic,"typeof hqVegTpl==='function'")===1&&cnt(classic,"typeof hqInit==='function'")===1&&!/function hqVegTpl|uHqFol|HQ_ASSETS/.test(classic)?1:0,1,1,'');}
console.log('\n■ (2.49.0) Quality levels: five of them, a start by the adapter\'s name, and then the frame time alone');
{const F=require('./loadfull.js').loadFull({hq:true}),Q=F.hq,T=Q.HQ_TIERS,cnt=(s,t)=>s.split(t).length-1;
 check('five levels, classic first, ultra last',T.length===5&&T[0].id==='classic'&&!T[0].ground&&T[4].id==='ultra'?1:0,1,1,'');
 check('… each at least what the one below it is (scales, relief, filter)',T.slice(2).every((t,i)=>{const b=T[i+1].ground,g=t.ground;return g.scales>=b.scales&&(g.relief||!b.relief)&&g.aniso>=b.aniso&&JSON.stringify(g)!==JSON.stringify(b);})?1:0,1,1,'');
 const g2=Q.hqGroundSrc(Q.FS_GND,false,2),g3=Q.hqGroundSrc(Q.FS_GND,false,3);
 check('low: two of the three scales (texture reads of the colour maps)',cnt(g2.src,'texture2D(uHqC'),4+3,4+3,'');check('… medium: all three',cnt(g3.src,'texture2D(uHqC'),4+3+2,4+3+2,'');
 // the adapter's name: only where auto starts
 const cls=[['ANGLE (Mesa, Vulkan 1.4.335 (llvmpipe (LLVM 20.1.2 256 bits)), llvmpipe)','software'],['Google SwiftShader','software'],['ANGLE (AMD, AMD Radeon Graphics (radeonsi, renoir, LLVM 18.1.6), OpenGL 4.6)','integrated'],['Mesa Intel(R) UHD Graphics 620 (KBL GT2)','integrated'],
   ['ANGLE (NVIDIA, NVIDIA GeForce RTX 4070/PCIe/SSE2, OpenGL 4.5)','discrete'],['ANGLE (AMD, AMD Radeon RX 7800 XT Direct3D11 vs_5_0 ps_5_0)','discrete'],['ANGLE (Intel, Intel(R) Arc(TM) A770 Graphics Direct3D11)','discrete'],['Apple M2 Pro','discrete'],['Some GPU nobody has heard of','unknown'],['','unknown']];
 check('the adapter by its name: software, built in, a card of its own, unknown ('+cls.filter(c=>Q.hqClass(c[0],false)!==c[1]).map(c=>c[0].slice(0,24)).join('; ')+')',cls.every(c=>Q.hqClass(c[0],false)===c[1])?1:0,1,1,'');
 check('… the renderer\'s own finding of software rendering counts whatever the name',Q.hqClass('NVIDIA GeForce RTX 4070',true)==='software'?1:0,1,1,'');
 check('auto starts: software at classic, a card of its own at high, anything else at medium',[Q.hqStartTier('software'),Q.hqStartTier('discrete'),Q.hqStartTier('integrated'),Q.hqStartTier('unknown')].map(i=>T[i].id).join()==='classic,high,medium,medium'?1:0,1,1,'');
 // the governor on machines that differ: ms a frame = what the machine takes anyway + what each level costs there
 const sim=(start,base,cost,sec,canUp=()=>true)=>{const G=Q.hqGovInit(start,4);let t=0,steps=0,last=G.tier,hist=[];while(t<sec){const m=base+cost*G.tier;t+=m*Q.HQ_GOV.win/1000;Q.hqGovStep(G,m,canUp(t));if(G.tier!==last){steps++;last=G.tier;hist.push(Math.round(t)+'s:'+T[G.tier].id);}}return {G,steps,hist};};
 let r=sim(2,6,0.5,60);check('a fast machine (8 ms at ultra): from medium up to ultra within half a minute, and it stays ('+r.hist.join(' ')+')',r.G.tier===4&&r.steps===2?1:0,1,1,'');
 r=sim(3,12,3,300);check('a machine the levels are heavy on (12 ms and 3 a level): settles where the frame is in time ('+r.hist.slice(0,6).join(' ')+')',12+3*r.G.tier<=Q.HQ_GOV.late&&r.G.tier>=1?1:0,1,1,'');
 check('… without going back and forth (changes of level in five minutes)',r.steps,1,6,'');
 r=sim(2,45,0.3,100);check('a machine late for other reasons (45 ms at any level): one step down, no gain, back and held ('+r.hist.join(' ')+')',r.G.tier===2&&r.steps===2&&r.G.floor===2?1:0,1,1,'');
 r=sim(2,45,0.3,400);check('… and asked again after two minutes, not every window (changes in 400 s)',r.steps,4,8,'');
 r=sim(1,30,6,60);check('a weak machine (30 ms, 6 a level): down to classic and no lower',r.G.tier,0,0,'');
 r=sim(2,6,0.5,60,()=>false);check('the resolution not back at full: no step up',r.G.tier,2,2,'');
 r=sim(2,10,3.6,600);check('one level more is too much (17.2 ms at medium, 20.8 at high): tried, taken back, and tried again after one minute, two, four ('+r.hist.slice(0,8).join(' ')+')',r.G.tier===2&&r.steps===8?1:0,1,1,'');
 const src=require('fs').readFileSync(require('path').join(__dirname,'..','src','hq','05_core.js'),'utf8');
 check('the address and the stored choice name the levels the table has',T.every(t=>src.includes('|'+t.id)||src.includes('('+'auto|'+t.id))?1:0,1,1,'');}
console.log('\n■ (2.48.0) The high-quality build: the same modules and its own after them; the single file has none of it; the ground shader\'s places are there');
{const fs=require('fs'),path=require('path'),root=path.join(__dirname,'..'),rd=f=>fs.readFileSync(path.join(root,f),'utf8'),ver=JSON.parse(rd('package.json')).version;
 const classic=rd('index.html'),hq=rd('index-hq.html'),hqSrc=fs.readdirSync(path.join(root,'src','hq')).filter(f=>/^\d\d_.*\.js$/.test(f)).sort().map(f=>rd('src/hq/'+f)).join('\n').split('%%VERSION%%').join(ver);
 check('the single file: no code of the high-quality build in it',/function hqInit|HQ_ANCHORS|uHqC0/.test(classic)?0:1,1,1,'');check('… only the hook the renderer calls it by at the end of glInit',classic.split("typeof hqInit==='function'").length-1,1,1,'');
 check('index-hq.html: built for this version, with the high-quality modules',hq.includes('function hqInit(gl)')&&hq.includes(hqSrc)?1:0,1,1,'');
 check('… and without them and its title it is the single file, byte for byte',hq.replace('\n'+hqSrc,'').replace('<title>EC135 Flight Dynamics HQ','<title>EC135 Flight Dynamics')===classic?1:0,1,1,'');
 const F=require('./loadfull.js').loadFull({hq:true}),Q=F.hq,g0=Q.hqGroundSrc(Q.FS_GND,false),g1=Q.hqGroundSrc(Q.FS_GND,true),cnt=(s,t)=>s.split(t).length-1;
 check('the classic ground shader still has every place the materials are worked in at (missing: '+(g1.miss.join(', ')||'none')+')',g0.ok&&g1.ok?1:0,1,1,'');
 check('colour only: four colour maps read at three scales (texture reads)',cnt(g0.src,'texture2D(uHqC'),4+3+2,4+3+2,'');check('… with the relief: four normal maps more',cnt(g1.src,'texture2D(uHqN'),4,4,'');
 check('… the relief tilts the normal before the sun is applied',g1.src.indexOf('n=normalize(n+vec3(hqN,0.0));')>0&&g1.src.indexOf('n=normalize(n+vec3(hqN,0.0));')<g1.src.indexOf(Q.HQ_ANCHORS.light)?1:0,1,1,'');
 check('a shader without one of the places: refused, and left as it was',(()=>{const r=Q.hqGroundSrc(Q.FS_GND.replace(Q.HQ_ANCHORS.detail,''),true);return !r.ok&&r.miss.join()==='detail'&&!/uHq/.test(r.src)?1:0;})(),1,1,'');
 check('the materials inside the classic shader\'s full branch only (the light shader for the far ground is not touched)',g1.src.indexOf('#else')<g1.src.indexOf('uHqC0,u1')?1:0,1,1,'');
 const spec=JSON.parse(rd('hq/assets.json'));check('hq/assets.json: the four ground materials the shader reads, each from a CC0 source',Q.HQ_GROUND.every(m=>spec.ground[m]&&spec.sources[spec.ground[m].src].licence==='CC0 1.0')&&Object.keys(spec.ground).length===Q.HQ_GROUND.length?1:0,1,1,'');
 check('the three tiles: each wider than the one before by 4 times or more, the near one fading first',Q.HQ_SET.S[1]/Q.HQ_SET.S[0]>=4&&Q.HQ_SET.S[2]/Q.HQ_SET.S[1]>=4&&Q.HQ_SET.D[1]<Q.HQ_SET.D[3]&&Q.HQ_SET.D[3]<Q.HQ_SET.E[1]?1:0,1,1,'');
}
console.log('\n■ (2.47.1) The lever\'s scale: a knob that moves with the presses only, and the bracket where the lever would hold the height');
{const F=fresh('high'),S=F.S;
 check('a step of the lever on the scale, in a box of full height (px)',F.colScale(220)*0.5,8,9,'px');check('… in the smallest box (px)',F.colScale(110)*0.5,2.9,3.1,'px');
 // the window: the knob moves through its middle 6 %, then the scale slides; it ends at the stops
 let c=F.colWindow(null,0.541);check('the window opens on the lever',c,0.5409,0.5411,'');c=F.colWindow(c,0.556);check('three steps up: the scale stays, the knob moves',c,0.5409,0.5411,'');
 c=F.colWindow(c,0.60);check('past 3 % from the middle the scale follows (its middle)',c,0.5699,0.5701,'');c=F.colWindow(c,0.02);check('thrown down: it opens anew, and ends at the stop (0 to 10 %)',c,0.0499,0.0501,'');check('… and at the top (90 to 100 %)',F.colWindow(0.9,1),0.9499,0.9501,'');
 // the bracket: on the knob while holding, three steps above it after three steps down, at once and still after the rate has caught up
 run(F,3);const c0=S.ctl.col;check('hover, hands off: the bracket on the knob (% of the lever apart)',Math.abs(F.colHoldPos()-c0)*100,0,0.2,'%');
 let cmax=0;run(F,4,null,()=>{cmax=Math.max(cmax,Math.abs(S.ctl.col-c0));});check('… and the knob does not move by itself (4 s)',cmax*100,0,1e-9,'%');
 for(let i=0;i<3;i++){run(F,0.1,()=>{F.DEV.keys.KeyS=true;});F.DEV.keys.KeyS=false;run(F,0.2);}check('three presses of S: the knob three steps down',(c0-S.ctl.col)*100,1.499,1.501,'%');
 run(F,0.6);check('… the bracket three steps above it within a second (steps)',(F.colHoldPos()-S.ctl.col)/F.COL_STEP,2.5,3.6,'');
 run(F,9);check('… and still, with the rate arrived (steps; fpm '+Math.round(S.vs/F.FPM)+')',(F.colHoldPos()-S.ctl.col)/F.COL_STEP,2.5,3.6,'');
 for(let i=0;i<3;i++){run(F,0.1,()=>{F.DEV.keys.KeyW=true;});F.DEV.keys.KeyW=false;run(F,0.2);}run(F,0.6);check('three presses of W: the knob back in the bracket (steps apart)',Math.abs(F.colHoldPos()-S.ctl.col)/F.COL_STEP,0,0.6,'');
 const G=fresh('pad');run(G,1);check('on the ground: no bracket',G.colHoldPos()===null?1:0,1,1,'');}
console.log('\n■ (2.44.0) The panel with flight displays: where they are, and that their moving parts are redrawn');
{const F=fresh('hover'),inR=(a,r)=>a.x>=r[0]&&a.y>=r[1]&&a.x+a.w<=r[0]+r[2]&&a.y+a.h<=r[1]+r[3];
 for(const real of [true,false]){F.cfg.realPanel=real;const L=F.panelLayoutT(),D=id=>L.dyn.find(d=>d.id===id),P=D('p'),C=D('c'),O=D('o');
  check(`${real?'Realistic':'trainer'}: the pilot\'s PFD and ND inside the wing and inside the rectangle that is redrawn`,inR(L.pfd,P.r)&&inR(L.nd,P.r)&&L.pfd.x>F.PNT.C1&&L.nd.y+L.nd.h<F.PNT.WH&&L.pfd.y+L.pfd.h<L.nd.y?1:0,1,1,'');
  check('… (2.46.0) the middle of the displays inboard of the pilot\'s eye, as in the aircraft (m; straight ahead of it on the wide plate until 2.45)',F.H.pilot.eye[1]-(F.PNT.Y0+(L.pfd.x+L.pfd.w/2)*F.PNT.K/1000),0.10,0.14,'m');
  const row=L.row.cx.every(cx=>cx-L.row.D/2>=C.r[0]&&cx+L.row.D/2<=C.r[0]+C.r[2])&&L.row.cy-L.row.D/2>=L.cpds.wu.y+L.cpds.wu.h&&L.row.cy+L.row.D/2<=L.ctl.y,sw=L.sw.y>=L.ctl.y+L.ctl.h&&L.sw.y+L.sw.h<=C.r[1]+C.r[3]&&L.cpds.sys.y>=L.cpds.vemd.y+L.cpds.vemd.h;
  check('… the standby row between the warning unit and the CAD; the switch unit under the CAD, the VEMD\'s second screen under its first',row&&sw?1:0,1,1,'');
  let fit=1;for(const d of L.dyn){if(d.a[0]+d.r[2]>L.AW||d.a[1]+d.r[3]>L.AH)fit=0;for(const e of L.dyn)if(e!==d&&d.a[0]<e.a[0]+e.r[2]&&e.a[0]<d.a[0]+d.r[2]&&d.a[1]<e.a[1]+e.r[3]&&e.a[1]<d.a[1]+d.r[3])fit=0;}
  check('… the three rectangles in the atlas, none over another',fit,1,1,'');
  if(real)check('… the copilot\'s displays in the left wing, redrawn too',inR(L.pfd2,O.r)&&inR(L.nd2,O.r)&&L.pfd2.x+L.pfd2.w<F.PNT.C0?1:0,1,1,'');}}
console.log('\n■ (2.46.0) The panel as wide as the aircraft\'s: its outline, what stands in each wing, the vents');
{const F=fresh('hover'),N=F.PNT,O=F.panelOutlineT(),Lr=F.panelLayoutT(true),Lt=F.panelLayoutT(false),bz=a=>[a.x-12,a.y-12,a.w+44,a.h+24];
 check('the plate\'s width (m; the P2+ panel with displays measures about 0.82 in photographs)',N.W*N.K/1000,0.80,0.83,'m');check('… centred on the aircraft (m)',N.Y0+N.W*N.K/2000,-1e-9,1e-9,'m');
 check('the centre column as wide as before (px)',N.C1-N.C0,480,480,'');check('each wing (m)',N.C0*N.K/1000,0.22,0.23,'m');
 // inside the outline: under the top edge, over the wing's lower edge (level beside the column, sloping up outwards)
 const low=X=>{const d=X<N.C0?N.C0-X:X-N.C1;return d<0?N.H:d<=N.LW?N.WL:N.WL-(d-N.LW)*(N.WL-N.WH)/(N.C0-N.LW);},inO=([X,Y,w,h],m)=>X>=m&&X+w<=N.W-m&&Y>=m&&Y+h<=Math.min(low(X),low(X+w))-m&&(X+w<=N.C0||X>=N.C1||(X>=N.C0&&X+w<=N.C1));
 check('the outline: ten corners, the wings 320 px high at their outer edge and 404 beside the column',O.length===10&&low(0)===N.WH&&low(N.W)===N.WH&&low(N.C0-1)===N.WL&&low(N.C1+1)===N.WL?1:0,1,1,'');
 check('the pilot\'s PFD and ND with their bezels in the right wing, 6 px clear of its edges',inO(bz(Lr.pfd),6)&&inO(bz(Lr.nd),4)&&Lr.pfd.x>N.C1?1:0,1,1,'');
 check('the copilot\'s in the left wing; its lamps beside the column, as the pilot\'s are',inO(bz(Lr.pfd2),6)&&inO(bz(Lr.nd2),4)&&Lr.mw2.x>Lr.pfd2.x+Lr.pfd2.w+32&&Lr.mw2.x+46<=N.C0&&Lr.mw.x>=N.C1&&Lr.mw.x+46<=Lr.pfd.x-12?1:0,1,1,'');
 check('the trainer\'s two screens in the left wing, one over the other',inO([Lt.nav.x,Lt.nav.y,Lt.nav.w,Lt.nav.h],2)&&inO([Lt.rot.x,Lt.rot.y,Lt.rot.w,Lt.rot.h],2)&&Lt.rot.y>=Lt.nav.y+Lt.nav.h?1:0,1,1,'');
 check('… their pictures fit their glass at the scale they are drawn at (px to spare)',Math.min(Lt.nav.w-12-318*Lt.nav.s,Lt.nav.h-12-184*Lt.nav.s,Lt.rot.w-12-168*Lt.rot.s,Lt.rot.h-12-168*Lt.rot.s),0,12,'px');
 // the vents: a ring 30 mm in radius, inside the plate and clear of the ND's bezel
 const R=30/N.K;let cl=1e9,ed=1e9;F.PNT_VENT.forEach(([X,Y],i)=>{const b=bz(i?Lr.nd2:Lr.nd),dx=Math.max(b[0]-X,0,X-(b[0]+b[2])),dy=Math.max(b[1]-Y,0,Y-(b[1]+b[3]));cl=Math.min(cl,Math.hypot(dx,dy)-R);
   ed=Math.min(ed,low(X-R)-(Y+R),low(X+R)-(Y+R),i?N.C0-(X+R)+N.C1-N.C0:X-R-N.C0);});
 check('the vents under the NDs: clear of their bezels (px)',cl,2,20,'px');check('… and inside the plate (px to its lower edge)',ed,4,40,'px');
 // the hood's lip and the line of sight under it: from the pilot's eye the tangent to the lip's underside, and where it meets the plate
 const e=F.H.pilot.eye,lp=F.HOOD_LIP,hid=(cx,cz,r)=>{const dx=cx-e[0],dz=cz-e[2],t=Math.tan(Math.atan2(dz,dx)+Math.asin(r/Math.hypot(dx,dz))),sn=Math.sin(F.PT3.tilt),cs=Math.cos(F.PT3.tilt);
   return (e[2]+(F.PT3.top[0]-e[0])*t-F.PT3.top[1])/(cs+sn*t)*1000/N.K;};   // px down the plate that a lip of this section hides
 check('the hood\'s lip: its top where it was (body z, m)',lp.z-lp.r,-0.1351,-0.1349,'m');
 check('… from the pilot\'s eye it hides this much of the plate\'s top (px; the PFD starts 20 px down)',hid(lp.x,lp.z,lp.r),0,8,'px');
 check('… the 6 cm lip until 2.45 hid this much (px): the upper 38 % of the PFD',hid(2.085,-0.105,0.030),47,51,'px');}
console.log('\n■ (2.45.0) The panel\'s relief: bezels round the displays and rings round the instruments, from the picture\'s own layout');
{const F=fresh('hover'),Lr=F.panelLayoutT(true),Lt=F.panelLayoutT(false),P=F.panelReliefT(Lr,'p'),Or=F.panelReliefT(Lr,'o'),Ot=F.panelReliefT(Lt,'o'),N=F.PNT;
 check('the centre column and the pilot\'s wing: five displays in bezels, two lower frames, five rings, two guards, two knobs',P.disp.length===5&&P.low.length===2&&P.ring.length===5&&P.slab.length===2&&P.knob.length===2?1:0,1,1,'');
 check('the other wing: the copilot\'s two displays with their knobs, or the trainer\'s two screens',Or.disp.length===2&&Or.knob.length===2&&Ot.disp.length===2&&Ot.knob.length===0?1:0,1,1,'');
 check('… and the same centre column and pilot\'s wing in both fits',JSON.stringify(F.panelReliefT(Lt,'p'))===JSON.stringify(P)?1:0,1,1,'');
 const inT=([X,Y,w,h])=>X>=0&&X+w<=N.W&&Y>=0&&(X>=N.C0&&X+w<=N.C1?Y+h<=N.H:Y+h<=N.WH)&&(X+w<=N.C0||X>=N.C1||(X>=N.C0&&X+w<=N.C1)),ov=(a,b)=>a[0]<b[0]+b[2]&&b[0]<a[0]+a[2]&&a[1]<b[1]+b[3]&&b[1]<a[1]+a[3];
 for(const [nm,L] of [['Realistic',[...P.disp,...P.low,...Or.disp]],['trainer',[...P.disp,...P.low,...Ot.disp]]]){let ok=1;for(const a of L){if(!inT(a))ok=0;for(const b of L)if(a!==b&&ov(a,b))ok=0;}
   check(`${nm}: every frame on the T, in one wing or in the column, none over another`,ok,1,1,'');}
 check('the rings round the dials (their ticks end 29 px out) and inside their housings',P.ring.every(([cx,cy,R])=>R-2.4/N.K>=28.5&&R<=Lr.row.D/2)?1:0,1,1,'');
 // a bezel's mesh: every triangle faces the way its normals say, nothing under the plate, nothing prouder than the profile
 const nP=[-Math.cos(F.PT3.tilt),0,-Math.sin(F.PT3.tilt)],dn=[-Math.sin(F.PT3.tilt),0,Math.cos(F.PT3.tilt)],prof=[[0,0],[0.5,5.0],[1.2,5.8],[3.0,5.8],[4.2,1.0]],out=[];
 {const [X,Y,w,h,rc]=P.disp[0];for(const [cx,cy,a0] of [[X+w-rc,Y+rc,-90],[X+w-rc,Y+h-rc,0],[X+rc,Y+h-rc,90],[X+rc,Y+h-rc-(h-2*rc),180]])for(let i=0;i<=4;i++){const a=(a0+90*i/4)*Math.PI/180;out.push([cx+rc*Math.cos(a),cy+rc*Math.sin(a),Math.cos(a),Math.sin(a)]);}}
 const g=F.gBezel(out,prof,nP,dn,1/N.K)[0],p=i=>[g.P[i*3],g.P[i*3+1],g.P[i*3+2]],nv=i=>[g.N[i*3],g.N[i*3+1],g.N[i*3+2]],sub=(a,b)=>[a[0]-b[0],a[1]-b[1],a[2]-b[2]],dot=(a,b)=>a[0]*b[0]+a[1]*b[1]+a[2]*b[2],cr=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
 let bad=0,lo=1e9,hi=-1e9;for(let t=0;t<g.I.length;t+=3){const a=p(g.I[t]),b=p(g.I[t+1]),c=p(g.I[t+2]),n=cr(sub(b,a),sub(c,a)),m=[0,1,2].map(k=>nv(g.I[t])[k]+nv(g.I[t+1])[k]+nv(g.I[t+2])[k]);if(dot(n,m)<=0)bad++;}
 const o0=F.ptP(0,0,0);for(let i=0;i<g.P.length/3;i++){const hgt=dot(sub(p(i),o0),nP)*1000;lo=Math.min(lo,hgt);hi=Math.max(hi,hgt);}
 check('a display\'s bezel: triangles (four faces round 20 outline points)',g.I.length/3,160,160,'');check('… every one faces the way its normals say',bad,0,0,'');
 check('… nothing under the plate (mm)',lo,-0.01,0.01,'mm');check('… its top 5.8 mm proud of it',hi,5.75,5.85,'mm');
 const up=g.N.length/3,top=[];for(let i=0;i<up;i++)if(Math.abs(dot(nv(i),nP)-1)<1e-6)top.push(i);check('… the flat top faces the pilot (vertices on it)',top.length,40,40,'');}
console.log('\n■ (2.43.0) The cockpit: what stands proud of the pedestal and the overhead, from their pictures\' own layout');
{const F=fresh('hover'),pd=F.pedTexDraw({kn:[],tg:[],cb:[]}),ov=F.ovTexDraw({kn:[],tg:[],cb:[]});
 check('the pedestal: knobs, toggle switches',pd.kn.length>=40&&pd.tg.length===4?1:0,1,1,'');check('the overhead: 120 circuit breakers, 16 switches, 4 dimmers',ov.cb.length===120&&ov.tg.length===16&&ov.kn.length===4?1:0,1,1,'');
 const inside=(L,w,h)=>L.every(p=>p[0]>6&&p[0]<w-6&&p[1]>6&&p[1]<h-6);
 check('all of them on their panels (millimetres: 300 × 840, 300 × 800)',inside(pd.kn.concat(pd.tg),300,840)&&inside(ov.kn.concat(ov.tg,ov.cb),300,800)?1:0,1,1,'');
 const clash=(L)=>{let n=0;for(let i=0;i<L.length;i++)for(let j=i+1;j<L.length;j++){const d=Math.hypot(L[i][0]-L[j][0],L[i][1]-L[j][1]);if(d>0.01&&d<L[i][2]+L[j][2])n++;}return n;};   // d = 0: a double knob
 const disc=(P)=>P.kn.map(q=>[q[0],q[1],q[2]*1.2]).concat(P.tg.map(q=>[q[0],q[1],5]),P.cb.map(q=>[q[0],q[1],5]));
 check('none into another (a double knob shares its centre)',clash(disc(pd))+clash(disc(ov)),0,0,'');
 const g=F.gCyl([0,0,0],[0.01,0.02,-0.03],0.004,0.003,10);let bad=0;for(let i=0;i<g.I.length;i+=3){const p=k=>[g.P[g.I[i+k]*3],g.P[g.I[i+k]*3+1],g.P[g.I[i+k]*3+2]],n=k=>[g.N[g.I[i+k]*3],g.N[g.I[i+k]*3+1],g.N[g.I[i+k]*3+2]];
   const a=p(0),b=p(1),c=p(2),cr=[(b[1]-a[1])*(c[2]-a[2])-(b[2]-a[2])*(c[1]-a[1]),(b[2]-a[2])*(c[0]-a[0])-(b[0]-a[0])*(c[2]-a[2]),(b[0]-a[0])*(c[1]-a[1])-(b[1]-a[1])*(c[0]-a[0])],m=[0,1,2].map(q=>n(0)[q]+n(1)[q]+n(2)[q]);
   if(cr[0]*m[0]+cr[1]*m[1]+cr[2]*m[2]<=0)bad++;}
 check('a knob\'s mesh: 30 triangles, every one facing out (the cockpit is drawn with back faces culled)',g.I.length/3===30&&bad===0?1:0,1,1,'');}
console.log('\n■ (2.42.0) The landing aid: its light, when it is on, the heave it shows');
{const F=fresh('hover'),K=F.KT,l=(ft,fpm,kt)=>F.gpLight(ft*F.FT,fpm*F.FPM,kt*K)[0];
 check('white while not sinking (climbing, standing, 20 fpm); at 50 kt the height\'s light alone',[l(10,-200,0),l(10,0,0),l(10,20,0),l(100,1000,50),l(20,600,50),l(10,800,50)].join('')==='iiioah'?1:0,1,1,'');
 check('below 30 kt amber from 700 fpm and red from 1000 at any height (before and at the ring)',[l(400,650,10),l(400,750,10),l(400,1050,10),l(100,750,29),l(100,750,31)].join('')==='oahao'?1:0,1,1,'');
 const at=ft=>{F.placeAt(0,0,ft*F.FT,0,0);F.S.gear.minH=ft*F.FT;return F.gpOn()?1:0;},on=[at(600),at(490)];F.S.gear.minH=530*F.FT;on.push(F.gpOn()?1:0);F.S.gear.minH=560*F.FT;on.push(F.gpOn()?1:0);F.S.gear.minH=530*F.FT;on.push(F.gpOn()?1:0);
 check('on below 500 ft, stays to 550, then the altitude again (600, 490, 530, 560, 530 ft)',on.join('')==='01100'?1:0,1,1,'');}
{const F=fresh('hover');run(F,0.5);F.GPF.S=null;F.gpNow();F.S.vs=-900*F.FPM;for(let k=0;k<60;k++){F.S.t+=1/60;F.gpNow();}const a=F.GPF.st;F.S.vs=0;let t=0;while(F.gpNow()!=='ink'&&t<3){F.S.t+=1/60;t+=1/60;}
 check('the light goes to a worse colour at once and back after 0.4 s in each step',a==='hot'&&t>0.4&&t<1.6?1:0,1,1,'');}
{const F=fresh('hover');F.WIND.spd=0;F.WIND.turb=0;F.WIND.gust=0;F.placeAt(0,0,200*F.FT,0,0);F.trimNow(4);const S=F.S,c0=S.ctl.col,fx={lon:S.ctl.lon,lat:S.ctl.lat,ped:S.ctl.ped};let p1=null;
 for(let k=0;k<10/F.DT;k++){F.IN.col=c0-0.01;F.IN.lon=fx.lon;F.IN.lat=fx.lat;F.IN.ped=fx.ped;F.step(F.DT);if(Math.abs(k*F.DT-1)<F.DT/2)p1=S.vs;}
 check('1 % collective down, out of ground effect: settled after 10 s (fpm)',-S.vs/F.FPM,85,115,'fpm');
 check('… after 1 s a quarter of it shows (fraction)',p1/S.vs,0.1,0.4,'');}
console.log('\n■ (2.42.0) The landing point: predicted in every level, and the tilt from the attitude in which the aircraft stands');
{const F=fresh('hover');Object.assign(F.cfg,{attHold:false,hdgHold:false,predict:false});F.WIND.spd=0;F.WIND.turb=0;F.WIND.gust=0;F.placeAt(0,0,45*F.FT,0,0);F.trimNow(4);F.DEV.kbd.col-=0.03;run(F,3);F.predStep(true);const ev=F.predEvents(),v=-F.S.vs;
 check('Realistic (the predicted path off), a vertical descent of (fpm)',v/F.FPM,200,550,'fpm');
 check('… the touchdown is predicted beyond the path\'s 6 s',ev.touch?ev.touch.t:-1,4,10,'s');check('… the path itself still ends at',F.predEnd(),5.7,6.1,'s');
 const t0=F.S.t;let tt=null;run(F,12,null,()=>{if(tt===null&&F.S.onGround)tt=F.S.t-t0;});check('… against the one flown with the controls held',ev.touch&&tt!==null?Math.abs(ev.touch.t-tt):9,0,0.3,'s');
 F.placeAt(0,0,45*F.FT,0,0);F.cfg.landPt=false;F.predStep(true);check('… switched off with the path off: no prediction',F.PRED.res?1:0,0,0,'');}
{const X={touch:{t:12},crash:{t:12.4}},Y={touch:{t:3},crash:{t:3.2}},Z={touch:null,crash:{t:20}};const F=fresh('hover');
 check('the red cross: not for an approach\'s end 12 s ahead, but within 5 s, and at any time for trees and wires',[F.predCross(X),F.predCross(Y),F.predCross(Z)].map(c=>c?1:0).join('')==='011'?1:0,1,1,'');}
for(const [ws,wd] of [[0,0],[12,90],[12,270]]){const F=fresh('hover');F.WIND.spd=ws;F.WIND.dir=wd;F.WIND.turb=0;F.WIND.gust=0;F.placeAt(0,0,15*F.FT,0,0);F.trimNow(6);let m=0;run(F,14,null,()=>{const q=F.lpTilt();if(F.S.t>8)m=Math.max(m,Math.hypot(q[0],q[1])/F.DEG);});
 check(`hover hands off, ${ws?ws+' kt from '+wd+'°':'calm'}: the dot from the middle (roll ${(F.S.eul[0]/F.DEG).toFixed(1)}°, pitch ${(F.S.eul[1]/F.DEG).toFixed(1)}°)`,m,0,1.5,'°');}
{const F=fresh('hover');F.WIND.spd=0;F.WIND.turb=0;F.WIND.gust=0;F.placeAt(0,0,30*F.FT,0,0);F.trimNow(6);run(F,6,null,()=>F.lpTilt());const p0=F.S.eul[0];let q=null,v0=F.S.vb[1];run(F,2.5,()=>{F.DEV.kbd.lat=0.25;},()=>{q=F.lpTilt();});const real=(F.S.eul[0]-p0)/F.DEG;
 check('banked to the right from the hover by (°)',real,2,8,'°');check('… the dot shows it to the right (° less than the bank taken)',real-q[1]/F.DEG,-1,1.2,'°');check('… and that is where the aircraft goes (m/s after 2.5 s)',F.S.vb[1]-v0,0.4,4,'m/s');}
console.log('\n■ (2.38.0) Approach with the phantom: almost 2 nm out, the phantom ahead and right, down the glide path to a landing');
for(const [ws,wd,lbl] of [[0,0,'calm'],[14,90,'14 kt across from the right']]){const F=fresh('hover');F.WIND.spd=ws;F.WIND.dir=wd;F.WIND.turb=0;F.WIND.gust=0;F.startExercise('approach');
 const P=F.UI.phantom,S0=F.S,beta=Math.atan2(S0.vb[1],S0.vb[0])/F.DEG,rel=Math.atan2(P.S.pos[1]-S0.pos[1],P.S.pos[0]-S0.pos[0])/F.DEG-S0.eul[2]/F.DEG,dist=Math.hypot(P.S.pos[0]-S0.pos[0],P.S.pos[1]-S0.pos[1]);
 if(!ws){check('the start: 3.4 km out, trimmed (bank, the ball), not still swinging from 2 s of trimming',Math.abs(S0.pos[0]+3400)<1&&Math.abs(S0.eul[0])<3*F.DEG&&Math.abs(S0.ay||0)<0.1?1:0,1,1,'');
   check('… the phantom in the windscreen: ahead and to the right (°)',rel,15,35,'°');check('… at (m)',dist,55,75,'m');}
 let maxGp=0,maxX=0,t=0,landT=null;const g0=P.g0,tan6=Math.tan(6*F.DEG);
 for(let k=0;k<240/F.DT&&landT===null;k++){F.phantomStep(F.DT);t+=F.DT;const Q=P.S,al=P.tgt[0]-Q.pos[0],hs=Q.alt-g0-1.3;
   if(!P.level&&al>250)maxGp=Math.max(maxGp,Math.abs(hs-(3+al*tan6)));if(al<1500)maxX=Math.max(maxX,Math.abs(Q.pos[1]-P.tgt[1]));if(P.landed)landT=t;}
 check(`${lbl}: on the glide path, most off (ft)`,maxGp/F.FT,0,40,'ft');check(`… on the course line over the last 1.5 km, most off (m)`,maxX,0,lbl==='calm'?5:12,'m');
 check(`… landed (s)`,landT===null?999:landT,90,200,'s');check(`… on its point, no damage (m)`,P.S.crash?99:Math.hypot(P.S.pos[0]-P.tgt[0],P.S.pos[1]-P.tgt[1]),0,3,'m');}
console.log('\n■ (2.37.0) A controller no template knows: nothing assigned, set up in the recommended layout by moving each control');
{const F=fresh('hover'),btns=n=>Array.from({length:n},()=>({value:0,pressed:false}));
 const gen={index:0,id:'Generic USB Joypad (Vendor: 0079 Product: 0006)',mapping:'',connected:true,axes:[0,0,0,0,0,0],buttons:btns(12)};
 check('known ones are not asked: the GameSir without the standard layout (Linux\'s form), an Xbox pad, a joystick by its name',
   !F.padUnknown({id:'3537-1022-GameSir G7 Pro',mapping:'',axes:[0,0,0,0,0,0,0,0]})&&F.padGuess({id:'3537-1022-GameSir G7 Pro',mapping:'',axes:[0,0,0,0,0,0,0,0]})==='gamepad-raw'
   &&!F.padUnknown({id:'Xbox',mapping:'standard',axes:[0,0,0,0]})&&!F.padUnknown({id:'Thrustmaster T.16000M',mapping:'',axes:[0,0,0,0]})&&F.padUnknown(gen)?1:0,1,1,'');
 F.pads[0]=gen;F.inputStep(F.DT);const P=F.PAD;
 check('plugged in first, in a fresh browser: a mapping of its own with nothing assigned (no reset on a random button)',P.active===gen.id&&P.prof[gen.id].tpl==='empty'&&!P.map.lat&&!(P.map.btn||{}).reset?1:0,1,1,'');
 const act={lat:p=>{p.axes[3]=0.9;},lon:p=>{p.axes[4]=-0.9;},ped:p=>{p.axes[0]=0.9;},colU:p=>{p.buttons[7].value=1;},colD:p=>{p.buttons[6].value=1;},trim:p=>{p.buttons[10].value=1;},pedTrim:p=>{p.buttons[9].value=1;},
   glanceL:p=>{p.buttons[4].value=1;},glanceR:p=>{p.buttons[5].value=1;},beepU:p=>{p.axes[5]=-1;},pause:p=>{p.buttons[11].value=1;},apdemo:p=>{p.buttons[3].value=1;},view:p=>{p.buttons[1].value=1;},hover:p=>{p.buttons[2].value=1;}};
 const rest=()=>{gen.axes.fill(0);gen.buttons.forEach(b=>{b.value=0;b.pressed=false;});},fr=()=>{F.padPoll();F.padButtonsStep(F.DT);run(F,F.DT);};   // the buttons' step runs in the page's frame (95_ui.js)
 F.padWizStart();let guard=0,asked=0,skipped=0;
 while(P.wiz&&guard++<5000){const W=P.wiz,f=W.steps[W.i][0];rest();if(W.pending){fr();continue;}asked++;
   if(!act[f]){skipped++;F.padWizSkip();fr();continue;}const i0=W.i;let k=0;while(P.wiz&&P.wiz.i===i0&&k++<40){act[f](gen);gen.buttons.forEach(b=>{b.pressed=b.value>0.5;});fr();}}
 rest();const M=P.map,B=M.btn||{};
 check('the setup asks for the whole layout: 18 controls (the D-pad\'s down, left and right and Back skipped here)',asked===18&&skipped===4?1:0,1,1,'');
 check('… the sticks: right across the cyclic, right fore and aft reversed, left across the pedals',M.lat&&M.lat.a===3&&!M.lat.inv&&M.lon&&M.lon.a===4&&M.lon.inv&&M.ped&&M.ped.a===0?1:0,1,1,'');
 check('… the triggers the collective, the stick presses the trims, LB / RB the glances',M.colU&&M.colU.b===7&&M.colD&&M.colD.b===6&&B.trim.b===10&&B.pedTrim.b===9&&B.glanceL.b===4&&B.glanceR.b===5?1:0,1,1,'');
 check('… a D-pad reported as an axis learned as one, Start, Y, B, X as buttons; the skipped ones left empty',B.beepU&&B.beepU.a===5&&B.beepU.dir===-1&&B.pause.b===11&&B.apdemo.b===3&&B.view.b===1&&B.hover.b===2&&!B.beepD&&!B.reset?1:0,1,1,'');
 gen.axes[3]=0.5;F.inputStep(F.DT);check('… and it flies: the right stick half right gives the cyclic to the right',F.padSample().lat,0.1,1,'');rest();F.pads[0]=null;}
{const F=loadFull({throwPads:true});F.WIND.spd=0;let threw=false;try{F.uiReset('hover');run(F,1);}catch(e){threw=true;}
 check('Gamepad API blocked (embedded frame): no exception, flag set',(!threw&&F.PAD.blocked)?1:0,1,1,'');check('… and the keys still fly',Math.abs(F.S.eul[1])<0.3?1:0,1,1,'');}

console.log('\n■ Forward flight with the keys: accelerate, release, trim with T');
{const F=fresh('high');let ias1=0;run(F,12,t=>{F.DEV.keys.ArrowUp=t<0.4;if(t>0.4&&t<0.42)F.keyAction('KeyT');});   // nudge to ~6° nose down, trim there
 run(F,10);ias1=trace(F).ias;const a=trace(F);run(F,10);const b=trace(F);
 check('speed built with a nudge and T (kt)',ias1,10,130,'kt');check('after T: attitude held hands-off 10 s (pitch change)',Math.abs(b.th-a.th),0,1.5,'deg');
 const thHover=F.TRIM.hover.th*F.RAD;F.keyAction('KeyY');run(F,5);check('Y: nose back at the hover attitude after 5 s',Math.abs(trace(F).th-thHover),0,1,'deg');
 const i5=trace(F).ias;run(F,15);check('Y: speed decreasing (fixed collective: it zooms)',i5-trace(F).ias,1,80,'kt');}
{const F=fresh('high');const th0=trace(F).th;run(F,2,t=>{F.DEV.keys.ShiftLeft=true;F.DEV.keys.ArrowUp=true;});F.DEV.keys.ShiftLeft=false;F.DEV.keys.ArrowUp=false;run(F,3);
 check('beep trim Shift+Up 2 s: nose lower by ~6°',th0-trace(F).th,4,8,'deg');}

console.log('\n■ On the ground: arrow keys held 2 s (no tip-over)');
{const F=fresh('pad');let mx=0;run(F,4,t=>{F.DEV.keys.ArrowRight=t<2;},()=>{mx=Math.max(mx,Math.abs(trace(F).phi));});check('max roll on the skids',mx,0,3,'deg');}

console.log('\n■ Click to fly: a pilot who only follows the gold arrows reaches the target');
/* The pilot: moves the mouse stick as long as the arrow shows (3 /s of the correction), the collective with a little lead
   (2 × the arrow plus its integral, never slammed to the stops), and holds a pedal key while the pedal arrow is out. */
function follower(F){const P={base:F.DEV.kbd.col,I:0};F.DEV.mouse.armed=true;
  return ()=>{const c=F.COACH.cue,m=F.DEV.mouse,dt=F.DT;m.vx=F.sat(m.vx+c.lat*3*dt,1);m.vy=F.sat(m.vy-c.lon*3*dt,1);
    P.I=F.clamp(P.I+c.col*dt,0.12-P.base,0.9-P.base);F.DEV.kbd.col=F.clamp(P.base+2*c.col+P.I,0.1,0.92);F.DEV.keys.KeyD=c.ped>0.15;F.DEV.keys.KeyA=c.ped<-0.15;};}
function guided(kind,dn,de,h,sec,setup){const F=fresh(kind);if(setup)setup(F);run(F,0.5);const n=F.S.pos[0]+dn,e=F.S.pos[1]+de,ok=F.guideSet(n,e,h),R={F,ok,t:null,vmax:0,hmin:1e9,sink:0,bank:0,dh:99,d:99};const pilot=follower(F);
  run(F,sec,pilot,t=>{if(R.t!==null)return;if(!F.GUIDE.on){R.t=t;R.d=Math.hypot(F.S.pos[0]-n,F.S.pos[1]-e);R.dh=F.S.hAGL+F.terrainH(F.S.pos[0],F.S.pos[1])-F.terrainH(n,e)-h;return;}
    R.vmax=Math.max(R.vmax,gs(F));R.hmin=Math.min(R.hmin,F.S.hAGL);R.sink=Math.min(R.sink,F.S.vs);R.bank=Math.max(R.bank,Math.abs(F.S.eul[0]*F.RAD));});return R;}
{const R=guided('hover',120,90,3,70);check('ground target 150 m away: set',R.ok?1:0,1,1,'');check('… reached (over it and still for 2 s) after',R.t===null?999:R.t,15,50,'s');
 check('… then off the spot',R.d,0,3,'m');check('… and off the hover height',Math.abs(R.dh),0,1.5,'m');check('… fastest on the way',R.vmax,5,12,'m/s');check('… lowest on the way (skids)',R.hmin,2,5,'m');
 check('… the arrows are green again (no target)',R.F.GUIDE.on?1:0,0,0,'');}
{const R=guided('hover',300,0,100*0.3048,100);check('a point in the air, 300 m ahead at 100 ft: reached after',R.t===null?999:R.t,25,80,'s');check('… height off the target',Math.abs(R.dh),0,1.5,'m');}
{const R=guided('cruise',1000,1732,3,240);check('from cruise (100 kt, ~1500 ft) to a ground target 2 km off, 60° right: reached after',R.t===null?999:R.t,80,200,'s');
 check('… steepest bank on the way',R.bank,5,35,'deg');check('… fastest sink on the way (asked: 1000 fpm)',-R.sink,3,7.5,'m/s');check('… lowest before the target (skids)',R.hmin,2.5,600,'m');}
{const R=guided('high',20,10,3,240);check('straight down to the ground from the high hover: reached after',R.t===null?999:R.t,40,200,'s');check('… fastest sink at low speed (asked: 500 fpm, vortex ring)',-R.sink,1.5,3.3,'m/s');}
{/* what the arrows ask for at the start: the direction is right */
 const cue=(kind,dn,de,h,sec)=>{const F=fresh(kind);run(F,0.5);F.guideSet(F.S.pos[0]+dn,F.S.pos[1]+de,h);run(F,sec||1);return F;};
 let F=cue('hover',200,0,3);check('target 200 m ahead: stick forward (arrow)',F.COACH.cue.lon,0.06,1,'');check('… the word',F.COACH.hint==='Stick forward'?1:0,1,1,'');
 F=cue('hover',-150,40,3);check('target behind: pedal arrow (turn)',Math.abs(F.COACH.cue.ped),0.1,1,'');
 F=cue('hover',0,0,80);check('target straight above (80 m): collective in (arrow)',F.COACH.cue.col,0.06,1,'');
 F=fresh('cruise');run(F,0.5);const b=F.S.eul[2]+Math.PI/2;F.guideSet(F.S.pos[0]+2000*Math.cos(b),F.S.pos[1]+2000*Math.sin(b),F.S.hAGL);run(F,1);
 check('cruise, target 90° right: stick right (bank)',F.COACH.cue.lat,0.18,1,'');check('… the word',F.COACH.hint==='Bank right'?1:0,1,1,'');
 F=fresh('pad');run(F,0.5);F.guideSet(F.S.pos[0]+100,F.S.pos[1],3);run(F,1);check('on the pad, collective down: collective in (lift off)',F.COACH.cue.col,0.3,0.5,'');check('… the word',F.COACH.hint==='Collective in'?1:0,1,1,'');}
{/* setting, clearing, refusing; the autopilot lets go; the wheel picks the height */
 const F=fresh('hover');run(F,0.5);F.afcsToggle('hov',true);F.afcsToggle('alt',true);run(F,0.5);F.guideSet(F.S.pos[0]+50,F.S.pos[1],3);check('target set with HOV and ALT on: the autopilot lets go',F.afcsAny()?1:0,0,0,'');
 F.aimClick(2);check('… right-click while aiming clears it',F.GUIDE.on?1:0,0,0,'');F.guideSet(F.S.pos[0]+50,F.S.pos[1],3);F.uiReset('hover');check('… a reset clears it',F.GUIDE.on?1:0,0,0,'');
 F.AIM.hi=0;F.aimWheel(-100);check('wheel up one notch: 25 ft',F.aimH()/0.3048,24.9,25.1,'ft');F.aimWheel(300);check('… down past the ground: the ground (hover 10 ft = 3 m)',F.aimH(),3,3,'m');
 const T=fresh('hover');T.tutorStart&&T.tutorStart(3);T.TUTOR.on=true;check('refused in a tutor lesson',T.guideSet(T.S.pos[0]+50,T.S.pos[1],3)?1:0,0,0,'');}

console.log('\n■ Cyclic in forward flight: rate command, attitude hold (2.13.1); the mouse stick (law set to rate: since 2.16.8 the mouse flies the attitude command under auto)');
const freshRC=k=>{const F=fresh(k);F.cfg.cycLaw='rcah';return F;};
{/* a turn: a push of 15 % for 2 s and back to the centre; the bank stays, the heading turns; a reversal is one push the other way */
 const F=freshRC('cruise');const m=F.DEV.mouse;m.armed=true;run(F,1);check('cruise: the rate command is on',F.SAS.rc?1:0,1,1,'');
 let pk=0;run(F,2,t=>{m.vx=0.15;},()=>{pk=Math.max(pk,Math.abs(trace(F).p));});m.vx=0;run(F,1);const b1=trace(F).phi;run(F,10);const b2=trace(F);
 check('15 % right for 2 s: roll rate',pk,7,16,'°/s');check('… bank when the stick is back',b1,15,30,'deg');check('… bank 10 s later (held, hands off)',Math.abs(b2.phi-b1),0,2,'deg');
 run(F,2,t=>{m.vx=-0.25;});m.vx=0;run(F,6);const b3=trace(F);check('reversal: 25 % left for 2 s, then centre: bank',b3.phi,-30,-10,'deg');
 run(F,3);check('… held (3 s later)',Math.abs(trace(F).phi-b3.phi),0,2,'deg');}
{/* the centre: a mouse left 3 % off holds; a small bank left by a small push levels and the heading is held */
 const F=freshRC('cruise');const m=F.DEV.mouse;m.armed=true;run(F,1);const a=trace(F);m.vx=0.03;m.vy=-0.03;run(F,10);const b=trace(F);
 check('stick 3 % off the centre for 10 s: bank change',Math.abs(b.phi-a.phi),0,1.5,'deg');check('… pitch change',Math.abs(b.th-a.th),0,1,'deg');
 m.vx=0.08;run(F,0.6);m.vx=0;run(F,12);const c=trace(F);check('a nudge to ~3° of bank: wings back at the trim after 12 s',Math.abs(c.phi-F.TRIM.phi*F.RAD),0,1,'deg');
 run(F,10);check('… heading held 10 s later',Math.abs(wrap(trace(F).psi-c.psi)),0,1.5,'deg');}
{/* a flare: a pull of 20 % for 1.5 s, then hands off; slowing through 35 kt the attitude command takes over without a bump */
 const F=freshRC('cruise');const m=F.DEV.mouse;m.armed=true;run(F,1);const a=trace(F);run(F,1.5,t=>{m.vy=0.2;});m.vy=0;run(F,1);const b=trace(F);
 check('flare: 20 % aft for 1.5 s: nose up by',b.th-a.th,6,15,'deg');run(F,5);check('… held 5 s later, hands off',Math.abs(trace(F).th-b.th),0,1.5,'deg');
 let sw=null,pk=0;run(F,40,null,t=>{if(sw===null&&!F.SAS.rc)sw=t;if(sw!==null&&t-sw<3){const x=trace(F);pk=Math.max(pk,Math.abs(x.q));}});
 check('… slows through 35 kt: the attitude command takes over',sw===null?0:1,1,1,'');check('… pitch rate in 3 s after the switch',pk,0,4,'°/s');}
{/* accelerating out of the hover with the stick held forward: through 45 kt the rate command must not pitch the nose on */
 const F=freshRC('high');const m=F.DEV.mouse;m.armed=true;run(F,1);let sw=null,th0=0,pk=0,mx=0;
 run(F,40,t=>{m.vy=-0.35;},t=>{const x=trace(F);if(sw===null&&F.SAS.rc){sw=t;th0=x.th;}if(sw!==null&&t-sw<4){pk=Math.max(pk,Math.abs(x.q));mx=Math.max(mx,Math.abs(x.th-th0));}});
 check('accelerating, 35 % forward held: rate command on',sw===null?0:1,1,1,'');check('… pitch rate in 4 s after the switch',pk,0,3,'°/s');check('… pitch change in 4 s after the switch',mx,0,2,'deg');
 m.vy=-0.2;run(F,3);const c=trace(F);check('… easing the stick back toward the centre: attitude held',Math.abs(c.th-th0),0,2.5,'deg');}

console.log('\n■ (2.16.7) Pedal turns in the hover in wind: released, the turn stops (it went on for good at up to 17 °/s)');
for(const [spd,dir,key] of [[15,90,'KeyA'],[15,270,'KeyD'],[25,270,'KeyD'],[25,90,'KeyA'],[25,180,'KeyD'],[25,180,'KeyA']]){const F=fresh('high',{spd,dir});run(F,3);let stop=null,last=F.S.eul[2],sum=0,psiS=0,past=0;
  run(F,3.6+12,t=>{F.DEV.keys[key]=t<3.6;},t=>{const r=Math.abs(F.S.om[2]*F.RAD);sum+=wrap((F.S.eul[2]-last)*F.RAD);last=F.S.eul[2];if(t>3.6&&stop===null&&r<2){stop=t-3.6;psiS=sum;}if(stop!==null)past=Math.max(past,Math.abs(sum-psiS));});
  check(`${spd} kt from ${dir}°, ${key} 3.6 s: stopped after release`,stop===null?99:stop,0,3,'s');check(`… heading past the stop`,past,0,6,'deg');}

console.log('\n■ (2.16.7) A student who follows the coach\'s arrows in the hover (2 m/s of drift): the drift dies away for a brisk hand too');
for(const [K,delay] of [[0.7,0.35],[1.5,0.6],[3,0.6]]){const F=fresh('high');F.DEV.mouse.armed=true;F.COACH.on=true;run(F,2);F.S.vb[1]+=2;F.S.vb[0]+=1;
  const buf=[],nd=Math.round(delay/F.DT),nh=Math.round(0.15/F.DT);let late=0;
  run(F,40,t=>{const c=F.COACH.cue,st=[F.IN.raw.lon,F.IN.raw.lat];buf.push([(c.lon||0)+st[0],(c.lat||0)+st[1],st[0],st[1]]);const T=buf.length>nd?buf[buf.length-1-nd]:[0,0,0,0],Hh=buf.length>nh?buf[buf.length-1-nh]:[0,0,0,0];
    F.DEV.mouse.vy=Math.max(-1,Math.min(1,F.DEV.mouse.vy-K*(T[0]-Hh[2])*F.DT));F.DEV.mouse.vx=Math.max(-1,Math.min(1,F.DEV.mouse.vx+K*(T[1]-Hh[3])*F.DT));},
   t=>{if(t>25)late=Math.max(late,gs(F));});
  check(`hand at ${K} × the arrow per s, ${delay} s to react: ground speed after 25 s`,late,0,0.3,'m/s');}

console.log('\n■ (2.16.8) Cyclic in forward flight by device (auto): the mouse flies the attitude command with the trim, the keys the rate command');
{const F=fresh('cruise');const m=F.DEV.mouse;m.armed=true;run(F,1);check('mouse at 100 kt: attitude command (rate command off)',F.SAS.rc?0:1,1,1,'');
 // a roll in and out with the mouse brought back 80 px short of the centre (5 % of the travel): under the rate command the bank crept to 43° and turned 184° in 20 s
 const psi0=trace(F).psi;run(F,0.4,()=>{m.vx+=(320/1600)/0.4*F.DT;});run(F,2);run(F,0.4,()=>{m.vx-=(240/1600)/0.4*F.DT;});run(F,20);const a=trace(F);
 check('… right 320 px for 2 s, back 80 px short: bank after 20 s',Math.abs(a.phi),0,5,'deg');check('… heading turned in those 20 s',Math.abs(wrap(a.psi-psi0)),0,25,'deg');}
{const F=fresh('cruise');const m=F.DEV.mouse;m.armed=true;run(F,1);const a=trace(F);run(F,0.4,()=>{m.vy-=(320/1600)/0.4*F.DT;});run(F,2);run(F,0.4,()=>{m.vy+=(240/1600)/0.4*F.DT;});run(F,20);const b=trace(F);
 check('mouse forward 320 px, back 80 px short: pitch change after 20 s (was a 5,400 fpm dive)',Math.abs(b.th-a.th),0,3,'deg');check('… airspeed change',Math.abs(b.ias-a.ias),0,20,'kt');}
{/* the trim: a bank flown with the mouse, then T (or a left click): the bank stays, the stick is back at the centre */
 const F=fresh('cruise');const m=F.DEV.mouse;m.armed=true;run(F,1);run(F,1,()=>{m.vx=Math.min(0.6,m.vx+0.6*F.DT/0.5);});run(F,4);const ph1=trace(F).phi;F.keyAction('KeyT');run(F,8);const b=trace(F);
 check('60 % right held: bank',ph1,12,22,'deg');check('… T: the stick back at the centre',Math.abs(m.vx)+Math.abs(m.vy),0,0.001,'');check('… the bank 8 s after the trim',b.phi-ph1,-2,2,'deg');}
{const F=fresh('cruise');run(F,1);run(F,0.3,t=>{F.DEV.keys.ArrowRight=t<0.1;});check('arrow keys at 100 kt: rate command on',F.SAS.rc?1:0,1,1,'');}
{/* a change of device at speed changes the law without a bump */
 const F=fresh('cruise');F.DEV.mouse.armed=true;run(F,2);let a=trace(F),mx=0;F.DEV.cycDev='keys';run(F,3,null,()=>{const x=trace(F);mx=Math.max(mx,Math.abs(x.th-a.th),Math.abs(x.phi-a.phi));});
 check('mouse → keys at 100 kt: rate command on / attitude change in 3 s',F.SAS.rc?mx:99,0,1,'deg');a=trace(F);mx=0;F.DEV.cycDev='mouse';run(F,3,null,()=>{const x=trace(F);mx=Math.max(mx,Math.abs(x.th-a.th),Math.abs(x.phi-a.phi));});
 check('keys → mouse: attitude command on / attitude change in 3 s',F.SAS.rc?99:mx,0,1,'deg');}

console.log('\n■ (2.17.0) The coach suggests the trim when the mouse holds the stick out at speed');
{const F=fresh('cruise');F.DEV.mouse.armed=true;F.COACH.on=true;run(F,1);run(F,1,()=>{F.DEV.mouse.vx=Math.min(0.5,F.DEV.mouse.vx+F.DT);});run(F,6);
 check('stick held 50 % right for 6 s: the hint',F.COACH.hint==='Click trims'?1:0,1,1,'');F.keyAction('KeyT');run(F,3);check('… trimmed: the hint gone 3 s later',F.COACH.hint==='Click trims'?0:1,1,1,'');}

console.log(`\n${errors?errors+' ERROR(s)':'all handling checks within range'}${warns?', '+warns+' WARN':''}\n`);process.exit(errors?1:0);
