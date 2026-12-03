/* ═══════════════ PILOT MODELS ═══════════════
   One cascaded controller serves three purposes: the phantom that flies
   the exercises, the trim finder in the harness, and the stability
   augmentation the human can switch on. Inner loops command attitude
   with rate damping, outer loops command velocity, collective holds
   height or vertical speed with rotor-speed protection, pedals hold
   heading in the hover and centre the ball in forward flight. Gains are
   in control units per rad, rad/s, m/s. */
/* integrator range of the pedal: more travel on the anti-torque side (right pedal for a clockwise rotor, left for the EC135's counterclockwise one) */
const pedLim=v=>H.rotor.s>0?clamp(v,-0.5,0.9):clamp(v,-0.9,0.5);
const AP_MAIN={
  on:false, mode:'hover',
  vN:0,vE:0,      // wanted ground velocity, NED (hover / translation)
  posN:null,posE:null,   // wanted position; when set, the velocity command comes from the position error
  ias:0,          // wanted airspeed (cruise)
  alt:null,vs:0,  // wanted altitude (m) or vertical speed (m/s) when alt is null
  hdg:0,          // wanted heading (rad)
  auto:false,     // autorotation: collective for NR, no height loop
  int:{lon:0,lat:0,col:0,ped:0,attL:0,attR:0},
  out:{col:0.5,lon:0,lat:0,ped:0},
};
const AP=AP_MAIN;
/* Bumpless engage: the autopilot takes over from the controls as they
   are. Its integrators are set so that its first output equals the
   present stick, pedal and collective; without this it would start from
   zero and spend seconds finding a trim that is 38 % aft of centre. */
function apBumpless(A){A=A||AP_MAIN;const [phi,th]=S.eul,[p,q]=S.om;
  A.int.lon=0;A.int.lat=0;
  A.int.attL=clamp(S.ctl.lon-2.2*th-0.55*q,-1.2,1.2);
  A.int.attR=clamp(S.ctl.lat+2.4*phi+0.5*p,-1.2,1.2);
  A.int.col=clamp(S.ctl.col-0.50,-0.3,0.4);
  A.int.ped=pedLim(S.ctl.ped);
}
function apClone(){const a=JSON.parse(JSON.stringify(AP_MAIN));a.on=true;return a;}
function apStep(dt,apo){
  const AP=apo||AP_MAIN;   // the shadow autopilot of the coach passes its own object
  if(AP.pOnly){for(const k in AP.int)AP.int[k]=0;}   // proportional only: the coach wants the correction, not the trim
  const [phi,th,psi]=S.eul, [p,q,r]=S.om;
  const R=qmat(S.q), vN=mrot(R,S.vb);
  const cps=Math.cos(psi),sps=Math.sin(psi);
  // velocity error in body-horizontal axes
  let evx,evy;
  if(AP.mode==='cruise'){
    evx=AP.ias*KT-S.ias; evy=0;
  }else{
    if(AP.posN!==null)AP.vN=clamp((AP.posN-S.pos[0])*0.35,-4,4);
    if(AP.posE!==null)AP.vE=clamp((AP.posE-S.pos[1])*0.35,-4,4);
    const dN=AP.vN-vN[0], dE=AP.vE-vN[1];
    evx=dN*cps+dE*sps; evy=-dN*sps+dE*cps;
  }
  // outer loop: attitude commands from velocity error (with a little integral against trim drift)
  const cruise=S.ias>25*KT&&AP.mode!=='hover';   // (2.16.6) the hover mode keeps its ground-speed loops in a wind above 25 kt (it dropped the lateral one there and drifted 5 m/s in 35 kt, test/stress.js S2)
  if(!AP.freezeInt&&!AP.pOnly){AP.int.lon=clamp(AP.int.lon+evx*dt*(cruise?0.01:0.004),-0.2,0.2);
  AP.int.lat=clamp(AP.int.lat+evy*dt*0.004,-0.12,0.12);}
  /* Cruise: the bank holds the heading (straight flight), the pedals hold
     the balance. A pilot centres the ball in cruise, wings level; the
     fuselage then flies with the sideslip whose side force balances the
     tail's anti-torque force (~5° at 100 kt). At low speed that sideslip
     would grow with 1/q (~25° at 40 kt), so there the nose is kept on the
     flight path instead (yaw string straight), with ~2° of bank against
     the tail force and the ball slightly off, as in the hover. Blended
     from 40 to 80 kt; the pilot aids (sasApply) use the same blend.
     Flying zero sideslip at cruise speed would need ~5° of bank at 135 kt.
     (Until 1.8 the cruise mode held the wings level and turned the ball
     slowly toward the centre: within a minute it never got there, and the
     pedal hit the integrator limit at high speed.) */
  let ePsi=0;
  /* the bank integrator trims out a steady heading error (the trim bank against the tail force); it
     waits while a new heading is being captured, so a 10° change does not wind it up into an overshoot */
  if(AP.mode==='cruise'&&cruise&&Number.isFinite(AP.hdg)){ePsi=wrapPi(AP.hdg-psi);if(!AP.freezeInt&&!AP.pOnly&&Math.abs(ePsi)<3*DEG)AP.int.lat=clamp(AP.int.lat+ePsi*dt*0.02,-0.12,0.12);}
  // attitude commands; thTrim/phTrim let a proportional-only user (the coach) supply the trim attitude the integrators would hold
  const thC=clamp(-(cruise?0.05:0.06)*evx-AP.int.lon+(AP.thTrim||0),-0.35,0.30);
  const phC=clamp((cruise?0.0:0.06)*evy+1.0*ePsi+AP.int.lat+(AP.phTrim||0),-0.35,0.35);
  // inner loop: attitude hold with rate damping
  // attitude integrators: the trimmed stick moves with speed (speed stability), the loop has to follow it
  if(!AP.pOnly){AP.int.attL=clamp((AP.int.attL||0)+(th-thC)*dt*0.6,-1.2,1.2);
  AP.int.attR=clamp((AP.int.attR||0)+(phC-phi)*dt*0.6,-1.2,1.2);}
  let lon=2.2*(th-thC)+0.55*q+AP.int.attL;   // stick forward = nose down: positive lon lowers theta
  let lat=2.4*(phC-phi)-0.5*p+AP.int.attR;
  // collective: height or vertical speed, then NR protection
  let vsC=AP.alt!==null?clamp((AP.alt-S.alt)*0.25,-5,5):AP.vs;
  let col;
  if(AP.auto){
    // autorotation: collective holds NR in the band, cyclic holds speed
    const nrC=100;
    AP.int.col=clamp(AP.int.col+(S.NR-nrC)*dt*0.004,-0.2,0.35);
    col=0.22+0.018*(S.NR-nrC)+AP.int.col;
  }else{
    // integrator frozen at the power limit: the pilot does not keep pulling into a drooping rotor
    const limited=S.NR<H.nr.minPowerOn+0.5||S.eng.fli>10.8;
    if(!limited&&!AP.pOnly)AP.int.col=clamp(AP.int.col+(vsC-S.vs)*dt*(AP.kci||0.004),-0.3,0.4);   // kci: the AFCS's V/S mode trims faster
    col=0.50+0.03*(vsC-S.vs)+AP.int.col;
    if(S.NR<H.nr.minPowerOn+0.5)col-=0.08*(H.nr.minPowerOn+0.5-S.NR);   // overpitch protection
    if(S.eng.fli>11)col-=0.05*(S.eng.fli-11);                              // stay below take-off power
  }
  // pedals: heading in hover, ball in cruise
  let ped;
  if(AP.mode==='cruise'&&cruise){
    const wb=sm(40*KT,80*KT,S.ias), va=vsub(S.vb,S.windB), beta=Math.atan2(va[1],Math.max(Math.abs(va[0]),1));
    const e=wb*(-S.ay)*0.15+(1-wb)*beta*1.0;                                    // right pedal yaws the nose right for either rotor sense
    if(!AP.pOnly)AP.int.ped=clamp(AP.int.ped+e*dt,-0.95,0.95);ped=-0.10*wb*S.ay+(1-wb)*1.0*beta-0.35*r+AP.int.ped;}
  else{const e=wrapPi(AP.hdg-psi);if(!AP.pOnly)AP.int.ped=pedLim(AP.int.ped+e*dt*0.25);ped=2.0*e-0.8*r+AP.int.ped;}
  AP.att={th:thC,ph:phC};   // (2.16.7) the attitude it wants: the coach turns it into a stick position under the attitude command
  AP.out={col:clamp(col,0,1),lon:sat(lon,1),lat:sat(lat,1),ped:sat(ped,1)};
  return AP.out;
}
/* ═══ Trim and stability augmentation for the human ═══
   TRIM is what the aircraft needs to stand still: attitude (nose up,
   right skid low) and the stick, pedal and collective that hold it. It
   is seeded with the type's hover trim, set exactly whenever the
   autopilot hands over a trimmed aircraft (every reset), and learned
   slowly in a calm hover. Attitude hold is an attitude *command* around
   that trim with an integrator: centred stick = trim attitude = no
   acceleration. A proportional hold could only keep the trim attitude
   with a standing error of ~3°, which is 0.5 m/s² of drift, the reason
   the first hovers felt impossible. */
