/* ═══════════════ TUTOR ═══════════════
   A helicopter has four controls that all talk to each other, which is
   why nobody learns them at once. The tutor hands them over one at a
   time: the autopilot flies every axis the student does not have yet
   (locked axes take the autopilot's output instead of the device), each
   step names one thing to do, the simulation checks whether it happened,
   and the instrument that matters for the step is highlighted. */
const TUTOR={on:false,li:0,si:0,t:0,hold:0,prog:0,passed:0,flash:0,target:null,lockCol:false,lockCyc:false,lockLon:false,lockLat:false,lockPed:false,peak:0,flag:false,lessonDone:false,trim:{lon:0.02,lat:0.14},demo:false};
/* helpers for checks: hold(cond, seconds) accumulates time while cond is
   true and resets when it is not; prog shows the bar. */
function tHold(cond,sec,dt){if(cond)TUTOR.hold+=dt;else TUTOR.hold=Math.max(0,TUTOR.hold-dt*2);TUTOR.prog=clamp(TUTOR.hold/sec,0,1);return TUTOR.hold>=sec;}
function tDist(n,e){return Math.hypot(S.pos[0]-n,S.pos[1]-e);}
function tSpeed(){return Math.hypot(S.vb[0],S.vb[1]);}
function tHdg(deg,tol){return Math.abs(wrapPi(S.eul[2]-deg*DEG))*RAD<tol;}
/* (2.34.0) the forward-flight chapter's: height (ft above the ground), airspeed (kt), the ball (inside its lubber lines: the
   lateral specific force under 0.6 m/s²), ground speed and track, the chosen landing point's distance and bearing */
function tFt(){return S.hAGL/FT;}
function tKt(){return S.ias/KT;}
function tBall(){return Math.abs(S.ay||0)<0.6;}
function tVN(){return mrot(qmat(S.q),S.vb);}
function tGs(){const v=tVN();return Math.hypot(v[0],v[1]);}
function tTrk(){const v=tVN();return Math.hypot(v[0],v[1])>1?Math.atan2(v[1],v[0]):S.eul[2];}
function tGpDist(){const g=TUTOR.gp;return g?tDist(g[0],g[1]):1e9;}
function tBrg(){const g=TUTOR.gp;return g?Math.atan2(g[1]-S.pos[1],g[0]-S.pos[0]):S.eul[2];}
/* the circuit's rings: passed when the aircraft crosses the plane of ring i from the side it comes from, within 150 m of its
   centre (further off it is not this ring); inside the ring (GATE_R) a tick, outside a word how far off */
const GATE_R=25;
function tGateC(g){return [g[0],g[1],terrainH(g[0],g[1])+1.3+g[2]*FT];}
function tGate(i){const g=LESSONS[TUTOR.li].gates[i],c=tGateC(g),a=g[3]*DEG,dn=S.pos[0]-c[0],de=S.pos[1]-c[1],s=dn*Math.cos(a)+de*Math.sin(a),prev=TUTOR.gs;TUTOR.gs=s;
  if(prev===undefined||!(prev<0&&s>=0))return false;
  const off=Math.hypot(-dn*Math.sin(a)+de*Math.cos(a),S.alt-c[2]);if(off>150)return false;
  TUTOR.passMsg=off<=GATE_R?`✓ Ring ${i+1}`:`Ring ${i+1}: ${Math.round(off)} m off – through it next time`;return true;}
/* the guided approach: the point the pilot chose, or the lesson's when the step was skipped; the guidance on again if it ended */
function tutorGuideEnsure(){const L=LESSONS[TUTOR.li];if(!TUTOR.gp)TUTOR.gp=L.gp.slice();if(!GUIDE.on&&tGpDist()>8&&!S.onGround)guideSet(TUTOR.gp[0],TUTOR.gp[1],3);}
function tutorGuides(){return TUTOR.on&&!!LESSONS[TUTOR.li].guide;}
/* (2.35.0) the cue trainer: no view (85_render.js, 90_hud.js); the mark where the circle should go (hcDraw); the circle as hcDraw
   puts it, in knots ahead and right of the nose (over 0.1 s, as the display's 60 ms), with the line; the box's point kept */
function tutorDark(){return TUTOR.on&&!!LESSONS[TUTOR.li].dark;}
function tutorCueMark(){if(!TUTOR.on||TUTOR.passed>0)return null;const st=LESSONS[TUTOR.li].steps[TUTOR.si];return st&&st.mark||null;}
function tCue(dt){const psi=S.eul[2],V=hcHead(tVN(),psi),A=hcHead(hcAccN(),psi),J=hcJerk(),T=HC_TP,o=Math.hypot(V[0],V[1])>6*KT?[0,0]:V;   // past the hover ring the circle starts from the cross
  const c=[o[0]+T*A[0]+0.5*T*T*J[0],o[1]+T*A[1]+0.5*T*T*J[1]];
  if(!TUTOR.cue)TUTOR.cue=c;else if(dt>0){const k=Math.min(1,dt/0.1);TUTOR.cue=[TUTOR.cue[0]+(c[0]-TUTOR.cue[0])*k,TUTOR.cue[1]+(c[1]-TUTOR.cue[1])*k];}
  return {v:[V[0]/KT,V[1]/KT],c:[TUTOR.cue[0]/KT,TUTOR.cue[1]/KT]};}
function tNear(a,b,tol){return Math.hypot(a[0]-b[0],a[1]-b[1])<tol;}
function tBoxD(){const b=TUTOR.bp;return b?tDist(b[0],b[1]):1e9;}
function tBoxEnsure(keep){if(!TUTOR.bp)TUTOR.bp=[S.pos[0],S.pos[1]];if(!HC.box&&!S.onGround&&(keep!==true||tBoxD()<30))HC.box=TUTOR.bp.slice();}
/* the circuit's next ring in the view: a gold ring with its number and distance where it is; beside the view, at its edge on the
   side to turn to, a chevron; the ring itself in 3D (85_render.js) */
function tutorGateDraw(x,W,Hh){if(!TUTOR.on||!TUTOR.gates||TUTOR.gate<0||TUTOR.passed>0)return;const i=TUTOR.gate,g=TUTOR.gates[i],c=tGateC(g),d=Math.hypot(c[0]-S.pos[0],c[1]-S.pos[1]),t=`ring ${i+1} · ${guideDist(d)} · ${g[2]} ft`;
  const q=project([c[0],c[1],-c[2]]),rel=wrapPi(Math.atan2(c[1]-S.pos[1],c[0]-S.pos[0])-S.eul[2]),on=q&&q[0]>40&&q[0]<W-40&&q[1]>60&&q[1]<Hh-80&&Math.abs(rel)<1.3;
  x.save();x.font='bold 12px B612,"Arial Narrow",sans-serif';x.textAlign='center';x.lineJoin='round';
  if(on){if(d>60){for(const [cl,w] of [['rgba(8,14,22,0.8)',4],[GUIDE_COL,2]]){x.strokeStyle=cl;x.lineWidth=w;x.beginPath();x.arc(q[0],q[1],10,0,7);x.stroke();}
      x.fillStyle='#0d0c0a';x.fillText(t,q[0]+1,q[1]+25);x.fillStyle=GUIDE_COL;x.fillText(t,q[0],q[1]+24);}}
  else{const sd=Math.sign(rel)||1,X=W/2+sd*(W/2-46),Y=Hh*0.36;for(const [cl,w] of [['rgba(8,14,22,0.8)',5],[GUIDE_COL,2.5]]){x.strokeStyle=cl;x.lineWidth=w;x.beginPath();x.moveTo(X-sd*10,Y-14);x.lineTo(X+sd*4,Y);x.lineTo(X-sd*10,Y+14);x.stroke();}
    x.textAlign=sd>0?'right':'left';x.fillStyle='#0d0c0a';x.fillText(t,X-sd*16+1,Y+33);x.fillStyle=GUIDE_COL;x.fillText(t,X-sd*16,Y+32);}
  x.restore();}
