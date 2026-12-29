/* ═══════════════ COACH ═══════════════
   An instructor in the left seat. A shadow copy of the autopilot flies
   along every frame with the goal "keep this hover / this speed and
   height" (or the tutor's target), and the difference between its stick
   and yours is the correction you owe: shown as an arrow from your stick
   to where it should be, a ghost marker in the controls box, arrows on
   the collective and the pedals, and one short word. Rotor limits come
   first, then sink rate, then drift, then heading. Hysteresis keeps it
   from nagging. K cycles off, the arrows, the cues. With a click-to-fly target (below) the goal
   is the way to the target instead, and the arrows turn gold. */
const COACH={on:true,cues:false,ap:null,cue:{lon:0,lat:0,ped:0,col:0},hint:'',long:'',hintLevel:0,hintT:0,alive:false,hdgRef:0,altRef:0,tick:0,legendT:0,yawFree:false};
/* (2.30.0) three modes: 'off'; 'arrows' (this coach: what to do, Beginner); 'cues' (the hover cues below: what the helicopter
   does; no level has them by default, they are switched on). The spoken instructions (2.6 to 2.29, the browser's speech) are gone: too slow and too vague to fly by. */
function coachSet(mode){if(mode==='voice')mode='arrows';
  COACH.on=mode==='arrows';COACH.cues=mode==='cues';COACH.legendT=S?S.t:0;if(!COACH.on){COACH.hint='';COACH.long='';}if(COACH.cues)hcReset();
  if(typeof uiSync==='function')uiSync();if(typeof coachButtons==='function')coachButtons();
}
function coachMode(){return COACH.on?'arrows':COACH.cues?'cues':'off';}
function coachCycle(){const m=coachMode();coachSet(m==='off'?'arrows':m==='arrows'?'cues':'off');}
/* the heading to hold in the hover: a commanded turn is not an error; while the student turns, or the
   heading hold is still braking, the heading is free */
function coachHoverHdg(){
  const turning=(IN.raw.yawCmd||0)!==0||Math.abs(IN.raw.ped||0)>=0.04||Math.abs(SAS.rCmd||0)>2*DEG;
  if(cfg.hdgHold)COACH.hdgRef=SAS.hold?SAS.psiRef:S.eul[2];
  else if(turning||Math.abs(S.om[2])<6*DEG)COACH.hdgRef=S.eul[2];
  COACH.yawFree=turning||(cfg.hdgHold&&!SAS.hold);return COACH.hdgRef;}
/* the word on the screen, with hysteresis: a level-1 hint stays 1.5 s, level 2 replaces anything at once */
function coachHint(hint,long,lvl){
  if(hint&&(lvl>=2||!COACH.hint||S.t-COACH.hintT>1.5||lvl>COACH.hintLevel)){if(hint!==COACH.hint){COACH.hintT=S.t;COACH.flash=S.t;}COACH.hint=hint;COACH.long=long;COACH.hintLevel=lvl;}
  else if(!hint&&S.t-COACH.hintT>1.5){COACH.hint='';COACH.long='';COACH.hintLevel=0;}}