const TRIM={th:3.6*DEG,phi:H.rotor.s*4.2*DEG,lon:-0.385,lat:0.01,ped:H.rotor.s*0.40,col:0.526,hover:null};   // seeds (2500 kg, ISA, calm); replaced by the measured trim at every reset
const SAS={psiRef:0,init:false,intL:-0.385,intR:0.06,intP:0.39,rCmd:0,hold:false,mode:'',refTh:0,refPhi:0,outLon:-0.385,outLat:0.06};
function trimHandover(o){   // from the autopilot's trimmed state
  TRIM.th=S.eul[1];TRIM.phi=S.eul[0];TRIM.lon=o.lon;TRIM.lat=o.lat;TRIM.ped=o.ped;TRIM.col=o.col;TRIM.q=S.eng.Qdrive;TRIM.qm=S.eng.Qmast;
  if(S.ias<20*KT)TRIM.hover={th:TRIM.th,phi:TRIM.phi,lon:TRIM.lon,lat:TRIM.lat};
  SAS.intL=o.lon;SAS.intR=o.lat;SAS.intP=o.ped;SAS.psiRef=S.eul[2];SAS.init=true;SAS.rCmd=0;SAS.hold=true;
  SAS.fwd=S.ias>45*KT;SAS.mode='att';SAS.refTh=TRIM.th;SAS.refPhi=TRIM.phi;SAS.thC=TRIM.th;SAS.phC=TRIM.phi;SAS.outLon=o.lon;SAS.outLat=o.lat;
}
/* Trim to what is commanded now (key T): the attitude the stick holds
   becomes the new centre, the stick goes back to centre, nothing moves. */
function trimSet(){
  // the commanded attitude, not the measured one: the aircraft may still be on its way there
  /* (2.22.1) without the attitude hold the trim is the stick's position (SAS.stkLon/Lat), not the output with the rate damper's
     share in it: that share is added again from the next frame on, and in a pitch of 10 °/s was 6 % of cyclic in the trim */
  TRIM.th=SAS.mode==='att'&&SAS.thC!==undefined?SAS.thC:S.eul[1];TRIM.phi=SAS.mode==='att'&&SAS.phC!==undefined?SAS.phC-H.mix.roll*DEG*clamp(IN.raw.col-TRIM.col,-0.4,0.4):S.eul[0];TRIM.col=IN.raw.col;TRIM.qm=S.eng.Qmast;const dir=(SAS.mode==='damp'||SAS.mode==='raw')&&SAS.stkLon!==undefined;TRIM.lon=dir?clamp(SAS.stkLon,-1,1):SAS.outLon;TRIM.lat=dir?clamp(SAS.stkLat,-1,1):SAS.outLat;if(yawDirectLaw()&&SAS.stkPed!==undefined)TRIM.ped=clamp(SAS.stkPed,-1,1);   // (2.23.0) and the pedals' (direct yaw)
  SAS.refTh=TRIM.th;SAS.refPhi=TRIM.phi;SAS.thC=TRIM.th;SAS.phC=TRIM.phi;SAS.intL=SAS.outLon-0.85*S.om[1];SAS.intR=SAS.outLat+0.7*S.om[0];
  if(typeof DEV!=='undefined'){DEV.kbd.lon=DEV.kbd.lat=0;DEV.mouse.vx=DEV.mouse.vy=0;if(yawDirectLaw()){DEV.kbd.ped=0;DEV.pedSet=0;DEV.pedDig=0;DEV.pedHT=0;}}   // (2.25.0) a pedal that stays: the datum takes it, the offset starts again from 0
}
/* Clear the trim (key Y): back to the hover trim, eased in by the reference rate limit. */
function trimClear(){const h=TRIM.hover||{th:3.6*DEG,phi:4.2*DEG,lon:-0.385,lat:0.01};TRIM.th=h.th;TRIM.phi=h.phi;TRIM.lon=h.lon;TRIM.lat=h.lat;SAS.toTrim=!!SAS.rc;
  if(typeof DEV!=='undefined'){DEV.kbd.lon=DEV.kbd.lat=0;DEV.mouse.vx=DEV.mouse.vy=0;}}
/* Beep trim (Shift + arrows): moves the trim attitude at 3 °/s, as the four-way switch on a cyclic does. */
/* (2.17.0) the law the forward flight uses now (the setup's choice, 'auto' by the device that last moved the cyclic) */
function cycLawNow(){return cfg.cycLaw==='auto'?(((typeof DEV!=='undefined'&&DEV.cycDev)||'mouse')==='mouse'?'acah':'rcah'):cfg.cycLaw;}
/* (2.22.1) Without the attitude hold (realistic, no SAS) there is no attitude to move: the switch runs the trim actuators, the stick's
   datum, at 2.5 % of the cyclic's travel a second (stop to stop in 40 s, a tap a fine correction; the real one is called slow,
   the rate an estimate, no published figure). Until 2.22.0 the switch did nothing there. */
function trimBeep(dl,dt){TRIM.th=clamp(TRIM.th-dl[0]*3*DEG*dt,-0.4,0.35);TRIM.phi=clamp(TRIM.phi+dl[1]*3*DEG*dt,-0.4,0.4);
  if(SAS.mode==='damp'||SAS.mode==='raw'){TRIM.lon=clamp(TRIM.lon+dl[0]*0.05*dt,-1,1);TRIM.lat=clamp(TRIM.lat+dl[1]*0.05*dt,-1,1);}
  if(SAS.rc){SAS.refTh=clamp(SAS.refTh-dl[0]*3*DEG*dt,-0.45,0.45);SAS.refPhi=clamp(SAS.refPhi+dl[1]*3*DEG*dt,-0.75,0.75);}}   // (2.13.1) under rate command the held attitude is what the switch moves
