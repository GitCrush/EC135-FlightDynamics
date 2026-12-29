/* ═══════════════ HUD ═══════════════
   Drawn on a 2D canvas over the 3D view. The horizon, pitch ladder and
   flight path marker are projected with the same matrix as the scene,
   so they sit on the real horizon. The rotor-state map is the
   helicopter's version of the tyre-usage display: angle of attack over
   the disc, binned by azimuth as the blades sweep past, so retreating
   blade stall, the reversed-flow region and a VRS breakdown show up
   where they happen on the disc. */
const HUD={c:null,x:null,aoaMap:null,incT:0,incText:'',incId:''};
/* (2.17.1) every key, for the ? overlay and the menu's Controls tab */
const KEYLIST=[['Mouse','a click into the view captures it as the stick; a left click trims; the system\'s pointer acceleration off keeps it steady'],['Right button · C','hold and look around (the mouse turns the head); the middle button too'],['Q E (hold)','glance out of the left / right door window at the ground beside the skid; the mouse keeps flying'],['Gamepad','right stick cyclic · left stick across the pedals (Realistic: the push from the datum; assisted: a yaw rate) · triggers the collective (right up, left down) · R3 trim · L3 trims the pedals (Realistic) · LB / RB glance left / right · D-pad beep trim · look around: assign a button · Menu › Controls › Controller mapping'],['Shift+Z · Z','head tracking by webcam on / off · centre it'],['Esc','release the mouse; once more: the menu'],['Wheel · W S','collective, in steps: a press or a notch 0.5 % of the lever (about 70 fpm in the end), held 2.5 %/s; with Shift coarse (2 %, held 10 %/s)'],['A D','pedals'],['Arrows','stick'],['T · left click','trim: the attitude flown becomes the centre'],['Shift + arrows','beep trim'],['Y','back to the hover trim'],['Shift+E','engines: the start sequence (brake off, ENG 1, ENG 2, FLIGHT); running: IDLE, then OFF'],['Shift+1 · Shift+2','one engine\'s main switch a step: OFF – IDLE – FLIGHT and back'],['Shift+B','rotor brake (engines off, below 50 % NR)'],['H','hover assist'],['V','autopilot demonstration'],['U I O','autopilot modes: U ALT (height), I HOV (hover position) or IAS (speed), O HDG (heading); moving a control it drives gives it back'],['M','tap: the hover point here (the cues show it as a box) · hold: click to fly, point at a spot on the ground or in the plan view, wheel for a point in the air, click; the gold arrows lead you there, or with the cues the half-circle (the target speed) · right-click clears'],['K','coach: off / arrows (what to do) / cues (what the helicopter does: velocity vector, acceleration cue, position box, radar altitude)'],['1 2 3','cockpit · chase · tower; in the chase view look around moves the camera round the aircraft and it stays there, 2 again puts it behind'],['4','the approach view on / off: the gaze lowers 15° (the chin windows: menu, Display; a hint offers it on the approach)'],['5','the whole 3D cockpit: the panel at real size, the pedestal, the overhead, the doors, the seats, the moving controls (look around with C); 5 again for the flat panel'],['F','flight path marker'],['P','predicted path on / off'],['Space','pause'],['R','repeat reset'],['G','engine failure'],['L','replay of the last 20 s'],['X','CSV export'],['N B Shift+Q','tutor next · back · quit'],['? · F1','this list']];
/* (2.39.0; simplified 2.42.0; redrawn 2.44.0; fine again 2.46.1) The landing aid below 500 ft, in the place of the altitude box and the vertical speed
   scale, which come back above 550 ft. Three things, each with one meaning:
   - the bar is the height of the skids' lowest point over the ground (the four contact points and the tail bumper, so a bank or a
     raised nose counts): it stands on the ground line and reaches up to the skids, so it shrinks as the ground comes. Its scale
     opens towards the ground (the last 10 ft are four tenths of it); three hairlines mark 10, 50 and 100 ft. Always white;
   - the pointer beside it is where the vertical speed is heading: the rate in 2.5 s if the vertical acceleration stayed. On the
     middle mark the height is being held; below it the aircraft is about to sink, the farther the faster (to 1000 fpm, on a square
     root so that tens of fpm show). It answers the collective at once, where the rate itself lags by seconds;
   - the colour, on the pointer and the sink rate's figure only, is the traffic light for the sink rate at this height: white
     while not sinking; green while a gentle deceleration (0.5 m/s²) would still set down at 60 fpm; amber while a firm one
     (1.5 m/s²) would still make 240 fpm; red beyond. Below 30 kt amber from 700 fpm and red from 1000 at any height, before and
     at the vortex ring.
   Two figures: the height in feet and the vertical speed in fpm (− down, + up). After a touchdown, 4 s in the rate's place: soft
   (to 100 fpm), firm (to 240), hard. In every level; Training displays switch it off.
   History: 2.39-2.41 left of the centre with both scales labelled, the diamond, the time to the turn and a caret (seven values and
   two scales). 2.42-2.43: a segmented column that filled from the top down and carried the colour, the rate with a ▼: asked what
   the colours, the column's level and the triangle meant. The colour on the height's column judged the sink rate, a column
   growing as the height shrank ran against 'a tall bar is high', and the pointer that follows the collective was gone.
   2.44.0: today's meanings, on a glass pane (asked: not clear enough). 2.44.1: flat and heavy (asked: too bulky, finer, as at the
   very beginning). 2.46.1: the meanings of 2.44 in the hand of 2.39, a ladder of thin steps on the HUD's translucent panel. */
const GP_SEG=[500,400,300,200,150,100,80,60,50,40,30,25,20,15,12,10,8,6,5,4,3,2,1.5,1,0.5],GP_TOP=500;
const GPF={on:false,onS:null,S:null,t:-1,vs:0,st:'ink',bt:0,num:null,rect:null};
function gpH(){return Math.max(0,S.gear&&isFinite(S.gear.minH)&&S.gear.minH<200?S.gear.minH:S.hAGL);}
function gpState(h,sink){if(sink<=Math.sqrt(0.09+1.0*Math.max(0,h)))return 'ok';if(sink<=Math.sqrt(1.44+3.0*Math.max(0,h)))return 'amber';return 'hot';}
function gpLight(h,sink,ias){if(sink<30*FPM)return 'ink';const s=gpState(h,sink);if(ias<30*KT){if(sink>1000*FPM)return 'hot';if(sink>700*FPM&&s==='ok')return 'amber';}return s;}
function gpTouch(vs){return vs<=0.51?['ok','soft']:vs<=1.22?['amber','firm']:['hot','hard'];}
/* the light now: the vertical speed over 0.15 s; to a worse colour at once, back to a better one after 0.4 s (no flicker at a limit) */
function gpNow(){const dt=GPF.S!==S||S.t<GPF.t||S.t-GPF.t>1?-1:S.t-GPF.t;if(dt===0)return GPF.st;GPF.t=S.t;GPF.S=S;
  GPF.vs=dt<0?S.vs:GPF.vs+(S.vs-GPF.vs)*Math.min(1,dt/0.15);{const az=typeof hcAccN==='function'?-hcAccN()[2]:0;GPF.az=dt<0?az:(GPF.az||0)+(az-(GPF.az||0))*Math.min(1,dt/0.3);}   // (2.44.0) the vertical acceleration over 0.3 s, for the pointer
  const n=gpLight(gpH(),S.onGround?0:-GPF.vs,S.ias),O=['ink','ok','amber','hot'];
  if(dt<0||O.indexOf(n)>=O.indexOf(GPF.st)){GPF.st=n;GPF.bt=0;}else{GPF.bt+=dt;if(GPF.bt>0.4){GPF.st=n;GPF.bt=0;}}
  return GPF.st;}
/* is it on: below 500 ft, off again above 550 */
function gpOn(){if(!cfg.gpBar||REPLAY.on||(typeof tutorDark==='function'&&tutorDark()))return GPF.on=false;const hf=gpH()/FT;GPF.on=GPF.on&&GPF.onS===S?hf<550:hf<GP_TOP;GPF.onS=S;return GPF.on;}
/* (2.44.0) where the bar's top stands for a height: 0 at the ground, 1 at 500 ft, the scale's steps (GP_SEG) evenly spaced, so the
   last 10 ft take four tenths of the bar */
function gpPos(h){const f=Math.max(0,h/FT),n=GP_SEG.length;if(f>=GP_TOP)return 1;for(let i=n-1;i>=0;i--){const b=GP_SEG[i],a=i===n-1?0:GP_SEG[i+1];if(f<=b)return (n-1-i+(f-a)/(b-a))/n;}return 1;}
/* (2.47.0) The rate the lever's position is heading for: the vertical speed where it settles if the lever stays where it is. The
   aircraft answers a lever position with a vertical acceleration at once and with the rate after its heave lag (first order, as
   good as: the rate now plus the acceleration times the lag's time constant is where the rate ends). Measured from the model with
   steps of 1 % of the lever, attitude held, out of ground effect, 2500 kg: in the hover 135 fpm in the end with a time constant of
   3.5 s (17 fpm after 0.5 s, 54 after 2 s, 111 after 6 s); at 32 kt 75 fpm and 2.35 s, at 41 kt 64 and 2.0, at 60 kt 63 and 1.85,
   at 80 kt 62 and 1.75. The lag grows with the mass (the damping does not), the settled rate does not. In ground effect the lever
   sets a height more than a rate (a step of 1 % at 4 ft: 55 fpm after 3 s, none after 8 s, a little higher); the acceleration
   shows that as it happens. Until 2.46 the pointer looked 2.5 s ahead: three quarters of the way in the hover. */
const GP_LEAD=[[0,3.5],[32,2.35],[41,2.0],[60,1.85],[80,1.75]],GP_GAIN=[[0,135],[32,75],[41,64],[80,62]];   // by IAS (kt): the heave lag (s) and the settled rate for 1 % of the lever (fpm)
function gpTab(T,v){if(v<=T[0][0])return T[0][1];for(let i=1;i<T.length;i++)if(v<=T[i][0])return T[i-1][1]+(T[i][1]-T[i-1][1])*(v-T[i-1][0])/(T[i][0]-T[i-1][0]);return T[T.length-1][1];}
function gpLead(){return gpTab(GP_LEAD,S.ias/KT)*clamp(S.m/2500,0.7,1.25);}
function gpStepFpm(){return gpTab(GP_GAIN,S.ias/KT)*COL_STEP*100;}   // the settled rate one step of the lever is worth (fpm): 68 in the hover, 32 from 41 kt
function gpTrend(){gpNow();return S.onGround?0:GPF.vs+(GPF.az||0)*gpLead();}
/* (2.44.1) Drawn flat and strong: a dense dark box with a light edge, the bar solid white in a clear frame, the pointer a solid
   shape with a dark outline, the figures large. 2.44.0 drew it as glass (a translucent pane with a sheen, the bar in a tube, glows):
   asked for clearer and more salient, back in plain 2D. */