function coachStep(dt){
  if(GUIDE.on&&((TUTOR.on&&!tutorGuides())||REPLAY.on||UI.apDemo))guideClear();   // a lesson has its own column (but the guided approach's, 2.34.0); the replay and the demonstration fly themselves
  if((!COACH.on&&!GUIDE.on)||REPLAY.on||UI.apDemo||!S){COACH.alive=false;return;}
  if(!COACH.ap){COACH.ap=apClone();COACH.ap.pOnly=true;}
  const A=COACH.ap,hover=S.ias<30*KT,onGround=S.onGround,c=COACH.cue;
  if(GUIDE.on)guideUpdate(dt);   // where the target is; over it and still, it is reached: the arrows are green again
  if(!COACH.on&&!GUIDE.on){COACH.alive=false;return;}
  if(onGround&&(GUIDE.on||S.ctl.col<0.25)){
    if(!GUIDE.on){COACH.alive=false;COACH.hint='';return;}   // nothing to coach with the rotor unloaded on the ground
    for(const k in c)c[k]+=((k==='col'?0.5:0)-c[k])*Math.min(1,dt*6);COACH.alive=true;   // a target: lift off first
    coachHint('Collective in','Lift off toward the target: collective in, smoothly, until the skids come free.',1);return;}
  // goals: the way to the click-to-fly target, the tutor's target, or else stop the drift and hold what you have
  A.auto=false;COACH.yawFree=false;
  if(GUIDE.on)guideGoals(A,hover);
  else if(TUTOR.on&&TUTOR.target){A.mode='hover';A.posN=TUTOR.target[0];A.posE=TUTOR.target[1];A.alt=terrainH(TUTOR.target[0],TUTOR.target[1])+3+1.3;A.hdg=0;}
  else if(hover){A.mode='hover';A.posN=null;A.posE=null;A.vN=0;A.vE=0;A.hdg=coachHoverHdg();
    if(Math.abs(S.vs)<0.8)COACH.altRef=S.alt;A.alt=onGround?null:COACH.altRef;A.vs=0;}
  else{A.mode='cruise';A.hdg=S.eul[2];if(Math.abs(S.nz-1)<0.15)A.ias=S.ias/KT;A.alt=null;if(Math.abs(S.vs)<1.0)A.vs=0;else A.vs=A.vs||0;}
  /* Trim attitude: the coach compares against the attitude the aircraft
     settles at, not against level. Learned as a slow average, seeded with
     the hover trim of this type (nose 3° up, left skid 3.5° low: the
     Fenestron pushes right against the counterclockwise rotor's torque). */
  if(COACH.trimTh===undefined){COACH.trimTh=TRIM.th;COACH.trimPhi=TRIM.phi;}   // (2.16.8) the trim the reset handed over (until now the hover's 3° nose up, also in cruise: 6° off there)
  /* on the way to a target only while the speed is steady: a flare held for half a minute is not the trim
     (learned, it would ask for ever more nose-up) */
  const vH=mrot(qmat(S.q),S.vb),acc=COACH.vPrev&&dt>0?Math.hypot(vH[0]-COACH.vPrev[0],vH[1]-COACH.vPrev[1])/dt:0;COACH.vPrev=[vH[0],vH[1]];COACH.acc=(COACH.acc||0)+(acc-(COACH.acc||0))*Math.min(1,dt/0.5);
  const quiet=Math.hypot(S.om[0],S.om[1])<8*DEG&&(!GUIDE.on||COACH.acc<0.3);
  if(quiet){COACH.trimTh+=(S.eul[1]-COACH.trimTh)*Math.min(1,dt/6);COACH.trimPhi+=(S.eul[0]-COACH.trimPhi)*Math.min(1,dt/6);}
  A.thTrim=COACH.trimTh;A.phTrim=COACH.trimPhi;
  /* Proportional only: the shadow autopilot returns the correction it would
     add now (attitude error, rate, velocity error), not a full stick
     position, so it does not need the trim and cannot wind up. */
  A.pOnly=true;const o=apStep(dt,A);
  const lk={lon:axisHeld('lon'),lat:axisHeld('lat'),ped:axisHeld('ped'),col:axisHeld('col')};
  const raw={lon:sat(o.lon,1),lat:sat(o.lat,1),ped:COACH.yawFree?0:sat(o.ped,1),col:sat(o.col-0.50,0.5)};
  /* (2.13.1) Under the rate command (forward flight) the stick that brings the attitude is a deflection that
     dies away as it arrives, not a held offset: where the stick should be is the correction scaled to a
     rate (about 1 s to close an attitude error), and the cue is the way from the stick to there. */
  if(SAS.mode==='att'&&SAS.rc){raw.lon=sat(0.65*o.lon,1)-(IN.raw.lon-(SAS.rcL||0));raw.lat=sat(0.27*o.lat,1)-(IN.raw.lat-(SAS.rcR||0));}
  /* (2.16.7) Under the attitude command (the hover) likewise: the stick position that commands the attitude the
     shadow autopilot wants (the inverse of the command shaping in sasApply: 15°·x + 13°·x³ of pitch, 20°·x +
     20°·x³ of bank), and the cue is the way from the stick to there. Until now it was the autopilot's correction
     against the attitude the aircraft has, which lags the stick by a few tenths of a second: the arrow still said
     "more" when the stick was already right, and a student who followed it briskly (the stick moving at 1.5 to
     3 times the arrow per second, 0.35 to 0.6 s to react) overshot and rocked the hover up to 4-6 m/s with the
     stick at the stops. Now the drift dies away for any pace of the hand (test/handling.js). */
  let tgt=null;   // the hover's stick target, smoothed alone: the arrow follows the hand at once
  if(!(SAS.mode==='att'&&SAS.rc)&&SAS.mode==='att'&&A.att){const inv=(a,b,y)=>{let x=clamp(y/(a+b),-1,1);for(let i=0;i<6;i++)x-=(a*x+b*x*x*x-y)/(a+3*b*x*x);return clamp(x,-1,1);};
    const tL=inv(15,13,(SAS.refTh-A.att.th)/DEG),tR=inv(20,20,(A.att.ph-SAS.refPhi-(SAS.phMix||0))/DEG),T=COACH.tgt||(COACH.tgt={lon:IN.raw.lon,lat:IN.raw.lat}),k=Math.min(1,dt*6);
    T.lon+=(tL-T.lon)*k;T.lat+=(tR-T.lat)*k;tgt=T;}else COACH.tgt=null;
  /* (2.16.2) The collective against where the vertical speed is going, not where it is. The lever sets a vertical
     speed that arrives over 3 to 4 s; a cue on the present one kept asking for more lever while the aircraft was
     already about to stop sinking, and turned round with every swing. With the predictor's 6-s vertical speed
     (PRED.vsTr) it asks only for what the lever still lacks. */
  if(PRED.vsTr!=null&&!onGround){const vsC=A.alt!==null&&A.alt!==undefined?clamp((A.alt-S.alt)*0.25,-5,5):(A.vs||0);raw.col=sat(0.03*(vsC-PRED.vsTr),0.5);}
  for(const k in raw){const v=lk[k]?0:raw[k];c[k]+=(v-c[k])*Math.min(1,dt*6);}   // smoothed: an instructor does not twitch
  if(tgt){c.lon=lk.lon?0:sat(tgt.lon-IN.raw.lon,1);c.lat=lk.lat?0:sat(tgt.lat-IN.raw.lat,1);}
  coachColDir();
  COACH.alive=true;
  /* hint, by priority, with hold time: a short word for the screen, a sentence for the voice */
  let hint='',long='',lvl=0;
  const power=S.eng.mode!=='off';
  const dir=(k,v)=>{const m={lon:v>0?'Stick forward':'Stick back',lat:v>0?'Stick right':'Stick left',ped:v>0?'Right pedal':'Left pedal'}[k];return m;};
  if(power&&S.NR<H.nr.minPowerOn-1.5){hint='NR dropping';long='Rotor speed is dropping. Lower the collective, now.';lvl=2;}
  else if(!power&&S.NR<H.nr.minAuto+3){hint='NR low';long='Rotor speed too low in autorotation. Collective down, aft stick.';lvl=2;}
  else if(S.eng.fli>(S.eng.mode==='oei'?12.2:11.2)){hint='Overtorque';long='Above the power limit. Ease the collective.';lvl=2;}
  else if(S.eng.mode==='oei'&&S.eng.tAbove30>20&&S.eng.limit==='OEI 30s'){hint='OEI 30 s';long='The 30-second rating is running out. Reduce power below FLI 11.';lvl=2;}
  else if(S.rot.vrs>0.65){hint='Vortex ring';long='Vortex ring state. Stick forward firmly to fly out of your own downwash; collective up as power allows.';lvl=2;}
  else if(S.rot.vrs>0.35){hint='VRS onset';long='Sinking into your own downwash: the ring is starting. Slow the sink a little or move forward now, before it develops.';lvl=2;}   // (2.41.0) the onset: the collective still works
  else if(hover&&!onGround&&S.vs<-2.5&&S.hAGL<40){hint='Sink rate';long='You are sinking fast near the ground. Collective in.';lvl=2;}
  else if(S.fen.stall>0.6){hint='Fenestron limit';long='Fenestron saturated. Take power off, nose into wind.';lvl=2;}
  else if(GUIDE.on)[hint,long,lvl]=guideHint(c,hover,lk);
  else if(hover&&!onGround&&Math.hypot(c.lon,c.lat)>0.14){
    const k=Math.abs(c.lon)>Math.abs(c.lat)?'lon':'lat',v=c[k];hint=dir(k,v);
    const why=k==='lon'?(v>0?('You are drifting backwards.'):('You are drifting forward.')):(v>0?('You are drifting left.'):('You are drifting right.'));
    long=why+' '+(`${hint}, a little, until the drift arrow shrinks, then back to centre.`);lvl=1;}
  else if(hover&&!onGround&&Math.abs(c.ped)>0.18){hint=dir('ped',c.ped);long=(c.ped>0?('The nose is turning left. '):('The nose is turning right. '))+hint+(' until it stops.');lvl=1;}
  else if(hover&&!onGround&&Math.abs(c.col)>0.10&&!lk.col){hint=c.col>0?('Collective in'):('Collective out');long=c.col>0?('You are losing height. A little collective in.'):('You are climbing. A little collective out.');lvl=1;}
  else if(!hover&&Math.abs(c.lon)>0.18){hint=c.lon>0?('Nose down'):('Nose up');long=c.lon>0?('Speed too low. Nose a little down.'):('Speed too high. Nose a little up.');lvl=1;}
  else if(!hover&&Math.abs(c.col)>0.12&&!lk.col){hint=c.col>0?('Collective in'):('Collective out');long=c.col>0?('You are sinking. Collective in until the vertical speed is zero.'):('You are climbing. Collective out.');lvl=1;}
  else if(!hover&&Math.abs(c.ped)>0.2){hint=dir('ped',c.ped);long=('Ball off centre. ')+hint+'.';lvl=1;}
  /* (2.17.0) the mouse holding the stick out under the attitude command at speed, the attitude steady: the trim would let it rest */
  {const out=cfg.mouse&&DEV.mouse.armed&&SAS.mode==='att'&&SAS.fwd&&!SAS.rc&&Math.abs(IN.raw.lat)+Math.abs(IN.raw.lon)>0.2&&Math.abs(S.om[0])<4*DEG&&Math.abs(S.om[1])<4*DEG;
   COACH.holdOut=out?(COACH.holdOut||0)+dt:0;
   if(!hint&&COACH.holdOut>4){const pd=cfg.mouseButtons==='pedals';hint=pd?'T trims':'Click trims';long=`You are holding the stick out. ${pd?'T':'A left click'} trims: the attitude stays, the stick rests at the centre.`;lvl=1;}}
  coachHint(hint,long,lvl);
}
/* overlay drawing, called from hudDraw. Colour language: green = move
   the control this way (gold on the way to a click-to-fly target), red =
   rotor limit, white = where you are. */
const COACH_GREEN='#49e36b';
/* (2.16.2) the collective arrow's direction with hysteresis: shown above 0.06, gone below 0.035, and turned round
   only after it has been shown for 0.6 s (it could flip within a fifth of a second) */