function trimLearn(dt,raw){
  // learn only from an unaccelerated aircraft: slow is not enough, an aircraft that is just pulling away is slow too
  const R=qmat(S.q),vN=mrot(R,S.vb);if(!SAS.vN)SAS.vN=vN.slice();
  const ax=(vN[0]-SAS.vN[0])/dt,ay=(vN[1]-SAS.vN[1])/dt;SAS.vN=vN.slice();SAS.acc=(SAS.acc||0)+(Math.hypot(ax,ay)-(SAS.acc||0))*Math.min(1,dt/1.0);
  const calm=Math.hypot(S.om[0],S.om[1])<4*DEG&&Math.abs(raw.lon)<0.05&&Math.abs(raw.lat)<0.05&&!S.onGround&&SAS.acc<0.08;
  const hover=Math.hypot(S.vb[0],S.vb[1])<1.5;
  /* (2.22.1) Without the attitude hold no law measures the trim stick (its integrator stands still): the stick's datum is where the
     pilot trimmed it. Until 2.22.0 it crept here (over ~10 s) towards the integrator's last value, a cyclic input nobody made. */
  const direct=SAS.mode==='damp'||SAS.mode==='raw';
  if(calm&&(hover||S.ias>30*KT)){const k=Math.min(1,dt/10);TRIM.th+=(S.eul[1]-TRIM.th)*k;TRIM.phi+=(S.eul[0]-TRIM.phi)*k;if(!direct){TRIM.lon+=(SAS.intL-TRIM.lon)*k;TRIM.lat+=(SAS.intR-TRIM.lat)*k;}if(!yawDirectLaw()&&Math.abs(raw.ped)<0.04)TRIM.ped+=((SAS.intP||TRIM.ped)-TRIM.ped)*k;
    if(hover&&Math.abs(S.vs)<0.3)TRIM.hover={th:TRIM.th,phi:TRIM.phi,lon:TRIM.lon,lat:TRIM.lat};}   // the hover trim Y returns to
}
/* (2.23.0) The SAS's series actuators have limited authority (a damper, not an autopilot): at most 15 % of a control's half travel,
   about 25 °/s of pitch rate on the cyclic. An estimate: the type's figure is not published; the limit is the principle. */
const SAS_AUTH=0.15;
/* (2.24.0) Which yaw law flies: the level decides (Realistic and no SAS: direct pedals), not the cyclic's law of the moment,
   which on the ground is the damper in every level. In 2.23.0 it followed the cyclic's law: the assisted levels flew the
   direct pedals on the skids and changed to their yaw law at the lift-off, the pedal jumping 0.17 (found by the campaign). */
/* (2.24.0) The integrator light on the skids: it may not run further than a bounded lead from the datum, but one that is
   already beyond it (the stick held at the lift-off: the law took it over bumplessly) is not pulled in at once; until 2.23.0
   it was clamped in one frame, the cyclic stepping up to 0.19 (found by the campaign). */
/* (2.26.0) The attitude law's integrators run at 1.0 per radian-second (until 2.25.2: 0.5). In a steep descent at 85 kt with
   the lever at 30 % the hold let the pitch sit 6° below its command for seconds, the integrator slow to take the nose-down
   moment (found by the random campaign's hands-off guard). Twice as fast: held within a degree there; a 3 s stick step swings
   back 0.6° instead of 0.3° in cruise, 1.1° instead of 0.8° in the hover (SAS.kI overrides it for tests). */
function intLight(v,d,light,c,w){const n=v+d;if(!light)return clamp(n,Math.min(-1,v),Math.max(1,v));   /* (2.25.0) nor beyond the stops: a trim in a 90 °/s roll left it at 1.04, clamped in the next frame (0.04) */const lo=Math.min(c-w,v),hi=Math.max(c+w,v);return clamp(n,Math.max(-1,lo),Math.min(1,hi));}
function yawDirectLaw(){return !cfg.sas||(!cfg.attHold&&!cfg.hoverAssist);}
/* (2.23.0) A pedal device's deflection u (-1..1) with its share k of the pedal travel, around the datum d: the last of the device's
   travel (from 0.85) runs on to the pedal's stop, wherever the datum is, as a foot reaches the stop of a real pedal. Until 2.22.1
   the triggers covered half the travel around the datum: with the datum trimmed right, full left trigger left the pedal right of
   centre and a spin to the right (115 °/s) could not be stopped (found by the realism fuzzer). */