function gpDraw(x,X0,top,ph){const st=gpNow(),h=gpH(),hf=h/FT,td=S.onGround&&S.touch&&S.touch.t&&!S.touch.air&&S.t-S.touch.t<4,ts=td?gpTouch(S.touch.vs):null;
  /* (2.46.1) drawn fine again, as the first one was (2.39): the HUD's own translucent panel, a ladder of thin steps for the bar, a small
     pointer, the figures in the other boxes' sizes. 2.44.1 had made it heavy: a near-opaque box 126 px wide, a solid bar 18 px wide, a
     pointer block of 26 by 16 px, a figure of 30 px. What each part means is unchanged. */
  X0+=10;const col=HUD_COL[td?ts[0]:st],F='B612,"Arial Narrow",sans-serif',W=100,FT_H=0,bx=X0+9,bw=11,by=top+11,bh=ph-27-FT_H,cxT=X0+36,tx=X0+52,INK=HUD_COL.ink,MUTE=HUD_COL.mute,n=GP_SEG.length;
  GPF.rect=[X0-2,top-2,W+4,ph+4];x.save();
  hudRR(x,X0,top,W,ph,8);x.fillStyle=HUD_COL.panel;x.fill();
  /* the bar: the skids' height from the ground up, a ladder with a step for each of the scale's 25 heights (gpPos is the same scale,
     continuous); the steps under the skids are lit, the top one as far as the skids are; the skids' line across, the ground under it */
  {const y1=by+bh,yl=y1-gpPos(h)*bh,sh=bh/n;
   for(let i=0;i<n;i++){const ya=y1-(i+1)*sh+1.5,yb=y1-i*sh;x.fillStyle='rgba(230,237,243,0.11)';x.fillRect(bx,ya,bw,yb-ya);
     if(yl<yb){const yt=Math.max(ya,yl);x.fillStyle=INK;x.fillRect(bx,yt,bw,yb-yt);}}
   x.fillStyle=MUTE;for(const f of [10,50,100]){const y=Math.round(y1-gpPos(f*FT)*bh);x.fillRect(bx+bw+2,y,4,1);}
   x.fillStyle=INK;x.fillRect(bx-3,Math.round(yl)-1,bw+6,2);
   x.fillRect(bx-4,y1+2,bw+8,1.5);x.strokeStyle='rgba(230,237,243,0.5)';x.lineWidth=1;for(let u=bx-1;u<bx+bw+6;u+=4){x.beginPath();x.moveTo(u,y1+4.5);x.lineTo(u-3,y1+8.5);x.stroke();}}
  /* the pointer beside it: the rate the lever's position is heading for (2.47.0: where the vertical speed settles with the lever as
     it is; until then 2.5 s ahead). On the middle mark: this lever position holds the height; below: it sinks, the farther the faster
     (to 1000 fpm, the square root so that tens of fpm show). It jumps with every step of the lever. The short marks on its line are
     one, two, three and four steps of the lever from holding (0.5 % each): the pointer three marks under the middle is three presses
     of 'up' away from holding the height. Its colour: the traffic light for the sink rate at this height; white while not sinking. */
  {const mid=Math.round(by+bh/2),half=bh/2-6,tr=td?0:gpTrend()/FPM,y=mid-Math.sign(tr)*Math.sqrt(Math.min(1,Math.abs(tr)/1000))*half,sf=gpStepFpm();
   x.fillStyle='rgba(230,237,243,0.30)';x.fillRect(cxT-0.5,by+1,1,bh-2);
   x.fillStyle='rgba(230,237,243,0.62)';for(let i=1;i<=4;i++){const d=Math.round(Math.sqrt(Math.min(1,i*sf/1000))*half);x.fillRect(cxT+1,mid-d,5,1);x.fillRect(cxT+1,mid+d,5,1);}
   x.fillStyle=INK;x.fillRect(cxT-4,mid-1,15,2);
   if(ph>=150){x.fillStyle=MUTE;x.font='10px '+F;x.textAlign='left';x.textBaseline='alphabetic';x.fillText('up',tx,by+8);x.fillText('down',tx,by+bh+1);}
   x.beginPath();x.moveTo(cxT+1,y);x.lineTo(cxT+13,y-6);x.lineTo(cxT+13,y+6);x.closePath();x.fillStyle=col;x.fill();x.strokeStyle='rgba(5,8,12,0.85)';x.lineWidth=1;x.lineJoin='round';x.stroke();}
  /* the figures four times a second: feet, halves below 3 ft; the rate by 10 fpm, by 50 above 500 */
  const now=performance.now();if(!GPF.num||now-GPF.num.t>250||GPF.num.S!==S){const f=GPF.vs/FPM,a=Math.abs(f);GPF.num={t:now,S,h:hf<3?Math.round(hf*2)/2:Math.round(hf),v:S.onGround||a<20?0:Math.sign(f)*(a<500?Math.round(a/10)*10:Math.round(a/50)*50)};}
  const N=GPF.num,pf=ph-FT_H,yh=Math.round(top+pf*0.42),yv=Math.round(top+pf*0.70);x.textAlign='left';x.textBaseline='alphabetic';
  x.fillStyle=INK;x.font='bold 22px '+F;x.fillText(String(N.h),tx,yh);x.fillStyle=MUTE;x.font='11px '+F;x.fillText('ft',tx,yh+13);
  {const t=td?ts[1]:N.v===0?'0':(N.v<0?'\u2212':'+')+Math.abs(N.v);x.fillStyle=col;for(const px of [16,15,14,13]){x.font='bold '+px+'px '+F;if(x.measureText(t).width<=W-(tx-X0)-4)break;}x.fillText(t,tx,yv);}   // four figures and a sign still fit
  x.fillStyle=MUTE;x.font='11px '+F;x.fillText(td?Math.round(S.touch.vs/FPM)+' fpm':'fpm',tx,yv+13);
  x.restore();}
/* (2.47.1) THE LEVER'S SCALE, at the right edge at every height, the altitude's boxes or the landing aid to its left. Asked after 2.47.0: the rate that keeps changing is
   there, but still nothing to see of where the collective stands (its figure in the landing aid's foot was a figure, in small
   type, and gone above 500 ft). In the aircraft the hand knows where the lever is; here the eye has to:
   - the knob is the lever. It moves with the keys, the triggers and the wheel and with nothing else: one press, one step up or
     down (8.5 px in a box of full height). Its scale is a window of 10 % of the lever with a mark every step (0.5 %), a longer one every 1 %, a figure every
     5 %; the knob moves on it through the middle 6 %, beyond that the scale slides under it (a full-range scale would show a
     step as less than a pixel). The stops at 0 and 100 % are bars across;
   - the cyan bracket is the lever position that holds the height as things are now (the lever less the rate it leads to, in
     the lever's units: the landing aid's pointer, turned back into lever). The knob in the bracket: holding, and the bracket
     turns green. The bracket moves by itself (ground effect, speed, a flare), the knob does not. Not on the ground;
   - under it the lever in per cent.
   In every level and view; Training displays switch it off. */
const COLB={c:null,hold:null,S:null,rect:null};
function colHoldPos(){if(S.onGround)return null;return S.ctl.col-gpTrend()/FPM/gpTab(GP_GAIN,S.ias/KT)/100;}   // the lever position (0..1) that would hold the height now
function colWindow(c,lev){if(c===null||Math.abs(lev-c)>0.08)c=lev;if(lev-c>0.03)c=lev-0.03;else if(c-lev>0.03)c=lev+0.03;return clamp(c,0.05,0.95);}   // the scale's centre: it follows once the knob is 3 % from it, and ends at the stops
function colScale(ph){return (ph-50)/10;}   // px for 1 % of the lever: the window of 10 % over the box less its head and foot
function colDraw(x,X0,top,ph,dt){const F='B612,"Arial Narrow",sans-serif',W=50,lev=S.ctl.col,INK=HUD_COL.ink,MUTE=HUD_COL.mute,xT=X0+17,ys0=top+24,ys1=top+ph-26,yc=(ys0+ys1)/2,pp=colScale(ph),Y=v=>yc-(v-COLB.c)*100*pp;
  if(COLB.S!==S){COLB.S=S;COLB.c=null;COLB.hold=null;}
  COLB.c=colWindow(COLB.c,lev);COLB.rect=[X0-2,top-2,W+4,ph+4];
  {const h=colHoldPos();COLB.hold=h===null?null:COLB.hold===null||Math.abs(h-COLB.hold)>0.2?h:COLB.hold+(h-COLB.hold)*(1-Math.exp(-(dt||0.016)/0.5));}   // the bracket over half a second: it is a place to steer to, not a needle
  x.save();hudRR(x,X0,top,W,ph,8);x.fillStyle=HUD_COL.panel;x.fill();
  x.textAlign='left';x.textBaseline='alphabetic';x.fillStyle=MUTE;x.font='10px '+F;x.fillText('lever',X0+8,top+14);
  x.save();x.beginPath();x.rect(X0,ys0-4,W,ys1-ys0+8);x.clip();
  x.fillStyle='rgba(230,237,243,0.30)';x.fillRect(xT-0.5,Math.max(ys0,Y(1)),1,Math.min(ys1,Y(0))-Math.max(ys0,Y(1)));
  for(let i=Math.ceil((COLB.c-0.05)/COL_STEP-1e-6);i<=Math.floor((COLB.c+0.05)/COL_STEP+1e-6);i++){if(i<0||i>200)continue;const y=Math.round(Y(i*COL_STEP)),five=i%10===0,one=i%2===0;
    if(i===0||i===200){x.fillStyle=INK;x.fillRect(xT-10,y-1,26,2);}else{x.fillStyle=five?'rgba(230,237,243,0.85)':one?'rgba(230,237,243,0.55)':'rgba(230,237,243,0.34)';x.fillRect(xT+1,y,five?10:one?7:4,1);}
    if(five){x.fillStyle=MUTE;x.font='10px '+F;x.textBaseline='middle';x.fillText(String(i/2),xT+15,y+0.5);}}
  x.restore();
  /* the bracket: where the lever would hold the height; out of the window, an arrow at that end */
  if(COLB.hold!==null){const d=COLB.hold-lev,inB=Math.abs(d)<=0.003,cl=inB?HUD_COL.ok:HUD_COL.ice,yh=Y(clamp(COLB.hold,0,1));x.strokeStyle=cl;x.fillStyle=cl;x.lineWidth=1.5;
    if(yh<ys0-2||yh>ys1+2){const up=yh<ys0,ya=up?ys0-5:ys1+5,s=up?-1:1;x.beginPath();x.moveTo(xT-5,ya-4*s);x.lineTo(xT+5,ya-4*s);x.lineTo(xT,ya+3*s);x.closePath();x.fill();}
    else{x.strokeRect(xT-12.25,Math.round(yh)-6.25,24.5,12.5);}}
  /* the knob */
  {const y=Math.round(Y(lev));hudRR(x,xT-10,y-4,20,8,3.5);x.fillStyle=INK;x.fill();x.strokeStyle='rgba(5,8,12,0.85)';x.lineWidth=1;x.stroke();x.fillStyle='rgba(5,8,12,0.7)';x.fillRect(xT-5,y-0.5,10,1);}
  x.textBaseline='alphabetic';x.textAlign='center';x.fillStyle=INK;x.font='bold 13px '+F;x.fillText((lev*100).toFixed(1),X0+W/2-4,top+ph-8);x.fillStyle=MUTE;x.font='10px '+F;x.textAlign='left';x.fillText('%',X0+W/2+13,top+ph-8);
  x.restore();}