function coachColDir(){const v=COACH.cue.col||0,d=COACH.colDir||0,now=S?S.t:0;
  if(!d){if(Math.abs(v)>0.06){COACH.colDir=Math.sign(v);COACH.colT=now;}}
  else if(Math.abs(v)<0.035||(Math.sign(v)!==d&&Math.abs(v)>0.06&&now-(COACH.colT||0)>0.6)){COACH.colDir=Math.abs(v)<0.035?0:Math.sign(v);COACH.colT=now;}
  return COACH.colDir||0;}
/* the legend for the first 20 s after switching on; on the hints' line (2.13.3: it lay at a fixed height, in the cockpit on the panel) */
function coachLegend(x,W){if(!COACH.on||GUIDE.on||REPLAY.on||!S||S.t-COACH.legendT>=20)return;const y=hudSlotB(22);
  x.font='12px B612,"Arial Narrow",sans-serif';x.textAlign='center';const t='Coach: green arrow = move the stick this way · ring = target · red = rotor limit · K cycles',tw=x.measureText(t).width+24;x.fillStyle='rgba(8,14,22,0.72)';hudRR(x,W/2-tw/2,y,tw,22,7);x.fill();x.fillStyle=COACH_GREEN;x.fillText(t,W/2,y+15);}
/* (2.18.1) the coach's marks on the controls display: the collective and pedal arrows with their words, the ghost stick */
function coachCtlCues(x,bx,by){if((!COACH.on&&!GUIDE.on)||COACH.cues||REPLAY.on||!COACH.alive)return;const CC=GUIDE.on?GUIDE_COL:COACH_GREEN,c=COACH.cue;x.save();x.font='bold 12px "Arial Narrow",sans-serif';x.textAlign='center';x.textBaseline='middle';
  if(COACH.colDir&&!axisHeld('col')){const up=COACH.colDir>0,ax=bx+45,ay=up?by-44:by+40;x.fillStyle=CC;x.beginPath();x.moveTo(ax,ay+(up?-12:12));x.lineTo(ax-8,ay);x.lineTo(ax+8,ay);x.closePath();x.fill();x.fillText(up?('collective in'):('collective out'),ax,up?ay-18:ay+26);}
  if(Math.abs(c.ped)>0.1&&!axisHeld('ped')){const d=c.ped>0?1:-1,ax=bx+100+d*56,ay=by+26;x.fillStyle=CC;x.beginPath();x.moveTo(ax+d*14,ay);x.lineTo(ax,ay-8);x.lineTo(ax,ay+8);x.closePath();x.fill();x.fillText(d>0?('right pedal'):('left pedal'),bx+100+d*60,ay+24);}
  // ghost stick in the controls box: a ring where the stick belongs
  if(!(axisHeld('lon')&&axisHeld('lat'))){const gx=bx+(S.ctl.lat+c.lat)*28,gy=by-(S.ctl.lon+c.lon)*28;x.strokeStyle=CC;x.lineWidth=2;x.beginPath();x.arc(gx,gy,5,0,7);x.stroke();}
  x.restore();}
function coachDraw(x,W,Hh){
  if((!COACH.on&&!GUIDE.on)||COACH.cues||REPLAY.on)return;   // (2.31.0) with the cues the target is theirs (hcDraw)
  const CC=GUIDE.on?GUIDE_COL:COACH_GREEN;
  if(!COACH.alive)return;
  const c=COACH.cue;
  const cx0=W/2,cy0=Hh/2-40;const sx=cx0+(DEV.mouse.armed?DEV.mouse.vx*110:0),sy=cy0+(DEV.mouse.armed?DEV.mouse.vy*110:0);
  const mag=Math.hypot(c.lon,c.lat);
  if(mag>0.06&&!(axisHeld('lon')&&axisHeld('lat'))){const L=Math.min(130,mag*300);const ex=sx+c.lat/mag*L,ey=sy-c.lon/mag*L;const a=Math.atan2(ey-sy,ex-sx);
    const pulse=0.75+0.25*Math.abs(Math.sin(S.t*5));
    for(const [col,w] of [['rgba(8,14,22,0.8)',mag>0.2?8:6],[CC,mag>0.2?5:3]]){x.strokeStyle=col;x.lineWidth=w;x.globalAlpha=col===CC?pulse:1;x.beginPath();x.moveTo(sx,sy);x.lineTo(ex,ey);x.stroke();}
    x.fillStyle=CC;x.beginPath();x.moveTo(ex+10*Math.cos(a),ey+10*Math.sin(a));x.lineTo(ex-14*Math.cos(a-0.5),ey-14*Math.sin(a-0.5));x.lineTo(ex-14*Math.cos(a+0.5),ey-14*Math.sin(a+0.5));x.closePath();x.fill();x.globalAlpha=1;
    x.strokeStyle='#fff';x.lineWidth=2;x.beginPath();x.arc(ex,ey,11,0,7);x.stroke();
    const lab=Math.abs(c.lon)>Math.abs(c.lat)?(c.lon>0?('forward'):('back')):(c.lat>0?('right'):('left'));
    x.font='bold 14px "Arial Narrow",sans-serif';x.textAlign='center';x.fillStyle='#0d0c0a';x.fillText(lab,ex+1,ey-19);x.fillStyle=CC;x.fillText(lab,ex,ey-20);}
  // collective and pedal arrows beside the controls box, with words
  if(!(cfg.view==='cockpit'&&cfg.panel3d)||tutorDark()){const CF=hudCtlFrame(W,Hh);x.save();x.scale(CF.s,CF.s);coachCtlCues(x,CF.cx,CF.cy);x.restore();}   // on the control indicator: in the flat cockpit inside the panel's scale; (2.18.1) in the 3D cockpit drawn with the panel's texture (panelDynT)
  // the word and the sentence
  if(COACH.hint){const lvl=COACH.hintLevel,flash=S.t-(COACH.flash||0)<0.4;x.textAlign='center';
    x.font='bold 20px B612,"Arial Narrow",sans-serif';const tw=Math.max(x.measureText(COACH.hint).width,0)+40;x.font='13px B612,"Arial Narrow",sans-serif';const lw=x.measureText(COACH.long).width+40;
    const bw=Math.min(W-40,Math.max(tw,lw)),ty=hudSlotT(52)+18;   // (2.13.3) in the top stack (90_hud.js), under the tutor and an incident
    x.fillStyle=lvl>=2?(flash?'rgba(255,59,31,0.95)':'rgba(255,59,31,0.85)'):(flash?(GUIDE.on?'rgba(255,184,26,0.95)':'rgba(73,227,107,0.95)'):'rgba(8,14,22,0.8)');x.fillRect(W/2-bw/2,ty-18,bw,52);
    x.font='bold 20px B612,"Arial Narrow",sans-serif';x.fillStyle=lvl>=2||flash?'#0d0c0a':CC;x.fillText(COACH.hint,W/2,ty);
    x.font='13px B612,"Arial Narrow",sans-serif';x.fillStyle=lvl>=2||flash?'#0d0c0a':HUD_COL.ink;x.fillText(COACH.long,W/2,ty+22);}
}

/* ═══ Click to fly (2.7): the coach leads the way to a target ═══
   Hold M: a cursor appears (with the mouse captured as the stick it is moved by the mouse while the stick
   stays where it is; otherwise it is the mouse pointer). Under it the spot on the ground (along the line
   of sight) or in the plan view, and the tutor's column standing there faintly. The wheel lifts the target
   from the ground (a hover at 10 ft, the height of the tutor's targets) into the air, up to 2000 ft above
   the ground there. A click sets the target: the column stands there (for a point in the air taller, with
   a ring at the height), a gold bug on the heading tape and a mark in the plan view show where it lies, and
   the coach's arrows turn gold: the shadow autopilot behind them now flies the way to the target
   (guideGoals) instead of "stand still", and its corrections are what the pilot is shown. The pilot flies,
   nothing is driven; an engaged autopilot lets go. Over the target and still for 2 s (or landed at a ground
   target) it is reached: the column fades, the arrows are green again and say "stand still". A right
   click while holding M clears the target, so do a reset and a tutor lesson; releasing M without a click
   changes nothing. (In 2.6 the autopilot flew there.) */