function pedReach(u,k,d){const w=sm(0.85,1,Math.abs(u));return k*u+w*(Math.sign(u)-d-k*u);}
function sasApply(dt,raw){
  const [phi,th,psi]=S.eul,[p,q,r]=S.om;
  if(!SAS.init){SAS.psiRef=psi;SAS.init=true;SAS.intL=TRIM.lon;SAS.intR=TRIM.lat;SAS.intP=TRIM.ped;}
  trimLearn(dt,raw);
  let lon=raw.lon,lat=raw.lat,ped=raw.ped;
  /* Which law flies the cyclic. On every change of law the new one starts
     from the stick the old one left (bumpless): the integrator absorbs the
     difference and the attitude reference starts at the present attitude,
     then eases to the trim at 2 °/s. Lift-off, switching aids and taking
     the SAS back on therefore never kick the stick. */
  /* Light on the skids (rotor carries 85 % of the weight) counts as
     airborne for the attitude law: the aircraft finds the hover attitude
     while still pivoting on its skids, the high skid up first, the way a
     pilot lifts off, and leaves the ground without a sideways step. */
  const light=S.onGround&&S.rot.T>0.85*S.m*9.81, free=!S.onGround||light;
  /* (2.24.0) the hover assist with a band (in below 35 kt, out above 40): exactly at 40 kt it changed law every few frames */
  SAS.asOn=S.ias<35*KT?true:S.ias>40*KT?false:!!SAS.asOn;
  /* (2.25.0) and only within its own command range (16° of pitch and bank) or once it flies: entered at 52° of bank it pulled
     the bank back to 17° with the whole cyclic in one frame (found by the campaign) */
  if(SAS.asOn&&SAS.mode!=='assist'&&(Math.abs(phi)>16*DEG||Math.abs(th)>16*DEG||Math.abs(S.om[0])>30*DEG||Math.abs(S.om[1])>30*DEG))SAS.asOn=false;   /* (2.25.1) nor in a roll or pitch faster than 30 °/s (entered in a 71 °/s roll with the stick at the stop: 0.06, found by the random sample) */
  const mode=raw.att?'raw':(cfg.hoverAssist&&SAS.asOn&&cfg.sas&&free)?'assist':(cfg.sas&&cfg.attHold&&free)?'att':cfg.sas?'damp':'raw';
  if(mode!==SAS.mode){
    if(mode==='att'||mode==='assist'){
      // lift-off (from the ground law) starts at the trim attitude: that is where the aircraft has to hang the moment it is free
      // lift-off: start at the present attitude and roll into the trim at 5 °/s while still pivoting on the skids
      const lift=SAS.mode==='damp';
      /* (2.24.0) a stick held at the change: the reference takes its offset, so the command is the attitude the aircraft has
         and the output does not move (until 2.23.0 the offset came on top: at a lift-off with the stick held a step of 0.24
         of cyclic, found by the campaign); the reference then eases to the trim as before */
      const pm0=H.mix.roll*DEG*clamp(raw.col-TRIM.col,-0.4,0.4)*(1-sm(20*KT,45*KT,S.ias)),acK0=raw.acK||1;
      let oL=(15*raw.lon+13*raw.lon**3)*DEG*acK0,oR=(20*raw.lat+20*raw.lat**3)*DEG*acK0;
      if(mode==='assist'){const R=qmat(S.q),vN=mrot(R,S.vb),c=Math.cos(psi),s=Math.sin(psi);oL=0.06*(raw.lon*8-(vN[0]*c+vN[1]*s));oR=0.06*(raw.lat*8-(-vN[0]*s+vN[1]*c));}
      SAS.refTh=th+oL;SAS.refPhi=phi-pm0-oR;SAS.offLs=mode==='att'?oL:undefined;SAS.offRs=mode==='att'?oR:undefined;SAS.thC=th;SAS.phC=phi;SAS.intL=SAS.outLon-(mode==='att'?0.85:0.55)*q;SAS.intR=SAS.outLat+(mode==='att'?0.7:0.5)*p;SAS.liftT=lift?0:99;}
    /* (2.24.0) back to the damper from an attitude law (touchdown in the assisted levels): the datum takes what the integrator
       held, so the stick does not jump (until 2.23.0 it jumped from the integrator's to the datum's) */
    if((mode==='damp'||mode==='raw')&&(SAS.mode==='att'||SAS.mode==='assist')&&SAS.outLon!==undefined){
      const k=mode==='damp'?1:0;TRIM.lon=clamp(SAS.outLon-raw.lon*(raw.dK||1)-k*clamp(0.35*q,-SAS_AUTH,SAS_AUTH),-1,1);TRIM.lat=clamp(SAS.outLat-raw.lat*(raw.dK||1)+k*clamp(0.35*p,-SAS_AUTH,SAS_AUTH),-1,1);}
    SAS.mode=mode;SAS.rc=false;   // the rate command (re)starts from what this law takes over
  }
  SAS.liftT=(SAS.liftT===undefined?99:SAS.liftT)+dt;
  const ease=(SAS.liftT<3?5:2)*DEG*dt;
  /* Collective-to-roll mixing: more power means more torque, more
     Fenestron thrust to the left, so the aircraft has to hang further
     right to stand still (H.mix.roll, measured from the model by
     test/qualities.js: degrees of roll per unit of collective). Many
     helicopters mix this mechanically; here it shifts the attitude the
     centred stick commands. */
  const phMix=H.mix.roll*DEG*clamp(raw.col-TRIM.col,-0.4,0.4)*(1-sm(20*KT,45*KT,S.ias));SAS.phMix=phMix;   // a hover effect: in cruise the fin carries the anti-torque
  /* (2.24.0) The collective datum moved (a trim, an autopilot mode handing the lever back): the mixes are referred to it, so the
     bank command keeps what it had and the reference takes the difference. Until 2.23.0 the bank command jumped by the mix,
     0.04 of cyclic when V/S handed back (found by the campaign). */
  if(SAS.tcolPrev!==undefined&&SAS.tcolPrev!==TRIM.col&&(mode==='att'||mode==='assist')){const old=H.mix.roll*DEG*clamp(raw.col-SAS.tcolPrev,-0.4,0.4)*(1-sm(20*KT,45*KT,S.ias));SAS.refPhi=clamp(SAS.refPhi+old-phMix,-0.75,0.75);}
  if(mode==='assist'){
    // stick = wanted ground velocity, ±8 m/s; the SAS flies the attitude around the trim. assistK blends towards the raw stick
    const R=qmat(S.q), vN=mrot(R,S.vb), cps=Math.cos(psi),sps=Math.sin(psi);
    const vx=vN[0]*cps+vN[1]*sps, vy=-vN[0]*sps+vN[1]*cps;
    SAS.refTh=approach(SAS.refTh,TRIM.th,ease);SAS.refPhi=approach(SAS.refPhi,TRIM.phi,ease);
    const thC=clamp(SAS.refTh-0.06*(raw.lon*8-vx),-0.3,0.3), phC=clamp(SAS.refPhi+phMix+0.06*(raw.lat*8-vy),-0.3,0.3);
    SAS.intL=intLight(SAS.intL,(th-thC)*dt*0.5,true,0,0.5);SAS.intR=intLight(SAS.intR,(phC-phi)*dt*0.5,true,0,0.5);   // (2.24.0) one taken over beyond ±0.5 is not clamped in one frame (was a step of 0.45 entering at 40 kt)
    const k=clamp(cfg.assistK===undefined?1:cfg.assistK,0,1);
    lon=lerp(raw.lon+0.35*q+TRIM.lon,2.2*(th-thC)+0.55*q+SAS.intL,k); lat=lerp(raw.lat-0.35*p+TRIM.lat,2.4*(phC-phi)-0.5*p+SAS.intR,k);
  }else if(mode==='att'){
    // attitude command around the trim: full stick = 15° pitch / 20° roll away from it; integrator holds it without error
    /* (2.13.1) Above 45 kt (SAS.fwd, back below 35 kt) the stick is rate
       command, attitude hold (RCAH), as in modern AFCS (ADS-33's response
       type for forward flight): deflection rolls or pitches the aircraft,
       linear beyond a dead centre of 3 % (90°/s of roll and 40°/s of pitch
       at the stop, about what the bare aircraft gives: 20 % of stick 15°/s
       of roll), and the centred stick holds the attitude it has. A turn is a
       push and back to the centre, a reversal one push the other way, a
       flare a pull: the bare aircraft behaves the same (stick = rate),
       only it does not hold. With the attitude command everywhere (until
       2.13, cfg.cycLaw 'acah') a 30° turn held 85 % of the stick, 1,360 px
       of mouse, for the whole turn, and a reversal 2,700 px. In the hover
       the attitude command stays: there a centred stick has to mean
       "stand still". Bumpless both ways: entering, the attitude held is
       kept and a stick still deflected (accelerating through 45 kt) is the
       new centre until it comes back; leaving (slowing through 35 kt), the
       attitude reference takes the stick offset and then eases to the
       hover trim, where a deceleration is heading. Within 3 % of the
       centre the stick is dead, so a mouse that comes back almost to the
       centre holds; with the wings within 4° of the trim bank and the
       stick centred the wings level and the heading hold takes over. */
    /* (2.16.8) 'auto' (the default): the mouse flies the attitude command with the trim (a mouse has no centre to
       feel: under the rate command a stick left 5 % off crept, a bank flown stayed a turn; the type's attitude-hold
       mode works against a trim datum, which is this law with T or a left click), a spring-centred device (gamepad,
       joystick, the arrow keys, which centre when released) the rate command, whose centre it finds by itself. */
    const law=cfg.cycLaw==='auto'?((raw.dev||'mouse')==='mouse'?'acah':'rcah'):cfg.cycLaw;
    const rc=SAS.fwd&&law!=='acah',acK=raw.acK||1,offL0=(15*raw.lon+13*raw.lon**3)*DEG*acK,offR0=(20*raw.lat+20*raw.lat**3)*DEG*acK;
    /* (2.21.1) A thumb stick (raw.acK, raw.acR from the setup's 'Cyclic response'): a share of the attitude command (normal 0.65:
       full stick 18° of pitch and 26° of bank from the trim) and the command following the stick at a limited rate (normal 30 °/s
       of bank, 20 °/s of pitch). A thumb flicked from one stop to the other commanded 40° of bank to 40° the other way at once, and
       the loop rolled the aircraft at 110 °/s; a hand on a cyclic reverses a hover over a second or two. */
    let offL=offL0,offR=offR0;
    if(raw.acR){const r=raw.acR*DEG*dt;SAS.offLs=SAS.offLs===undefined?offL0:approach(SAS.offLs,offL0,r*0.67);SAS.offRs=SAS.offRs===undefined?offR0:approach(SAS.offRs,offR0,r);offL=SAS.offLs;offR=SAS.offRs;}
    else{SAS.offLs=offL0;SAS.offRs=offR0;}
    if(rc!==!!SAS.rc){
      if(rc){SAS.refTh=SAS.thC===undefined?th:SAS.thC;SAS.refPhi=(SAS.phC===undefined?phi:SAS.phC)-phMix;SAS.rcL=raw.lon;SAS.rcR=raw.lat;}
      else if(SAS.fwd){const t0=SAS.thC===undefined?th:SAS.thC,p0=(SAS.phC===undefined?phi:SAS.phC)-phMix;TRIM.th=t0;TRIM.phi=p0;SAS.refTh=t0+offL;SAS.refPhi=p0-offR;}   // (2.16.8) at speed, by a change of device: trimmed where it is
      else{SAS.refTh=(SAS.thC===undefined?th:SAS.thC)+offL;SAS.refPhi=(SAS.phC===undefined?phi:SAS.phC)-phMix-offR;TRIM.th=TRIM.hover?TRIM.hover.th:3.6*DEG;}
      /* (2.24.0) leaving the rate command the commanded rates' share of the output goes to the integrators: until 2.23.0 it fell
         away in one frame (0.12 of cyclic slowing through 35 kt with the stick held, found by the campaign) */
      if(!rc&&SAS.rc){SAS.intL=clamp(SAS.intL-0.85*(SAS.qCp||0),-1,1);SAS.intR=clamp(SAS.intR+0.7*(SAS.pCp||0),-1,1);}
      SAS.rc=rc;SAS.holdF=false;SAS.toTrim=false;}
    let qC=0,pC=0;
    if(rc){
      const fold=(o,v)=>o*v<=0?0:Math.abs(v)<Math.abs(o)?v:o;SAS.rcL=fold(SAS.rcL||0,raw.lon);SAS.rcR=fold(SAS.rcR||0,raw.lat);   // the held stick at the switch folds back to the centre with the hand
      const dz=v=>Math.sign(v)*Math.max(0,Math.abs(v)-0.03)/0.97,uL=dz(raw.lon-SAS.rcL),uR=dz(raw.lat-SAS.rcR);
      const kR=raw.rcK||1;qC=-40*DEG*kR*uL;pC=90*DEG*(raw.rcKr||kR)*uR;   // (2.21.1) roll with a gain of its own (normal 0.45: 40 °/s at the stop)   // (2.20.0) a gamepad (raw.rcK, setup 'Cyclic response'): 0.6 of it by default, 24°/s of pitch and 54°/s of roll at the stop   // stick forward = nose down; about the bare aircraft's rates (80 to 100°/s of roll at the stop)
      /* (2.16.6) The envelope (±26° of pitch, ±43° of bank): the reference slows over the last 8° before its
         limit and stops there, and the commanded rate is the reference's own, so the damping stops the
         aircraft with it. Until now the full rate was still fed forward at the limit: full stick held at
         120 kt overshot to 37° of pitch and 67° of bank and stayed near 34° and 57° (test/stress.js S10). */
      const soft=(ref,rate,lim)=>rate*ref>0?rate*clamp((lim-Math.abs(ref))/(8*DEG),0,1):rate;
      qC=soft(SAS.refTh,qC,0.45);pC=soft(SAS.refPhi,pC,0.75);
      SAS.refTh=clamp(SAS.refTh+qC*dt,-0.45,0.45);SAS.refPhi=clamp(SAS.refPhi+pC*dt,-0.75,0.75);
      if(SAS.toTrim){if(uL||uR)SAS.toTrim=false;else{SAS.refTh=approach(SAS.refTh,TRIM.th,ease);SAS.refPhi=approach(SAS.refPhi,TRIM.phi,ease);}}   // Y: back to the hover trim, until the stick moves
      if(uR===0&&Math.abs(SAS.refPhi-TRIM.phi)<4*DEG)SAS.refPhi=approach(SAS.refPhi,TRIM.phi,ease);   // wings level for the heading hold
    }else{SAS.refTh=approach(SAS.refTh,TRIM.th,ease);SAS.refPhi=approach(SAS.refPhi,TRIM.phi,ease);}
    const sl=rc?0:1;   // the stick offset belongs to the attitude command only
    /* Command shaping: fine around the centre (10 % stick = 1.5° pitch, 2° bank), steep at the stops
       (full stick = 28° pitch, 40° bank from the trim) so quick stops and steep turns stay flyable with the aid on. */
    /* Cruise heading hold through the roll axis: with the stick centred and
       the wings near the trim attitude, a heading error becomes a small bank
       toward it (at most 6°); the pedal stays on turn coordination. Moving
       the stick sideways flies a turn and the new heading is taken when the
       stick comes back. */
    let phHdg=0;
    if(SAS.fwd&&cfg.hdgHold&&Math.abs(raw.lat)<0.05){
      if(!SAS.holdF&&Math.abs(phi-SAS.refPhi)<3*DEG&&Math.abs(r)<2*DEG&&(!rc||Math.abs(SAS.refPhi-TRIM.phi)<1*DEG)){SAS.holdF=true;SAS.psiRefF=psi;}
      if(SAS.holdF)phHdg=clamp(1.0*wrapPi(SAS.psiRefF-psi),-5*DEG,5*DEG);
    }else{
      /* (2.24.0) the hold let go (the stick moved past 5 %): the bank it was flying stays in the reference, the stick takes it
         from there; until 2.23.0 it fell away in one frame, up to 5° of bank command and 0.19 of cyclic (found by the campaign) */
      if(SAS.holdF&&SAS.phHdg)SAS.refPhi=clamp(SAS.refPhi+SAS.phHdg,-0.75,0.75);SAS.holdF=false;}
    SAS.phHdg=phHdg;
    const thC=clamp(SAS.refTh-sl*offL,-0.55,0.55), phC=clamp(SAS.refPhi+phMix+phHdg+sl*offR,-0.75,0.75);
    /* Anti-wind-up: the integrators trim out steady errors (speed changes
       the trimmed stick a lot) but stop while the command itself moves
       fast (a manoeuvre) or the stick is at its stop. */
    const mvL=Math.abs(thC-(SAS.thC===undefined?thC:SAS.thC))/dt>4*DEG, mvR=Math.abs(phC-(SAS.phC===undefined?phC:SAS.phC))/dt>4*DEG;
    const eL=th-thC, eR=phC-phi;
    if(!mvL&&!(Math.abs(SAS.outLon)>=0.99&&Math.sign(eL)===Math.sign(SAS.outLon)))SAS.intL=intLight(SAS.intL,eL*dt*(SAS.kI||1.0),light,TRIM.lon,0.12);
    if(!mvR&&!(Math.abs(SAS.outLat)>=0.99&&Math.sign(eR)===Math.sign(SAS.outLat)))SAS.intR=intLight(SAS.intR,eR*dt*(SAS.kI||1.0),light,TRIM.lat,0.10);
    // light on the skids the integrators may lead the stick by a bounded amount, as a pilot's hand does before the aircraft comes free
    lon=2.0*eL+0.85*(q-qC)+SAS.intL; lat=2.2*eR-0.7*(p-pC)+SAS.intR;SAS.thC=thC;SAS.phC=phC;SAS.qCp=qC;SAS.pCp=pC;     // well damped: no overshoot after a large input; under rate command the commanded rate is not damped
  }else if(mode==='damp'){
    SAS.stkLon=raw.lon*(raw.dK||1)+TRIM.lon;SAS.stkLat=raw.lat*(raw.dK||1)+TRIM.lat;lon=SAS.stkLon+clamp(0.35*q,-SAS_AUTH,SAS_AUTH); lat=SAS.stkLat-clamp(0.35*p,-SAS_AUTH,SAS_AUTH);         // rate damping only; the trim stick is still fed forward; (2.21.1) a thumb stick's share of the cyclic (raw.dK)
  }else if(!raw.att){
    lon=SAS.stkLon=raw.lon*(raw.dK||1)+TRIM.lon; lat=SAS.stkLat=raw.lat*(raw.dK||1)+TRIM.lat;   // no SAS: the stick is where the hand holds it, trim included
  }
  SAS.outLon=sat(lon,1);SAS.outLat=sat(lat,1);
  if(S.onGround&&!light){const g=1.0*dt;SAS.intL=approach(SAS.intL,TRIM.lon,g);SAS.intR=approach(SAS.intR,TRIM.lat,g);SAS.intP=approach(SAS.intP,TRIM.ped,g);}   /* (2.25.1) eased to the datum (1 a second), not set: skids bouncing on and off the ground reset them every other frame and the pedal chattered 0.5 a frame (found by the random sample) */   // no wind-up against the skids
  // pedals: the trim pedal is fed forward; heading hold with an integrator when the pedals are centred
  /* Yaw: rate command, heading hold. A pedal key commands a yaw rate that
     builds up over ~0.35 s instead of kicking full pedal; releasing it
     commands zero rate, the loop brakes the turn, and only when the
     aircraft has (almost) stopped is the heading captured and held. The
     heading reference is never taken while the aircraft still turns,
     which is what used to swing the nose back after every release.
     Analog pedals (gamepad, rate keys) pass straight through; the same
     capture applies when they return to centre. Torque anticipation:
     in the hover the pedal moves with the collective (about 1.1 of the
     lever travel), as a pilot's foot does. In forward flight it follows
     the mast torque itself (0.096 of the pedal travel per kNm at 100 kt,
     a straight line from a 2,000 fpm descent to an 8 m/s climb): the yaw
     follows the torque as it comes, a few tenths of a second behind the
     lever, and the pedal per unit of collective is not constant there.
     Until 2.0 the cruise law was 3.0 per unit of collective: a lever
     dumped at 100 kt pushed the pedal ahead of the torque and about twice
     too far, and the nose swung 8° the wrong way. */
  const dc=raw.col-TRIM.col,wF=sm(20*KT,60*KT,S.ias);
  if(TRIM.qm===undefined)TRIM.qm=S.eng.Qmast;
  let antic=cfg.sas?(1-wF)*H.mix.ped*dc+wF*H.mix.pedQ*(S.eng.Qmast-TRIM.qm):0;
  /* (2.24.0) and the pedal's anticipation likewise: its integrator takes the difference (until 2.23.0 the pedal jumped 0.18 when
     V/S handed the lever back, found by the campaign) */
  if(SAS.tcolPrev!==undefined&&(SAS.tcolPrev!==TRIM.col||SAS.tqmPrev!==TRIM.qm)&&!yawDirectLaw()){const old=cfg.sas?(1-wF)*H.mix.ped*(raw.col-SAS.tcolPrev)+wF*H.mix.pedQ*(S.eng.Qmast-SAS.tqmPrev):0;const want=SAS.intP+old-antic,got=clamp(want,-0.6,0.9);SAS.intP=got;SAS.pedBump=(SAS.pedBump||0)+want-got;}   /* (2.25.1) what the integrator's limits cannot take washes out (a collective handed back far from the datum: 0.07, found by the random sample) */
  SAS.tcolPrev=TRIM.col;SAS.tqmPrev=TRIM.qm;SAS.anticV=antic;   // pedal per unit of collective at equilibrium (H.mix, measured from the model): hover value, and in cruise the 100 kt value, where the fin takes part
  /* Torque loss (engine failure): the drive torque falls far below what
     the collective asks for; the pedal follows the torque that is really
     there (0.86 of the travel from hover torque to none). */
  if(cfg.sas&&TRIM.q>0&&S.eng.mode!=='twin'){const qExp=TRIM.q*Math.max(0.2,1+1.5*dc),def=Math.min(0,S.eng.Qdrive/qExp-0.85);antic+=(1-wF)*H.rotor.s*0.86*def/0.85;}   // in forward flight the torque term above already follows the loss   // only after a real failure, not at a power limit; the pedal that drops anti-torque: left for a clockwise rotor, right for the EC135's counterclockwise one
  const yc=raw.yawCmd||0, manual=Math.abs(raw.ped)>=0.04;
  const rc0=SAS.rCmd||0, slowing=Math.abs(yc)<Math.abs(rc0)||yc*rc0<0;
  SAS.rCmd=rc0+(yc-rc0)*Math.min(1,dt/(slowing?0.10:0.35));       // start the turn gently, stop it firmly
  /* Forward flight (above 45 kt, back below 35 kt): the yaw axis turns from
     heading hold into turn coordination. The turn rate follows the bank
     (g·tan φ / V), the pedal integrator trims the balance, and a pedal key
     asks for 8° of sideslip instead of a yaw rate. Balance as the autopilot
     flies it: zero sideslip at 40 kt, the ball centred from 80 kt (until
     1.8 zero sideslip throughout, which at cruise speed needs a few degrees
     of bank to fly straight). The ball error is scaled to sideslip
     (0.19 rad per m/s², about the fuselage's side force at 100 kt). */
  if(SAS.fwd===undefined)SAS.fwd=false;
  if(!SAS.fwd&&S.ias>45*KT&&!S.onGround){SAS.fwd=true;SAS.hold=false;}
  if(SAS.fwd&&(S.ias<35*KT||S.onGround)){SAS.fwd=false;SAS.hold=false;SAS.rCmd=S.onGround?0:r;}   // (2.23.0) from the rate it has (until 2.22.1: 0, a turn stopped at once)
  const va=vsub(S.vb,S.windB),beta=Math.atan2(va[1],Math.max(va[0],1));
  /* (2.23.0) Without the attitude hold (Realistic: the type's basic SAS; or no SAS) the pedals are the Fenestron's pitch at every
     speed, as in the EC135; the SAS only damps the yaw rate (limited authority, SAS_AUTH). Nothing turns, coordinates, holds the
     heading, trims itself or follows the collective: the pilot's feet do (the datum with the trim, see trimSet). Until 2.22.1
     the assisted levels' yaw law flew here too: a pedal was a yaw-rate demand in the hover and 8° of sideslip, by its sign only,
     above 45 kt; slowing through 35 kt a held pedal turned from a slip into 23 °/s of yaw at once, and the law kicked a third of
     the pedal in 30 ms to stop a turn; collective and engine failure moved the pedal by themselves. */
  const yawDirect=yawDirectLaw();
  if(yawDirect){SAS.hold=false;SAS.psiRef=psi;SAS.stkPed=raw.pAbs?clamp(TRIM.ped+raw.ped,-1,1):TRIM.ped+pedReach(raw.ped,raw.pK||1,TRIM.ped);ped=SAS.stkPed-(cfg.sas?clamp(0.4*r,-SAS_AUTH,SAS_AUTH):0);}
  else if(manual){SAS.hold=false;SAS.psiRef=psi;ped=SAS.intP+antic+(raw.ped-0.04*Math.sign(raw.ped))-(cfg.sas?0.4:0)*r;}   // (2.24.0) from the edge of the 0.04 the law holds below: no step there
  else if(SAS.fwd&&cfg.sas){
    const betaC=-clamp(yc/((cfg.pedRate||25)*DEG),-1,1)*8*DEG,   // (2.23.0) as far as the pedal goes (until 2.22.1 its sign: any pedal 8°)
      rCo=9.81*Math.tan(clamp(phi,-1.2,1.2))*Math.cos(th)/Math.max(S.tas,15);
    /* (2.24.0) the ball through a filter (0.1 s) as an accelerometer's signal is: in a fast roll the raw lateral acceleration
       moved the pedal 0.06 a frame (found by the campaign) */
    SAS.ayF=SAS.ayF===undefined?S.ay:SAS.ayF+(S.ay-SAS.ayF)*Math.min(1,dt/0.1);
    const wb=sm(40*KT,80*KT,S.ias), eB=(1-wb)*beta+wb*(-0.19*SAS.ayF)-betaC;
    if(!S.onGround)SAS.intP=clamp(SAS.intP+eB*dt*0.8,-0.95,0.95);
    ped=SAS.intP+antic+1.2*(rCo-r)+2.0*eB;SAS.psiRef=psi;
  }else{
    let rc=SAS.rCmd;
    /* (2.24.0) Letting the heading go and taking it are bumpless: the rate the hold was commanding becomes the rate command,
       which then follows the pedal; a heading is taken with the reference just where the command it continues points. Until
       2.23.0 a touch of the pedal dropped the hold's command in one frame (3 times the heading error in pedal: 0.18 for 3°),
       and a capture took up to 0.05 (found by the campaign). */
    if(yc!==0||Math.abs(SAS.rCmd)>2*DEG||S.onGround){if(SAS.hold&&!S.onGround){SAS.rCmd=clamp(2.2*wrapPi(SAS.psiRef-psi),-10*DEG,10*DEG);rc=SAS.rCmd;}SAS.hold=false;}
    else if(!SAS.hold&&cfg.hdgHold&&Math.abs(r)<2*DEG){SAS.hold=true;SAS.psiRef=psi+SAS.rCmd/2.2;}   // capture where it stopped
    if(SAS.hold){const e=wrapPi(SAS.psiRef-psi);rc=clamp(2.2*e,-10*DEG,10*DEG);SAS.intP=clamp(SAS.intP+e*dt*0.5,-0.6,0.9);}
    const loop=yc!==0||SAS.hold||cfg.sas||Math.abs(SAS.rCmd)>0.2*DEG;          // the keyboard limb closes the rate loop while it commands
    /* (2.16.7) The pedal trim follows the yaw-rate error while the heading is not held (turning, stopping), as a
       pilot's foot does. Until now it moved only once the heading was held, and the heading was taken only below
       2 °/s: in a wind from the side or from behind the weathercock moment left more than 2 °/s that the rate
       loop alone could not take out, so the aircraft went on turning after the pedal key was released (15 kt from
       the right, after a left turn: 3 °/s for good; 25 kt from the left: 17 °/s). 2.0 per rad/s: stopped within
       2.3 s in 25 kt from any side, within 0.7 s on average, at most 4° past the stop (3.0 swings 14° past). */
    if(loop&&!SAS.hold&&!S.onGround)SAS.intP=clamp(SAS.intP+2.0*(rc-r)*dt,-0.6,0.9);
    ped=SAS.intP+antic+(loop?1.4*(rc-r):0);
  }
  /* (2.23.0) Bumpless between the yaw laws (direct, pedal held, forward flight, hover). (2.24.0) What carries over is the
     law's own share (the output less what the pilot's foot puts in directly in that law), as an offset that washes out in
     about a second: a pedal let go still comes back with the foot. In 2.23.0 the whole output carried over through the
     integrator: a pedal let go at the stop stayed there for a frame and then jumped 1.16, the integrator's limit cutting
     the rest (found by the campaign); 2.22.1 jumped at every change (the hover law taking a turn over at 35 kt). */
  {const law=yawDirect?'direct':manual?'manual':(SAS.fwd&&cfg.sas)?'fwd':'hover',own=law==='direct'?SAS.stkPed-TRIM.ped:law==='manual'?raw.ped-0.04*Math.sign(raw.ped):0;
   SAS.pedBump=(SAS.pedBump||0)*Math.max(0,1-dt/1.0);
   if(SAS.yawLaw&&law!==SAS.yawLaw&&SAS.pedLaw!==undefined)SAS.pedBump=SAS.pedLaw-(ped-own);
   /* (2.25.0) an autopilot mode handing the pedal back: the law starts from the pedal it left, whichever law it is (the forward
      law's terms are not the hover law's: HDG let go at 49 kt stepped the pedal 0.16, found by the campaign) */
   if(SAS.pedHB!==undefined){SAS.pedBump=SAS.pedHB-ped;SAS.pedHB=undefined;}
   ped+=SAS.pedBump;SAS.yawLaw=law;SAS.pedLaw=ped-own;}
  return {col:raw.col,lon:sat(lon,1),lat:sat(lat,1),ped:sat(ped,1)};
}
/* ═══ AFCS: the autopilot's upper modes ═══
   Like the automatic flight control system of the type: the pilot engages
   functions, not controls, and the system picks the control each one
   needs, by speed (cruise laws above 40 kt, back below 35):
     ALT  hold the height (barometric, set at engagement)   collective
     V/S  hold a vertical speed                              collective
     HDG  hold a heading: in the hover with the pedals; at speed with the
          bank (cyclic left/right) while the pedals keep the ball
     HOV  hold the position over the ground (below 40 kt)    cyclic
     IAS  hold the airspeed (above 40 kt)                    cyclic fore/aft
   ALT and V/S exclude each other, HOV and IAS go with the speed. A
   control no mode needs stays with the pilot (through the stability
   augmentation). The laws are apStep's; this layer only sets its targets
   and decides which of its outputs reach the controls. Channels that are
   not driven keep the autopilot's integrators on the present controls, so
   a mode engages without a bump. The same function runs in the motion
   predictor, which therefore shows what the engaged modes will do. */