const HUD_COL={ink:'#e6edf3',mute:'#8b9aa9',amber:'#ffb020',hot:'#ff4b3e',ice:'#3fd0e8',ok:'#5be37d',panel:'rgba(8,14,22,0.64)'};   // (2.22.0) the displays' colours (see the page's style)
/* (2.22.0) the HUD's boxes with the displays' rounded corners: a path to fill (and stroke) */
/* (2.32.0) an attitude indicator: the ball (sky, ground, the pitch ladder every 5°) turns with the bank and moves with the pitch;
   the bank scale (10, 20, 30, 45, 60°), its pointer and the fixed aircraft in amber */
function hudAdi(x,cx,cy,r){const [phi,th]=S.eul,kp=r/28,ri=r-4;x.save();
  x.fillStyle='rgba(8,14,22,0.82)';x.beginPath();x.arc(cx,cy,r+3,0,7);x.fill();
  x.save();x.beginPath();x.arc(cx,cy,ri,0,7);x.clip();x.translate(cx,cy);x.rotate(-phi);x.translate(0,th*RAD*kp);
  const e=2*r;x.fillStyle='#3f7fc0';x.fillRect(-e,-4*e,2*e,4*e);x.fillStyle='#7d5128';x.fillRect(-e,0,2*e,4*e);
  x.strokeStyle='#fff';x.lineWidth=1.6;x.beginPath();x.moveTo(-e,0);x.lineTo(e,0);x.stroke();
  x.lineWidth=1;x.fillStyle='#fff';x.font=Math.round(clamp(r/6,8,11))+'px B612,"Arial Narrow",sans-serif';x.textAlign='left';x.textBaseline='middle';
  for(let d=-40;d<=40;d+=5){if(!d)continue;const y=-d*kp,l=d%10?r*0.12:r*0.24;x.beginPath();x.moveTo(-l,y);x.lineTo(l,y);x.stroke();if(!(d%10))x.fillText(String(Math.abs(d)),l+3,y);}
  x.restore();
  x.strokeStyle='#fff';for(const d of [-60,-45,-30,-20,-10,0,10,20,30,45,60]){const a=-Math.PI/2+d*DEG,r0=ri-(d%30?4:8);x.lineWidth=d%30?1:1.8;x.beginPath();x.moveTo(cx+r0*Math.cos(a),cy+r0*Math.sin(a));x.lineTo(cx+ri*Math.cos(a),cy+ri*Math.sin(a));x.stroke();}
  {const a=-Math.PI/2-phi,p=(rr,da)=>[cx+rr*Math.cos(a+da),cy+rr*Math.sin(a+da)];x.fillStyle='#fff';x.beginPath();x.moveTo(...p(ri-9,0));x.lineTo(...p(ri-17,-0.1));x.lineTo(...p(ri-17,0.1));x.closePath();x.fill();}
  const w=r*0.42;x.strokeStyle='#ffb000';x.lineWidth=3;x.beginPath();x.moveTo(cx-w,cy);x.lineTo(cx-w*0.35,cy);x.lineTo(cx-w*0.15,cy+r*0.08);x.moveTo(cx+w,cy);x.lineTo(cx+w*0.35,cy);x.lineTo(cx+w*0.15,cy+r*0.08);x.stroke();
  x.fillStyle='#ffb000';x.beginPath();x.arc(cx,cy,2.2,0,7);x.fill();x.beginPath();x.moveTo(cx,cy-ri+1);x.lineTo(cx-5,cy-ri+9);x.lineTo(cx+5,cy-ri+9);x.closePath();x.fill();
  x.strokeStyle='rgba(255,255,255,0.35)';x.lineWidth=1;x.beginPath();x.arc(cx,cy,r+3,0,7);x.stroke();
  x.restore();}
function hudRR(x,X,Y,w,h,r){x.beginPath();if(x.roundRect)x.roundRect(X,Y,w,h,r);else x.rect(X,Y,w,h);}
function hudInit(canvas){HUD.c=canvas;HUD.x=canvas.getContext('2d');HUD.aoaMap=new Float32Array(24*8).fill(NaN);}
function aoaColor(a,st){const d=a*RAD;if(isNaN(d))return '#222';
  if(d<-2)return 'rgb(60,110,190)';if(d<3)return 'rgb(70,140,120)';if(d<7)return 'rgb(90,170,80)';if(d<10)return 'rgb(190,190,60)';if(d<st)return 'rgb(230,150,40)';return 'rgb(240,50,30)';}
/* the control indicator (centre of its stick box) and the plan view (centre, radius) at the bottom centre */
function hudCtlPos(W,Hh){return [W/2-(typeof tutorDark==='function'&&tutorDark()?55:cfg.predict?150:70),Hh-60];}   // (2.35.0) alone in the middle in the cue trainer
function hudPlanPos(W,Hh){return [W/2+108,Hh-86,72];}
/* the height profile right of the plan view, as wide as the room up to the rotor-state map allows (none below 80 px) */
function hudProfRect(W,Hh){const [cx,cy,R]=hudPlanPos(W,Hh),x0=cx+R+14,right=cfg.rotorDisc?W-182:W-10,w=Math.min(170,right-x0);return w>=80?[x0,cy-R-8,w,2*R+16]:null;}
/* The cockpit's instrument panel is 89_panel.js (2.6.1). In the cockpit view the trainer's screens (control
   positions, plan view and profile, rotor state) sit in its bezels and are drawn here inside its scale. */
/* (2.14) Outside the cockpit the bottom group (rotor speed and FLI, the controls, plan view and profile, the
   rotor-state map) is laid out for 1000 px and scaled down below that; it overlapped in narrower windows. */
function hudSB(W){return cfg.view==='cockpit'&&!(typeof tutorDark==='function'&&tutorDark())?1:Math.min(1,W/1000);}
function hudCtlFrame(W,Hh){const L=PANEL.lay;if(L)return {cx:L.ctl.cx,cy:L.ctl.cy,s:L.s};const s=hudSB(W),c=hudCtlPos(W/s,Hh/s);return {cx:c[0],cy:c[1],s};}
/* ---- rotor-state map: angle of attack over the disc, binned by azimuth, centred at cx, cy (a 168 px box) ---- */
function hudDisc(x,cx,cy){const rt=H.rotor,st=S.rot,r=72;x.save();x.font='13px "Arial Narrow",sans-serif';x.textBaseline='middle';x.fillStyle=HUD_COL.panel;x.fillRect(cx-84,cy-84,168,168);
    const NA=24,NE=rt.Ne,map=HUD.aoaMap;
    for(let k=0;k<rt.N;k++){const ps=st.psi+2*Math.PI*k/rt.N;const bin=((Math.round(ps/(2*Math.PI)*NA)%NA)+NA)%NA;for(let j=0;j<NE;j++)map[bin*NE+j]=st.aoa[k]?st.aoa[k][j]:NaN;}
    const stallDeg=rt.aStall*RAD;
    // screen angle of azimuth psi (nose up on the map): psi + 90° for a clockwise rotor, 90° - psi otherwise
    const scr=ps=>rt.s>0?ps+Math.PI/2:Math.PI/2-ps, ccw=rt.s<0;
    for(let b=0;b<NA;b++){const a0=scr((b-0.5)/NA*2*Math.PI),a1=scr((b+0.5)/NA*2*Math.PI);
      for(let j=0;j<NE;j++){const r0=r*rt.rin[j]/rt.R,r1=r*rt.rout[j]/rt.R;x.fillStyle=aoaColor(map[b*NE+j],stallDeg);x.beginPath();x.arc(cx,cy,r1,a0,a1,ccw);x.arc(cx,cy,r0,a1,a0,!ccw);x.closePath();x.fill();}}
    x.strokeStyle=HUD_COL.ink;x.lineWidth=1;x.beginPath();x.arc(cx,cy,r,0,7);x.stroke();
    // nose mark, direction of the relative wind, inflow
    x.fillStyle=HUD_COL.amber;x.beginPath();x.moveTo(cx,cy-r-2);x.lineTo(cx-5,cy-r-10);x.lineTo(cx+5,cy-r-10);x.fill();
    const va=vsub(S.vb,S.windB);const vh=Math.hypot(va[0],va[1]);if(vh>1){const a=Math.atan2(va[1],va[0]);const L=clamp(vh/40,0,1)*r*0.8;x.strokeStyle=HUD_COL.ice;x.lineWidth=2;x.beginPath();x.moveTo(cx,cy);x.lineTo(cx+Math.sin(a)*L,cy-Math.cos(a)*L);x.stroke();}
    x.textAlign='left';x.fillStyle=HUD_COL.mute;x.fillText('disc AoA',cx-78,cy-74);x.fillText('λ '+st.lam0.toFixed(3)+'  μ '+st.mu.toFixed(2),cx-78,cy+78);
    x.textAlign='right';x.fillStyle=st.stall>0.2?HUD_COL.hot:HUD_COL.mute;x.fillText('stall '+(st.stall*100).toFixed(0)+' %',cx+78,cy+78);
    if(st.vrs>0.2){x.fillStyle=HUD_COL.hot;x.textAlign='center';x.font='bold 15px "Arial Narrow",sans-serif';x.fillText('VRS '+(st.vrs*100).toFixed(0)+' %',cx,cy);x.font='13px "Arial Narrow",sans-serif';}
  x.restore();}