const AIM={on:false,x:0,y:0,locked:false,hi:0,wacc:0,pick:null};
const AIM_FT=[10,25,50,100,150,200,300,500,750,1000,1500,2000];   // the wheel's heights above the ground at the target; the first is the ground: a hover at 3 m
const GUIDE={on:false,n:0,e:0,h:3,t0:0,still:0,doneT:-99,dn:0,de:0,d:0,dh:0,along:0,gs:0,v:0,vs:0,gam:0};
const GUIDE_COL='#ffb81a';   // the column's gold (85_render.js): arrows and column read as one
function aimH(){return AIM.hi?AIM_FT[AIM.hi]*FT:3;}
function guideDist(d){return d<995?`${Math.round(d)} m`:`${(d/1000).toFixed(1)} km`;}
function guideHText(h){return h<3.5?'ground (hover 10 ft)':`${Math.round(h/FT)} ft above the ground`;}
function aimStart(){if(AIM.on)return;AIM.on=true;AIM.hi=0;AIM.wacc=0;AIM.used=false;AIM.t0=performance.now();AIM.locked=!!DEV.mouse.armed;if(AIM.locked||!AIM.x){AIM.x=R3.w/2;AIM.y=R3.h*0.42;}}
/* (2.31.0) M let go within 0.3 s, with no click or wheel: the hover point here (the AH-64's bob-up selection) */
function aimStop(){const tap=AIM.on&&!AIM.used&&performance.now()-(AIM.t0||0)<300;AIM.on=false;AIM.pick=null;if(tap)hoverPointHere();}
function hoverPointHere(){const why=typeof tutorDark==='function'&&tutorDark()&&!S.crash?'':guideCheck();   // (2.35.0) the cue trainer asks for itif(why){afcsNote('Hover point: '+why);return;}
  if(GUIDE.on)guideClear();HC.box=[S.pos[0],S.pos[1]];HC.still=0;
  afcsNote(COACH.cues?'Hover point set here: fly the circle onto the box':'Hover point set here: the cues show it (K)',GUIDE_COL);}
function aimMove(dx,dy,sx,sy){if(AIM.locked){AIM.x=clamp(AIM.x+dx,0,R3.w);AIM.y=clamp(AIM.y+dy,0,R3.h);}else{AIM.x=sx;AIM.y=sy;}}
/* the wheel while aiming: one notch (~100 px of scroll) a step up or down the heights */
function aimWheel(dy){AIM.used=true;AIM.wacc+=dy;while(Math.abs(AIM.wacc)>=80){const s=Math.sign(AIM.wacc);AIM.hi=clamp(AIM.hi-s,0,AIM_FT.length-1);AIM.wacc-=s*80;}}
/* the spot under a point of the view: in the plan view, or where the line of sight meets the ground */
function aimPick(sx,sy){
  if(cfg.hud&&cfg.predict&&typeof SCOPE!=='undefined'&&SCOPE.cur){const L=PANEL.lay,[cx,cy,R]=L?[L.nav.plan.cx*L.s,L.nav.plan.cy*L.s,L.nav.plan.R*L.s]:cfg.view==='cockpit'?[-1e4,-1e4,0]:(()=>{const sB=hudSB(R3.w),p=hudPlanPos(R3.w/sB,R3.h/sB);return [p[0]*sB,p[1]*sB,p[2]*sB];})();   // (2.14) the plan view in its scale
    if(Math.abs(sx-cx)<=R+8&&Math.abs(sy-cy)<=R+8){const k=R/SCOPE.cur.sc,al=-(sy-cy)/k,ac=(sx-cx)/k,c=Math.cos(S.eul[2]),s=Math.sin(S.eul[2]);return {n:S.pos[0]+al*c-ac*s,e:S.pos[1]+al*s+ac*c,src:'plan'};}}
  if(cfg.view==='cockpit'&&HUD.panelA>0.5&&sy>HUD.panelTop){   // the instrument panel; (2.12) under a lifted panel the floor, but the chin windows
    const L=PANEL.lay,inQ=q=>{let sg=0;for(let i=0;i<4;i++){const a=q[i],b=q[(i+1)%4],c=(b[0]-a[0])*(sy-a[1])-(b[1]-a[1])*(sx-a[0]);if(c){if(sg&&Math.sign(c)!==sg)return false;sg=Math.sign(c);}}return true;};
    if(!(HUD.panelUp>0&&L&&sy>(L.t+PNL_H)*L.s&&chinQuads(0).some(inQ)))return null;}
  const c=R3.cam;if(!c.f)return null;const r=vnorm(vcross(c.f,c.u)),uu=vcross(r,c.f),ty=Math.tan(c.fov/2),tx=ty*R3.w/R3.h,xn=sx/R3.w*2-1,yn=1-sy/R3.h*2;
  const d=vnorm(vadd(c.f,vadd(vscl(r,xn*tx),vscl(uu,yn*ty)))),under=t=>{const p=vadd(c.pos,vscl(d,t));return p[2]>=-terrainH(p[0],p[1]);};
  let t0=0.3,t=0.3;if(under(t0))return null;
  while(t<3000){t=Math.max(t*1.03,t+0.4);if(under(t))break;t0=t;}if(t>=3000)return null;
  for(let i=0;i<24;i++){const m=(t0+t)/2;if(under(m))t=m;else t0=m;}
  const p=vadd(c.pos,vscl(d,t));return {n:p[0],e:p[1],src:'view'};}
/* a click while aiming: the left button sets the target, the right one clears it */
function aimClick(btn){AIM.used=true;
  if(btn===2){if(GUIDE.on){guideClear();afcsNote('Click to fly: target cleared',GUIDE_COL);}return false;}
  const p=aimPick(AIM.x,AIM.y);if(!p){afcsNote('Click to fly: point at the ground or into the plan view');return false;}
  return guideSet(p.n,p.e,aimH());}
/* why click to fly would not lead now ('' when it would) */
function guideCheck(){return TUTOR.on&&!tutorGuides()?'stop the tutor lesson first (Shift+Q)':UI.apDemo?'end the V demonstration first':REPLAY.on?'not during the replay':S.crash?'reset first (R)':'';}
function guideSet(n,e,h){
  const why=guideCheck();if(why){afcsNote('Click to fly: '+why);return false;}
  const ap=afcsAny();if(ap)afcsOffAll();   // the pilot flies: the autopilot lets go of every control, without a bump
  Object.assign(GUIDE,{on:true,n,e,h,t0:S.t,still:0});if(COACH.ap)COACH.ap.vs=0;COACH.hint='';COACH.hintLevel=0;for(const k in COACH.cue)COACH.cue[k]=0;guideUpdate(0);   // a new instruction: the arrows grow from nothing
  afcsNote(`Click to fly: ${guideDist(GUIDE.d)}${ap?', autopilot off':''}. ${COACH.cues?'Hold the circle on the half-circle':'Follow the gold arrows'}`,GUIDE_COL);return true;}