const AFCS={alt:false,vs:false,hdg:false,ias:false,hov:false,tAlt:0,tVs:0,tHdg:0,tIas:0,spotN:0,spotE:0,fast:false,
  held:{col:false,lon:false,lat:false,ped:false},colRef:null,qRef:null};
function afcsAny(){return AFCS.alt||AFCS.vs||AFCS.hdg||AFCS.ias||AFCS.hov;}
function afcsChannels(f){if(f===undefined)f=AFCS.fast;return {col:AFCS.alt||AFCS.vs,lon:f?AFCS.ias:AFCS.hov,lat:f?AFCS.hdg:AFCS.hov,ped:AFCS.hdg};}
/* which modes drive a control (for a pilot's override) */
function afcsModesOn(ch,f){if(f===undefined)f=AFCS.fast;return ch==='col'?['alt','vs']:ch==='lon'?[f?'ias':'hov']:ch==='lat'?[f?'hdg':'hov']:['hdg'];}
/* the autopilot's integrators for one channel set so that its output equals the control as it is now */
function afcsSync(ch){const [phi,th]=S.eul,[p,q]=S.om;
  if(ch==='col')AP.int.col=clamp(S.ctl.col-0.50,-0.3,0.4);
  else if(ch==='lon'){AP.int.lon=0;AP.int.attL=clamp(S.ctl.lon-2.2*th-0.55*q,-1.2,1.2);}
  else if(ch==='lat'){AP.int.lat=0;AP.int.attR=clamp(S.ctl.lat+2.4*phi+0.5*p,-1.2,1.2);}
  else AP.int.ped=pedLim(S.ctl.ped);}