/* ---- the control positions: stick box, collective, pedals, the autopilot's hands, skid loads, centred at the stick box ---- */
function hudCtl(x,cx,cy){x.save();x.font='13px "Arial Narrow",sans-serif';x.textBaseline='middle';x.fillStyle=HUD_COL.panel;x.fillRect(cx-40,cy-40,190,80);
    x.strokeStyle=HUD_COL.mute;x.lineWidth=1;x.strokeRect(cx-30,cy-30,60,60);x.beginPath();x.moveTo(cx,cy-30);x.lineTo(cx,cy+30);x.moveTo(cx-30,cy);x.lineTo(cx+30,cy);x.stroke();
    x.fillStyle=HUD_COL.mute;x.beginPath();x.arc(cx+TRIM.lat*28,cy-TRIM.lon*28,2.5,0,7);x.fill();   // the trim stick
    if(TUTOR.on&&TUTOR.showTrim){const tx=cx+TUTOR.trim.lat*28,ty=cy-TUTOR.trim.lon*28;x.strokeStyle=HUD_COL.ice;x.lineWidth=2;x.beginPath();x.moveTo(tx-6,ty);x.lineTo(tx+6,ty);x.moveTo(tx,ty-6);x.lineTo(tx,ty+6);x.stroke();}
    x.fillStyle=HUD_COL.amber;x.beginPath();x.arc(cx+S.ctl.lat*28,cy-S.ctl.lon*28,4,0,7);x.fill();
    x.fillStyle='#000';x.fillRect(cx+40,cy-30,10,60);x.fillStyle=HUD_COL.ok;x.fillRect(cx+40,cy+30,10,-S.ctl.col*60);
    x.fillStyle='#000';x.fillRect(cx+60,cy+22,80,8);x.fillStyle=HUD_COL.mute;x.fillRect(cx+100+TRIM.ped*40-1,cy+18,2,16);x.fillStyle=HUD_COL.amber;x.fillRect(cx+100+S.ctl.ped*40-3,cy+20,6,12);   // (2.25.0) the pedal's datum, where both triggers bring it back
    x.fillStyle=HUD_COL.mute;x.textAlign='left';if(!AFCS.held.col)x.fillText('COL '+(S.ctl.col*100).toFixed(0)+'%',cx+60,cy-24);if(!AFCS.held.ped)x.fillText('PED '+(S.ctl.ped*100).toFixed(0)+'%',cx+60,cy+8);   // the autopilot's own marks replace them on the controls it drives
    x.fillText(IN.raw.src==='mouse'?'mouse':IN.raw.src==='pad'?'gamepad':(cfg.mouse&&!DEV.mouse.armed?'mouse: click':'keys'),cx+60,cy-8);
    if(cfg.hoverAssist){x.fillStyle=HUD_COL.ice;x.fillText('HOVER ASSIST',cx-30,cy-36);}
    afcsDrawHands(x,cx,cy);   // the autopilot's hands on the controls (91_assist.js)
    // skid loads while on the ground: which corner carries the aircraft (slope landings, rollover)
    if(S.gear.contact>0&&S.gear.loads){const W4=S.m*9.81/4;const pos=[[cx+126,cy-36],[cx+137,cy-36],[cx+126,cy-27],[cx+137,cy-27]];
      x.fillStyle=HUD_COL.mute;x.font='11px "Arial Narrow",sans-serif';x.fillText('skids',cx+122,cy-12);x.font='13px "Arial Narrow",sans-serif';
      S.gear.loads.slice(0,4).forEach((L,i)=>{const k=clamp(L/(2*W4),0,1);x.fillStyle=k>0.8?HUD_COL.hot:k<0.1?'rgba(139,154,169,0.35)':HUD_COL.ok;x.fillRect(pos[i][0],pos[i][1],9,7);});}
  x.restore();}
/* ---- the plan view and the profile (87_predict.js), or without the predictor the hover drift vector (10 px per m/s, saturated beyond 3 m/s) ---- */
function hudNav(x,px,py,pr,pf){const psi=S.eul[2];x.save();x.font='13px "Arial Narrow",sans-serif';x.textBaseline='middle';
    if(cfg.predict){predDrawPlan(x,px,py,pr);if(pf)predDrawProfile(x,pf[0],pf[1],pf[2],pf[3]);else predDrawHeightBar(x,px,py,pr);}
    else{const vN=mrot(qmat(S.q),S.vb),cps=Math.cos(psi),sps=Math.sin(psi);const vx=vN[0]*cps+vN[1]*sps,vy=-vN[0]*sps+vN[1]*cps;const sp=Math.hypot(vx,vy);
      const dx=px,dy=py;x.strokeStyle=HUD_COL.mute;x.lineWidth=1;x.beginPath();x.arc(dx,dy,30,0,7);x.stroke();
      const sat3=sp>3, k=sat3?30/sp:10;
      x.strokeStyle=sp<0.5?HUD_COL.ok:sat3?HUD_COL.amber:HUD_COL.ice;x.lineWidth=2;x.beginPath();x.moveTo(dx,dy);x.lineTo(dx+vy*k,dy-vx*k);x.stroke();
      x.fillStyle=HUD_COL.mute;x.fillText(sat3?`${(sp/KT).toFixed(0)} kt`:'drift',dx-12,dy+42);}
    x.restore();}
/* where the instruments are (screen pixels), for the tutor's highlights: the bottom row, or the panel's screens in the cockpit */
function hudRects(W,Hh){const L=PANEL.lay,f=L?L.s:1,sc=r=>r&&r.map(v=>v*f);
  const by=L||(cfg.panel3d&&HUD.panelA>0.5)?Math.min(Hh/2-92,HUD.panelTop-86):Hh/2-92,hz=cfg.view==='cockpit'&&R3.cam.f?project(vadd(R3.cam.pos,[Math.cos(S.eul[2])*4000,Math.sin(S.eul[2])*4000,0])):null;   // (2.12) the boxes above a lifted panel; the horizon's highlight where the horizon is
  const top={ball:[W/2-70,(HUD.ballY||(cfg.view==='cockpit'?78:90))-14,140,28],hdg:[W/2-172,2,344,62],ias:[10,by,114,68],ra:GPF.on&&GPF.rect?GPF.rect:[(HUD.rx||W-122)-2,by,114,68],col:COLB.rect||null,horizon:hz?[W/2-70,clamp(hz[1],60,Hh-100)-45,140,90]:[W/2-70,Hh/2-70,140,90]};
  if(!L&&cfg.view==='cockpit'&&cfg.panel3d&&!tutorDark())return top;   // (2.18.0) the 3D panel: no flat screens to point at
  if(L){const c=[L.ctl.cx,L.ctl.cy],p=L.nav.plan,v=L.cpds.vemd;
    return Object.assign(top,{nrfli:sc([v.x-4,v.y-4,v.w+8,v.h+8]),fli:sc([v.x,v.y,v.w*0.55,v.h*0.6]),nr:sc([v.x+v.w*0.5,v.y,v.w*0.5,v.h*0.6]),disc:L.rot?sc([L.rot.cx-86,L.rot.cy-86,172,172]):null,
      ctl:sc([c[0]-42,c[1]-42,194,84]),col:sc([c[0]+34,c[1]-36,22,72]),ped:sc([c[0]+56,c[1]+18,92,18]),stick:sc([c[0]-34,c[1]-34,68,68]),drift:sc([p.cx-p.R-10,p.cy-p.R-10,2*p.R+20,2*p.R+20]),profile:sc(L.nav.prof)});}
  const sB=hudSB(W),Wb=W/sB,Hb=Hh/sB,c0=hudCtlPos(Wb,Hb),pl=hudPlanPos(Wb,Hb),bs=r=>r&&r.map(v=>v*sB);{const W=Wb,Hh=Hb;   // (2.14) the bottom group's rectangles in its scale
  return Object.assign(top,Object.fromEntries(Object.entries({nrfli:[6,Hh-152,264,146],fli:[132,Hh-134,116,110],nr:[12,Hh-134,116,110],disc:[W-178,Hh-178,172,172],ctl:[c0[0]-42,Hh-102,194,84],col:[c0[0]+34,Hh-96,22,72],ped:[c0[0]+56,Hh-42,92,18],stick:[c0[0]-34,Hh-94,68,68],
    drift:cfg.predict?[pl[0]-pl[2]-10,pl[1]-pl[2]-10,2*pl[2]+20,2*pl[2]+20]:[c0[0]+156,Hh-94,68,68],profile:hudProfRect(W,Hh)}).map(([k,r])=>[k,bs(r)])));}}