function guideClear(){if(!GUIDE.on)return;GUIDE.on=false;GUIDE.doneT=S.t;if(COACH.ap)COACH.ap.vs=0;}
function guideReset(){GUIDE.on=false;GUIDE.doneT=-99;AIM.on=false;AIM.pick=null;}
/* where the target lies from here; over it and still for 2 s, or landed at a ground target: reached */
function guideUpdate(dt){const G=GUIDE,dn=G.n-S.pos[0],de=G.e-S.pos[1],d=Math.hypot(dn,de),vN=mrot(qmat(S.q),S.vb),gsp=Math.hypot(vN[0],vN[1]);
  G.dn=dn;G.de=de;G.d=d;G.dh=terrainH(G.n,G.e)+1.3+G.h-S.alt;G.along=d>0.5?(vN[0]*dn+vN[1]*de)/d:0;G.gs=gsp;
  if(!dt)return;
  const still=d<3&&Math.abs(G.dh)<1.5&&gsp<0.8&&Math.abs(S.vs)<0.5,landed=S.onGround&&d<6&&G.h<3.5&&S.ctl.col<0.35;
  G.still=still?G.still+dt:0;
  if(G.still>2||landed){guideClear();if(COACH.cues&&!landed){HC.box=[G.n,G.e];HC.still=0;}COACH.hint='Target reached';COACH.long=landed?'On the ground at the target.':'Over the target. The arrows are green again: hold the hover.';
    COACH.hintLevel=1;COACH.hintT=S.t;COACH.flash=S.t;afcsNote('Click to fly: target reached',GUIDE_COL);}}
/* The way, as goals for the coach's shadow autopilot.
   Along: the ground speed toward the target grows with the distance (4 m/s, up to 41 m/s = 80 kt from
   1.1 km) and is limited so that it can stop at 0.6 m/s² (and 0.4 m/s per metre near it), as in
   2.6's hover taxi; below 30 kt in the hover regime a velocity over the ground (the wind does not matter)
   with the nose into the way, and before that turn at most 4 m/s; above it, the coach's cruise mode: an
   airspeed that makes good that ground speed and a heading that keeps the track on the bearing (the
   present drift angle kept). Each step asked for is at most 2 m/s (hover, ~7° of attitude) or 3 m/s
   (cruise). Within 3 m the tutor's position hold.
   Up and down: the straight line from here to the target, lifted over a hill on the way so that it clears
   it by the height there would be over flat ground (3 to 15 m); the vertical speed follows the progress
   along it, near the target (15 m) the height directly. Descents are kept to 500 fpm at low speed (vortex
   ring) and 1000 fpm from 40 kt, climbs to 500 and 800 fpm; where the line is steeper, the speed along is
   held back so the height can follow. */
function guideGoals(A,hover){
  const G=GUIDE,d=G.d,ux=d>0.5?G.dn/d:0,uy=d>0.5?G.de/d:0,psi=S.eul[2],brg=Math.atan2(G.de,G.dn),vN=mrot(qmat(S.q),S.vb);
  const fw=sm(15*KT,40*KT,S.ias),vsMin=-(2.5+2.5*fw),vsMax=2.5+1.5*fw;
  let gam=G.dh/Math.max(d,1);
  if(d>40)for(let i=1;i<=16;i++){const f=i/17,s=f*d;if(s<10||d-s<20)continue;const cl=clamp(S.hAGL+(G.h-S.hAGL)*f,3,15);{const qn=S.pos[0]+G.dn*f,qe=S.pos[1]+G.de*f;gam=Math.max(gam,(terrainH(qn,qe)+canopyH(qn,qe)+1.3+cl-S.alt)/s);}}   // over the hills and the forests
  let v=Math.min(clamp(4+d/30,4,41),Math.sqrt(2*0.6*Math.max(0,d-1.5)),0.4*d);
  if(Math.abs(gam)>0.01)v=Math.min(v,Math.max(3,(gam<0?-vsMin:vsMax)/Math.abs(gam)));
  const near=d<25;
  if(hover&&!near&&Math.abs(wrapPi(brg-psi))>45*DEG)v=Math.min(v,4);   // the nose into the way first
  const vs=clamp(d<15?G.dh*0.3:Math.max(0,G.along)*gam,vsMin,vsMax);
  G.v=v;G.vs=vs;G.gam=gam;A.alt=null;A.vs=vs;
  if(hover){A.mode='hover';
    if(d<3){A.posN=G.n;A.posE=G.e;}
    else{const eN=v*ux-vN[0],eE=v*uy-vN[1],em=Math.hypot(eN,eE),k=em>2?2/em:1;A.posN=A.posE=null;A.vN=vN[0]+eN*k;A.vE=vN[1]+eE*k;}
    A.hdg=near?coachHoverHdg():brg;}
  else{A.mode='cruise';A.ias=(S.ias+clamp(v-G.along,-3,3))/KT;
    const trk=Math.hypot(vN[0],vN[1])>5?Math.atan2(vN[1],vN[0]):psi;A.hdg=brg+clamp(wrapPi(psi-trk),-0.5,0.5);}}
/* the words on the way: what the largest arrow asks for, and why */
function guideHint(c,hover,lk){
  const climb=['Collective in','Climb toward the target: a little collective in.',1],descend=['Collective out','Descend toward the target: a little collective out.',1];
  if(hover){
    if(Math.hypot(c.lon,c.lat)>0.14){const k=Math.abs(c.lon)>Math.abs(c.lat)?'lon':'lat',v=c[k];
      if(k==='lon')return v>0?['Stick forward','Toward the target: a little forward, then back to centre as the speed builds.',1]:['Stick back','Slow down for the target: a little back, then centre.',1];
      return [v>0?'Stick right':'Stick left',`A little ${v>0?'right':'left'}, then centre: that keeps you on the way to the target.`,1];}
    if(Math.abs(c.ped)>0.18)return [c.ped>0?'Right pedal':'Left pedal','Turn the nose toward the target.',1];
    if(Math.abs(c.col)>0.10&&!lk.col)return c.col>0?climb:descend;}
  else{
    if(Math.abs(c.lat)>0.18)return [c.lat>0?'Bank right':'Bank left',`The target lies to the ${c.lat>0?'right':'left'}: bank until the nose points at it, then level the wings.`,1];
    if(Math.abs(c.col)>0.12&&!lk.col)return c.col>0?climb:descend;
    if(Math.abs(c.lon)>0.18)return c.lon>0?['Nose down','Speed up toward the target: nose a little down.',1]:['Nose up','Slow down, the target is coming: nose a little up.',1];
    if(Math.abs(c.ped)>0.2)return [c.ped>0?'Right pedal':'Left pedal','Ball off centre.',1];}
  return ['','',0];}
/* ---- drawing ---- */
/* the tutor's column (85_render.js), taller for a point in the air, with a ring at its height */
function guideColumn(n,e,h,al){const g=terrainH(n,e),L=Math.max(9,h+6)/9;
  drawMesh(R3.pr.lit,R3.m.column,m4model(mmul(UPX,[L,0,0,0,1,0,0,0,1]),[n,e,-g]),al);
  if(h>3.5&&R3.m.ring)drawMesh(R3.pr.lit,R3.m.ring,m4model(UPX,[n,e,-g-h]),Math.min(0.85,al*2.4));}
/* in the 3D pass: the target's column (fading out for 2.5 s once reached or cleared), and while aiming a faint one under the cursor */
function guideGL(){if(!R3.m.column)return;
  if(GUIDE.on)guideColumn(GUIDE.n,GUIDE.e,GUIDE.h,0.25+0.15*Math.sin(R3.time*3));
  else{const f=(S.t-GUIDE.doneT)/2.5;if(f>=0&&f<1)guideColumn(GUIDE.n,GUIDE.e,GUIDE.h,0.3*(1-f));}
  if(AIM.on&&AIM.pick&&AIM.pick.src==='view')guideColumn(AIM.pick.n,AIM.pick.e,aimH(),0.13);}
/* in the view, while the column is too far to see (or the point in the air too high above it): a gold
   diamond where the target is, with its distance */