const LESSONS=[
 {title:'Orientation',reset:'pad',lock:{col:true,cyc:true,ped:true},aids:{sas:true,attHold:true,hdgHold:true,hoverAssist:false},
  steps:[
   {text:'You are in the right seat of an EC135, rotor at 100 %, skids on the pad. In this lesson the autopilot flies; you just look. N continues.',hl:['horizon'],manual:true},
   {text:'Top: the heading tape. Left: airspeed (IAS) in knots. Right, near the ground: the landing aid. Its bar is the skids\' height over the ground, the pointer beside it where the vertical speed is heading (middle mark: holding the height), green, amber or red when you sink too fast for the height; above 500 ft the altitude and a vertical speed scale take its place. N continues.',hl:['hdg','ias','ra'],manual:true},
   {text:'Bottom left, the two limits: NR is the rotor speed (green 97–104 %), FLI the power (10 = max continuous, 11 = take-off). The lamps beside them flag states such as VRS or ground effect. N continues.',hl:['nrfli'],manual:true},
   {text:'Bottom centre: the control positions, stick in the square, collective as a bar, pedals as a slider. Beside it the drift arrow: where the aircraft moves over the ground. In the hover you want it inside the circle. A click into the view captures the mouse as the stick (Esc releases it); the stick starts at the centre, the small cross shows its position. N continues.',hl:['ctl','drift'],manual:true},
   {text:'Bottom right, the rotor disc: angle of attack of every blade element, nose up. Green is fine, yellow high, red stalled. N continues, and then you start flying.',hl:['disc'],manual:true},
  ]},
 {title:'The collective',reset:'pad',lock:{col:false,cyc:true,ped:true},aids:{sas:true,attHold:true,hdgHold:true,hoverAssist:false},
  steps:[
   {text:'Your only control now is the collective: W raises it, S lowers it (or the mouse wheel): a press is one step of the lever, half a percent; held, it runs on evenly. The autopilot holds attitude and heading. Hold W and watch the FLI rise.',hl:['col','fli'],check:(dt)=>S.ctl.col>0.22},
   {text:'Keep raising until the skids lift. At about 35 % the aircraft gets light: the skid loads in the controls box go to zero. Climb slowly.',hl:['col','ra'],check:(dt)=>S.hAGL>0.6},
   {text:'Stop the climb at 3 m: lower the collective a little as you pass 2 m. Height answers with a delay: small corrections, then wait. The landing aid on the right: the bar is the skids\' height over the ground, the pointer beside it shows where the vertical speed is heading. On the middle mark you hold the height, below it you are about to sink; it follows the lever at once. Move the lever until the pointer sits on the middle mark, then leave it. Hold 3 m (±1 m) for 5 seconds.',hl:['ra','col'],check:(dt)=>tHold(Math.abs(S.hAGL-3)<1&&!S.onGround,5,dt)},
   {text:'Climb to 10 m and come back to 3 m. When you lower the collective the aircraft starts sinking a second later: that delay is what you have to learn to feel.',hl:['ra','col'],check:(dt)=>{if(S.hAGL>9.5)TUTOR.flag=true;return TUTOR.flag&&Math.abs(S.hAGL-3)<1&&Math.abs(S.vs)<1;}},
   {text:'Land: lower the collective a hair, let it sink at less than 1 m/s (under 200 fpm). When the skids touch, lower the collective fully.',hl:['ra','col'],check:(dt)=>S.onGround&&S.touch&&S.touch.vs<1.5&&S.ctl.col<0.15},
  ]},
 {title:'The pedals',reset:'hover',lock:{col:true,cyc:true,ped:false},aids:{sas:true,attHold:true,hdgHold:true,hoverAssist:false},
  steps:[
   {text:'You hover at 3 m; the autopilot holds height and position. D is right pedal: the nose yaws right. Turn to heading 090 (east). The key commands a yaw rate; releasing it holds the heading.',hl:['hdg','ped'],check:(dt)=>tHold(tHdg(90,6),2,dt)},
   {text:'Watch the FLI: on this aircraft left pedal costs power, because the Fenestron pushes against the rotor torque (the rotor turns counterclockwise, its torque yaws the nose right). Turn left to 270.',hl:['hdg','fli'],check:(dt)=>tHold(tHdg(270,6),2,dt)},
   {text:'Back to north (360) and hold for 5 seconds. Stop pressing before the target heading: the turn keeps going.',hl:['hdg'],check:(dt)=>tHold(tHdg(0,5),5,dt)},
  ]},
 {title:'Calm hover',reset:'hover',lock:{col:true,cyc:false,ped:true},aids:{sas:true,attHold:true,hdgHold:true,hoverAssist:false},
  steps:[
   {text:'Hands off. The aircraft was handed to you trimmed: stick, pedal and collective sit at the values that make it stand still, and the attitude hold keeps that attitude. Touch nothing and watch for 15 seconds: it stays. This is the state every hover starts from.',hl:['drift','stick'],target:[0,0],showTrim:true,check:(dt)=>TUTOR.t>15&&tDist(0,0)<12},
   {text:'Now one single nudge: mouse briefly about 20 % forward and straight back to centre. Watch: the nose dips and returns, but the aircraft now rolls slowly forward. An attitude change leaves velocity behind, even when the attitude is long back where it was. Continue once the drift arrow points forward.',hl:['drift','stick'],target:[0,0],showTrim:true,check:(dt)=>{const R=qmat(S.q),v=mrot(R,S.vb);const f=v[0]*Math.cos(S.eul[2])+v[1]*Math.sin(S.eul[2]);if(TUTOR.v0===undefined)TUTOR.v0=f;return f-TUTOR.v0>0.3;}},
   {text:'The counter-nudge: briefly back, centre. Do not hold it: one nudge. The drift stops. That is the whole technique of the hover: change the attitude, velocity appears; counter-attitude, velocity disappears; in between, do nothing.',hl:['drift','stick'],target:[0,0],showTrim:true,check:(dt)=>tHold(tSpeed()<0.3,2,dt)},
   {text:'Three more times: nudge, drift grows, counter-nudge, drift gone. Wait a second after each nudge before you judge: the aircraft answers late. At the end hold the pad within 5 m for 15 seconds.',hl:['drift','stick'],target:[0,0],showTrim:true,check:(dt)=>tHold(tDist(0,0)<5,15,dt)},
  ]},
 {title:'Why the stick is hard',reset:'hover',lock:{col:true,cyc:true,ped:true},aids:{sas:true,attHold:true,hdgHold:true,hoverAssist:false},mouseMode:'attitude',
  steps:[
   {text:'The stick does not control position. It tilts the rotor disc, the tilt rotates the fuselage, the attitude accelerates the aircraft, acceleration builds velocity, velocity moves the position. Each stage takes time: stick to attitude about half a second, attitude to a noticeable velocity two seconds. Whoever watches the position reacts four seconds late and starts to oscillate. N continues.',hl:['horizon','drift'],manual:true},
   {text:'Hence the rule: fly the attitude, read the drift, position takes care of itself. The drift arrow shows velocity, the fastest feedback you have. The recipe for every correction: small impulse, stick back to centre, wait a second, then the counter-impulse before the movement stops. N continues.',hl:['drift','stick'],manual:true},
   {text:'Watch the autopilot. It hovers for 15 seconds and you see in the controls box how small its stick movements are: mostly under five percent, and never long in one direction. The blue cross is the trim: that is where the stick sits in a calm hover, a touch aft and close to the centre sideways.',hl:['stick'],demo:true,showTrim:true,check:(dt)=>TUTOR.t>15},
   {text:'Now you, on the pole. The aircraft is tethered and cannot drift, only tilt. Click into the view to capture the mouse. It commands an attitude: mouse forward = nose down. Put the nose 5° down (pitch ladder) and hold it for 3 seconds.',hl:['horizon'],tether:true,lock:{col:true,lon:false,lat:true,ped:true},check:(dt)=>tHold(Math.abs(S.eul[1]*RAD+5)<1.5,3,dt)},
   {text:'Nose 5° up, 3 seconds. Note how little mouse travel that is. This is the whole range in which a hover happens.',hl:['horizon'],tether:true,lock:{col:true,lon:false,lat:true,ped:true},check:(dt)=>tHold(Math.abs(S.eul[1]*RAD-5)<1.5,3,dt)},
   {text:'Back to the hover attitude: nose slightly up, about 3°, where the mark on the pitch ladder is. Hold it calmly for 5 seconds.',hl:['horizon'],tether:true,lock:{col:true,lon:false,lat:true,ped:true},check:(dt)=>tHold(Math.abs(S.eul[1]*RAD-3)<1.5,5,dt)},
  ]},
 {title:'One axis: fore and aft',reset:'hover',lock:{col:true,lon:false,lat:true,ped:true},aids:{sas:true,attHold:true,hdgHold:true,hoverAssist:false},mouseMode:'attitude',
  steps:[
   {text:'The tether is gone, but the autopilot holds the lateral axis. You only have fore and aft, and the mouse still commands attitude. Keep the pad within 5 m for 20 seconds. Watch the drift arrow: as soon as it points forward, nose a touch up. Do not wait for the position to go.',hl:['drift','horizon'],target:[0,0],showTrim:true,check:(dt)=>tHold(tDist(0,0)<5,20,dt)},
   {text:'To the column 25 m ahead and stop there. Nose 2° down until the drift arrow shows about two metres per second, then hover attitude. Halfway, nose 2° up until the arrow vanishes, then hover attitude again.',hl:['drift','horizon'],target:[25,0],showTrim:true,check:(dt)=>tHold(tDist(25,0)<4&&tSpeed()<0.8,3,dt)},
   {text:'Back to the pad, same recipe backwards. Flying backwards is allowed; you need not turn.',hl:['drift'],target:[0,0],showTrim:true,check:(dt)=>tHold(tDist(0,0)<4&&tSpeed()<0.8,3,dt)},
  ]},
 {title:'One axis: sideways',reset:'hover',lock:{col:true,lon:true,lat:false,ped:true},aids:{sas:true,attHold:true,hdgHold:true,hoverAssist:false},mouseMode:'attitude',
  steps:[
   {text:'Now the autopilot holds the longitudinal axis, you only have sideways. Mouse right = right skid low = movement to the right. On this aircraft the calm hover hangs about 3.5° to the left, left skid low: that is the trim attitude, not level. Hold the pad for 20 seconds.',hl:['drift','horizon'],target:[0,0],showTrim:true,check:(dt)=>tHold(tDist(0,0)<5,20,dt)},
   {text:'20 m to the right to the column and stop, then back. The nose stays on north.',hl:['drift'],target:[0,20],showTrim:true,check:(dt)=>{if(tDist(0,20)<4&&tSpeed()<0.8)TUTOR.flag=true;return TUTOR.flag&&tHold(tDist(0,0)<4&&tSpeed()<0.8,3,dt);}},
  ]},
 {title:'Both axes as attitude',reset:'hover',lock:{col:true,cyc:false,ped:true},aids:{sas:true,attHold:true,hdgHold:true,hoverAssist:false},mouseMode:'attitude',
  steps:[
   {text:'Both axes, the mouse still commands attitude. The autopilot only holds height and heading now. Keep the pad within 5 m for 20 seconds. If it starts to oscillate: mouse onto the blue cross, do nothing for a second.',hl:['drift','stick'],target:[0,0],showTrim:true,check:(dt)=>tHold(tDist(0,0)<5,20,dt)},
   {text:'A square: to the column ahead, then right, then back, then left to the pad. Stop at every corner. The column moves along.',hl:['drift'],target:[20,0],showTrim:true,check:(dt)=>{const c=[[20,0],[20,20],[0,20],[0,0]];const k=TUTOR.peak|0;if(k>=c.length)return true;TUTOR.target=c[k];if(tDist(c[k][0],c[k][1])<4&&tSpeed()<0.8){TUTOR.hold+=dt;if(TUTOR.hold>2){TUTOR.hold=0;TUTOR.peak=k+1;}}else TUTOR.hold=0;TUTOR.prog=(k+TUTOR.hold/2)/c.length;return false;}},
   {text:'Hold once more for 20 seconds, now within 3 m. That is the accuracy a landing needs.',hl:['drift'],target:[0,0],showTrim:true,check:(dt)=>tHold(tDist(0,0)<3,20,dt)},
  ]},
 {title:'The stick as velocity',reset:'hover',lock:{col:true,cyc:false,ped:true},aids:{sas:true,attHold:true,hdgHold:true,hoverAssist:true},mouseMode:'stick',assist:1,
  steps:[
   {text:'Another way to the same goal: hover assist. The mouse is now a velocity command: the centre means stop, slightly forward means slowly forward. The computer translates into attitude. Fly to the column and stop there.',hl:['stick','drift'],target:[25,0],check:(dt)=>tHold(tDist(25,0)<4&&tSpeed()<1,2,dt)},
   {text:'Back over the pad, centre the mouse before you get there.',hl:['drift'],target:[0,0],check:(dt)=>tHold(tDist(0,0)<3&&tSpeed()<0.7,2,dt)},
   {text:'Now only half the help: the mouse is half velocity, half stick. You feel the aircraft lagging behind. Hold the pad within 4 m for 20 seconds.',hl:['drift','stick'],target:[0,0],assist:0.5,check:(dt)=>tHold(tDist(0,0)<4,20,dt)},
   {text:'A quarter of the help. To the column and back, stop at both ends.',hl:['drift','stick'],target:[25,0],assist:0.25,check:(dt)=>{if(tDist(25,0)<4&&tSpeed()<0.8)TUTOR.flag=true;return TUTOR.flag&&tHold(tDist(0,0)<4&&tSpeed()<0.8,2,dt);}},
  ]},
 {title:'The raw stick',reset:'hover',lock:{col:true,cyc:false,ped:true},aids:{sas:true,attHold:false,hdgHold:true,hoverAssist:false},
  steps:[
   {text:'Now without the attitude hold, damping only: the mouse tilts the rotor disc directly. One impulse forward and the nose drops and stays down until you give the counter-impulse; nothing brings it back. The trim is still fed in, the blue cross shows it. Keep the pad within 5 m for 20 seconds.',hl:['stick','drift'],target:[0,0],showTrim:true,check:(dt)=>tHold(tDist(0,0)<5,20,dt)},
   {text:'Stop the drift. The aircraft is about to get a push forward, three metres per second. Stop it within 10 m: nose up until the drift arrow shrinks, stick back onto the cross before it reaches zero.',hl:['drift','stick'],inject:[3,0],showTrim:true,check:(dt)=>tHold(tSpeed()<0.5&&tDist(0,0)<12,1.5,dt)},
   {text:'Again, push to the left. Same recipe: stick the other way until the arrow shrinks, then back onto the cross.',hl:['drift','stick'],inject:[0,-3],showTrim:true,check:(dt)=>tHold(tSpeed()<0.5&&tDist(0,0)<12,1.5,dt)},
   {text:'To the column ahead and stop. Impulse, centre, halfway, counter-impulse, centre. Think in impulses.',hl:['stick','drift'],target:[25,0],showTrim:true,check:(dt)=>tHold(tDist(25,0)<4&&tSpeed()<0.8,3,dt)},
   {text:'Back to the pad and hold within 3 m for 20 seconds. If you can do this, you can hover.',hl:['drift'],target:[0,0],showTrim:true,check:(dt)=>tHold(tDist(0,0)<3,20,dt)},
  ]},
 {title:'All together',reset:'pad',lock:{col:false,cyc:false,ped:false},aids:{sas:true,attHold:true,hdgHold:true,hoverAssist:false},
  steps:[
   {text:'All three controls are yours: collective (W/S), pedals (A/D), stick (mouse). Lift off, hold 3 m with the collective, north with the pedals, the pad with the stick. 20 seconds within 5 m and ±1.5 m of height.',hl:['col','ra','drift'],target:[0,0],check:(dt)=>tHold(!S.onGround&&tDist(0,0)<5&&Math.abs(S.hAGL-3)<1.5,20,dt)},
   {text:'Land inside the ring (7 m around the H) at less than 1.5 m/s. Drift to zero first, then sink, never the other way round: a sideways touchdown rolls the aircraft.',hl:['drift','ra'],target:[0,0],check:(dt)=>S.onGround&&tDist(0,0)<7&&S.touch&&S.touch.vs<1.5&&S.ctl.col<0.2},
  ]},
 {title:'Transition to forward flight',reset:'hover',lock:{col:false,cyc:false,ped:false},aids:{sas:true,attHold:true,hdgHold:true,hoverAssist:false},
  steps:[
   {text:'Lower the nose a little and accelerate. Between 15 and 25 kt the aircraft shudders and wants to climb: the rotor reaches clean air (translational lift). Ease the collective, hold the nose. Target: 60 kt and 300 ft.',hl:['ias','ra'],check:(dt)=>S.ias>55*KT&&S.hAGL>300*FT},
   {text:'Climb to 500 ft and level off: lower the collective until the vertical speed is zero. Hold 60 kt (±10) and 500 ft (±100) for 10 seconds. Speed comes from the stick, height from the collective.',hl:['ias','ra','col'],check:(dt)=>tHold(Math.abs(S.ias/KT-60)<10&&Math.abs(S.hAGL/FT-500)<100,10,dt)},
   /* (2.17.0) the turn by the law in use: the mouse flies the attitude command with the trim (2.16.8), a spring stick the rate command */
   {text:()=>cycLawNow()==='rcah'?'Turn: push the stick a little to the right and back to the centre. At this speed the aids hold the bank you leave: the aircraft turns. Hold 15 to 25° of bank for 5 seconds with the stick back at the centre.'
      :`Turn: move the stick a little to the right, the aircraft banks and turns. Now trim: ${cfg.mouseButtons==='pedals'?'T':'a left click (or T)'} makes this bank the new centre, and the stick can rest there. Hold 15 to 25° of bank for 5 seconds with the stick at the centre.`,
    hl:['stick'],check:(dt)=>tHold(Math.abs(S.eul[0])>15*DEG&&Math.abs(S.eul[0])<25*DEG&&Math.abs(IN.raw.lat)<0.08&&S.hAGL>200*FT,5,dt)},
   {text:()=>cycLawNow()==='rcah'?'Roll out to heading 180: the same push to the left levels the wings. Hold the heading.'
      :`Roll out to heading 180: stick to the left until the wings are level, then trim again (${cfg.mouseButtons==='pedals'?'T':'click'}). Hold the heading.`,
    hl:['hdg','stick'],check:(dt)=>tHold(tHdg(180,10)&&Math.abs(S.eul[0])<6*DEG&&S.hAGL>200*FT,5,dt)},
  ]},
 {title:'Approach and landing',reset:'approach',lock:{col:false,cyc:false,ped:false},aids:{sas:true,attHold:true,hdgHold:true,hoverAssist:false},
  steps:[
   {text:'900 m south of the pad at 500 ft and 70 kt. Bring the speed back to 40 kt with the stick and descend at 500 fpm with the collective. The pad should stay put in the window: if it climbs, you are low.',hl:['ias','ra'],check:(dt)=>tDist(0,0)<400&&S.ias<45*KT&&S.hAGL<300*FT},
   {text:'Below 25 kt the translational lift goes: the aircraft settles and now needs power. Collective in, the FLI rises to 6 or 7. Come to a hover at 3 m over the pad.',hl:['fli','drift'],target:[0,0],check:(dt)=>tHold(tDist(0,0)<6&&Math.abs(S.hAGL-3)<2&&tSpeed()<1.5,3,dt)},
   {text:'Land as you learned: drift zero, then sink, collective fully down once the skids sit. Next comes the forward-flight chapter (N): speed, turns, the quick stop, a circuit, a guided approach and the same without the attitude hold.',hl:['drift','ra'],target:[0,0],check:(dt)=>S.onGround&&tDist(0,0)<8&&S.ctl.col<0.2},
  ]},
 /* ═══ (2.34.0) The forward-flight chapter. After the hover the flying schools go on with speed changes, turns, the quick
    stop, the circuit and the approach; until 2.33 the tutor stopped after one transition and one fixed approach. Each lesson
    starts where it needs to be (start: n, e, ft above the ground, heading, kt; trimmed), over flat land with room ahead. ═══ */
 {title:'Speed: faster and slower',chapter:'Forward flight',reset:'approach',start:[-3000,0,500,0,90],lock:{col:false,cyc:false,ped:false},aids:{sas:true,attHold:true,hdgHold:true,hoverAssist:false},
  steps:[
   {text:'Forward flight: 90 kt at 500 ft over flat land, heading north. The speed is set with the stick (nose down: faster, nose up: slower), the height with the collective. Hold 90 kt (±6) and 500 ft (±60) for 8 seconds.',hl:['ias','ra'],check:(dt)=>tHold(Math.abs(tKt()-90)<6&&Math.abs(tFt()-500)<60,8,dt)},
   {text:'Slow to 60 kt without climbing: the nose a little up and, at the same time, the collective a little down, or the aircraft balloons. Hold 60 kt (±6) and 500 ft (±60) for 8 seconds.',hl:['ias','ra','col'],check:(dt)=>tHold(Math.abs(tKt()-60)<6&&Math.abs(tFt()-500)<60,8,dt)},
   {text:'Slower still: 40 kt. Below about 60 kt the power needed rises again, so now the collective comes in as the speed falls. Hold 40 kt (±6) and 500 ft (±60) for 8 seconds.',hl:['ias','ra','col'],check:(dt)=>tHold(Math.abs(tKt()-40)<6&&Math.abs(tFt()-500)<60,8,dt)},
   {text:'Speed up to 80 kt: the nose down and the collective in to hold the height. Hold 80 kt (±6) and 500 ft (±60) for 6 seconds.',hl:['ias','ra'],check:(dt)=>tHold(Math.abs(tKt()-80)<6&&Math.abs(tFt()-500)<60,6,dt)},
  ]},
 {title:'Turns in forward flight',chapter:'Forward flight',reset:'approach',start:[-2000,0,500,0,70],lock:{col:false,cyc:false,ped:false},aids:{sas:true,attHold:true,hdgHold:true,hoverAssist:false},
  steps:[
   {text:()=>'70 kt at 500 ft. In forward flight the stick turns the aircraft: bank, and it turns. '+(cycLawNow()==='rcah'?'Push the stick a little right and back to the centre: the aids hold the bank you leave.':`Move the stick a little right, then trim (${cfg.mouseButtons==='pedals'?'T':'a left click or T'}) so the stick can rest.`)+' Hold 15 to 25° of bank and the height (±100 ft) for 8 seconds. The ball under the heading tape shows a clean turn: here the aids keep it in the middle.',
    hl:['stick','ball'],check:(dt)=>{if(TUTOR.v0===undefined)TUTOR.v0=tFt();return tHold(S.eul[0]>15*DEG&&S.eul[0]<25*DEG&&Math.abs(tFt()-TUTOR.v0)<100,8,dt);}},
   {text:'Roll out on heading 090: a little before it, stick left until the wings are level. Hold 090 (±10°) with the wings level for 5 seconds.',hl:['hdg','stick'],check:(dt)=>tHold(tHdg(90,10)&&Math.abs(S.eul[0])<5*DEG,5,dt)},
   {text:'Now to the left: 15 to 25° of bank, the height within 100 ft, for 8 seconds.',hl:['stick','ball'],check:(dt)=>{if(TUTOR.v0===undefined)TUTOR.v0=tFt();return tHold(S.eul[0]<-15*DEG&&S.eul[0]>-25*DEG&&Math.abs(tFt()-TUTOR.v0)<100,8,dt);}},
   {text:'Roll out on heading 360 (±10°), wings level, 5 seconds. A pedal at this speed would only slide the nose sideways: the turn is in the bank, and the bank is the stick\'s.',hl:['hdg'],check:(dt)=>tHold(tHdg(0,10)&&Math.abs(S.eul[0])<5*DEG,5,dt)},
  ]},
 {title:'The quick stop',chapter:'Forward flight',reset:'approach',start:[-2500,0,150,0,70],lock:{col:false,cyc:false,ped:false},aids:{sas:true,attHold:true,hdgHold:true,hoverAssist:false},
  steps:[
   {text:'70 kt at 150 ft over open fields. Settle first: 60 to 80 kt and 100 to 200 ft for 5 seconds.',hl:['ias','ra'],check:(dt)=>tHold(tKt()>60&&tKt()<80&&tFt()>100&&tFt()<200,5,dt)},
   {text:'The quick stop: raise the nose 15 to 20° and lower the collective at the same time. The speed falls, the height must stay: aim to keep within 60 ft of it until you are below 20 kt. Ballooned or sunk too far? B goes back one step to try again.',hl:['ias','ra','col'],
    check:(dt)=>{if(TUTOR.v0===undefined)TUTOR.v0=tFt();TUTOR.peak=Math.max(TUTOR.peak,Math.abs(tFt()-TUTOR.v0));if(tKt()>=20)return false;
      TUTOR.passMsg=TUTOR.peak<60?`✓ Height held within ${Math.round(TUTOR.peak)} ft`:`Stopped, but ${Math.round(TUTOR.peak)} ft off the height: B to try again`;return true;}},
   {text:'Before it stops: the nose back to the hover attitude, or it flies backwards, and the collective in as the translational lift goes. Come to a steady hover: under 1.5 m/s for 3 seconds.',hl:['drift','fli'],check:(dt)=>tHold(tSpeed()<1.5&&!S.onGround,3,dt)},
  ]},
 {title:'A circuit',chapter:'Forward flight',reset:'hover',lock:{col:false,cyc:false,ped:false},aids:{sas:true,attHold:true,hdgHold:true,hoverAssist:false},
  /* the gates: n, e, ft above the ground, the heading to fly through (a left-hand circuit round the pad, 1.5 by 0.8 km) */
  gates:[[300,0,300,0],[700,-400,500,270],[300,-800,500,180],[-300,-800,500,180],[-800,-400,400,90],[-500,0,250,0],[-200,0,120,0]],
  steps:[
   {text:'A circuit, flown as at every airfield: gold rings show the way, the marker in the view the next one and how far. Take off straight ahead: nose down, collective in, climb at 60 kt through ring 1 at 300 ft.',hl:['ias','ra'],gate:0,check:(dt)=>tGate(0)},
   {text:'Turn left and keep climbing: ring 2 at 500 ft. Turns with the stick, 15 to 20° of bank.',hl:['ra'],gate:1,check:(dt)=>tGate(1)},
   {text:'Left again, onto the downwind: ring 3 at 500 ft and 70 kt. Level off: collective out until the vertical speed is zero.',hl:['ias','ra'],gate:2,check:(dt)=>tGate(2)},
   {text:'Abeam the pad, which lies to your left: ring 4. Slow to 60 kt and hold 500 ft.',hl:['ias'],gate:3,check:(dt)=>tGate(3)},
   {text:'Turn left onto the base leg and start down: ring 5 at 400 ft, 60 kt.',hl:['ra'],gate:4,check:(dt)=>tGate(4)},
   {text:'Left onto the final, the pad straight ahead: ring 6 at 250 ft and 45 kt. The pad should stay put in the window: if it climbs, you are low.',hl:['ias','ra'],gate:5,check:(dt)=>tGate(5)},
   {text:'Short final: ring 7 at 120 ft and 30 kt. Below 25 kt the aircraft settles: collective in.',hl:['ias','fli'],gate:6,check:(dt)=>tGate(6)},
   {text:'Come to a hover at 10 ft over the pad, at the column.',hl:['drift'],target:[0,0],check:(dt)=>tHold(tDist(0,0)<6&&Math.abs(S.hAGL-3)<2&&tSpeed()<1.5,3,dt)},
   {text:'Land. That was the circuit: the pattern every helicopter and aeroplane flies around an airfield.',hl:['drift','ra'],target:[0,0],check:(dt)=>S.onGround&&tDist(0,0)<8&&S.ctl.col<0.2},
  ]},
 {title:'Guided approach to a point of your choice',chapter:'Forward flight',reset:'approach',start:[-1110,484,500,0,60],lock:{col:false,cyc:false,ped:false},aids:{sas:true,attHold:true,hdgHold:true,hoverAssist:false},
  cues:true,guide:true,gp:[190,484],   // the cues on (the Brownout Symbology System's approach guidance, 92_coach.js); click to fly allowed; gp: the point when none is chosen (the sports field)
  steps:[
   {text:'Choose where to land: hold M, point at an open spot ahead and click. The sports field beyond the lake, 1.3 km ahead, is a good one. A gold column marks the point. (N takes the sports field.)',
    check:(dt)=>{if(GUIDE.on&&TUTOR.t>0.2){TUTOR.gp=[GUIDE.n,GUIDE.e];return true;}return false;}},
   {text:'The cues are on. On their ring the LP arrow points to the landing point, with its distance. Turn until the arrow stands at the top of the ring: the nose points at the point. Hold it for 3 seconds.',enter:tutorGuideEnsure,
    check:(dt)=>tHold(!!TUTOR.gp&&Math.abs(wrapPi(tBrg()-S.eul[2]))<12*DEG,3,dt)},
   {text:'The half-circle is the speed to fly now: 60 kt from 0.8 nm, falling to 20 kt at 1000 ft and to nothing at the point. Keep the end of the line, your speed over the ground, in the half-circle as it comes in, for 10 seconds.',enter:tutorGuideEnsure,
    check:(dt)=>{const d=tGpDist();if(d<330)return true;const vt=hcTargetSpeed(d);return tHold(vt>0&&Math.abs(tGs()-vt)<7*KT&&Math.abs(wrapPi(tBrg()-tTrk()))<20*DEG,10,dt);}},
   {text:'The height: on the right-hand scale a triangle marks the height to be at (below 200 ft), on the left one the vertical speed that gets you there. Keep the bar of your vertical speed at that triangle with the collective, for 10 seconds.',enter:tutorGuideEnsure,
    check:(dt)=>{const d=tGpDist();if(d<200||!GUIDE.on)return d<200;const T=hcTargetHeight(Math.max(0,S.hAGL/FT));return tHold(!!T&&Math.abs(S.vs/FPM-T.vs)<250,10,dt);}},
   {text:'Below 20 kt the octagon, the landing point, comes inside the ring. Fly the circle onto it and come to a hover at 10 ft over the point.',enter:tutorGuideEnsure,
    check:(dt)=>tHold(tGpDist()<5&&Math.abs(S.hAGL-3)<2&&tSpeed()<1.2,3,dt)},
   {text:'Land on the point: drift zero, then down. That is how the approach guidance of a military helicopter brings it down where it cannot see the ground (brownout).',check:(dt)=>S.onGround&&tGpDist()<8&&S.ctl.col<0.2},
  ]},
 {title:'Without the attitude hold',chapter:'Forward flight',reset:'approach',start:[-3000,0,500,0,70],lock:{col:false,cyc:false,ped:false},aids:{sas:true,attHold:false,hdgHold:false,hoverAssist:false},
  steps:[
   {text:()=>`Realistic now: no attitude hold, only the rate damper. The aircraft stays in the attitude you put it in, and the stick stays only where you trim it (${cfg.mouseButtons==='pedals'?'T':'a left click, T'} or R3: the cyclic alone; L3 or both pedals together: the pedals). Hold 70 kt (±8) and 500 ft (±80) for 10 seconds.`,hl:['ias','ra'],
    check:(dt)=>tHold(Math.abs(tKt()-70)<8&&Math.abs(tFt()-500)<80,10,dt)},
   {text:'What a pedal does at speed: press the right pedal briefly and let it go. The nose swings right, the wind comes from the left, the aircraft banks right by itself and starts to turn.',hl:['ped','ball'],
    check:(dt)=>{if(Math.abs(IN.ped-TRIM.ped)>0.12)TUTOR.flag=true;return TUTOR.flag&&Math.abs(S.eul[0])>7*DEG;}},
   {text:'Stop the turn with the stick, not the pedal: wings level, the ball in the middle with the pedals, the heading steady (under 2 °/s) for 4 seconds.',hl:['stick','ball'],check:(dt)=>tHold(Math.abs(S.eul[0])<5*DEG&&Math.abs(S.om[2])<2*DEG&&tBall(),4,dt)},
   {text:'A turn as it is flown: 20° of bank with the stick, the ball in the middle with the pedals, the height within 100 ft. Hold it for 8 seconds.',hl:['stick','ball'],
    check:(dt)=>{if(TUTOR.v0===undefined)TUTOR.v0=tFt();return tHold(Math.abs(S.eul[0])>15*DEG&&Math.abs(S.eul[0])<25*DEG&&tBall()&&Math.abs(tFt()-TUTOR.v0)<100,8,dt);}},
   {text:'Roll out with the stick, the ball still in the middle, the heading steady (under 2 °/s) for 4 seconds.',hl:['stick','ball'],check:(dt)=>tHold(Math.abs(S.eul[0])<5*DEG&&Math.abs(S.om[2])<2*DEG&&tBall(),4,dt)},
   {text:'And down to a hover, by hand: nose up and collective out; as the speed falls below 30 kt, collective in; the nose back to level before it stops. A steady hover, under 1.5 m/s for 3 seconds. That is the whole of it.',hl:['drift','fli'],check:(dt)=>tHold(tSpeed()<1.5&&!S.onGround,3,dt)},
  ]},
 /* ═══ (2.35.0) The cues, without a view: the symbols alone, on a dark screen (85_render.js draws no world, 90_hud.js only the
    figures and the controls). An Apache crew flies the hover this way when its own dust hides the ground (brownout); the
    flight model runs as always, so the symbols mean here what they mean in the air. A mark (gold, dashed) shows where the
    circle, or the line, should go; nobox: the box does not set itself yet (92_coach.js hcStep) ═══ */
 {title:'Cues: the circle',chapter:'The cues, without a view',reset:'hover',dark:true,cues:true,nobox:true,lock:{col:true,cyc:false,ped:true},aids:{sas:true,attHold:true,hdgHold:true,hoverAssist:false},
  steps:[
   {text:'No view now, only the symbols, as an Apache crew hovers in a brownout, when its own dust hides the ground. The cross in the middle is you, seen from above, the nose up. You stand on a pole: the aircraft can tilt but not drift, so there is no line (the drift) yet. The circle shows where the drift will be in one second. Height and heading are flown for you. N continues.',tether:true,manual:true},
   {text:'Move the stick a little forward. The circle runs ahead at once: the nose goes down, the rotor pulls forward, a free aircraft would speed up. Put the circle into the gold ring ahead and hold it there for 2 seconds.',hl:['stick'],tether:true,mark:[3,0],check:(dt)=>tHold(tNear(tCue(dt).c,[3,0],0.9),2,dt)},
   {text:'Now into the ring on the right, 2 seconds. Small movements: the whole ring of the cues is 6 kt.',hl:['stick'],tether:true,mark:[0,3],check:(dt)=>tHold(tNear(tCue(dt).c,[0,3],0.9),2,dt)},
   {text:'Back and to the left, 2 seconds.',hl:['stick'],tether:true,mark:[-2,-2],check:(dt)=>tHold(tNear(tCue(dt).c,[-2,-2],0.9),2,dt)},
   {text:'The circle back onto the cross and hold it there for 3 seconds: that is the stick where the aircraft hovers. A circle on the cross means: in one second no drift.',hl:['stick'],tether:true,check:(dt)=>tHold(tNear(tCue(dt).c,[0,0],0.6),3,dt)},
  ]},
 {title:'Cues: the line and the circle',chapter:'The cues, without a view',reset:'hover',dark:true,cues:true,nobox:true,lock:{col:true,cyc:false,ped:true},aids:{sas:true,attHold:true,hdgHold:true,hoverAssist:false},
  steps:[
   {text:'Off the pole: you drift to the right at 4 kt. The line from the cross is that drift; the circle at its end says it will be the same in a second. Stop it: a little left stick moves the circle towards the cross. Between the line\'s end and the cross the drift gets smaller; on the cross it will be gone in a second. Keep the circle on the cross, let the line shrink into it, the stick back as they meet. Under 0.5 kt for 3 seconds.',hl:['stick'],inject:[0,2],
    check:(dt)=>{const q=tCue(dt);return tHold(Math.hypot(q.v[0],q.v[1])<0.5,3,dt);}},
   {text:'Now a drift forward, 4 kt: the circle onto the cross (a little back stick) and hold it there while the line shrinks. Past the cross the drift turns round: too much. Under 0.5 kt for 3 seconds.',hl:['stick'],inject:[2,0],
    check:(dt)=>{const q=tCue(dt);return tHold(Math.hypot(q.v[0],q.v[1])<0.5,3,dt);}},
   {text:'The other way round: make a drift. Put the circle into the gold ring 3 kt ahead and keep it there: the line grows until it reaches the circle. Then line and circle in the ring together, 3 seconds.',hl:['stick'],mark:[3,0],
    check:(dt)=>{const q=tCue(dt);return tHold(tNear(q.v,[3,0],0.9)&&tNear(q.c,[3,0],0.9),3,dt);}},
   {text:'And stop: the circle onto the cross until the line is gone, under 0.5 kt for 3 seconds. That is the hover by the cues: put the circle where you want the drift to be, then wait for the line.',hl:['stick'],
    check:(dt)=>{const q=tCue(dt);return tHold(Math.hypot(q.v[0],q.v[1])<0.5,3,dt);}},
  ]},
 {title:'Cues: the box, the height and the heading',chapter:'The cues, without a view',reset:'hover',dark:true,cues:true,lock:{col:true,cyc:false,ped:true},aids:{sas:true,attHold:true,hdgHold:true,hoverAssist:false},
  steps:[
   {text:'The box, an octagon, is a point on the ground. Tap M and it stands where you are. (Hovering still for 1.5 seconds also sets it.)',check:(dt)=>{if(HC.box){TUTOR.bp=HC.box.slice();return true;}return false;}},
   {text:'A gust pushes you to the left. The box moves off the cross the other way: it stays over its point while you drift. Fly the circle into the box: that brings you back, the faster the farther away. Over the point the box comes to the cross, and the circle with it. Within 1.5 m of the point, under 0.5 kt, for 4 seconds.',hl:['stick'],inject:[0,-2],enter:tBoxEnsure,
    check:(dt)=>{tBoxEnsure(true);return tHold(tBoxD()<1.5&&tSpeed()<0.25,4,dt);}},
   {text:'The height. Right of the ring the radar altitude: the figures and the tape; along the tape\'s left side the bar of the vertical speed. The collective is yours now: climb to 30 ft and hold it there (±3 ft) with the bar back at zero for 3 seconds. The circle stays in the box.',hl:['col'],lock:{col:false,cyc:false,ped:true},enter:tBoxEnsure,
    check:(dt)=>{tBoxEnsure(true);return tHold(Math.abs(tFt()-30)<3&&Math.abs(S.vs)<0.6,3,dt);}},
   {text:'Down to 10 ft: let the bar go to about 200 fpm down and bring it back to zero as the tape comes to 10. Hold 10 ft (±2) for 3 seconds.',hl:['col'],lock:{col:false,cyc:false,ped:true},enter:tBoxEnsure,
    check:(dt)=>{tBoxEnsure(true);return tHold(Math.abs(tFt()-10)<2&&Math.abs(S.vs)<0.5&&!S.onGround,3,dt);}},
   {text:'The heading, with the pedals: turn the nose right to 090 on the tape at the top. Up on the cues is always the nose, so the box swings round the cross as you turn: keep the circle in it. Heading 090 (±5°), within 2 m of the point, for 3 seconds.',hl:['hdg','ped'],lock:{col:false,cyc:false,ped:false},enter:tBoxEnsure,
    check:(dt)=>{tBoxEnsure(true);return tHold(tHdg(90,5)&&tBoxD()<2&&tSpeed()<0.4,3,dt);}},
  ]},
 {title:'Cues: a landing without a view',chapter:'The cues, without a view',reset:'approach',start:[-1100,0,500,0,60],dark:true,cues:true,guide:true,gp:[0,0],lock:{col:false,cyc:false,ped:false},aids:{sas:true,attHold:true,hdgHold:true,hoverAssist:false},
  steps:[
   {text:'An approach to the pad 1.1 km ahead, by the symbols alone: the brownout symbology\'s approach guidance. Above 10 kt the ring is 60 kt (TRANS 60); the LP arrow on it points to the pad, with its distance; the half-circle is the speed to fly. Keep the arrow at the top and the end of the line in the half-circle for 10 seconds.',enter:tutorGuideEnsure,
    check:(dt)=>{const d=tGpDist();if(d<330)return true;const vt=hcTargetSpeed(d);return tHold(vt>0&&Math.abs(tGs()-vt)<7*KT&&Math.abs(wrapPi(tBrg()-tTrk()))<15*DEG,10,dt);}},
   {text:'The height: on the right of the radar altitude\'s scale a triangle marks the height to be at, on the left of the bar a triangle the vertical speed that gets you there. Keep the bar\'s end at the left triangle with the collective, and the line in the half-circle, for 10 seconds.',enter:tutorGuideEnsure,
    check:(dt)=>{const d=tGpDist();if(d<200||!GUIDE.on)return d<200;const T=hcTargetHeight(Math.max(0,S.hAGL/FT));return tHold(!!T&&Math.abs(S.vs/FPM-T.vs)<250,10,dt);}},
   {text:'Below 20 kt the box, the pad, comes inside the ring. Fly the circle into it and come to a hover at 10 ft over the pad: the box on the cross, the bar at zero, 3 seconds.',enter:tutorGuideEnsure,
    check:(dt)=>tHold(tGpDist()<5&&Math.abs(S.hAGL-3)<2&&tSpeed()<1.2,3,dt)},
   {text:'Down: the circle on the cross, the bar at 100 to 200 fpm down; when the skids touch, the collective fully down. In the dust that is the whole art: no drift at the touchdown.',check:(dt)=>S.onGround&&tGpDist()<8&&S.ctl.col<0.2},
  ]},
 {title:'Cues: the arrows',chapter:'The cues, without a view',reset:'hover',dark:true,coach:'arrows',lock:{col:false,cyc:false,ped:false},aids:{sas:true,attHold:true,hdgHold:true,hoverAssist:false},
  steps:[
   {text:'The coach\'s other mode, the arrows (K switches): they say what to do, not what the aircraft does. A shadow autopilot flies along and shows the input it would add now: the big arrow for the stick, small ones at the collective and the pedals, a word above. A gust pushes you back: follow the arrows until they shrink. Within 3 m of the point, under 1 kt, for 4 seconds.',hl:['stick','col','ped'],inject:[-2,0],target:[0,0],
    check:(dt)=>tHold(tDist(0,0)<3&&tSpeed()<0.5,4,dt)},
   {text:'Hold the point for 15 seconds, within 3 m, the arrows small. The arrows ask for an input now, the cues show what the aircraft does with yours: with the arrows you follow, with the cues you fly.',target:[0,0],check:(dt)=>tHold(tDist(0,0)<3,15,dt)},
  ]},
];
/* (2.14) A lesson sets its own aids, key models and calm air; what the pilot had comes back when the tutor
   stops (the settings are saved, and a lesson must not overwrite them) */