function hudDraw(dt){
  const x=HUD.x,c=HUD.c,W=R3.w,Hh=R3.h,k=Math.min(2,typeof devicePixelRatio==='number'&&devicePixelRatio>0?devicePixelRatio:1),cw=Math.round(W*k),ch=Math.round(Hh*k);   // the overlay at the screen's density: sharp text
  if(c.width!==cw||c.height!==ch){c.width=cw;c.height=ch;}
  x.setTransform(k,0,0,k,0,0);HUD.k=k;x.clearRect(0,0,W,Hh);
  predTrendStep(dt);   // (2.13.2) the vertical speed in 6 s, for the VSI and the HUD (87_predict.js)
  /* (2.35.0) the cue trainer (93_tutor.js): no world (85_render.js), no panel, no frame; the figures as outside the aircraft, the
     controls, the cues. Without the plan view, the profile and the rotor's state, which would show what the symbols must tell */
  const dark=typeof tutorDark==='function'&&tutorDark();
  if(!dark){hapiDraw(x);   // (2.15) the approach path indicator at the field pad (85_render.js), with or without the HUD
    frameDraw2D(x);}   // (2.13) the frame: the horizon against it shows the attitude (89_panel.js)
  if(cfg.view==='cockpit'&&!dark)panelDraw2D(x,W,Hh,k);else{HUD.panelA=0;HUD.panelTop=Hh;HUD.panelUp=0;PANEL.lay=null;}   // the panel is the cockpit, with or without the HUD (89_panel.js)
  if(!cfg.hud&&!dark){keysOverlay(x,W,Hh);return;}
  x.font='13px "Arial Narrow",Roboto Condensed,sans-serif';x.textBaseline='middle';
  const [phi,th,psi]=S.eul,rt=H.rotor,st=S.rot;
  const cockpit=cfg.view==='cockpit'&&!dark;
  /* (2.28.0) 'the instruments only' (Realistic): in the cockpit no figures over the view, as in the EC135, which has no HUD: no
     horizon and ladder, heading tape, speed and height boxes or vertical speed scale. The messages, hints and the autopilot's
     modes stay; outside views keep their figures (there is no panel to read) */
  const data=!(cockpit&&cfg.cockpitOnly),figs=true;   // (2.31.1) the airspeed, the altitude and the vertical speed stay in view in Realistic too: the panel's instruments are too small to read on a screen
  const sB=hudSB(W),Wb=W/sB,Hb=Hh/sB;   // (2.14) the bottom group's scale outside the cockpit
  const hb=cockpit&&HUD.panelA>0.5?HUD.panelTop+2:Hh-160*sB;   // the hints' line: above the panel in the cockpit, above the bottom group outside (was 86 % of the height, on the controls in a low window)
  HUD.slotT=cockpit?68:80;HUD.slotB=hb-4;   // (2.13.3) the boards' stacks (hudSlotT, hudSlotB)
  /* ---- horizon, pitch ladder, flight path marker (cockpit), above the panel ---- */
  if(cockpit&&data){x.save();x.beginPath();x.rect(0,0,W,HUD.panelTop+(HUD.panelA>0.5?0:Hh));x.clip();
    x.lineWidth=1.5;x.strokeStyle='rgba(200,212,222,0.85)';
    const hp=(bear,el)=>project(vadd(R3.cam.pos,[Math.cos(bear)*Math.cos(el)*4000,Math.sin(bear)*Math.cos(el)*4000,-Math.sin(el)*4000]));
    for(const el of [-20,-10,-5,0,5,10,20]){const a=hp(psi-0.30,el*DEG),b=hp(psi+0.30,el*DEG);if(!a||!b)continue;
      x.beginPath();if(el===0){const k=(b[1]-a[1])/(b[0]-a[0]);x.moveTo(a[0]-2*W,a[1]-k*2*W);x.lineTo(b[0]+2*W,b[1]+k*2*W);x.lineWidth=2.5;x.strokeStyle=HUD_COL.amber;}
      else{x.strokeStyle='rgba(200,212,222,0.85)';const m=[(a[0]+b[0])/2,(a[1]+b[1])/2];x.moveTo(m[0]+(a[0]-m[0])*0.5,m[1]+(a[1]-m[1])*0.5);x.lineTo(m[0]+(b[0]-m[0])*0.5,m[1]+(b[1]-m[1])*0.5);x.lineWidth=1;x.fillStyle=HUD_COL.ink;x.fillText(String(el),m[0]+(b[0]-m[0])*0.55,m[1]+(b[1]-m[1])*0.55);}
      x.stroke();}
    // hover attitude mark on the ladder while the tutor teaches the stick: nose 3° up
    if(TUTOR.on&&(TUTOR.showTrim||(LESSONS[TUTOR.li].steps[TUTOR.si]||{}).tether)){const a=hp(psi-0.12,3*DEG),b=hp(psi+0.12,3*DEG);if(a&&b){x.strokeStyle=HUD_COL.ice;x.lineWidth=2;x.setLineDash([6,4]);x.beginPath();x.moveTo(a[0],a[1]);x.lineTo(b[0],b[1]);x.stroke();x.setLineDash([]);x.fillStyle=HUD_COL.ice;x.textAlign='left';x.fillText('hover attitude',b[0]+6,b[1]);}}
    // aircraft reference: where the body's forward axis lands (the waterline); it moves with the head
    const ref=project(vadd(R3.cam.pos,mrot(qmat(S.q),[1000,0,0])));
    if(ref){x.strokeStyle=HUD_COL.amber;x.lineWidth=2;x.beginPath();x.moveTo(ref[0]-40,ref[1]);x.lineTo(ref[0]-14,ref[1]);x.lineTo(ref[0]-7,ref[1]+7);x.lineTo(ref[0],ref[1]);x.lineTo(ref[0]+7,ref[1]+7);x.lineTo(ref[0]+14,ref[1]);x.lineTo(ref[0]+40,ref[1]);x.stroke();}
    if(cfg.fpm){const vN=mrot(qmat(S.q),S.vb);const sp=vlen(vN);
      if(sp>4){const f=project(vadd(R3.cam.pos,vscl(vN,3000/sp)));if(f){x.strokeStyle=HUD_COL.ok;x.lineWidth=2;x.beginPath();x.arc(f[0],f[1],7,0,7);x.moveTo(f[0]-7,f[1]);x.lineTo(f[0]-18,f[1]);x.moveTo(f[0]+7,f[1]);x.lineTo(f[0]+18,f[1]);x.moveTo(f[0],f[1]-7);x.lineTo(f[0],f[1]-14);x.stroke();}}}

  x.restore();}
  /* (until 1.9 a painted coaming stood in for the airframe here; the 3D cockpit draws it now) */
  /* ---- heading tape ---- */
  if(data){const cx=W/2,y=22;x.fillStyle=HUD_COL.panel;hudRR(x,cx-170,4,340,36,8);x.fill();x.strokeStyle=HUD_COL.ink;x.lineWidth=1;x.fillStyle=HUD_COL.ink;x.textAlign='center';
    const hd=((psi*RAD)%360+360)%360;
    for(let d=-60;d<=60;d+=10){const deg=Math.round(hd/10)*10+d;const px=cx+(deg-hd)*2.8;if(Math.abs(px-cx)>165)continue;const big=deg%30===0;x.beginPath();x.moveTo(px,32);x.lineTo(px,big?24:28);x.stroke();
      if(big){const lab=((deg%360)+360)%360;x.fillText(lab===0?'N':lab===90?'E':lab===180?'S':lab===270?'W':String(lab/10),px,15);}}
    x.fillStyle=HUD_COL.amber;x.beginPath();x.moveTo(cx,34);x.lineTo(cx-5,42);x.lineTo(cx+5,42);x.fill();
    x.font='bold 16px B612,"Arial Narrow",sans-serif';x.fillStyle='#000';x.fillRect(cx-22,42,44,20);x.fillStyle=HUD_COL.ink;x.fillText(String(Math.round(hd)).padStart(3,'0'),cx,52);
    if(GUIDE.on)guideDrawTape(x,cx,hd);   // click to fly: the target's bearing, distance, height (92_coach.js)
    // wind: arrow from where it blows, relative to the nose
    const w=S.wind,ws=Math.hypot(w[0],w[1])/KT;if(ws>0.5){const from=Math.atan2(-w[1],-w[0])-psi;x.save();x.translate(cx+200,24);x.rotate(from);x.strokeStyle=HUD_COL.ice;x.lineWidth=2;x.beginPath();x.moveTo(0,-14);x.lineTo(0,10);x.moveTo(-5,4);x.lineTo(0,10);x.lineTo(5,4);x.stroke();x.restore();x.fillStyle=HUD_COL.ice;x.font='12px B612,"Arial Narrow",sans-serif';x.fillText(ws.toFixed(0)+' kt',cx+200,48);}
  }
  /* ---- airspeed / altitude boxes ---- */
  x.font='13px B612,"Arial Narrow",sans-serif';
  const box=(bx,by,label,val,unit,sub)=>{x.fillStyle=HUD_COL.panel;hudRR(x,bx,by,110,64,8);x.fill();x.textAlign='left';x.fillStyle=HUD_COL.mute;x.fillText(label,bx+8,by+12);x.font='bold 28px B612,"Arial Narrow",sans-serif';x.fillStyle=HUD_COL.ink;x.fillText(val,bx+8,by+36);const vw=x.measureText(val).width;x.font='12px B612,"Arial Narrow",sans-serif';x.fillStyle=HUD_COL.mute;x.fillText(unit,bx+12+vw,by+40);if(sub){x.font='11px B612,"Arial Narrow",sans-serif';x.fillText(sub,bx+8,by+56);}x.font='13px B612,"Arial Narrow",sans-serif';};
  const gs=Math.hypot(...mrot(qmat(S.q),S.vb).slice(0,2))/KT;
  const byb=cockpit&&HUD.panelA>0.5?Math.min(Hh/2-90,HUD.panelTop-84):Hh/2-90;   // (2.12) above the panel when the approach view has lifted it
  const ra=S.hAGL/FT;
  if(figs)box(12,byb,'IAS',String(Math.round(S.ias/KT)||0),'kt','GS '+(Math.round(gs)||0)+' kt  TAS '+(Math.round(S.tas/KT)||0));
  /* (2.42.0) below 500 ft the landing aid in the place of the altitude and the vertical speed scale; its foot above the panel in
     the cockpit, above the hints' line outside */
  /* (2.47.1) the lever's scale stands at the right edge at every height, in the same place; the altitude, the vertical speed and the
     landing aid move 56 px to the left for it */
  const colOn=figs&&cfg.colBar!==false&&!REPLAY.on&&!(typeof tutorDark==='function'&&tutorDark()),rx=W-122-(colOn?56:0);HUD.rx=rx;
  const land=figs&&gpOn();if(land){const bot=(cockpit&&HUD.panelA>0.5?HUD.panelTop:hb)-12,ph=clamp(bot-62,110,220);gpDraw(x,rx,Math.round(Math.max(56,Math.min(byb,bot-ph))),ph);}
  if(colOn){const bot=(cockpit&&HUD.panelA>0.5?HUD.panelTop:hb)-12,ph=clamp(bot-62,110,220);colDraw(x,W-62,Math.round(Math.max(56,Math.min(byb,bot-ph))),ph,dt);}else COLB.rect=null;
  if(figs&&!land)box(rx,byb,ra<250?'RAD ALT':'ALT',String(Math.round(ra<250?ra:S.alt/FT)||0),'ft',ra<250?'ALT '+(Math.round(S.alt/FT)||0)+' ft':'');
  /* (2.32.0) outside the aircraft an attitude indicator under the IAS box, as the panel's (89_panel.js): from the chase or the
     tower the aircraft's bank and pitch are hard to judge against a horizon seen from elsewhere. As much room as there is down
     to the hints' line, 68 to 124 px across; left out when there is less */
  if(!cockpit&&figs){const top=byb+76,bot=hb-8,r=Math.min(62,(bot-top)/2);if(r>=34)hudAdi(x,12+55,top+r,r);}
  /* ---- (2.16.3) the vertical speed scale, under the ALT box, as on a glass cockpit's VSI ----
     A scale labelled in fpm (0, 500, 1000, 2000 up and down; 0 to 500 fpm take half of it, so a hover's small
     changes are readable and a descent's are still on it), a white pointer with the value in a box beside it,
     and the 6-s mark: a cyan bug on the scale labelled '6 s' with its value, and an arrow from the pointer to it,
     which says at a glance which way the vertical speed is going and how far (with the controls held). The bar
     of 2.13.2 to 2.16.2 had no numbers, filled green or amber from the middle and was hard to read. Within
     ±20 fpm the pointer reads 0 and is grey; sinking faster than 800 fpm below 100 ft it turns amber. */
  if(figs&&!land){const ws=110,x0=rx,room=(cockpit&&HUD.panelA>0.5?HUD.panelTop:Hh)-10-(byb+70),side=room<120;   // above a lifted panel: beside the ALT box, compact
   const hh=side?30:Math.min(84,(room-46)/2),top=side?byb:byb+70,X0=side?x0-ws-6:x0,cy=top+20+hh,sx=X0+44;
   HUD.vsD=HUD.vsD===undefined?S.vs/FPM:HUD.vsD+(S.vs/FPM-HUD.vsD)*Math.min(1,(dt||0.016)/0.25);const vf=HUD.vsD;
   /* (2.16.4) the numbers four times a second, by 10 fpm up to 500 and by 50 above (they changed every frame) */
   {const nowT=performance.now(),rd=f=>Math.abs(f)<20?0:Math.abs(f)<500?Math.round(f/10)*10:Math.round(f/50)*50;if(!HUD.vsNum||nowT-HUD.vsNum.t>250)HUD.vsNum={t:nowT,v:rd(vf),tr:PRED.vsTr!=null?rd(PRED.vsTr/FPM):0};}
   const yv=f=>{const a=Math.min(Math.abs(f),2000),k=a<=500?0.5*a/500:a<=1000?0.5+0.25*(a-500)/500:0.75+0.25*(a-1000)/1000;return cy-Math.sign(f)*k*hh;};
   x.fillStyle=HUD_COL.panel;hudRR(x,X0,top,ws,2*hh+(side?30:46),8);x.fill();
   x.font='11px "Arial Narrow",sans-serif';x.textAlign='left';x.textBaseline='alphabetic';x.fillStyle=HUD_COL.mute;x.fillText('V/S  fpm',X0+8,top+13);
   x.strokeStyle='rgba(200,212,222,0.55)';x.lineWidth=1;x.beginPath();x.moveTo(sx+0.5,yv(2000));x.lineTo(sx+0.5,yv(-2000));x.stroke();
   x.textAlign='right';x.textBaseline='middle';
   const labs=side?[0,1000,-1000]:[0,500,1000,2000,-500,-1000,-2000];
   for(const f of [100,200,300,400,1500,-100,-200,-300,-400,-1500]){if(side)break;x.beginPath();x.moveTo(sx-3,yv(f)+0.5);x.lineTo(sx,yv(f)+0.5);x.stroke();}
   for(const f of labs){const y=yv(f);x.beginPath();x.moveTo(sx-6,y+0.5);x.lineTo(sx,y+0.5);x.stroke();x.fillStyle=f===0?HUD_COL.ink:HUD_COL.mute;x.fillText(f===0?'0':(f>0?'+':'−')+Math.abs(f),sx-8,y);}
   // the 6-s mark and the arrow towards it
   const tr=PRED.vsTr;
   if(tr!=null){const ty=yv(tr/FPM),py=yv(vf);x.strokeStyle=HUD_COL.ice;x.fillStyle=HUD_COL.ice;
     if(Math.abs(ty-py)>6){x.lineWidth=2;x.setLineDash([3,2]);x.beginPath();x.moveTo(sx+4,py);x.lineTo(sx+4,ty+(ty>py?-5:5));x.stroke();x.setLineDash([]);
       x.beginPath();x.moveTo(sx+4,ty);x.lineTo(sx,ty+(ty>py?-6:6));x.lineTo(sx+8,ty+(ty>py?-6:6));x.closePath();x.fill();}
     x.beginPath();x.moveTo(sx-1,ty);x.lineTo(sx-7,ty-4);x.lineTo(sx-7,ty+4);x.closePath();x.fill();   // the bug on the scale
     x.font='10px "Arial Narrow",sans-serif';x.textAlign='left';const tv=HUD.vsNum?HUD.vsNum.tr:0;x.fillText(`in 6 s ${tv>0?'+':tv<0?'−':''}${Math.abs(tv)}`,X0+ws-50,Math.min(top+2*hh+24,Math.max(top+24,ty+(Math.abs(ty-py)<14?(ty>py?11:-11):0))));}
   // the pointer and its value
   {const py=yv(vf),lv=Math.abs(vf)<20,warn=vf<-800&&S.hAGL<100*FT,col=lv?HUD_COL.mute:warn?HUD_COL.amber:HUD_COL.ink,v=HUD.vsNum.v;
    x.fillStyle=col;x.beginPath();x.moveTo(sx+2,py);x.lineTo(sx+10,py-6);x.lineTo(sx+10,py+6);x.closePath();x.fill();
    x.font='bold 13px "Arial Narrow",sans-serif';const t=(v>0?'+':v<0?'−':'')+Math.abs(v),tw=x.measureText(t).width+8;x.fillStyle='rgba(8,14,22,0.9)';x.fillRect(sx+10,py-9,tw,18);x.strokeStyle=col;x.lineWidth=1;x.strokeRect(sx+10.5,py-8.5,tw-1,17);
    x.fillStyle=col;x.textAlign='left';x.fillText(t,sx+14,py+0.5);}
   if(!side){const ly=top+2*hh+36,tri=(tx,c,r)=>{x.fillStyle=c;x.beginPath();x.moveTo(r?tx+7:tx,ly);x.lineTo(r?tx:tx+7,ly-4);x.lineTo(r?tx:tx+7,ly+4);x.closePath();x.fill();};   // the legend
     x.font='10px "Arial Narrow",sans-serif';x.textAlign='left';tri(X0+8,HUD_COL.ink);x.fillStyle=HUD_COL.mute;x.fillText('now',X0+18,ly+0.5);tri(X0+44,HUD_COL.ice,true);x.fillStyle=HUD_COL.mute;x.fillText('in 6 s',X0+54,ly+0.5);}
   x.textBaseline='alphabetic';x.font='13px "Arial Narrow",sans-serif';x.textAlign='left';}
  /* ---- NR and FLI arcs ---- */
  const arc=(cx,cy,r,v0,v1,val,bands,label,fmt)=>{x.lineWidth=7;const a0=-225*DEG,a1=45*DEG,ang=v=>a0+(clamp(v,v0,v1)-v0)/(v1-v0)*(a1-a0);
    for(const [lo,hi,col] of bands){x.strokeStyle=col;x.beginPath();x.arc(cx,cy,r,ang(lo),ang(hi));x.stroke();}
    x.strokeStyle=HUD_COL.ink;x.lineWidth=3;const a=ang(val);x.beginPath();x.moveTo(cx+Math.cos(a)*(r-12),cy+Math.sin(a)*(r-12));x.lineTo(cx+Math.cos(a)*(r+8),cy+Math.sin(a)*(r+8));x.stroke();
    x.textAlign='center';x.fillStyle=HUD_COL.mute;x.fillText(label,cx,cy+r-2);x.font='bold 22px "Arial Narrow",sans-serif';x.fillStyle=HUD_COL.ink;x.fillText(fmt,cx,cy-2);x.font='13px "Arial Narrow",sans-serif';};
  if(cockpit){if(S.eng.mode==='off'&&S.NR<5&&(PANEL.lay||HUD.panelA>0.5)){x.fillStyle=HUD_COL.amber;x.textAlign='left';x.fillText('Shift+E  start the engines (by hand: Shift+B rotor brake, Shift+1, Shift+2)',16,HUD.panelTop-14);}   // the panel's VEMD shows rotor speed, FLI and the engines
  }else if(!dark){x.save();x.scale(sB,sB);const Hh=Hb;const cx=70,cy=Hh-80;x.fillStyle=HUD_COL.panel;hudRR(x,8,Hh-150,260,142,10);x.fill();
    const auto=S.eng.mode==='off'||S.eng.fli<1.5;
    const nb=auto?[[80,85,HUD_COL.hot],[85,110,HUD_COL.ok],[110,120,HUD_COL.hot]]:[[80,90,HUD_COL.hot],[90,97,HUD_COL.amber],[97,104,HUD_COL.ok],[104,106,HUD_COL.amber],[106,120,HUD_COL.hot]];
    arc(cx,cy,42,80,120,S.NR,nb,'NR %',S.NR.toFixed(1));
    const fb=S.eng.mode==='oei'?[[0,10,HUD_COL.ok],[10,11.5,HUD_COL.amber],[11.5,12.5,HUD_COL.hot]]:[[0,10,HUD_COL.ok],[10,11,HUD_COL.amber],[11,12.5,HUD_COL.hot]];
    arc(cx+120,cy,42,0,12.5,S.eng.fli,fb,'FLI',S.eng.fli.toFixed(1));
    x.textAlign='left';x.fillStyle=S.eng.mode==='twin'?HUD_COL.mute:HUD_COL.hot;x.fillText(S.eng.mode.toUpperCase()+(S.eng.limit?'  '+S.eng.limit:'')+'   '+((S.Peng||S.Pload)/1e3).toFixed(0)+' / '+(S.Pavail/1e3).toFixed(0)+' kW   '+S.m.toFixed(0)+' kg',16,Hh-16);
    if(S.eng.mode==='off'&&S.NR<5){x.fillStyle=HUD_COL.amber;x.fillText('Shift+E  start the engines (Shift+B brake, Shift+1 / 2)',16,Hh-160);}
    // limit lamps
    const lamps=[['VRS',st.vrs>0.35],['STALL',st.stall>0.2],['FEN',S.fen.stall>0.5],['GE',st.ge<0.95],['Mdd',st.Mtip>rt.Mdd]];
    let ly=Hh-140;for(const [n,on] of lamps){x.fillStyle=on?(n==='GE'?HUD_COL.ice:HUD_COL.hot):'rgba(139,154,169,0.35)';x.fillText(n,236,ly);ly+=17;}
    x.restore();}
  /* ---- rotor-state map (hudDisc) ---- */
  if(cfg.rotorDisc&&!cockpit&&!dark){x.save();x.scale(sB,sB);hudDisc(x,Wb-92,Hb-92);x.restore();}   // in the cockpit it is a screen of the panel (and gone with it while looking around)
  /* ---- controls and the hover drift vector ---- */
  if(cfg.predict&&PRED.res&&!dark){x.save();if(cockpit&&HUD.panelA>0.5){x.beginPath();x.rect(0,0,W,HUD.panelTop);x.clip();}predDraw3D(x);x.restore();}   // the predicted path's labels in the view (87_predict.js), above the panel
  {const L=PANEL.lay;
   if(L&&!cfg.realPanel){x.save();x.scale(L.s,L.s);hudCtl(x,L.ctl.cx,L.ctl.cy);hudNav(x,L.nav.plan.cx,L.nav.plan.cy,L.nav.plan.R,L.nav.prof);if(L.rot)hudDisc(x,L.rot.cx,L.rot.cy);x.restore();}   // in the panel's screens
   else if(!cockpit){x.save();x.scale(sB,sB);const [cx,cy]=hudCtlPos(Wb,Hb),[px,py,pr]=hudPlanPos(Wb,Hb);hudCtl(x,cx,cy);if(!dark)hudNav(x,cfg.predict?px:cx+190,cfg.predict?py:cy,pr,hudProfRect(Wb,Hb));x.restore();}
   afcsDraw(x);}   // the autopilot's modes, targets and lanes (91_assist.js)
  /* ---- attitude numbers (chase/tower) ---- */
  if(!cockpit){x.textAlign='center';x.fillStyle=HUD_COL.mute;x.fillText(`pitch ${(th*RAD).toFixed(0)}°  roll ${(phi*RAD).toFixed(0)}°`,W/2,70);}
  /* (2.34.0) the slip ball in forward flight (above 30 kt, in the air), under the heading tape as the panel's inclinometer under
     its attitude indicator: the lateral specific force, its lubber lines 0.06 g apart (the cues' ball, 92_coach.js). In a turn
     the stick makes the bank, the pedals keep the ball in the middle: step on the ball. In Realistic too, with the figures: the panel's ball is small on a screen */
  if(figs&&S.ias>30*KT&&!S.onGround){const by=hudSlotT(20)+10,bx=W/2+clamp(-(S.ay||0)/9.81*190,-56,56);x.save();x.fillStyle='rgba(8,14,22,0.55)';hudRR(x,W/2-64,by-10,128,20,10);x.fill();
    x.strokeStyle=HUD_COL.mute;x.lineWidth=1.5;for(const d of [-11,11]){x.beginPath();x.moveTo(W/2+d,by-9);x.lineTo(W/2+d,by+9);x.stroke();}
    x.fillStyle=Math.abs(S.ay||0)<0.6?HUD_COL.ink:HUD_COL.amber;x.beginPath();x.arc(bx,by,6,0,7);x.fill();x.restore();HUD.ballY=by;}   // its own slot: the tutor's panel goes under it
  /* ---- tutor panel and highlights ---- */
  if(TUTOR.on){
    const L=LESSONS[TUTOR.li],st=L.steps[TUTOR.si];
    const rects=hudRects(W,Hh);
    const pulse=0.55+0.45*Math.sin(S.t*4);x.strokeStyle=`rgba(255,179,0,${pulse})`;x.lineWidth=2.5;
    for(const id of (st.hl||[])){const r=rects[id];if(r)x.strokeRect(r[0],r[1],r[2],r[3]);}
    /* (2.34.0) with the cues on, the panel beside their ring, on the left, where the view is wide enough: the top of the ring (the
       LP arrow, the height) stays free */
    const Rr=clamp(0.15*Math.min(W,Hh),80,140),side=!!L.cues&&W/2-Rr-64>=250;
    const bw=side?Math.min(W/2-Rr-64,470):Math.min(W-40,640),bx=side?12:W/2-bw/2,fs=bw<340?13:15,lh=fs+5;x.font=`${fs}px B612,"Arial Narrow",sans-serif`;
    const lines=wrapText(x,typeof st.text==='function'?st.text():st.text,bw-28);const bh=lines.length*lh+64,ex=TUTOR.passed>0||TUTOR.lessonDone?34:0;
    const by=side?56:hudSlotT(bh+ex),my=by+bh+26,mx=bx+bw/2;
    x.fillStyle='rgba(8,14,22,0.88)';hudRR(x,bx,by,bw,bh,10);x.fill();x.strokeStyle='rgba(255,176,32,0.7)';x.lineWidth=1;x.stroke();
    x.textAlign='left';x.fillStyle=HUD_COL.amber;x.font='bold 13px B612,"Arial Narrow",sans-serif';
    {const sp=`Step ${TUTOR.si+1}/${L.steps.length}`,ls=`Lesson ${TUTOR.li+1}/${LESSONS.length}`;   // the header, shorter where the panel is narrow
     const hs=[`${L.chapter?L.chapter+' · ':''}${ls} · ${L.title}   ·   ${sp}`,`${ls} · ${L.title}   ·   ${sp}`,`${L.title} · ${sp}`,`${ls} · ${sp}`];
     x.fillText(hs.find(h=>x.measureText(h).width<=bw-28)||hs[3],bx+14,by+16);}
    x.fillStyle=HUD_COL.ink;x.font=`${fs}px B612,"Arial Narrow",sans-serif`;lines.forEach((l,i)=>x.fillText(l,bx+14,by+40+i*lh));
    if(TUTOR.prog>0&&TUTOR.passed<=0){x.fillStyle='#2a2620';x.fillRect(bx+14,by+bh-18,bw-28,6);x.fillStyle=HUD_COL.ice;x.fillRect(bx+14,by+bh-18,(bw-28)*TUTOR.prog,6);}
    x.fillStyle=HUD_COL.mute;x.font='11px B612,"Arial Narrow",sans-serif';x.textAlign='right';x.fillText(st.manual?'N next · B back · Shift+Q quits the tutor':'B back · N skips · Shift+Q quits the tutor',bx+bw-12,by+bh-8);
    if(TUTOR.passed>0||TUTOR.lessonDone){const pm=TUTOR.passMsg||'';x.textAlign='center';x.font=`bold ${pm.length>24?17:22}px B612,"Arial Narrow",sans-serif`;x.fillStyle=pm&&!pm.startsWith('✓')?HUD_COL.amber:HUD_COL.ok;
      x.fillText(TUTOR.lessonDone?'Lesson complete – N for the next one':(pm||'✓ Good'),mx,my);}   // (2.34.0) a step may say how it went (the rings, the quick stop)
  }
  /* ---- (2.13.3) at the start, for 12 s after the welcome card: where the keys are explained ---- */
  {const wel=typeof document!=='undefined'&&document.getElementById('welcome'),open=wel&&wel.style.display!=='none',now=performance.now()/1000;
   if(!open&&HUD.keysT0===undefined)HUD.keysT0=now;if(UI.showKeys)HUD.keysSeen=true;
   const kt=HUD.keysT0===undefined?-1:now-HUD.keysT0;
   if(kt>=0&&kt<12&&!HUD.keysSeen&&!REPLAY.on){const t='all keys and shortcuts',a=Math.min(1,kt/0.4)*Math.min(1,(12-kt)/1.2),pl=0.55+0.45*Math.abs(Math.sin(kt*3));
    x.save();x.globalAlpha=a;x.font='bold 14px B612,"Arial Narrow",sans-serif';const tw=x.measureText(t).width,w=tw+112,bx=W/2-w/2,by=hudSlotT(30);
    x.fillStyle='rgba(8,14,22,0.86)';hudRR(x,bx+1,by+1,w-2,28,8);x.fill();x.strokeStyle=`rgba(255,176,32,${pl})`;x.lineWidth=2;x.stroke();
    x.textBaseline='middle';x.textAlign='center';for(const [kx,kw,kl] of [[bx+8,22,'?'],[bx+52,26,'F1']]){x.fillStyle=HUD_COL.amber;hudRR(x,kx,by+6,kw,18,4);x.fill();x.fillStyle='#0a1018';x.fillText(kl,kx+kw/2,by+15.5);}
    x.fillStyle=HUD_COL.mute;x.font='12px B612,"Arial Narrow",sans-serif';x.fillText('or',bx+41,by+15.5);x.font='bold 14px B612,"Arial Narrow",sans-serif';x.fillStyle=HUD_COL.ink;x.textAlign='left';x.fillText(t,bx+90,by+15.5);x.restore();}}
  /* ---- incident banner ---- */
  if(S.incident&&S.incident.t!==HUD.incT){HUD.incT=S.incident.t;HUD.incText=S.incident.text;HUD.incId=S.incident.id;HUD.incShow=S.t;}
  if(HUD.incText&&S.t-HUD.incShow<10){x.textAlign='center';x.font='14px B612,"Arial Narrow",sans-serif';const lines=wrapText(x,HUD.incText,Math.min(W-80,760));
    const bh=lines.length*18+16,by0=hudSlotT(bh);x.fillStyle=HUD.incId==='crash'?'rgba(255,59,31,0.85)':'rgba(255,179,0,0.85)';hudRR(x,W/2-Math.min(W-80,760)/2-10,by0,Math.min(W-80,760)+20,bh,8);x.fill();x.fillStyle='#0a1018';
    lines.forEach((l,i)=>x.fillText(l,W/2,by0+16+i*18));}
  replayDraw(x,W,Hh);coachDraw(x,W,Hh);hcDraw(x,W,Hh);   // (2.30.0) the hover cues (92_coach.js)
  /* (2.13.3) the middle: paused, crash and debrief one under the other around the centre (the debrief lay on the crash box) */
  const dbf=UI.debrief&&S.t>=UI.debrief.t&&S.t-UI.debrief.t<14&&!TUTOR.on?UI.debrief:null,   // (2.31.1) after a restart S.t starts again from 0: the old one's difference stayed negative and it stayed up
       psd=UI.paused&&!REPLAY.on&&!UI.menu;
  let ym;{const hs=[psd?44:0,S.crash?54:0,dbf?dbf.rows.length*20+46:0].filter(Boolean),tot=hs.reduce((a,b)=>a+b,0)+Math.max(0,hs.length-1)*10;ym=Math.max(HUD.slotT,Hh/2-30-tot/2);}
  if(psd){x.textAlign='center';x.font='bold 24px B612,"Arial Narrow",sans-serif';x.fillStyle=HUD_COL.amber;x.fillText('PAUSED',W/2,ym+22);x.font='13px B612,"Arial Narrow",sans-serif';x.fillStyle=HUD_COL.mute;x.fillText('Space or click into the view',W/2,ym+42);ym+=54;}   // (the key is Space; P is the predictor)
  if(S.crash){x.textAlign='center';x.fillStyle='rgba(255,75,62,0.92)';hudRR(x,W/2-190,ym,380,54,10);x.fill();x.fillStyle='#0a1018';x.font='bold 20px B612,"Arial Narrow",sans-serif';x.fillText(S.crash,W/2,ym+20);x.font='13px B612,"Arial Narrow",sans-serif';x.fillText('R = restart at the same place · L = replay of the last 20 s',W/2,ym+42);ym+=64;}
  if(dbf){const d=dbf,bw=300,bh=d.rows.length*20+46,bx=W/2-bw/2,by=ym;
    x.fillStyle='rgba(8,14,22,0.9)';hudRR(x,bx,by,bw,bh,10);x.fill();x.strokeStyle='rgba(63,208,232,0.7)';x.lineWidth=1;x.stroke();
    x.textAlign='left';x.fillStyle=HUD_COL.ice;x.font='bold 14px B612,"Arial Narrow",sans-serif';x.fillText(d.title,bx+14,by+18);x.font='13px B612,"Arial Narrow",sans-serif';
    d.rows.forEach(([k,v],i)=>{x.fillStyle=HUD_COL.mute;x.textAlign='left';x.fillText(k,bx+14,by+42+i*20);x.fillStyle=HUD_COL.ink;x.textAlign='right';x.fillText(v,bx+bw-14,by+42+i*20);});}
  if(!dark)guideDraw(x);aimDraw(x);tutorGateDraw(x,W,Hh);phantomDraw(x,W,Hh);   // click to fly (92_coach.js): the far target, the cursor; (2.34.0) the circuit's next ring (93_tutor.js)
  /* ---- the hints' line (2.13.3: stacked from the panel upwards, lowest first: sound, head tracking, the mouse,
     looking around / the demonstration, the approach view, the coach's legend; they used to sit at fixed heights
     and lie on one another) ---- */
  if(typeof SND!=='undefined'&&!SND.on&&cfg.sound&&!(document.getElementById('welcome')&&document.getElementById('welcome').style.display!=='none')){const y=hudSlotB(14);x.textAlign='center';x.font='12px B612,"Arial Narrow",sans-serif';x.fillStyle=HUD_COL.mute;x.fillText('Click into the view to enable sound',W/2,y+11);}
  if(cockpit&&HT.on&&!HT.ok&&HT.cal&&!REPLAY.on){const y=hudSlotB(14);x.font='12px B612,"Arial Narrow",sans-serif';x.textAlign='center';x.fillStyle=HUD_COL.amber;x.fillText('head tracking: no face in the picture',W/2,y+11);}   // (2.13)
  if(cfg.mouse&&!REPLAY.on&&!DEV.mouse.armed&&DEV.mouse.on&&!UI.paused){const y=hudSlotB(16);x.textAlign='center';x.font='13px B612,"Arial Narrow",sans-serif';x.fillStyle=HUD_COL.amber;x.fillText('Click into the view to capture the mouse as the stick – Esc releases it',W/2,y+12);}
  /* (2.13.3) the first capture of the mouse: the pointer acceleration. With it a quick move out and a slow one back
     do not meet, and the stick creeps; where Chrome passes the raw movement (Windows, macOS, ChromeOS) it says so */
  if(cfg.mouse&&DEV.mouse.firstArm!==undefined&&!REPLAY.on){const mt=performance.now()/1000-DEV.mouse.firstArm,T=DEV.mouse.raw?6:14;
   if(mt>=0&&mt<T){const a=Math.min(1,mt/0.4)*Math.min(1,(T-mt)/1.2),l1=DEV.mouse.raw?'Mouse stick: raw movement, the pointer acceleration is bypassed':'Mouse stick: switch the pointer acceleration off for a steady stick',l2=DEV.mouse.raw?'':mouseAccelPath();
    x.save();x.globalAlpha=a;x.font='bold 13px B612,"Arial Narrow",sans-serif';const w1=x.measureText(l1).width;x.font='12px B612,"Arial Narrow",sans-serif';const w=Math.max(w1,l2?x.measureText(l2).width:0)+28,h=l2?40:24,y=hudSlotB(h);
    x.fillStyle='rgba(8,14,22,0.86)';hudRR(x,W/2-w/2+0.5,y+0.5,w-1,h-1,8);x.fill();x.strokeStyle=DEV.mouse.raw?HUD_COL.ok:HUD_COL.amber;x.lineWidth=1;x.stroke();
    x.textAlign='center';x.font='bold 13px B612,"Arial Narrow",sans-serif';x.fillStyle=DEV.mouse.raw?HUD_COL.ok:HUD_COL.amber;x.fillText(l1,W/2,y+16);if(l2){x.font='12px B612,"Arial Narrow",sans-serif';x.fillStyle=HUD_COL.ink;x.fillText(l2,W/2,y+33);}x.restore();}}
  if(DEV.look.on){const y=hudSlotB(16);x.textAlign='center';x.font='12px B612,"Arial Narrow",sans-serif';x.fillStyle=HUD_COL.mute;x.fillText('Looking around – release returns the view forward, the stick stays where it was',W/2,y+12);}
  /* (2.22.1) the trim said where the stick is not the mouse's (that one has its cross, above): a spring stick held through it
     counts again once back at the centre (80_input.js trimKey), until then this line asks for it */
  {const tt=performance.now()/1000-(HUD.trimT||-9),hd=typeof PAD!=='undefined'&&(PAD.trimHold&&PAD.trimHeld||PAD.trimHoldP)&&PAD.pads.some(p=>p&&p.connected);
   if(!REPLAY.on&&(hd||(tt>=0&&tt<1.2&&!(cfg.mouse&&DEV.mouse.armed)))){const y=hudSlotB(16);x.save();x.globalAlpha=hd?1:Math.min(1,(1.2-tt)/0.4);x.textAlign='center';x.font='bold 13px B612,"Arial Narrow",sans-serif';x.fillStyle=HUD_COL.ok;
    x.fillText(HUD.trimPed?(hd?'Pedals trimmed \u2013 let the triggers go':'Pedals trimmed'):hd?'Trimmed \u2013 let the stick come back, it flies on from there':'Trimmed',W/2,y+12);x.restore();}}
  if(UI.apDemo&&!REPLAY.on){const y=hudSlotB(18);x.textAlign='center';x.font='bold 15px B612,"Arial Narrow",sans-serif';x.fillStyle=HUD_COL.ice;x.fillText('AUTOPILOT FLYING – V hands the controls back',W/2,y+14);}
  if(cockpit&&APR.hint&&APR.hintT<8&&!REPLAY.on){   // (2.12.4) the approach view's hint, above the panel
    const a=Math.min(1,APR.hintT/0.3)*Math.min(1,(8-APR.hintT)/1),t=APR.hint==='apr'?(cfg.aprChin?'Approach view: look down through the chin windows':'Approach view: the gaze lower, towards the landing spot'):'Back to the normal view for the take-off';
    x.save();x.globalAlpha=a;x.font='bold 13px B612,"Arial Narrow",sans-serif';const tw=x.measureText(t).width+44,bx=W/2-tw/2,by=hudSlotB(24);
    x.fillStyle='rgba(8,14,22,0.86)';hudRR(x,bx+0.5,by+0.5,tw-1,23,7);x.fill();x.strokeStyle=HUD_COL.amber;x.lineWidth=1;x.stroke();
    x.fillStyle=HUD_COL.amber;hudRR(x,bx+6,by+4,18,16,4);x.fill();x.fillStyle='#0a1018';x.textAlign='center';x.textBaseline='middle';x.fillText('4',bx+15,by+12.5);
    x.fillStyle=HUD_COL.ink;x.textAlign='left';x.fillText(t,bx+32,by+12.5);x.restore();}
  coachLegend(x,W);hcLegend(x,W);   // (92_coach.js) the top of the hints' stack
  // mouse stick: a small cross shows the virtual stick around the centre of the view
  if(cfg.mouse&&!REPLAY.on){
    if(DEV.mouse.armed){const cx0=W/2,cy0=Hh/2-40;const sx=cx0+DEV.mouse.vx*110,sy=cy0+DEV.mouse.vy*110;
      x.strokeStyle='rgba(200,212,222,0.25)';x.lineWidth=1;x.strokeRect(cx0-110,cy0-110,220,220);
      if(SAS.mode==='att'&&SAS.rc){x.fillStyle='rgba(200,212,222,0.7)';x.beginPath();x.arc(cx0,cy0,2.2,0,7);x.fill();x.font='11px B612,"Arial Narrow",sans-serif';x.textAlign='right';x.fillStyle='rgba(200,212,222,0.45)';x.fillText('rate command · centre holds',cx0+106,cy0+104);}
      else if(SAS.mode==='att'&&SAS.fwd){x.font='11px B612,"Arial Narrow",sans-serif';x.textAlign='right';x.fillStyle='rgba(200,212,222,0.45)';x.fillText(cfg.mouseButtons==='pedals'?'centre = trim attitude · T trims':'centre = trim attitude · click trims',cx0+106,cy0+104);}   // (2.16.8)
      {const tt=performance.now()/1000-(HUD.trimT||-9);if(tt>=0&&tt<1.2){x.save();x.globalAlpha=Math.min(1,(1.2-tt)/0.4);x.font='bold 13px B612,"Arial Narrow",sans-serif';x.textAlign='center';x.fillStyle=HUD_COL.ok;x.fillText('TRIM',cx0,cy0-116);x.restore();}}   // (2.16.8) T or a left click   // (2.13.1) the dead centre of the rate command
      x.strokeStyle='rgba(255,179,0,0.85)';x.lineWidth=1.5;x.beginPath();x.arc(sx,sy,7,0,7);x.moveTo(sx-12,sy);x.lineTo(sx-4,sy);x.moveTo(sx+4,sy);x.lineTo(sx+12,sy);x.moveTo(sx,sy-12);x.lineTo(sx,sy-4);x.moveTo(sx,sy+4);x.lineTo(sx,sy+12);x.stroke();}
  }
  keysOverlay(x,W,Hh);   // (2.17.1) last: nothing is drawn over the key list
}/* (2.17.1) the ? overlay: two columns that wrap, the box as wide as the view allows */
function keysOverlay(x,W,Hh){if(!UI.showKeys)return;
    const K=KEYLIST,bw=Math.min(W-40,760),kc=150,tw=bw-kc-34;x.font='13px B612,"Arial Narrow",sans-serif';
    const rows=K.map(([k,v])=>[k,wrapText(x,v,tw)]),lh=17,bh=rows.reduce((a,r)=>a+r[1].length*lh+4,0)+50,bx=W/2-bw/2,by=Math.max(10,Hh/2-bh/2-20);
    x.fillStyle='rgba(8,14,22,0.95)';hudRR(x,bx,by,bw,bh,12);x.fill();x.strokeStyle='rgba(63,208,232,0.45)';x.lineWidth=1;x.stroke();
    x.font='bold 14px B612,"Arial Narrow",sans-serif';x.textAlign='left';x.fillStyle=HUD_COL.ink;x.fillText('All keys',bx+16,by+22);x.font='12px B612,"Arial Narrow",sans-serif';x.fillStyle=HUD_COL.mute;x.textAlign='right';x.fillText('? or F1 closes it; the menu lists them too',bx+bw-16,by+22);
    let y=by+44;x.font='13px B612,"Arial Narrow",sans-serif';for(const [k,ls] of rows){x.textAlign='right';x.fillStyle=HUD_COL.ice;x.fillText(k,bx+kc,y);x.textAlign='left';x.fillStyle=HUD_COL.ink;ls.forEach((l,n)=>x.fillText(l,bx+kc+16,y+n*lh));y+=ls.length*lh+4;}}