/* Engage or release a mode; the target is taken from the present state. Returns false when the mode is
   not available now (IAS below 40 kt, HOV above it or above 20 kt over the ground). */
function afcsSet(m,on){
  if(on===undefined)on=!AFCS[m];if(!!AFCS[m]===on)return true;
  const fast=S.ias>40*KT;if(!afcsAny())AFCS.fast=fast;
  if(on){
    if(m==='ias'&&!AFCS.fast)return false;
    if(m==='hov'){const vN=mrot(qmat(S.q),S.vb);if(AFCS.fast||Math.hypot(vN[0],vN[1])>20*KT)return false;
      AFCS.spotN=S.pos[0]+vN[0]*1.0;AFCS.spotE=S.pos[1]+vN[1]*1.0;}   // where it can stop: one second ahead
    if(m==='alt'){AFCS.vs=false;AFCS.tAlt=S.onGround?S.alt:S.alt+S.vs*1.0;}
    if(m==='vs'){AFCS.alt=false;AFCS.tVs=Math.round(S.vs/FPM/100)*100*FPM;}
    if(m==='hdg')AFCS.tHdg=S.eul[2]+S.om[2]*1.0;
    if(m==='ias')AFCS.tIas=Math.round(S.ias/KT);
    if(!afcsAny()){apBumpless(AP);AFCS.held={col:false,lon:false,lat:false,ped:false};AFCS.colRef=null;AFCS.qRef=null;AFCS.colWas=undefined;}
  }
  AFCS[m]=on;return true;}