const TUTOR_KEEP=['sas','attHold','hdgHold','hoverAssist','kbdCol','kbdPed','assistK'];
function tutorStart(li){afcsOffAll();
  if(!TUTOR.keep){TUTOR.keep={cfg:{},wind:{spd:WIND.spd,turb:WIND.turb,gust:WIND.gust}};for(const k of TUTOR_KEEP)TUTOR.keep.cfg[k]=cfg[k];}
  WIND.spd=0;WIND.turb=0;WIND.gust=0;
  TUTOR.on=true;TUTOR.li=clamp(li,0,LESSONS.length-1);TUTOR.lessonDone=false;
  const L=LESSONS[TUTOR.li];
  if(TUTOR.keep&&TUTOR.keep.coach===undefined)TUTOR.keep.coach=typeof coachMode==='function'?coachMode():'off';
  cfg.resetKind=L.reset;uiReset(L.reset);UI.phantom=null;
  if(L.start){const [n,e,hft,psi,kt]=L.start;placeAt(n,e,hft*FT,psi*DEG,kt);trimNow(kt>30?2:4,{settle:true,back:true});}   // (2.38.0) trimmed until steady, at its own place   // (2.34.0) a start of its own, trimmed
  TUTOR.gp=null;TUTOR.gates=L.gates||null;
  TUTOR.bp=null;TUTOR.cue=null;
  if(typeof coachSet==='function'&&TUTOR.keep)coachSet(L.coach||(L.cues?'cues':TUTOR.keep.coach));   // (2.34.0) the guided approach shows the cues, (2.35.0) the cue trainer the cues or the arrows; the pilot's coach back for the others
  Object.assign(cfg,L.aids);
  cfg.kbdCol='metered';cfg.kbdPed='heading';cfg.assistK=L.assist!==undefined?L.assist:1;
  tutorLocks(L.lock);
  // the autopilot flies the locked axes: hold the current position, 3 m, north
  AP.on=true;AP.mode='hover';AP.auto=false;AP.posN=L.reset==='approach'?null:S.pos[0];AP.posE=L.reset==='approach'?null:S.pos[1];AP.vN=0;AP.vE=0;AP.hdg=S.eul[2];
  AP.alt=terrainH(S.pos[0],S.pos[1])+3+1.3;apBumpless(AP);
  tutorSetStep(0);uiSync();
  const sel=document.getElementById('tutorSel');if(sel)sel.value=String(TUTOR.li);
}
function tutorLocks(l){TUTOR.lockCol=!!l.col;TUTOR.lockPed=!!l.ped;TUTOR.lockLon=l.cyc!==undefined?!!l.cyc:!!l.lon;TUTOR.lockLat=l.cyc!==undefined?!!l.cyc:!!l.lat;TUTOR.lockCyc=TUTOR.lockLon&&TUTOR.lockLat;}
function tutorSetStep(si){TUTOR.si=si;TUTOR.t=0;TUTOR.hold=0;TUTOR.prog=0;TUTOR.passed=0;TUTOR.flag=false;TUTOR.peak=0;TUTOR.v0=undefined;TUTOR.gs=undefined;TUTOR.passMsg='';TUTOR.cue=null;
  const L=LESSONS[TUTOR.li],st=L.steps[si];TUTOR.target=st.target?[st.target[0],st.target[1]]:null;
  tutorLocks(st.lock||L.lock);TUTOR.demo=!!st.demo;TUTOR.showTrim=!!st.showTrim;
  if(st.assist!==undefined)cfg.assistK=st.assist;else if(L.assist!==undefined)cfg.assistK=L.assist;
  S.tether=st.tether?[S.pos[0],S.pos[1]]:null;
  if(st.inject){const R=qmat(S.q);const vb=mrotT(R,[st.inject[0],st.inject[1],0]);S.vb=vadd(S.vb,vb);}
  TUTOR.gate=st.gate!==undefined?st.gate:-1;if(st.enter)st.enter();
}
function tutorNext(){if(!TUTOR.on)return;const L=LESSONS[TUTOR.li];
  if(TUTOR.lessonDone||TUTOR.si>=L.steps.length-1){if(TUTOR.li<LESSONS.length-1)tutorStart(TUTOR.li+1);else tutorStop();return;}
  tutorSetStep(TUTOR.si+1);}
