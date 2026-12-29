/* Tutor regression: an ideal student (simple controllers on the axes the
   lesson hands over) must be able to pass every step within a time
   limit while the locked axes are flown by the tutor's autopilot. */
/* The real code, all of it (test/loadfull.js): the same reset hand-over,
   tutor and control laws as the browser. Only the student is simulated. */
const {loadFull}=require('./loadfull.js');
const E=loadFull();E.WIND.spd=0;E.WIND.turb=0;
const {IN,cfg,AP,TUTOR,LESSONS,tutorStart,tutorStep,tutorNext,step,DT,KT,FT,FPM,RAD,DEG,wrapPi,clamp,sat,terrainH,qmat,mrot}=E;
/* ideal student: goal = {alt (m AGL) | land, pos [n,e], hdg (deg), ias (kt), climbTo (ft)} */
const ST={ci:0,ai:0,ei:0};
/* (2.34.0) goals that change as it flies: a ring of the circuit (aim 150 m short of it along its line, then through it), the
   guided approach (the bearing to the point, the half-circle's speed, the vertical speed of the height cue), a hover or a stop
   where the step began */
function resolve(g0,dt){const S=E.S;if(!(g0.gate!==undefined||g0.boss||g0.here||g0.stop||g0.cue||g0.box||g0.setBox))return g0;const g=Object.assign({},g0);
  /* (2.35.0) the cue trainer: the circle on a mark (on the pole: the attitude whose acceleration puts it there, trimmed by what
     the circle shows); the box's point; the box set with a tap of M */
  if(g0.cue){const C=E.tCue(0).c;ST.cu=ST.cu||[0,0];for(let i=0;i<2;i++)ST.cu[i]=clamp(ST.cu[i]+(g0.cue[i]-C[i])*dt*0.8,-3,3);
     const af=(g0.cue[0]+ST.cu[0])*KT,ar=(g0.cue[1]+ST.cu[1])*KT;g.att={th:(E.TRIM.th-Math.atan(af/9.81))*RAD,phi:(E.TRIM.phi+Math.atan(ar/9.81))*RAD};}
  if(g0.box){const b=TUTOR.bp||[S.pos[0],S.pos[1]];g.pos=[b[0],b[1]];}
  if(g0.setBox){if(!E.HC.box)E.hoverPointHere();if(!g0.at)g0.at=[S.pos[0],S.pos[1]];g.pos=g0.at;g.alt=3;}
  if(g0.gate!==undefined){const G=LESSONS[TUTOR.li].gates[g0.gate],c=E.tGateC(G),a=G[3]*DEG,s=(S.pos[0]-c[0])*Math.cos(a)+(S.pos[1]-c[1])*Math.sin(a),k=s<-150?-150:60,
     an=c[0]+k*Math.cos(a),ae=c[1]+k*Math.sin(a);g.hdg=Math.atan2(ae-S.pos[1],an-S.pos[0])*RAD;g.climbTo=G[2];}
  if(g0.boss){const gp=TUTOR.gp,d=Math.hypot(gp[0]-S.pos[0],gp[1]-S.pos[1]),vt=E.hcTargetSpeed(d);g.hdg=Math.atan2(gp[1]-S.pos[1],gp[0]-S.pos[0])*RAD;
     if(d<120||vt<12*KT)return {pos:gp,alt:3,hdg:g.hdg};g.ias=vt>0?vt/KT:60;const T=E.hcTargetHeight(S.hAGL/FT);if(T){g.vsT=T.vs*FPM;g.climbTo=T.h;}else g.climbTo=500;}
  if(g0.here){if(!g0.at)g0.at=[S.pos[0],S.pos[1],S.hAGL];g.pos=[g0.at[0],g0.at[1]];g.alt=g0.at[2];}
  if(g0.stop){if(!g0.at){const R=qmat(S.q),v=mrot(R,S.vb),m=Math.hypot(v[0],v[1])||1;g0.at=[S.pos[0]+v[0]/m*250,S.pos[1]+v[1]/m*250,S.hAGL];}g.pos=[g0.at[0],g0.at[1]];g.alt=g0.at[2];}
  return g;}