function afcsOff(){for(const m of ['alt','vs','hdg','ias','hov'])AFCS[m]=false;AFCS.held={col:false,lon:false,lat:false,ped:false};AP.kci=undefined;}
/* One step: targets into apStep, its outputs onto the driven controls. Called after the pilot's devices
   and the stability augmentation have written IN, before the physics. Returns the channels it drove. */
function afcsApply(dt){
  AFCS.prev=AFCS.last;AFCS.last=null;
  if(!afcsAny())return null;
  const fast=S.ias>(AFCS.fast?35:45)*KT;
  if(fast!==AFCS.fast){AFCS.fast=fast;AFCS.fastChg=true;if(fast)AFCS.hov=false;else AFCS.ias=false;}   // a mode outside its speed range lets go
  if(S.onGround&&S.ctl.col<0.15)AFCS.tAlt=S.alt;   // on the ground: no height to hold
  const ch=afcsChannels();
  AP.on=true;AP.auto=false;AP.pOnly=false;AP.freezeInt=false;AP.mode=fast?'cruise':'hover';
  AP.alt=AFCS.alt?AFCS.tAlt:null;AP.vs=AFCS.vs?AFCS.tVs:S.vs;AP.kci=AFCS.vs?0.014:0.004;   // a set rate is captured within ~5 s
  AP.hdg=AFCS.hdg?AFCS.tHdg:S.eul[2];AP.ias=AFCS.ias?AFCS.tIas:S.ias/KT;
  if(!fast&&AFCS.hov){AP.posN=AFCS.spotN;AP.posE=AFCS.spotE;}
  else{AP.posN=AP.posE=null;const vN=mrot(qmat(S.q),S.vb);AP.vN=vN[0];AP.vE=vN[1];}
  for(const k of ['col','lon','lat','ped'])if(ch[k]&&!AFCS.held[k])afcsSync(k);   // a channel just taken over: from the control as it is
  AFCS.held=ch;
  const o=apStep(dt);
  /* pedals held while the pilot flies the collective: anticipate the torque change as a pilot's feet do
     (the mixing of the training aids), washed out over 3 s while the heading loop takes it over */
  AFCS.colRef=AFCS.colRef===null?IN.col:AFCS.colRef+(IN.col-AFCS.colRef)*Math.min(1,dt/3);
  AFCS.qRef=AFCS.qRef===null?S.eng.Qmast:AFCS.qRef+(S.eng.Qmast-AFCS.qRef)*Math.min(1,dt/3);
  const antic=ch.col?0:fast?H.mix.pedQ*(S.eng.Qmast-AFCS.qRef):H.mix.ped*(IN.col-AFCS.colRef);
  if(ch.col)IN.col=o.col;if(ch.lon)IN.lon=o.lon;if(ch.lat)IN.lat=o.lat;if(ch.ped)IN.ped=sat(o.ped+antic,1);
  /* (2.25.1) the modes change their laws with the speed (35 / 45 kt: HDG by bank and ball, or by the pedals): a channel they
     keep starts the new law from what the old one put out, the difference washing out in a second (the pedal stepped 0.05) */
  {const B=AFCS.bump||(AFCS.bump={col:0,lon:0,lat:0,ped:0}),k=Math.max(0,1-dt/1.0);
   /* (2.26.1) and the pedal's torque anticipation, which acts only while the pilot has the collective: when V/S or ALT hands the
      lever back (or takes it) it comes in from where it was, not at once (0.042 of pedal at 100 kt, found by the random sample) */
   if(AFCS.colWas!==undefined&&AFCS.colWas!==!!ch.col&&ch.ped)B.ped+=(AFCS.anticWas||0)-antic;
   AFCS.colWas=!!ch.col;AFCS.anticWas=antic;
   for(const c of ['col','lon','lat','ped']){B[c]*=k;if(!ch[c]){B[c]=0;continue;}
     if(AFCS.fastChg&&AFCS.prev&&AFCS.prev[c]!==undefined)B[c]=AFCS.prev[c]-IN[c];
     IN[c]=c==='col'?clamp(IN[c]+B[c],0,1):sat(IN[c]+B[c],1);}
   AFCS.fastChg=false;}
  AFCS.last={col:IN.col,lon:IN.lon,lat:IN.lat,ped:IN.ped};   // (2.25.1) what the modes put out, for a hand-back next frame
  for(const k of ['col','lon','lat','ped'])if(!ch[k])afcsSync(k);   // the pilot's channels: integrators on the present controls
  return ch;}