function guideDraw(x){if(!GUIDE.on)return;const G=GUIDE;if(G.d<40&&Math.abs(G.dh)<15)return;
  const q=project([G.n,G.e,-(terrainH(G.n,G.e)+1.3+G.h)]);if(!q||q[0]<0||q[0]>R3.w||q[1]<0||q[1]>R3.h)return;if(cfg.view==='cockpit'&&HUD.panelA>0.5&&q[1]>HUD.panelTop)return;
  x.save();x.translate(q[0],q[1]);x.lineJoin='round';
  for(const [c,w] of [['rgba(8,14,22,0.8)',4],[GUIDE_COL,2]]){x.strokeStyle=c;x.lineWidth=w;x.beginPath();x.moveTo(0,-9);x.lineTo(8,0);x.lineTo(0,9);x.lineTo(-8,0);x.closePath();x.stroke();}
  x.fillStyle=GUIDE_COL;x.beginPath();x.arc(0,0,2,0,7);x.fill();
  x.font='bold 12px B612,"Arial Narrow",sans-serif';x.textAlign='center';x.textBaseline='top';const t=guideDist(G.d);x.fillStyle='#0d0c0a';x.fillText(t,1,14);x.fillStyle=GUIDE_COL;x.fillText(t,0,13);x.restore();}
/* on the heading tape: a gold bug at the target's bearing (a pointer at the tape's end beyond it), and left of the tape what is left of the way */
function guideDrawTape(x,cx,hd){const G=GUIDE,b=((Math.atan2(G.de,G.dn)*RAD)%360+360)%360,off=((b-hd+540)%360)-180,px=cx+off*2.8,out=Math.abs(px-cx)>160,qx=clamp(px,cx-160,cx+160);
  x.save();x.fillStyle=GUIDE_COL;x.strokeStyle='#0d0c0a';x.lineWidth=1;x.beginPath();
  if(out){const s=Math.sign(off);x.moveTo(qx+s*7,22);x.lineTo(qx-s*3,14);x.lineTo(qx-s*3,30);}else{x.moveTo(qx,13);x.lineTo(qx-6,5);x.lineTo(qx+6,5);}
  x.closePath();x.fill();x.stroke();
  const eta=G.along>1&&G.d>3?G.d/G.along:0,ft=Math.round(G.dh/FT/10)*10,txt=`TARGET ${guideDist(G.d)} · ${ft>0?'↑ '+ft:ft<0?'↓ '+(-ft):'±0'} ft${eta&&eta<600?` · ${Math.round(eta)} s`:''}`;
  x.font='bold 13px B612,"Arial Narrow",sans-serif';x.textAlign='right';x.textBaseline='middle';const w=x.measureText(txt).width;
  x.fillStyle=HUD_COL.panel;x.fillRect(cx-176-w-12,4,w+12,22);x.fillStyle=GUIDE_COL;x.fillText(txt,cx-176-6,15.5);x.restore();}
/* in the plan view (87_predict.js predDrawPlan): the target, or beyond the scale a pointer at the edge */
function guideDrawPlan(x,px,py,cx,cy,R){const dx=px-cx,dy=py-cy,m=Math.max(Math.abs(dx),Math.abs(dy)),out=m>R,t=out?R/m:1,qx=cx+dx*t,qy=cy+dy*t;
  x.save();x.strokeStyle=GUIDE_COL;x.fillStyle=GUIDE_COL;x.lineWidth=1.5;x.globalAlpha=0.8;x.setLineDash([4,4]);x.beginPath();x.moveTo(cx,cy);x.lineTo(qx,qy);x.stroke();x.setLineDash([]);x.globalAlpha=1;
  if(out){x.translate(qx,qy);x.rotate(Math.atan2(dy,dx));x.beginPath();x.moveTo(6,0);x.lineTo(-6,-6);x.lineTo(-6,6);x.closePath();x.fill();}
  else{x.lineWidth=2;x.beginPath();x.arc(qx,qy,7,0,7);x.stroke();x.beginPath();x.arc(qx,qy,3,0,7);x.fill();}
  x.restore();}
/* while aiming: the cursor, what a click would set, and how */
function aimDraw(x){
  if(!AIM.on)return;const W=R3.w,X=AIM.x,Y=AIM.y,p=aimPick(X,Y),col=GUIDE_COL;AIM.pick=p;
  x.save();x.textBaseline='middle';
  x.strokeStyle=p?col:'rgba(200,212,222,0.8)';x.lineWidth=1.5;x.beginPath();x.arc(X,Y,9,0,7);x.moveTo(X-18,Y);x.lineTo(X-5,Y);x.moveTo(X+5,Y);x.lineTo(X+18,Y);x.moveTo(X,Y-18);x.lineTo(X,Y-5);x.moveTo(X,Y+5);x.lineTo(X,Y+18);x.stroke();
  const why=p?guideCheck():'',txt=p?(why?why:`fly here · ${guideDist(Math.hypot(p.n-S.pos[0],p.e-S.pos[1]))} · ${guideHText(aimH())}`):'no ground here';x.font='bold 12px B612,"Arial Narrow",sans-serif';const tw=x.measureText(txt).width;
  x.fillStyle='rgba(8,14,22,0.75)';x.fillRect(X+14,Y+12,tw+12,20);x.fillStyle=p&&!why?col:why?HUD_COL.amber:'rgba(200,212,222,0.8)';x.textAlign='left';x.fillText(txt,X+20,Y+22);
  const hint='CLICK TO FLY · click a spot on the ground or in the plan view · wheel: height'+(GUIDE.on?' · right-click: clear the target':'')+' · release M to cancel';x.font='13px B612,"Arial Narrow",sans-serif';const hw=x.measureText(hint).width;
  const ay=hudSlotT(22);x.fillStyle='rgba(8,14,22,0.75)';x.fillRect(W/2-hw/2-10,ay,hw+20,22);x.fillStyle=col;x.textAlign='center';x.fillText(hint,W/2,ay+11);   // (2.13.3) in the top stack
  x.restore();}

/* ═══ Hover cues (2.30.0): the coach's third mode, what the helicopter does ═══
   The arrows (above) are a command: the shadow autopilot's stick minus yours. The cues are status, after the real thing, the
   AH-64's hover symbology in the helmet display (TM 1-1520-238-10; NASA CR-183247, Hess and Gorder 1988, and the NASA study of
   the production cue drive laws): a fixed reticle in the middle of the view and around it, in plan view and turned with the
   heading (up = ahead, right = right):
   - the velocity vector, the drift over the ground: full scale (the ring) 6 kt in the hover mode, 60 kt in the transition mode
     (it changes over by itself above 10 kt and back below 6; above 65 kt the vector and the cue are gone);
   - the acceleration cue, a circle at the vector's tip: where the vector will be in Tp = 1 s, V + Tp A + Tp²/2 J, with A the
     acceleration over the ground (the inertial one, from the specific force) and J its lead from the attitude rates
     (g times the roll rate across, minus g times the pitch rate along), the production system's "acceleration plus lead from
     the attitude rate terms" and Hess and Gorder's predictor (Tp 1 s), which they found far easier to fly than the pure
     acceleration. When the vector is beyond full scale in the hover mode the cue's origin is the reticle, as in the real one.
     Flying it (2.35.0, corrected): the cue on the vector's tip, the drift stays as it is; between the tip and the reticle it
     shrinks; on the reticle it is gone in about a second (hold it there and the vector shrinks into it); past the reticle it
     turns round. Only with the cue's origin at the reticle (beyond full scale) is the cue the acceleration alone, and on the
     side opposite the vector the drift dies away. The cue moves at once with the cyclic, the vector only after it. This is the fast loop the inner ear
     closes in a real cockpit;
   - the hover position box (the bob-up box, an octagon 8 ft across, 0.24° a foot against the vector's 1.03° per ft/s): the
     point where the hover began (the real one is selected by the pilot: here a tap on M, or by itself after 1.5 s below 1 kt
     in the hover mode; cleared when the mode ends or the point is more than 30 m away). It moves against the drift, as the point on the
     ground would. Fly the cue onto the box to come back over the point;
   - the radar altitude: the digits (1 ft steps to 50 ft, 10 ft above), the vertical scale and its tape 0-200 ft (10 ft ticks to
     50, 50 ft ticks to 200, blanked above), the rate of climb along its left side (ticks at 500 and 1000 fpm);
   - the skid/slip ball between its lubber lines (the lateral specific force). */