function tutorBack(){if(!TUTOR.on)return;if(TUTOR.si>0)tutorSetStep(TUTOR.si-1);else if(TUTOR.li>0)tutorStart(TUTOR.li-1);}
function tutorStop(){AP.freezeInt=false;if(TUTOR.on&&tutorGuides()&&typeof guideReset==='function')guideReset();TUTOR.gates=null;TUTOR.gate=-1;TUTOR.gp=null;TUTOR.on=false;TUTOR.target=null;TUTOR.lockCol=TUTOR.lockCyc=TUTOR.lockLon=TUTOR.lockLat=TUTOR.lockPed=false;TUTOR.demo=false;TUTOR.showTrim=false;AP.on=false;AP.posN=AP.posE=null;if(S)S.tether=null;cfg.assistK=1;cfg.attHold=true;
  if(TUTOR.keep){Object.assign(cfg,TUTOR.keep.cfg);Object.assign(WIND,TUTOR.keep.wind);if(TUTOR.keep.coach!==undefined&&typeof coachSet==='function')coachSet(TUTOR.keep.coach);TUTOR.keep=null;if(typeof uiSync==='function')uiSync();}}   // (2.14) the pilot's own settings back
/* Called after the devices have written IN and before the physics step:
   locked axes take the autopilot, then the step is checked. */