/* Hand a control back to the pilot's stability augmentation without a bump: the attitude it holds now
   becomes the trim for that axis, and the trim control is the autopilot's last output. */
/* (2.24.0) The integrators take the hand-back less the laws' rate terms, which act from the next frame on: until 2.23.0 a mode
   let go in a pitch of 10 °/s stepped the cyclic by 0.15 (found by the campaign). */
function afcsHandback(ch){const [phi,th,psi]=S.eul,[p,q,r]=S.om,raw=IN.raw||{lon:0,lat:0},as=SAS.mode==='assist';
  /* (2.25.1) the channel goes back from what the mode last put out: by now this frame's control holds the stability
     augmentation's own value (HDG giving the bank back below 35 kt took that one: 0.62 of cyclic, found by the random sample) */
  if(AFCS.prev&&AFCS.prev[ch]!==undefined)IN[ch]=AFCS.prev[ch];
  /* (2.24.0) and the stick the pilot already holds goes into the reference, as at a change of law (sasApply), so the command
     is the attitude there is: until 2.23.0 a stick moved to take a mode over stepped the cyclic by its offset (0.17) */
  let oL=0,oR=0;if(SAS.mode==='att'&&!SAS.rc){const k=raw.acK||1;oL=(15*raw.lon+13*raw.lon**3)*DEG*k;oR=(20*raw.lat+20*raw.lat**3)*DEG*k;}
  if(as){const R=qmat(S.q),vN=mrot(R,S.vb),c=Math.cos(psi),sn=Math.sin(psi);oL=0.06*(raw.lon*8-(vN[0]*c+vN[1]*sn));oR=0.06*(raw.lat*8-(-vN[0]*sn+vN[1]*c));}
  const pm=SAS.phMix||0;
  /* (2.25.0) under the rate command the stick held at the hand-back folds back with the hand, as at the change into it: until
     then its rate came on top (IAS let go at 106 kt: 0.044 of cyclic, found by the random sample) */
  if(SAS.rc){if(ch==='lon')SAS.rcL=raw.lon;if(ch==='lat')SAS.rcR=raw.lat;}
  if(ch==='lon'){TRIM.th=th;TRIM.lon=IN.lon;SAS.intL=IN.lon-(as?0.55:0.85)*q;SAS.refTh=th+oL;SAS.thC=th;SAS.outLon=IN.lon;SAS.offLs=oL;}
  if(ch==='lat'){TRIM.phi=phi;TRIM.lat=IN.lat;SAS.intR=IN.lat+(as?0.5:0.7)*p;SAS.refPhi=phi-pm-oR;SAS.phC=phi;SAS.outLat=IN.lat;SAS.holdF=false;SAS.offRs=oR;}
  if(ch==='ped'){TRIM.ped=IN.ped;SAS.intP=IN.ped-(SAS.anticV||0)+1.4*r;SAS.psiRef=psi;SAS.rCmd=0;SAS.hold=true;SAS.pedHB=IN.ped;}   // (2.25.0) whatever law takes the pedal, it starts from it (sasApply)
  if(ch==='col')TRIM.col=IN.col;}