const HC={T:-1,A:[0,0],J:[0,0],mode:'hover',box:null,still:0,legendT:-99};
const HC_COL='#62ff86',HC_SHADE='rgba(0,18,6,0.78)',HC_TP=1.0;
function hcReset(){HC.T=-1;HC.A=[0,0];HC.J=[0,0];HC.mode='hover';HC.box=null;HC.still=0;HC.legendT=S?S.t:0;}
/* the state in the heading's frame: [ahead, right] */
function hcHead(v,psi){const c=Math.cos(psi),s=Math.sin(psi);return [v[0]*c+v[1]*s,-v[0]*s+v[1]*c];}
/* (2.35.0) the acceleration over the ground (north, east, down), from the specific force; on the tutor's pole without the pole's
   push, so the circle shows where the rotor would take a free aircraft. And the rate of the attitude's change, times g: the
   acceleration still to come */
function hcAccN(){const R=qmat(S.q),g=9.81,f=S.ftet||[0,0,0];return vadd(mrot(R,[(S.ax||0)-f[0],(S.ay||0)-f[1],-(S.nz||1)*g-f[2]]),[0,0,g]);}
function hcJerk(){const [phi,th]=S.eul,p=S.om[0],q=S.om[1],r=S.om[2],g=9.81,phd=p+(q*Math.sin(phi)+r*Math.cos(phi))*Math.tan(th),thd=q*Math.cos(phi)-r*Math.sin(phi);return [-g*thd,g*phd];}
function hcStep(){const t=R3.time,dt=HC.T<0?0:clamp(t-HC.T,0,0.2);HC.T=t;const psi=S.eul[2],R=qmat(S.q);
  const V=hcHead(mrot(R,S.vb),psi),A=hcHead(hcAccN(),psi),J=hcJerk();
  const k=dt>0?Math.min(1,dt/0.06):1;for(let i=0;i<2;i++){HC.A[i]+=(A[i]-HC.A[i])*k;HC.J[i]+=(J[i]-HC.J[i])*k;}   // 60 ms against the rotor's shake
  const gs=Math.hypot(V[0],V[1]);if(HC.mode==='hover'&&gs>10*KT)HC.mode='trans';else if(HC.mode==='trans'&&gs<6*KT)HC.mode='hover';
  if(HC.mode==='hover'&&!S.onGround&&gs<1*KT&&!GUIDE.on&&!(TUTOR.on&&LESSONS[TUTOR.li].nobox)){HC.still+=dt;if(!HC.box&&HC.still>1.5)HC.box=[S.pos[0],S.pos[1]];}else HC.still=0;
  if(GUIDE.on)HC.box=null;
  if(HC.box&&(HC.mode!=='hover'||S.onGround||Math.hypot(S.pos[0]-HC.box[0],S.pos[1]-HC.box[1])>30))HC.box=null;
  return {V,gs,psi};}