function tutorStep(dt){
  if(!TUTOR.on)return;
  const L=LESSONS[TUTOR.li],st=L.steps[TUTOR.si];
  const demo=TUTOR.demo&&TUTOR.passed<=0;
  if(TUTOR.lockCol||TUTOR.lockLon||TUTOR.lockLat||TUTOR.lockPed||demo){
    // heading reference: follow the student's pedals when they have them, else hold
    if(!TUTOR.lockPed&&!demo)AP.hdg=S.eul[2];
    /* Position hold only for the axes the autopilot flies: with one cyclic
       axis handed over, the autopilot keeps the other coordinate. */
    if(TUTOR.lockLon&&TUTOR.lockLat||demo){if(AP.posN===null){AP.posN=S.pos[0];AP.posE=S.pos[1];}}
    else if(TUTOR.lockLat){AP.posN=null;AP.posE=AP.posE===null?S.pos[1]:AP.posE;}
    else if(TUTOR.lockLon){AP.posE=null;AP.posN=AP.posN===null?S.pos[0]:AP.posN;}
    else{AP.posN=null;AP.posE=null;}
    if(AP.posN===null)AP.vN=0;if(AP.posE===null)AP.vE=0;
    AP.freezeInt=!!S.tether;                                   // on the pole the velocity loops must not wind up
    const o=apStep(dt);
    if(TUTOR.lockCol||demo){IN.col=o.col;DEV.kbd.col=o.col;}
    if(TUTOR.lockLon||demo)IN.lon=o.lon;
    if(TUTOR.lockLat||demo)IN.lat=o.lat;
    if(TUTOR.lockPed||demo){IN.ped=o.ped;DEV.kbd.psiRef=AP.hdg;}
    // the hover trim, learned while the autopilot has the cyclic
    if((TUTOR.lockLon&&TUTOR.lockLat||demo)&&!S.onGround&&tSpeed()<1){TUTOR.trim.lon+=(o.lon-TUTOR.trim.lon)*Math.min(1,dt*0.3);TUTOR.trim.lat+=(o.lat-TUTOR.trim.lat)*Math.min(1,dt*0.3);}
  }
  TUTOR.t+=dt;
  if(TUTOR.passed>0){TUTOR.passed-=dt;if(TUTOR.passed<=0){if(TUTOR.si<L.steps.length-1)tutorSetStep(TUTOR.si+1);else TUTOR.lessonDone=true;}return;}
  if(!TUTOR.lessonDone&&!st.manual&&st.check&&st.check(dt)){TUTOR.passed=1.6;TUTOR.flash=S.t;}
  if(S.crash&&!TUTOR.lessonDone){TUTOR.crashT=(TUTOR.crashT||0)+dt;if(TUTOR.crashT>4){TUTOR.crashT=0;tutorStart(TUTOR.li);}}
}