function student(g,dt){g=resolve(g,dt);const S=E.S,[phi,th,psi]=S.eul,[p,q,r]=S.om;
  // collective
  if(!TUTOR.lockCol){
    if(g.land){IN.col=S.onGround?0:clamp(0.50-0.08*(S.vs+0.5)+ST.ci,0,1);ST.ci=clamp(ST.ci-(S.vs+0.5)*dt*0.02,-0.3,0.3);}
    else if(g.ias!==undefined){const vsT=g.vsT!==undefined?clamp(g.vsT,-5,4):clamp(((g.climbTo||500)*FT-S.hAGL)*0.3,-3,4);ST.ci=clamp(ST.ci+(vsT-S.vs)*dt*0.01,-0.3,0.3);IN.col=clamp(0.48+0.04*(vsT-S.vs)+ST.ci,0,1);}
    else{const vsT=clamp((g.alt-S.hAGL)*0.5,-1.5,1.5);ST.ci=clamp(ST.ci+(vsT-S.vs)*dt*0.01,-0.3,0.4);IN.col=clamp(0.50+0.05*(vsT-S.vs)+ST.ci,0,1);}}
  // pedals
  if(!TUTOR.lockPed){
    if(g.ball&&S.ias>35*KT){const rCo=9.81*Math.tan(clamp(phi,-1.2,1.2))/Math.max(S.ias,15),ay=S.ay||0;   // (2.34.0) at speed the feet keep the ball in the middle, as a pilot's do
      ST.pb=clamp((ST.pb||0)-ay*dt*0.10,-0.8,0.8);IN.ped=sat(E.TRIM.ped+ST.pb-0.10*ay+0.9*(rCo-r),1);}
    else{const e=wrapPi((g.hdg||0)*DEG-psi);ST.pi=clamp((ST.pi||0)+e*dt*0.6,-0.5,0.5);IN.ped=sat(1.6*e-0.7*r+E.TRIM.ped+ST.pi,1);}   // feet find the trim pedal plus a slow correction
    if(g.pulse&&ST.tt>0.3&&ST.tt<1.5)IN.ped=sat(IN.ped+g.pulse,1);}
  // cyclic: position or speed hold through attitude
  if(!TUTOR.lockLon||!TUTOR.lockLat){let thC,phC;
    if(g.follow&&TUTOR.target)g={pos:TUTOR.target};
    if(g.att){thC=(g.att.th||0)*DEG;phC=(g.att.phi||0)*DEG;ST.ai=clamp(ST.ai+(th-thC)*dt*0.4,-0.3,0.3);}
    else if(g.ias!==undefined){const u=S.vb[0];thC=clamp(-0.05*(g.ias*KT-u)-ST.ai,-0.3,0.25);ST.ai=clamp(ST.ai+(g.ias*KT-u)*dt*0.01,-0.2,0.2);
      const vyT=g.track?clamp(-S.pos[1]*0.2,-5,5):0;phC=clamp(0.05*(vyT-S.vb[1])+(g.hdg!==undefined?0.6*wrapPi(g.hdg*DEG-psi):0),-0.4,0.4);if(g.bank!==undefined)phC=g.bank*DEG;}
    else{const R=qmat(S.q),vN=mrot(R,S.vb);const pos=g.pos||[0,0];const vNc=g.vel?g.vel[0]:clamp((pos[0]-S.pos[0])*0.35,-4,4),vEc=g.vel?g.vel[1]:clamp((pos[1]-S.pos[1])*0.35,-4,4);   // (2.35.0) or a drift to hold
      const cps=Math.cos(psi),sps=Math.sin(psi);const evx=(vNc-vN[0])*cps+(vEc-vN[1])*sps,evy=-(vNc-vN[0])*sps+(vEc-vN[1])*cps;
      ST.ai=clamp(ST.ai+evx*dt*0.004,-0.12,0.12);ST.ei=clamp(ST.ei+evy*dt*0.004,-0.12,0.12);thC=clamp(-0.06*evx-ST.ai,-0.3,0.3);phC=clamp(0.06*evy+ST.ei,-0.3,0.3);}
    /* a hand knows where the stick sits in the hover: trim feed-forward plus its own slow integrator */
    if(g.ias===undefined&&!g.att){thC+=E.TRIM.th;phC+=E.TRIM.phi;}
    ST.li=clamp((ST.li||0)+(th-thC)*dt*0.8,-1,1);ST.ri=clamp((ST.ri||0)+(phC-phi)*dt*0.8,-1,1);
    if(!TUTOR.lockLon)IN.lon=sat(E.TRIM.lon+ST.li+2.2*(th-thC)+0.55*q,1);if(!TUTOR.lockLat)IN.lat=g.freeLat?ST.latHeld:sat(E.TRIM.lat+ST.ri+2.4*(phC-phi)-0.5*p,1);if(!g.freeLat)ST.latHeld=IN.lat;}
}
const GOALS={
  'The collective':[{alt:3},{alt:3},{alt:3},{alt:10,then:{alt:3}},{land:true}],
  'The pedals':[{hdg:90},{hdg:270},{hdg:0}],
  'Calm hover':[{hands:true},{nudge:[0.2,0]},{pos:[0,0]},{pos:[0,0]}],
  'Why the stick is hard':[{manual:true},{manual:true},{demo:true},{att:{th:-5}},{att:{th:5}},{att:{th:3}}],
  'One axis: fore and aft':[{pos:[0,0]},{pos:[25,0]},{pos:[0,0]}],
  'One axis: sideways':[{pos:[0,0]},{pos:[0,20],then:{pos:[0,0]}}],
  'Both axes as attitude':[{pos:[0,0]},{follow:true},{pos:[0,0]}],
  'The stick as velocity':[{pos:[25,0]},{pos:[0,0]},{pos:[0,0]},{pos:[25,0],then:{pos:[0,0]}}],
  'The raw stick':[{pos:[0,0]},{pos:[0,0]},{pos:[0,0]},{pos:[25,0]},{pos:[0,0]}],
  'All together':[{alt:3,pos:[0,0]},{land:true,pos:[0,0]}],
  'Transition to forward flight':[{ias:60,climbTo:350},{ias:60,climbTo:500},{ias:60,climbTo:500,bank:20},{ias:60,climbTo:500,hdg:180}],
  'Approach and landing':[{ias:40,climbTo:200,hdg:0,track:true},{alt:3,pos:[0,0]},{land:true,pos:[0,0]}],
  'Speed: faster and slower':[{ias:90,climbTo:500,hdg:0},{ias:60,climbTo:500,hdg:0},{ias:40,climbTo:500,hdg:0},{ias:80,climbTo:500,hdg:0}],
  'Turns in forward flight':[{ias:70,climbTo:500,bank:20,ball:true},{ias:70,climbTo:500,hdg:90,ball:true},{ias:70,climbTo:500,bank:-20,ball:true},{ias:70,climbTo:500,hdg:0,ball:true}],
  'The quick stop':[{ias:70,climbTo:150},{att:{th:16},here:true},{here:true}],
  'A circuit':[{gate:0,ias:60,ball:true},{gate:1,ias:65,ball:true},{gate:2,ias:70,ball:true},{gate:3,ias:60,ball:true},{gate:4,ias:60,ball:true},{gate:5,ias:45,ball:true},{gate:6,ias:30,ball:true},{alt:3,pos:[0,0]},{land:true,pos:[0,0]}],
  'Guided approach to a point of your choice':[{setGuide:[190,484]},{boss:true,ball:true},{boss:true,ball:true},{boss:true,ball:true},{boss:true,ball:true},{land:true,pos:[190,484]}],
  'Without the attitude hold':[{ias:70,climbTo:500,ball:true},{ias:70,climbTo:500,pulse:0.35,freeLat:true},{ias:70,climbTo:500,bank:0,ball:true},{ias:70,climbTo:500,bank:20,ball:true},{ias:70,climbTo:500,bank:0,ball:true},{stop:true}],
  'Cues: the circle':[{manual:true},{cue:[3,0]},{cue:[0,3]},{cue:[-2,-2]},{cue:[0,0]}],
  'Cues: the line and the circle':[{vel:[0,0]},{vel:[0,0]},{vel:[3*KT,0]},{vel:[0,0]}],
  'Cues: the box, the height and the heading':[{setBox:true},{box:true,alt:3},{box:true,alt:30*FT},{box:true,alt:3},{box:true,alt:3,hdg:90}],
  'Cues: a landing without a view':[{boss:true,ball:true},{boss:true,ball:true},{boss:true,ball:true},{land:true,pos:[0,0]}],
  'Cues: the arrows':[{pos:[0,0],alt:3},{pos:[0,0],alt:3}],
};
let fail=0;
for(let li=1;li<LESSONS.length;li++){if(process.env.ONLY&&!LESSONS[li].title.includes(process.env.ONLY))continue;
  tutorStart(li);ST.li=ST.ri=ST.pi=0;const L=LESSONS[li];console.log(`■ ${L.title}`);
  const goals=GOALS[L.title];if(!goals){console.log('  ERROR no goals for lesson');fail++;continue;}
  for(let si=0;si<L.steps.length;si++){
    if(TUTOR.si!==si){console.log(`  ERROR expected step ${si}, tutor is at ${TUTOR.si}`);fail++;break;}
    let g=Object.assign({},goals[si]||{}),t=0,limit=L.chapter?200:L.title.startsWith('Transition')||L.title.startsWith('Approach')?120:60;ST.ci=ST.ai=ST.ei=0;ST.tt=0;ST.cu=null;
    if(g.setGuide){E.guideSet(g.setGuide[0],g.setGuide[1],3);g={ias:60,climbTo:500,hdg:0};}
    if(g.manual){tutorNext();console.log(`  OK    step ${si+1}: manual`);continue;}
    if(g.hands||g.nudge){/* hands-off or a scripted nudge through the SAS */E.SAS.init=false;}
    const t0=E.S.t;
    while(TUTOR.si===si&&!TUTOR.lessonDone&&t<limit){
      if(g.then&&TUTOR.flag)g=g.then;
      if(g.hands||g.nudge){const raw={col:IN.col,lon:(g.nudge&&t>0.5&&t<1.3)?g.nudge[0]:0,lat:0,ped:0,att:false};const o=E.sasApply(DT,raw);IN.lon=o.lon;IN.lat=o.lat;IN.ped=o.ped;}
      else if(!g.demo)student(g,DT);tutorStep(DT);step(DT);t+=DT;ST.tt=t;
      if(process.env.TRACE&&L.title===process.env.TRACE&&si===+(process.env.STEP||0)&&Math.round(t/DT)%720===0){const S=E.S;console.log(`    t ${t.toFixed(0)} N ${S.pos[0].toFixed(1)} E ${S.pos[1].toFixed(1)} vb ${S.vb[0].toFixed(2)} ${S.vb[1].toFixed(2)} th ${(S.eul[1]*RAD).toFixed(1)} phi ${(S.eul[0]*RAD).toFixed(1)} lon ${IN.lon.toFixed(2)} lat ${IN.lat.toFixed(2)} apE ${E.AP.posE} hold ${TUTOR.hold.toFixed(1)}`);}
      if(L.title.startsWith('Approach')&&si===0){/* approach: descend toward the pad */ g.climbTo=Math.max(60,Math.hypot(E.S.pos[0],E.S.pos[1])*0.11/FT);}
    }
    const ok=TUTOR.si!==si||TUTOR.lessonDone;
    console.log(`  ${ok?'OK   ':'ERROR'} step ${si+1}: ${(t).toFixed(1)} s  (agl ${E.S.hAGL.toFixed(1)} m, ias ${(E.S.ias/KT).toFixed(0)} kt, hdg ${(E.S.eul[2]*RAD).toFixed(0)}, d ${Math.hypot(E.S.pos[0],E.S.pos[1]).toFixed(1)} m${E.S.crash?', CRASH '+E.S.crash:''})`);
    if(!ok){fail++;break;}
  }
}
console.log(fail?`${fail} step(s) not passable`:'all tutor steps passable');process.exit(fail?1:0);