function hcDraw(x,W,Hh){if(!COACH.cues||!S||REPLAY.on)return;const st=hcStep(),V=st.V;
  const Rr=clamp(0.15*Math.min(W,Hh),80,140),bot=(cfg.view==='cockpit'&&HUD.panelA>0.5?HUD.panelTop:Hh)-Rr-48,cx=W/2,cy=Math.max(Rr+70,Math.min(Hh/2-40,bot));
  const line=(pts,w,col,dash)=>{for(const [c,lw] of [[HC_SHADE,w+2.5],[col||HC_COL,w]]){x.strokeStyle=c;x.lineWidth=lw;x.setLineDash(dash||[]);x.beginPath();pts.forEach(([a,b],i)=>i?x.lineTo(a,b):x.moveTo(a,b));x.stroke();}x.setLineDash([]);};
  const circ=(X,Y,r,w,dash)=>{for(const [c,lw] of [[HC_SHADE,w+2.5],[HC_COL,w]]){x.strokeStyle=c;x.lineWidth=lw;x.setLineDash(dash||[]);x.beginPath();x.arc(X,Y,r,0,7);x.stroke();}x.setLineDash([]);};
  const text=(t,X,Y,al,sz)=>{x.font=`${sz||13}px B612,"Arial Narrow",sans-serif`;x.textAlign=al||'center';x.textBaseline='middle';x.lineWidth=3;x.strokeStyle=HC_SHADE;x.strokeText(t,X,Y);x.fillStyle=HC_COL;x.fillText(t,X,Y);};
  x.save();
  // the reticle, the full-scale ring's ticks
  line([[cx-20,cy],[cx-6,cy]],2);line([[cx+6,cy],[cx+20,cy]],2);line([[cx,cy-20],[cx,cy-6]],2);line([[cx,cy+6],[cx,cy+20]],2);
  const cruise=st.gs>65*KT,FS=(HC.mode==='hover'?6:60)*KT,kv=Rr/FS;
  if(!cruise){x.globalAlpha=0.45;circ(cx,cy,Rr,1,[3,7]);x.globalAlpha=1;for(const [dx,dy] of [[1,0],[-1,0],[0,1],[0,-1]])line([[cx+dx*(Rr-6),cy+dy*(Rr-6)],[cx+dx*(Rr+6),cy+dy*(Rr+6)]],2);
    text(HC.mode==='hover'?'HOVER 6':'TRANS 60',cx-Rr*0.72,cy+Rr*0.86,'center',11);text(`GS ${Math.round(st.gs/KT)}`,cx+Rr*0.72,cy+Rr*0.86,'center',11);
    // the hover position box: where the point lies, from here (it moves against the drift)
    if(HC.box){const d=hcHead([HC.box[0]-S.pos[0],HC.box[1]-S.pos[1]],st.psi),sp=Rr*0.0195/FT;let bx=d[1]*sp,by=-d[0]*sp;const m=Math.hypot(bx,by),out=m>Rr;if(out){bx*=Rr/m;by*=Rr/m;}
      const h=Rr*0.078,o=[];for(let i=0;i<8;i++){const a=(i+0.5)/8*2*Math.PI;o.push([cx+bx+h/Math.cos(Math.PI/8)*Math.cos(a),cy+by+h/Math.cos(Math.PI/8)*Math.sin(a)]);}o.push(o[0]);line(o,2,null,out?[4,4]:null);}
    // (2.31.0) a target (M): the landing point and the target speed, the Brownout Symbology System's approach guidance
    if(GUIDE.on){const G=GUIDE,dd=hcHead([G.n-S.pos[0],G.e-S.pos[1]],st.psi),d=Math.hypot(dd[0],dd[1]),sp=Rr*0.0195/FT,ux=d>0.1?dd[1]/d:0,uy=d>0.1?-dd[0]/d:-1;
      if(HC.mode==='hover'&&d*sp<=Rr){const h=Rr*0.078,o=[];for(let i=0;i<8;i++){const a=(i+0.5)/8*2*Math.PI;o.push([cx+dd[1]*sp+h/Math.cos(Math.PI/8)*Math.cos(a),cy-dd[0]*sp+h/Math.cos(Math.PI/8)*Math.sin(a)]);}o.push(o[0]);line(o,2);}
      else{const bx=cx+ux*Rr,by=cy+uy*Rr,a=Math.atan2(uy,ux);x.fillStyle=HC_SHADE;x.beginPath();x.arc(bx,by,9,0,7);x.fill();x.fillStyle=HC_COL;x.beginPath();x.moveTo(bx+Math.cos(a)*9,by+Math.sin(a)*9);x.lineTo(bx+Math.cos(a+2.4)*7,by+Math.sin(a+2.4)*7);x.lineTo(bx+Math.cos(a-2.4)*7,by+Math.sin(a-2.4)*7);x.closePath();x.fill();
        text('LP '+guideDist(d),bx+ux*30,by+uy*20,'center',11);}
      const vt=hcTargetSpeed(d);if(vt>5*KT){let tx=ux*vt*kv,ty=uy*vt*kv;const tm=Math.hypot(tx,ty);if(tm>Rr){tx*=Rr/tm;ty*=Rr/tm;}
        for(const [c,lw] of [[HC_SHADE,4.5],[HC_COL,2]]){x.strokeStyle=c;x.lineWidth=lw;x.beginPath();x.arc(cx+tx,cy+ty,10,Math.PI,2*Math.PI);x.closePath();x.stroke();}}}
    // the velocity vector and the acceleration cue
    let vx=V[1]*kv,vy=-V[0]*kv;const vm=Math.hypot(vx,vy),sat=vm>Rr;if(sat){vx*=Rr/vm;vy*=Rr/vm;}
    if(vm>1.5)line([[cx,cy],[cx+vx,cy+vy]],3);
    const ox=HC.mode==='hover'&&sat?cx:cx+vx,oy=HC.mode==='hover'&&sat?cy:cy+vy,P=[HC_TP*HC.A[0]+0.5*HC_TP*HC_TP*HC.J[0],HC_TP*HC.A[1]+0.5*HC_TP*HC_TP*HC.J[1]];
    let ax=P[1]*kv,ay=-P[0]*kv;const am=Math.hypot(ax,ay),amax=Rr*0.9;if(am>amax){ax*=amax/am;ay*=amax/am;}circ(ox+ax,oy+ay,7,2);
    /* (2.35.0) the cue trainer's mark (93_tutor.js): where the circle (or the line) should be, in knots ahead and right, gold and dashed */
    const mk=typeof tutorCueMark==='function'?tutorCueMark():null;if(mk){const mx=cx+mk[1]*KT*kv,my=cy-mk[0]*KT*kv;
      for(const [c,lw] of [[HC_SHADE,4.5],[GUIDE_COL,2]]){x.strokeStyle=c;x.lineWidth=lw;x.setLineDash([4,3]);x.beginPath();x.arc(mx,my,12,0,7);x.stroke();}x.setLineDash([]);}}
  // the radar altitude: the digits, the scale with its tape (0-200 ft, blanked above), the rate of climb along its left side
  {const ra=Math.max(0,S.hAGL/FT),X=cx+Rr+50,yb=cy+Rr,yt=cy-Rr,fy=h=>yb-(h<=50?0.5*h/50:0.5+0.5*(h-50)/150)*(yb-yt);
   text(ra<=50?String(Math.round(ra)):String(Math.round(ra/10)*10),X+4,yt-18,'center',15);
   if(ra<=200){line([[X,yb],[X,yt]],1.5);for(let h=0;h<=200;h+=h<50?10:50){const L=h%50?5:9;line([[X,fy(h)],[X+L,fy(h)]],1.5);}
     x.fillStyle=HC_SHADE;x.fillRect(X+2,fy(ra)-1,7,yb-fy(ra)+2);x.fillStyle=HC_COL;x.fillRect(X+3,fy(ra),5,yb-fy(ra));}
   const fpm=S.vs/FT*60,kr=(Rr*0.9)/1000,yv=cy-clamp(fpm,-1100,1100)*kr,Xr=X-9;
   for(const v of [-1000,-500,500,1000])line([[Xr-5,cy-v*kr],[Xr,cy-v*kr]],1.5);line([[Xr-7,cy],[Xr,cy]],1.5);
   if(Math.abs(fpm)>20){x.fillStyle=HC_SHADE;x.fillRect(Xr-4,Math.min(cy,yv)-1,6,Math.abs(yv-cy)+2);x.fillStyle=HC_COL;x.fillRect(Xr-3,Math.min(cy,yv),4,Math.abs(yv-cy));}
   const T=GUIDE.on&&!cruise?hcTargetHeight(ra):null;if(T){   // (2.31.0) the target height on the scale (right), the vertical speed to it on the rate of climb (left)
     const tri=(X0,Y0,dir)=>{x.fillStyle=HC_SHADE;x.beginPath();x.moveTo(X0,Y0);x.lineTo(X0+dir*10,Y0-6);x.lineTo(X0+dir*10,Y0+6);x.closePath();x.fill();x.fillStyle=HC_COL;x.beginPath();x.moveTo(X0+dir,Y0);x.lineTo(X0+dir*9,Y0-4.5);x.lineTo(X0+dir*9,Y0+4.5);x.closePath();x.fill();};
     if(T.h<=200&&ra<=200)tri(X+12,fy(T.h),1);tri(Xr-8,cy-clamp(T.vs,-1100,1100)*kr,-1);}}
  // the skid/slip ball between its lubber lines
  {const by=cy+Rr+30,bx=cx+clamp(-(S.ay||0)/9.81*190,-56,56);line([[cx-60,by-8],[cx-60,by+8]],1);line([[cx+60,by-8],[cx+60,by+8]],1);line([[cx-11,by-9],[cx-11,by+9]],2);line([[cx+11,by-9],[cx+11,by+9]],2);circ(bx,by,6,2);}
  x.restore();}
/* (2.31.0) The approach guidance of the Brownout Symbology System as the 3D-LZ program flew it on the H-60 (Szoboszlay et al.):
   from 0.8 nm, the target speed first a constant deceleration (here from 60 kt), from 1000 ft linear in the distance (20 kt
   there), off below 5 kt, where the landing point takes over; the target height a constant descent (6°) to 40 ft at 1000 ft,
   then twice the ground speed in knots, in feet (10 ft at least: the hover). An approach that begins lower than the descent
   holds its height (at least 40 ft) until it meets it, instead of climbing to it. For a point in the air its own height.
   The target vertical speed follows the profile and closes the rest of the height in 4 s, within ±1000 fpm. No vertical
   guidance beyond 0.8 nm. */
const HC_D0=0.8*1852,HC_D1=1000*FT,HC_V0=60*KT,HC_V1=20*KT,HC_DEC=(HC_V0*HC_V0-HC_V1*HC_V1)/(2*(HC_D0-HC_D1));
function hcTargetSpeed(d){return d>HC_D0?0:d>=HC_D1?Math.sqrt(HC_V1*HC_V1+2*HC_DEC*(d-HC_D1)):HC_V1*d/HC_D1;}
function hcTargetHeight(raFt){const G=GUIDE,d=G.d,gsKt=G.gs/KT;if(d>HC_D0){HC.hEntry=null;return null;}
  if(HC.gT0!==G.t0||HC.hEntry==null){HC.gT0=G.t0;HC.hEntry=Math.max(40,raFt);}
  let h,slope=0;
  if(G.h>3.5)h=G.h/FT;
  else if(d>=HC_D1){const gl=40+(d-HC_D1)/FT*Math.tan(6*DEG);if(gl<=HC.hEntry){h=gl;slope=Math.tan(6*DEG);}else h=HC.hEntry;}
  else h=Math.max(10,2*gsKt);
  const vs=clamp(-Math.max(0,G.along)/FT*60*slope+(h-raFt)/4*60,-1000,1000);return {h,vs};}
/* for 20 s after the cues come on: what they are, in the hints' stack */
function hcLegend(x,W){if(!COACH.cues||REPLAY.on||!S||S.t-HC.legendT>=20)return;const y=hudSlotB(22);
  x.font='12px B612,"Arial Narrow",sans-serif';x.textAlign='center';const t='Cues: line = drift · circle = the drift in 1 s: on the cross, you stop · box = hover point (M tap sets it; hold M + click: fly to a point) · K',tw=x.measureText(t).width+24;
  x.fillStyle='rgba(8,14,22,0.72)';hudRR(x,W/2-tw/2,y,tw,22,7);x.fill();x.fillStyle=HC_COL;x.fillText(t,W/2,y+15);}