/* (2.13.3) The boards never lie on one another: at the top centre they stack downwards from under the
   heading tape (tutor, the keys' hint at the start, incident, coach, click to fly), on the hints' line
   upwards from the panel (hudDraw's order), in the middle around the centre (paused, crash, debrief).
   Each returns the top of the room it takes. */
function hudSlotT(h){const y=HUD.slotT;HUD.slotT+=h+8;return y;}
function hudSlotB(h){HUD.slotB-=h;const y=HUD.slotB;HUD.slotB-=6;return y;}
/* where the pointer acceleration is switched off, for this system */
function mouseAccelPath(){const p=String((typeof navigator!=='undefined'&&((navigator.userAgentData&&navigator.userAgentData.platform)||navigator.platform||navigator.userAgent))||'');
  if(/Win/i.test(p))return 'Windows: Settings › Mouse › Additional mouse settings › Pointer Options › Enhance pointer precision off';
  if(/Mac/i.test(p))return 'macOS: System Settings › Mouse › Advanced › Pointer acceleration off';
  if(/CrOS|Chrome OS/i.test(p))return 'ChromeOS: Settings › Device › Mouse › Enable mouse acceleration off';
  if(/Linux|X11/i.test(p))return 'GNOME: Settings › Mouse & Touchpad › Mouse Acceleration off · KDE: Mouse › Pointer acceleration: None';
  return 'in the system\'s mouse settings: pointer acceleration off';}
function wrapText(x,text,maxW){const words=text.split(' ');const lines=[];let cur='';for(const w of words){const t=cur?cur+' '+w:w;if(x.measureText(t).width>maxW){lines.push(cur);cur=w;}else cur=t;}if(cur)lines.push(cur);return lines;}
