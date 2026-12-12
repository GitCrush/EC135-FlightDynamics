/* ═══════════════ THE COCKPIT: THE EC135 P2+ INSTRUMENT PANEL (2.6.1) ═══════════════
   The cockpit view has no 3D frame any more (the posts are gone, cfg.panel3d brings the old 3D
   cockpit back); the cockpit is the instrument panel, flat across the bottom of the view, as the pilot
   in the right seat sees it under the glareshield:
   - straight ahead the pilot's flight instruments, the classic T: airspeed, attitude, altitude above,
     radar altitude, HSI and vertical speed below, in black housings with screws, glass and bezel;
   - left of them the CPDS of the centre console: the warning unit (its captions include the trainer's
     limit lamps: VRS, STALL, FEN, GE, Mdd) and the VEMD with FLI, rotor speed and the engine figures;
   - further left the trainer's control-position display, right of the flight instruments the
     navigation display (the predictor's scope and height profile) and the rotor-state display, each a
     screen in a bezel with soft keys.
   (2.28.0) 'The panel as in the EC135' (cfg.realPanel, Realistic): no trainer screens and no trainer lamps. As the type's baseline
   has it: the CPDS in the middle, the CAD (cautions and the fuel quantity) beside the VEMD (the FLI, torque, N1 and TOT of each
   engine), the warning unit's red captions, the 3" flight instruments ahead of the pilot, and on the pilot-side extension the 2"
   triple tachometer (rotor and both power turbines) and the 2" clock; the copilot's side a blanking plate.
   Laid out on nominal pixels (1330 wide, 236 high) and scaled down to narrower windows. The panel
   surface, the glareshield, the housings, screws, placards and the dial faces are drawn once into a
   cached canvas whenever the size changes; needles, the attitude ball, the compass card, the captions
   and the screens every frame. While the pilot looks around (C) the panel is not drawn. */
const PANEL={cache:null,key:'',lay:null,card:null,cardKey:''};
const PNL_W=1330,PNL_H=236;
/* where everything sits, in nominal pixels (screen = nominal × s) */
function panelLayout(W,Hh,up,p3){
  const s=p3?1:Math.min(1,W/PNL_W),Wn=W/s,Hn=Hh/s,t=Hn-PNL_H-(up||0)/s,rot=cfg.rotorDisc!==false;   // up (2.12): lifted this many screen pixels off the bottom (the approach view)
  /* (2.18.1) p3: the 3D cockpit's panel, 1 mm a pixel: the flight instruments ahead of the pilot in the right seat, the CPDS left of
     them in the middle, then the control positions and the navigation display towards the copilot; (2.19.0) the rotor state right
     of the flight instruments, all of it inside a 90° view */
  const real=!!cfg.realPanel;
  const parts=real?[['nav',330],['g',18],['ctl',224],['g',18],['cpds',176],['g',22],['six',312],['g',18],['tach',112]]:p3?[['nav',330],['g',18],['ctl',224],['g',18],['cpds',176],['g',22],['six',312]].concat(rot?[['g',18],['rot',176]]:[]):[['ctl',224],['g',18],['cpds',176],['g',22],['six',312],['g',22],['nav',330]].concat(rot?[['g',18],['rot',176]]:[]);
  const tot=parts.reduce((a,p)=>a+p[1],0);let x=p3?P3_SIX-156-788:Wn/2-tot/2;const L={s,Wn,Hn,t,W,Hh,p3:!!p3,real};
  for(const [k,w] of parts){if(k!=='g')L[k]={x,w};x+=w;}
  L.ctl.y=t+40;L.ctl.h=140;L.ctl.cx=L.ctl.x+54;L.ctl.cy=L.ctl.y+62;
  L.cpds.wu={x:L.cpds.x,y:t+22,w:176,h:46};L.cpds.vemd={x:L.cpds.x,y:t+74,w:176,h:150};
  L.six.cols=[L.six.x+52,L.six.x+156,L.six.x+260];L.six.rows=[t+72,t+174];L.six.D=96;
  L.nav.y=t+18;L.nav.h=208;L.nav.plan={cx:L.nav.x+12+80,cy:t+112,R:72};L.nav.prof=[L.nav.x+182,t+32,136,160];
  if(rot&&L.rot){L.rot.y=t+18;L.rot.h=208;L.rot.cx=L.rot.x+88;L.rot.cy=t+112;}
  if(L.tach){L.tach.cx=L.tach.x+L.tach.w/2;L.tach.D=66;L.tach.rows=L.six.rows;}
  return L;}
/* the screen rectangle of a nominal one */
function panelScr(L,x,y,w,h){return [x*L.s,y*L.s,w*L.s,h*L.s];}
/* (2.18.0, trial) the 3D panel's upper edge on the screen: the HUD's hints, boxes and lines stay above it as above the flat panel */
function panel3dTop(Hh){if(cfg.view!=='cockpit'||!cfg.panel3d||DEV.look.on||!R3.cam||!R3.cam.f||!S.q)return Hh;const R=qmat(S.q);let t=Hh;
  for(const y of [-0.60,-0.30,0,0.42,0.60])for(const [bx,bz] of [[2.085,-0.135],[2.055,-0.105]]){const p=project(vadd(S.pos,mrot(R,[bx,y,bz])));if(p&&p[0]>-50&&p[0]<R3.w+50)t=Math.min(t,p[1]);}   // the glareshield's outline
  return t<Hh-24?Math.max(t-2,Hh*0.25):Hh;}
function panelVisible(){if(cfg.view!=='cockpit'||cfg.panel3d)return 0;const lk=DEV.look;if(lk.on)return 0;
  if(HT.on&&HT.ok&&!LOOK_GLANCE.on)return 1-sm(0.35,0.7,Math.abs(lk.yaw||0)+Math.max(0,lk.pitch||0)*0.8);   // (2.13) with the head tracked the panel stays for small turns and when looking down (it is down there), and goes when the head turns away
  return 1-sm(0.02,0.15,Math.abs(lk.yaw||0)+Math.abs(lk.pitch||0));}
/* ---- small drawing helpers (nominal coordinates) ---- */
function pnlRR(x,X,Y,w,h,r){x.beginPath();x.moveTo(X+r,Y);x.lineTo(X+w-r,Y);x.quadraticCurveTo(X+w,Y,X+w,Y+r);x.lineTo(X+w,Y+h-r);x.quadraticCurveTo(X+w,Y+h,X+w-r,Y+h);x.lineTo(X+r,Y+h);x.quadraticCurveTo(X,Y+h,X,Y+h-r);x.lineTo(X,Y+r);x.quadraticCurveTo(X,Y,X+r,Y);x.closePath();}
function pnlScrew(x,X,Y,r){const g=x.createRadialGradient(X-r*0.3,Y-r*0.3,0,X,Y,r);g.addColorStop(0,'#8d9096');g.addColorStop(1,'#3a3c41');x.fillStyle=g;x.beginPath();x.arc(X,Y,r,0,7);x.fill();
  x.strokeStyle='rgba(0,0,0,0.6)';x.lineWidth=0.8;x.beginPath();x.moveTo(X-r*0.7,Y+r*0.2);x.lineTo(X+r*0.7,Y-r*0.2);x.stroke();}
function pnlLabel(x,text,X,Y,size,col,align){x.font=`bold ${size||8}px Arial,sans-serif`;x.fillStyle=col||'#b9bcc2';x.textAlign=align||'center';x.textBaseline='middle';x.fillText(text,X,Y);}
/* an instrument housing: a black square with rounded corners and four screws, a bezel ring, the face */
function pnlHousing(x,cx,cy,D){const h=D/2;pnlRR(x,cx-h,cy-h,D,D,7);const g=x.createLinearGradient(0,cy-h,0,cy+h);g.addColorStop(0,'#1d1f23');g.addColorStop(1,'#0e0f11');x.fillStyle=g;x.fill();
  x.strokeStyle='rgba(255,255,255,0.08)';x.lineWidth=1;x.stroke();
  for(const [sx,sy] of [[-1,-1],[1,-1],[-1,1],[1,1]])pnlScrew(x,cx+sx*(h-7),cy+sy*(h-7),2.6);
  const r=h-6,bg=x.createLinearGradient(cx-r,cy-r,cx+r,cy+r);bg.addColorStop(0,'#5a5d63');bg.addColorStop(0.5,'#202226');bg.addColorStop(1,'#4a4d52');x.fillStyle=bg;x.beginPath();x.arc(cx,cy,r,0,7);x.fill();
  x.fillStyle='#0a0b0d';x.beginPath();x.arc(cx,cy,r-3.5,0,7);x.fill();}
function pnlTicks(x,cx,cy,r0,r1,a,w,col){x.strokeStyle=col||'#e9e9e6';x.lineWidth=w||1.2;x.beginPath();x.moveTo(cx+r0*Math.cos(a),cy+r0*Math.sin(a));x.lineTo(cx+r1*Math.cos(a),cy+r1*Math.sin(a));x.stroke();}
function pnlNeedle(x,cx,cy,a,L,w,col,tail){x.save();x.translate(cx,cy);x.rotate(a);x.fillStyle=col||'#f2f2ee';x.beginPath();x.moveTo(-(tail||8),-w*0.6);x.lineTo(L-6,-w/2);x.lineTo(L,0);x.lineTo(L-6,w/2);x.lineTo(-(tail||8),w*0.6);x.closePath();x.fill();x.restore();
  x.fillStyle='#2b2d31';x.beginPath();x.arc(cx,cy,3.2,0,7);x.fill();x.fillStyle='#777b82';x.beginPath();x.arc(cx,cy,1.4,0,7);x.fill();}
function pnlGlass(x,cx,cy,r){const g=x.createLinearGradient(cx-r,cy-r,cx+r*0.2,cy+r*0.2);g.addColorStop(0,'rgba(255,255,255,0.10)');g.addColorStop(0.5,'rgba(255,255,255,0.02)');g.addColorStop(1,'rgba(255,255,255,0)');
  x.fillStyle=g;x.beginPath();x.arc(cx,cy,r,0,7);x.fill();}
/* scales: angle of a value on each dial (canvas angles, 0 = 3 o'clock, clockwise) */
const PNL_ASI=v=>-Math.PI/2+clamp(v,0,170)/170*Math.PI*1.75;                  // 0 at 12 o'clock, 170 kt after 315°
const PNL_VSI=v=>Math.PI+clamp(v,-2000,2000)/2000*Math.PI*0.9;                 // 0 at 9 o'clock, climb up
const PNL_TACH=v=>Math.PI*0.75+clamp(v,0,120)/120*Math.PI*1.5;                // (2.28.0) the triple tachometer: 0 at 7:30, 120 % at 4:30
const PNL_RA=h=>{const f=h<=500?h/500*0.62:0.62+Math.min(1,(h-500)/2000)*0.3;return -Math.PI/2+f*Math.PI*2;};   // 0-500 ft over 223°, to 2500 over 108° more
/* (2.29.0) the groups' static parts as functions of their own, shared by the flat panel and the 3D cockpit's T-shaped panel */
// a plate behind a group, with seams and screws
function pnlPlate(x,X,Y,w,hh,label){pnlRR(x,X-8,Y-8,w+16,hh+16,5);x.fillStyle='rgba(255,255,255,0.03)';x.fill();x.strokeStyle='rgba(0,0,0,0.45)';x.lineWidth=1.2;x.stroke();
  pnlRR(x,X-7,Y-7,w+14,hh+14,4);x.strokeStyle='rgba(255,255,255,0.05)';x.lineWidth=0.8;x.stroke();for(const [sx,sy] of [[X-3,Y-3],[X+w+3,Y-3],[X-3,Y+hh+3],[X+w+3,Y+hh+3]])pnlScrew(x,sx,sy,2.2);
  if(label)pnlLabel(x,label,X+w/2,Y-3,7.5,'#9a9ea6');}
// a screen in a bezel: dark frame, the glass, soft keys under it, a placard
function pnlScreen(x,X,Y,w,hh,label,keys){pnlPlate(x,X,Y,w,hh,null);pnlRR(x,X,Y,w,hh,6);const bz=x.createLinearGradient(0,Y,0,Y+hh);bz.addColorStop(0,'#1c1e22');bz.addColorStop(1,'#0f1012');x.fillStyle=bz;x.fill();x.strokeStyle='rgba(255,255,255,0.10)';x.lineWidth=1;x.stroke();
  x.fillStyle='#030405';pnlRR(x,X+6,Y+6,w-12,hh-(keys?24:12),3);x.fill();
  if(keys){const n=keys.length,kw=(w-20)/n;keys.forEach((kk,i)=>{const kx=X+10+i*kw;pnlRR(x,kx+2,Y+hh-15,kw-4,10,2);x.fillStyle='#3a3d43';x.fill();pnlLabel(x,kk,kx+kw/2,Y+hh-10,6.5,'#c8ccd2');});}
  if(label)pnlLabel(x,label,X+w/2,Y-12,7.5,'#9a9ea6');}
/* the static panel: surface, glareshield, housings, bezels, faces, placards; cached per size */
function panelStatic(L,k){
  const key=[L.W,L.Hh,k,L.s,cfg.rotorDisc!==false,!!L.p3,!!L.real].join('|');if(PANEL.key===key&&PANEL.cache)return PANEL.cache;
  const cv=PANEL.cache||document.createElement('canvas'),top=L.t-14,h=PNL_H+16;cv.width=Math.ceil(L.W*k);cv.height=Math.ceil(h*L.s*k);
  const x=cv.getContext('2d');x.setTransform(k*L.s,0,0,k*L.s,0,-top*k*L.s);x.clearRect(0,top,L.Wn,h);
  const t=L.t,Wn=L.Wn;
  // the panel surface under the glareshield: dark grey, light from above, a fine grain
  const edge=()=>{x.beginPath();if(L.p3){x.moveTo(-2,top);x.lineTo(Wn+2,top);}else{x.moveTo(-2,t+8);x.quadraticCurveTo(Wn/2,t-8,Wn+2,t+8);}};   // (2.18.1) the 3D panel: all of it, the glareshield is its own
  const bot=t+PNL_H+2;edge();x.lineTo(Wn+2,bot);x.lineTo(-2,bot);x.closePath();
  const g=x.createLinearGradient(0,t,0,bot);g.addColorStop(0,'#3a3c41');g.addColorStop(0.12,'#2f3135');g.addColorStop(1,'#222327');x.fillStyle=g;x.fill();
  {x.save();edge();x.lineTo(Wn+2,bot);x.lineTo(-2,bot);x.closePath();x.clip();let sd=7;const rnd=()=>{sd=(sd*16807)%2147483647;return sd/2147483647;};
   for(let i=0;i<Wn*PNL_H/90;i++){const px=rnd()*Wn,py=t+rnd()*PNL_H,a=rnd();x.fillStyle=a<0.5?`rgba(255,255,255,${(a*0.05).toFixed(3)})`:`rgba(0,0,0,${((a-0.5)*0.12).toFixed(3)})`;x.fillRect(px,py,1.2,1.2);}x.restore();}
  // the glareshield: a padded coaming with a rounded lip, its stitching, and its shade on the panel
  if(L.p3){const sh=x.createLinearGradient(0,top,0,top+34);sh.addColorStop(0,'rgba(0,0,0,0.62)');sh.addColorStop(1,'rgba(0,0,0,0)');x.fillStyle=sh;x.fillRect(0,top,Wn,34);}   // the glareshield's shade
  else{const lip=x.createLinearGradient(0,t-9,0,t+16);lip.addColorStop(0,'#505358');lip.addColorStop(0.18,'#2a2c30');lip.addColorStop(0.6,'#16171a');lip.addColorStop(1,'rgba(22,23,26,0)');
   x.save();edge();x.lineTo(Wn+2,t+26);x.lineTo(-2,t+26);x.closePath();x.clip();x.fillStyle=lip;x.fillRect(0,t-10,Wn,36);
   x.strokeStyle='rgba(255,255,255,0.07)';x.setLineDash([3,3]);x.lineWidth=0.8;x.beginPath();x.moveTo(-2,t+14);x.quadraticCurveTo(Wn/2,-2+t,Wn+2,t+14);x.stroke();x.setLineDash([]);x.restore();
   edge();x.strokeStyle='rgba(255,255,255,0.22)';x.lineWidth=1.4;x.stroke();}
  // plates behind the groups, with seams and screws
  const plate=(X,Y,w,hh,label)=>pnlPlate(x,X,Y,w,hh,label),screen=(X,Y,w,hh,label,keys)=>pnlScreen(x,X,Y,w,hh,label,keys);
  if(L.real){screen(L.ctl.x,L.ctl.y,L.ctl.w,L.ctl.h,null,null);pnlLabel(x,'CAD',L.ctl.x+L.ctl.w-14,L.ctl.y+L.ctl.h-4,6.5,'#6f747c');}
  else screen(L.ctl.x,L.ctl.y,L.ctl.w,L.ctl.h,'CONTROLS · TRAINER',['STICK','COLL','PED','SKID']);
  pnlCpdsStatic(x,L);
  // the flight instruments
  pnlSixFaces(x,L.six);
  if(L.real){plate(L.nav.x+40,L.nav.y+20,L.nav.w-80,L.nav.h-40,null);   // the copilot's side: a blanking plate
    /* the pilot-side extension: the triple tachometer (rotor and both power turbines, 0-120 %) and the clock, 2" each */
    pnlTachFaces(x,L.tach);}
  else{screen(L.nav.x,L.nav.y,L.nav.w,L.nav.h,'NAVIGATION · PREDICTED PATH',['MAP','PROF','RNG+','RNG–','PRED']);
    if(L.rot)screen(L.rot.x,L.rot.y,L.rot.w,L.rot.h,'ROTOR STATE',['AoA','STALL','μ λ']);}
  PANEL.cache=cv;PANEL.key=key;return cv;}
/* the CPDS's static part: its plate, the warning unit's frame, the VEMD's bezel and keys */
function pnlCpdsStatic(x,L){
  pnlPlate(x,L.cpds.x,L.cpds.wu.y,L.cpds.w,L.cpds.vemd.y+L.cpds.vemd.h-L.cpds.wu.y,null);
  {const wu=L.cpds.wu;pnlRR(x,wu.x,wu.y,wu.w,wu.h,3);x.fillStyle='#121315';x.fill();x.strokeStyle='rgba(255,255,255,0.08)';x.stroke();
   const v=L.cpds.vemd;pnlRR(x,v.x,v.y,v.w,v.h,5);x.fillStyle='#16181b';x.fill();x.strokeStyle='rgba(255,255,255,0.09)';x.stroke();x.fillStyle='#030405';pnlRR(x,v.x+7,v.y+7,v.w-14,v.h-26,3);x.fill();
   ['SCROLL','RESET','SELECT','+','–','OFF'].forEach((kk,i)=>{const kw=(v.w-14)/6,kx=v.x+7+i*kw;pnlRR(x,kx+1.5,v.y+v.h-16,kw-3,10,2);x.fillStyle='#3a3d43';x.fill();pnlLabel(x,kk,kx+kw/2,v.y+v.h-11,6,'#c8ccd2');});
   pnlLabel(x,'VEMD',v.x+v.w-18,v.y+v.h-26+9,6.5,'#6f747c');pnlLabel(x,'CPDS',L.cpds.x+L.cpds.w/2,wu.y-12,7.5,'#9a9ea6');}
}
/* the flight instruments' housings and dials (six: cols, rows, D); the master lamps' frames, two knobs */
function pnlSixFaces(x,six){const D=six.D;pnlPlate(x,six.x,six.rows[0]-D/2,six.w,six.rows[1]-six.rows[0]+D,null);
  const faces=[['asi',0,0],['adi',1,0],['alt',2,0],['ra',0,1],['hsi',1,1],['vsi',2,1]];
  for(const [id,c,r] of faces){const cx=six.cols[c],cy=six.rows[r];pnlHousing(x,cx,cy,D);const R=D/2-10;
    if(id==='asi'){x.lineWidth=5;for(const [a,b,col] of [[20,140,'#2fae4a'],[140,155,'#e3c22c']]){x.strokeStyle=col;x.beginPath();x.arc(cx,cy,R-3,PNL_ASI(a),PNL_ASI(b));x.stroke();}
      pnlTicks(x,cx,cy,R-9,R+1,PNL_ASI(155),2.5,'#e3342a');
      for(let v=0;v<=160;v+=10)pnlTicks(x,cx,cy,v%20?R-6:R-9,R,PNL_ASI(v),v%20?1:1.6);
      for(const v of [40,80,120,160]){const a=PNL_ASI(v);pnlLabel(x,String(v),cx+(R-16)*Math.cos(a),cy+(R-16)*Math.sin(a),9,'#ecece8');}
      pnlLabel(x,'KNOTS',cx,cy+16,6,'#9ea2a8');}
    if(id==='alt'){for(let i=0;i<50;i++){const a=-Math.PI/2+i/50*Math.PI*2;pnlTicks(x,cx,cy,i%5?R-5:R-9,R,a,i%5?0.9:1.6);}
      for(let i=0;i<10;i++){const a=-Math.PI/2+i/10*Math.PI*2;pnlLabel(x,String(i),cx+(R-15)*Math.cos(a),cy+(R-15)*Math.sin(a),9.5,'#ecece8');}
      pnlLabel(x,'ALT',cx,cy-13,6,'#9ea2a8');}
    if(id==='vsi'){for(let v=-2000;v<=2000;v+=250){const a=PNL_VSI(v);pnlTicks(x,cx,cy,v%1000?R-6:R-10,R,a,v%1000?1:1.7);}
      for(const v of [0,1000,2000]){for(const sg of v?[1,-1]:[1]){const a=PNL_VSI(v*sg);pnlLabel(x,String(v/1000),cx+(R-16)*Math.cos(a),cy+(R-16)*Math.sin(a),9.5,'#ecece8');}}
      pnlLabel(x,'UP',cx-10,cy-13,6,'#9ea2a8');pnlLabel(x,'DN',cx-10,cy+13,6,'#9ea2a8');pnlLabel(x,'×1000 FPM',cx+10,cy+21,5.5,'#9ea2a8');}
    if(id==='ra'){for(const v of [0,50,100,150,200,250,300,350,400,450,500,750,1000,1500,2000,2500]){const a=PNL_RA(v);pnlTicks(x,cx,cy,v%100&&v<500?R-5:R-9,R,a,v%100&&v<500?0.9:1.5);}
      for(const v of [0,100,200,300,400,500,1000,2500]){const a=PNL_RA(v);pnlLabel(x,String(v/100),cx+(R-15)*Math.cos(a),cy+(R-15)*Math.sin(a),v>=1000?7.5:9,'#ecece8');}
      pnlLabel(x,'RAD ALT',cx,cy+14,5.5,'#9ea2a8');pnlLabel(x,'×100 FT',cx,cy-13,5.5,'#9ea2a8');}
    if(id==='hsi')pnlLabel(x,'HSI',cx+R-2,cy+R-2,5.5,'#6f747c');
    if(id==='adi')pnlLabel(x,'ATT',cx+R-2,cy+R-2,5.5,'#6f747c');}
  // master warning and caution above the attitude indicator, a clock and two knobs
  {const cx=six.cols[1];for(const [dx,l,col] of [[-20,'WARN','#5a1712'],[20,'CAUT','#5a4612']]){pnlRR(x,cx+dx-17,six.rows[0]-D/2-20,34,13,2);x.fillStyle=col;x.fill();x.strokeStyle='rgba(0,0,0,0.6)';x.stroke();}
   for(const [kx,ky,l] of [[six.cols[2]-D/2+9,six.rows[0]+D/2-9,'BARO'],[six.cols[1]-D/2+9,six.rows[1]+D/2-9,'HDG']]){x.fillStyle='#16171a';x.beginPath();x.arc(kx,ky,7,0,7);x.fill();const kg=x.createRadialGradient(kx-2,ky-2,0,kx,ky,6);kg.addColorStop(0,'#666a70');kg.addColorStop(1,'#26282c');x.fillStyle=kg;x.beginPath();x.arc(kx,ky,5.5,0,7);x.fill();pnlLabel(x,l,kx+15,ky+2,5,'#8a8e95');}}
}
/* the triple tachometer and the clock, 2" each (T: cx, rows, D) */
function pnlTachFaces(x,T){const D=T.D,cx=T.cx;pnlPlate(x,T.x+6,T.rows[0]-D/2,T.w-12,T.rows[1]-T.rows[0]+D,null);
    {const cy=T.rows[0],R=D/2-7;pnlHousing(x,cx,cy,D);x.lineWidth=4;
     for(const [a,b,col] of [[85,97,'#e3c22c'],[97,104,'#2fae4a'],[104,106,'#e3c22c']]){x.strokeStyle=col;x.beginPath();x.arc(cx,cy,R-2,PNL_TACH(a),PNL_TACH(b));x.stroke();}
     pnlTicks(x,cx,cy,R-7,R+1,PNL_TACH(106),2,'#e3342a');pnlTicks(x,cx,cy,R-7,R+1,PNL_TACH(85),2,'#e3342a');
     for(let v=0;v<=120;v+=10)pnlTicks(x,cx,cy,v%20?R-4:R-7,R,PNL_TACH(v),v%20?0.8:1.3);
     for(const v of [0,40,80,120]){const a=PNL_TACH(v);pnlLabel(x,String(v),cx+(R-13)*Math.cos(a),cy+(R-13)*Math.sin(a),7,'#ecece8');}
     pnlLabel(x,'RPM %',cx,cy+17,5,'#9ea2a8');pnlLabel(x,'NR · N2',cx,cy-17,4.6,'#9ea2a8');}
    {const cy=T.rows[1],R=D/2-7;pnlHousing(x,cx,cy,D);for(let i=0;i<60;i++)pnlTicks(x,cx,cy,i%5?R-3:R-6,R,-Math.PI/2+i/60*Math.PI*2,i%5?0.7:1.3);
     for(const h of [12,3,6,9]){const a=-Math.PI/2+h/12*Math.PI*2;pnlLabel(x,String(h),cx+(R-12)*Math.cos(a),cy+(R-12)*Math.sin(a),7.5,'#ecece8');}}}
/* the HSI's compass card, rendered once and turned every frame */
function panelCard(r,k){const key=r+'|'+k;if(PANEL.card&&PANEL.cardKey===key)return PANEL.card;
  const cv=document.createElement('canvas'),n=Math.ceil(2*r*k)+2;cv.width=cv.height=n;const x=cv.getContext('2d');x.setTransform(k,0,0,k,n/2,n/2);
  for(let d=0;d<360;d+=5){const a=d*DEG-Math.PI/2;pnlTicks(x,0,0,d%10?r-4:d%30?r-6:r-8,r,a,d%30?0.8:1.4);}
  for(let d=0;d<360;d+=30){const a=d*DEG;x.save();x.rotate(a);pnlLabel(x,d===0?'N':d===90?'E':d===180?'S':d===270?'W':String(d/10),0,-(r-14),d%90?7:8.5,d%90?'#ecece8':'#ffffff');x.restore();}
  PANEL.card=cv;PANEL.cardKey=key;return cv;}
/* the moving parts of the flight instruments */
function panelSix(x,L,k){
  const six=L.six,D=six.D,R=D/2-10,[phi,th,psi]=S.eul;
  // airspeed
  {const cx=six.cols[0],cy=six.rows[0];pnlNeedle(x,cx,cy,PNL_ASI(Math.max(0,S.ias/KT)),R-4,3.2,'#f2f2ee',7);pnlGlass(x,cx,cy,R+2);}
  // attitude: the ball (sky, ground, pitch ladder) turns with the roll and moves with the pitch, the aircraft and the bank scale are fixed
  {const cx=six.cols[1],cy=six.rows[0],r=R+3,kp=1.7;x.save();x.beginPath();x.arc(cx,cy,r,0,7);x.clip();x.translate(cx,cy);x.rotate(-phi);x.translate(0,th*RAD*kp);
    x.fillStyle='#3f7fc0';x.fillRect(-90,-200,180,200);x.fillStyle='#7d5128';x.fillRect(-90,0,180,200);x.strokeStyle='#fff';x.lineWidth=1.6;x.beginPath();x.moveTo(-90,0);x.lineTo(90,0);x.stroke();
    x.lineWidth=1;x.fillStyle='#fff';for(const d of [-20,-15,-10,-5,5,10,15,20]){const y=-d*kp,l=d%10?7:14;x.beginPath();x.moveTo(-l,y);x.lineTo(l,y);x.stroke();if(!(d%10))pnlLabel(x,String(Math.abs(d)),l+7,y,6,'#fff');}
    x.restore();
    x.strokeStyle='#fff';x.lineWidth=1.2;for(const d of [-60,-45,-30,-20,-10,0,10,20,30,45,60]){const a=-Math.PI/2+d*DEG;pnlTicks(x,cx,cy,r-(d%30?4:7),r,a,d%30?1:1.6,'#fff');}
    {const a=-Math.PI/2-phi;x.fillStyle='#ffffff';x.beginPath();x.moveTo(cx+(r-8)*Math.cos(a),cy+(r-8)*Math.sin(a));x.lineTo(cx+(r-15)*Math.cos(a-0.09),cy+(r-15)*Math.sin(a-0.09));x.lineTo(cx+(r-15)*Math.cos(a+0.09),cy+(r-15)*Math.sin(a+0.09));x.closePath();x.fill();}
    x.strokeStyle='#ffb000';x.lineWidth=3;x.beginPath();x.moveTo(cx-26,cy);x.lineTo(cx-9,cy);x.lineTo(cx-4,cy+5);x.moveTo(cx+26,cy);x.lineTo(cx+9,cy);x.lineTo(cx+4,cy+5);x.stroke();x.fillStyle='#ffb000';x.beginPath();x.arc(cx,cy,2.2,0,7);x.fill();
    x.fillStyle='#ffb000';x.beginPath();x.moveTo(cx,cy-r+2);x.lineTo(cx-4,cy-r+9);x.lineTo(cx+4,cy-r+9);x.closePath();x.fill();
    pnlGlass(x,cx,cy,r);}
  // altitude: the hundreds and the thousands hand
  {const cx=six.cols[2],cy=six.rows[0],a=S.alt/FT,ah=-Math.PI/2+((a%1000+1000)%1000)/1000*Math.PI*2,at=-Math.PI/2+((a%10000+10000)%10000)/10000*Math.PI*2;
    pnlNeedle(x,cx,cy,at,R-16,4.5,'#d8d8d4',5);pnlNeedle(x,cx,cy,ah,R-3,2.8,'#f2f2ee',8);pnlGlass(x,cx,cy,R+2);}
  // radar altitude (off scale above 2500 ft: the needle parks under a flag)
  {const cx=six.cols[0],cy=six.rows[1],h=Math.max(0,S.hAGL/FT);if(h<=2500)pnlNeedle(x,cx,cy,PNL_RA(h),R-4,3,'#f2f2ee',7);else{x.fillStyle='#b02a22';x.fillRect(cx-12,cy-5,24,10);pnlLabel(x,'OFF',cx,cy,6.5,'#fff');}
    pnlGlass(x,cx,cy,R+2);}
  // HSI: the card turns with the heading; the lubber line, the aircraft, the autopilot's heading bug when HDG is on
  {const cx=six.cols[1],cy=six.rows[1],r=R+2,card=panelCard(r,k);x.save();x.translate(cx,cy);x.rotate(-psi);x.drawImage(card,-r-1/k,-r-1/k,card.width/k,card.height/k);
    if(AFCS.hdg){const a=AFCS.tHdg;x.rotate(a);x.fillStyle=AFC_COL.hdg;x.fillRect(-4,-r,8,5);x.rotate(-a);}x.restore();
    x.fillStyle='#ffb000';x.beginPath();x.moveTo(cx,cy-r+1);x.lineTo(cx-4,cy-r-5);x.lineTo(cx+4,cy-r-5);x.closePath();x.fill();
    x.strokeStyle='#ffb000';x.lineWidth=2;x.beginPath();x.moveTo(cx,cy-12);x.lineTo(cx,cy+10);x.moveTo(cx-10,cy-2);x.lineTo(cx+10,cy-2);x.moveTo(cx-5,cy+9);x.lineTo(cx+5,cy+9);x.stroke();
    pnlLabel(x,String(Math.round(((psi*RAD)%360+360)%360)%360).padStart(3,'0'),cx,cy+r-12,7,'#f2f2ee');pnlGlass(x,cx,cy,r);}
  // vertical speed
  {const cx=six.cols[2],cy=six.rows[1];
   if(PRED.vsTr!=null){const a=PNL_VSI(PRED.vsTr/FPM);x.save();x.translate(cx,cy);x.rotate(a);x.fillStyle='#6fd3e0';x.beginPath();x.moveTo(R-7,0);x.lineTo(R+1,-4.5);x.lineTo(R+1,4.5);x.closePath();x.fill();x.restore();}   // (2.13.2) where the needle will be in 6 s, controls held
   pnlNeedle(x,cx,cy,PNL_VSI(S.vs/FPM),R-4,3,'#f2f2ee',7);pnlGlass(x,cx,cy,R+2);}
  // master warning / caution
  {const cx=six.cols[1],y=six.rows[0]-D/2-20,warn=S.eng.e.some(e=>e.fail||!e.on)&&S.rot.Om>5||S.NR<95||S.NR>106,caut=S.eng.fli>10.95||S.fen.stall>0.5||S.rot.vrs>0.5||S.fen.failed;
   for(const [dx,l,on,c] of [[-20,'WARN',warn,'#ff3b1f'],[20,'CAUT',caut,'#ffb300']]){if(on&&Math.sin(S.t*8)>-0.3){pnlRR(x,cx+dx-17,y,34,13,2);x.fillStyle=c;x.fill();}pnlLabel(x,l,cx+dx,y+6.5,7,on?'#120f0c':'#9a7a6a');}}}
/* the CPDS: captions of the warning unit, and the VEMD */
function panelCpds(x,L){
  const st=S.rot,rt=H.rotor,wu=L.cpds.wu,v=L.cpds.vemd;
  if(L.real){panelCpdsReal(x,L);return;}
  const caps=[['ENG',S.eng.e.some(e=>e.fail||!e.on)&&st.Om>5,'#ff3b1f'],['RPM',S.NR<95||S.NR>106,'#ff3b1f'],['FLI',S.eng.fli>10.95,'#ffb300'],['T/R',S.fen.failed||S.fen.stall>0.5,'#ffb300'],['XMSN',S.eng.Qmast>(S.eng.QmaxMast||1e12),'#ffb300'],
    ['VRS',st.vrs>0.35,'#ff3b1f'],['STALL',st.stall>0.2,'#ff3b1f'],['FEN',S.fen.stall>0.5,'#ffb300'],['GE',st.ge<0.95,'#6fd3e0'],['Mdd',st.Mtip>rt.Mdd,'#ffb300']];
  caps.forEach(([t,on,c],i)=>{const cw=(wu.w-12)/5,X=wu.x+6+(i%5)*cw,Y=wu.y+5+Math.floor(i/5)*19;pnlRR(x,X+1,Y,cw-2,16,2);x.fillStyle=on?c:'#24262a';x.fill();pnlLabel(x,t,X+cw/2,Y+8,7.5,on?'#0d0c0a':'#666a72');});
  // VEMD: FLI dial and value on top, rotor and engine figures below
  const X=v.x+7,Y=v.y+7,w=v.w-14,cx=X+46,cy=Y+46,r=32;
  {const v0=0,v1=12.5,a0=Math.PI*0.75,ang=f=>a0+clamp(f,v0,v1)/v1*Math.PI*1.5,bands=S.eng.mode==='oei'?[[0,10,'#3fae49'],[10,11.5,'#e8c02a'],[11.5,12.5,'#d33']]:[[0,10,'#3fae49'],[10,11,'#e8c02a'],[11,12.5,'#d33']];
   x.lineWidth=5;for(const [a,b,c] of bands){x.strokeStyle=c;x.beginPath();x.arc(cx,cy,r,ang(a),ang(b));x.stroke();}
   for(let f=0;f<=12;f++)pnlTicks(x,cx,cy,r-7,r-3,ang(f),f%2?0.8:1.3,'#cfd3d8');
   x.save();x.translate(cx,cy);x.rotate(ang(S.eng.fli));x.fillStyle='#fff';x.fillRect(0,-1.4,r-2,2.8);x.restore();
   pnlLabel(x,S.eng.fli.toFixed(1),cx,cy+12,13,'#ffffff');pnlLabel(x,'FLI',cx,cy-10,7,'#9ea2a8');}
  {const nx=X+w-40,ny=Y+40;pnlLabel(x,'NR',nx,ny-26,7,'#9ea2a8');const nrc=S.NR<97||S.NR>104?(S.NR<95||S.NR>106?'#ff5040':'#e8c02a'):'#7ee07a';pnlLabel(x,S.NR.toFixed(0),nx,ny-12,14,nrc);pnlLabel(x,'%',nx+19,ny-10,7,'#9ea2a8');
   const bx=nx-26,bw=52,f=clamp((S.NR-85)/(110-85),0,1);x.fillStyle='#1a1c20';x.fillRect(bx,ny+2,bw,6);x.fillStyle='#3fae49';x.fillRect(bx+bw*(97-85)/25,ny+2,bw*7/25,6);x.fillStyle='#fff';x.fillRect(bx+bw*f-1,ny,2.5,10);}
  /* (2.16) the engines: main switch (START while the starter runs), N1 and TOT for each, the rotor brake */
  const P=(S.Pbar!==undefined?S.Pbar:S.Peng)/1e3,es=e=>e.fail?'FAIL':!e.on?'OFF':e.startT>0?'START':e.sw==='idle'?'IDLE':'FLT',lines=[['PWR',Math.round(P)+' / '+Math.round(S.Pavail/1e3)+' kW'],['ENG',S.eng.e.map(es).join(' · ')+(S.eng.brake?'  BRAKE':S.eng.limit&&S.eng.limit!=='OFF'?'  '+S.eng.limit:'')],
    ['N1 TOT',S.eng.e.map(e=>Math.round(e.N1)).join('·')+' %  '+S.eng.e.map(e=>Math.round(e.TOT===undefined?0:e.TOT)).join('·')+' °C'],['FUEL',Math.max(0,Math.round(560-S.fuelBurn))+' kg  OAT '+Math.round(atmo(S.alt,cfg.dT).T-273.15)+' °C']];
  lines.forEach(([a,b],i)=>{const ly=Y+82+i*11;x.font='bold 7.5px Arial,sans-serif';x.textAlign='left';x.textBaseline='middle';x.fillStyle='#8fd6e8';x.fillText(a,X+6,ly);x.fillStyle=a==='ENG'&&(S.eng.mode!=='twin'||S.eng.brake||S.eng.e.some(e=>e.sw==='idle'))?'#ffb300':'#e8eef2';x.fillText(b,X+34,ly);});}
/* (2.28.0) the CPDS as the type has it: the warning unit's red captions (fire, rotor rpm, an engine out) and the amber low fuel, and
   the VEMD with the FLI and, for each engine, torque, N1 and TOT (the rotor speed is on the triple tachometer, not here) */
function panelCpdsReal(x,L){
  const st=S.rot,wu=L.cpds.wu,v=L.cpds.vemd,fuel=Math.max(0,560-S.fuelBurn),out=i=>{const e=S.eng.e[i];return !!e&&(e.fail||!e.on)&&st.Om>5;};
  const caps=[['FIRE 1',false,'#ff3b1f'],['ROTOR RPM',st.Om>5&&(S.NR<95||S.NR>106),'#ff3b1f'],['FIRE 2',false,'#ff3b1f'],['ENG 1 OUT',out(0),'#ff3b1f'],['LOW FUEL',fuel<60,'#ffb300'],['ENG 2 OUT',out(1),'#ff3b1f']];
  caps.forEach(([t,on,c],i)=>{const cw=(wu.w-12)/3,X=wu.x+6+(i%3)*cw,Y=wu.y+5+Math.floor(i/3)*19;pnlRR(x,X+1,Y,cw-2,16,2);x.fillStyle=on?c:'#24262a';x.fill();pnlLabel(x,t,X+cw/2,Y+8,7,on?'#0d0c0a':'#666a72');});
  const X=v.x+7,Y=v.y+7,w=v.w-14,cx=X+42,cy=Y+44,r=30;
  {const a0=Math.PI*0.75,ang=f=>a0+clamp(f,0,12.5)/12.5*Math.PI*1.5,bands=S.eng.mode==='oei'?[[0,10,'#3fae49'],[10,11.5,'#e8c02a'],[11.5,12.5,'#d33']]:[[0,10,'#3fae49'],[10,11,'#e8c02a'],[11,12.5,'#d33']];
   x.lineWidth=5;for(const [a,b,c] of bands){x.strokeStyle=c;x.beginPath();x.arc(cx,cy,r,ang(a),ang(b));x.stroke();}
   for(let f=0;f<=12;f++)pnlTicks(x,cx,cy,r-7,r-3,ang(f),f%2?0.8:1.3,'#cfd3d8');
   x.save();x.translate(cx,cy);x.rotate(ang(S.eng.fli));x.fillStyle='#fff';x.fillRect(0,-1.4,r-2,2.8);x.restore();
   pnlLabel(x,S.eng.fli.toFixed(1),cx,cy+12,12,'#ffffff');pnlLabel(x,'FLI',cx,cy-10,7,'#9ea2a8');}
  const H_=H.eng,trq=e=>e.P/H_.pRef*(100/Math.max(S.NR,1)),col=(val,lim)=>val>lim?'#ff5040':'#e8eef2';
  pnlLabel(x,'TRQ %',X+w-34,Y+12,7,'#9ea2a8');
  S.eng.e.forEach((e,i)=>{const tq=trq(e);pnlLabel(x,(i+1)+'  '+Math.round(tq),X+w-34,Y+28+i*16,11,col(tq,S.eng.mode==='oei'?H_.tcds.oei30:H_.tcds.top));});
  const rows=[['N1 %',S.eng.e.map(e=>Math.round(e.N1)).join('   ')],['TOT °C',S.eng.e.map(e=>Math.round(e.TOT===undefined?0:e.TOT)).join('   ')],['FUEL',Math.round(fuel)+' kg   OAT '+Math.round(atmo(S.alt,cfg.dT).T-273.15)+' °C']];
  rows.forEach(([a,b],i)=>{const ly=Y+84+i*12;x.font='bold 7.5px Arial,sans-serif';x.textAlign='left';x.textBaseline='middle';x.fillStyle='#8fd6e8';x.fillText(a,X+6,ly);x.fillStyle='#e8eef2';x.fillText(b,X+50,ly);});}
/* (2.28.0) the CAD, the triple tachometer and the clock (the panel as in the EC135) */
function panelReal(x,L){if(!L.real)return;panelCad(x,L);panelN2Step();pnlTachDyn(x,L.tach);}
/* the CAD: the engines' cautions in two columns, the system's in the middle, the fuel quantity under them */
function panelCad(x,L){const c=L.ctl,X=c.x+12,Y=c.y+12,w=c.w-24,fuel=Math.max(0,560-S.fuelBurn),es=S.eng.e;
  x.font='bold 8px Arial,sans-serif';x.textBaseline='middle';
  for(let i=0;i<2;i++){const e=es[i];if(!e)continue;const cx=i?X+w-30:X+30,list=[];
    if(e.fail)list.push('ENG FAIL');else if(!e.on)list.push('ENG OFF');else if(e.startT>0)list.push('START');else if(e.sw==='idle')list.push('IDLE');
    pnlLabel(x,'ENG '+(i+1),cx,Y+6,7,'#6f747c');list.forEach((t,j)=>pnlLabel(x,t,cx,Y+20+j*12,8,'#ffb300'));}
  {const list=[];if(S.eng.brake)list.push('RTR BRAKE');if(fuel<60)list.push('FUEL LOW');if(S.eng.mode==='oei')list.push('OEI');
   list.forEach((t,j)=>pnlLabel(x,t,X+w/2,Y+20+j*12,8,'#ffb300'));}
  {const by=Y+c.h-52,bw=w-70;pnlLabel(x,'FUEL',X+16,by+5,7,'#8fd6e8');x.fillStyle='#1a1c20';x.fillRect(X+34,by,bw,10);x.fillStyle=fuel<60?'#ffb300':'#3fae49';x.fillRect(X+34,by,bw*clamp(fuel/560,0,1),10);
   pnlLabel(x,Math.round(fuel)+' kg',X+w-16,by+5,8,'#e8eef2');}}
/* the power turbines for the triple tachometer. They are not modelled apart: one that drives runs with the rotor, an idling one
   sits below it, a stopped one runs down */
function panelN2Step(){const es=S.eng.e,now=S.t;PANEL.n2=PANEL.n2||[0,0];const dt=clamp(now-(PANEL.n2t===undefined?now:PANEL.n2t),0,0.5);PANEL.n2t=now;
  es.forEach((e,i)=>{const tgt=!e.on||e.fail?0:e.sw==='idle'?Math.min(S.NR,0.9*e.N1):S.NR;PANEL.n2[i]=tgt>=PANEL.n2[i]&&tgt===S.NR?tgt:PANEL.n2[i]+(tgt-PANEL.n2[i])*Math.min(1,dt/2.5);});}
/* the triple tachometer's needles (the rotor long, R; each power turbine, 1 and 2) and the clock's hands (the scene's time of day) */
function pnlTachDyn(x,T){
  {const cx=T.cx,cy=T.rows[0],R=T.D/2-7,n2=PANEL.n2||[0,0];
   for(let i=0;i<2;i++){const a=PNL_TACH(n2[i]);pnlNeedle(x,cx,cy,a,R-12,2.2,i?'#9fd0ff':'#ffd27a',4);pnlLabel(x,String(i+1),cx+(R-20)*Math.cos(a),cy+(R-20)*Math.sin(a),6,'#0d0c0a');}
   pnlNeedle(x,cx,cy,PNL_TACH(S.NR),R-2,2.8,'#f2f2ee',6);pnlGlass(x,cx,cy,R+2);}
  {const cx=T.cx,cy=T.rows[1],R=T.D/2-7,h=((cfg.tod===undefined?11:cfg.tod)+S.t/3600)%12,m=(h%1)*60;
   pnlNeedle(x,cx,cy,-Math.PI/2+h/12*Math.PI*2,R-12,3,'#e8e8e4',3);pnlNeedle(x,cx,cy,-Math.PI/2+m/60*Math.PI*2,R-4,2.2,'#f2f2ee',4);pnlGlass(x,cx,cy,R+2);}}
/* ═══ (2.29.0) THE 3D COCKPIT'S INSTRUMENT PANEL: THE EC135'S T ═══
   From photographs of EC135 P2/T2 cockpits (Christoph 2 and 23, OK-NIK): a T, the two wings under the hood, one in front of
   each pilot, the centre column between them running down into the pedestal. Real size, 0.75 mm a nominal pixel: 1.17 m across,
   the wings 0.24 m high, the centre column 0.35 m.
   - The pilot's wing (right): the 3" flight instruments in two rows straight ahead (airspeed, attitude, altitude; radar
     altitude, HSI, vertical speed), the master warning and caution above the attitude, the 2" triple tachometer and the clock
     towards the middle, an eyeball vent under them.
   - The copilot's wing (left), mirrored: the copilot's own set. In the trainer's profiles the navigation display (the predicted
     path) and the rotor state sit there instead.
   - The centre column: the EMER OFF switches at the top, the warning unit, the CAD (in the trainer's profiles the control
     positions) over the VEMD, beside them the standby horizon, the engines' main switches (OFF, IDLE, FLIGHT) with the FADEC's
     training selector, GEN I, BAT MSTR, GEN II and the fuel pumps; the light switches along its foot.
   The plane carries two textures: the static one (the plate, the housings, the dials, the placards), drawn once, and the moving
   parts, drawn into three rectangles of their own (the pilot's wing, the centre, the copilot's wing) packed into one texture and
   laid over the static one; the copilot's at a third of the rate. */
const PNT={W:1560,H:470,WH:320,C0:540,C1:1020,K:0.75,Y0:-0.585};   // nominal px: the T's width and height, the wings' height, the centre column's edges; mm a px; its left edge (body y)
const PNT_VENT=[[1082,284],[478,284]];                              // the eyeball vents (nominal px), the pilot's and the copilot's
function panelLayoutT(){const real=!!cfg.realPanel,L={s:1,Wn:PNT.W,Hn:PNT.H,t:0,W:PNT.W,Hh:PNT.H,p3:true,T:true,real};
  L.six={x:1184,w:328,cols:[1236,1348,1460],rows:[96,208],D:104};
  L.tach={x:1046,w:72,cx:1082,rows:[84,168],D:72};
  L.cpds={x:552,w:224,wu:{x:556,y:46,w:448,h:44},vemd:{x:552,y:262,w:224,h:156}};
  L.ctl={x:552,y:102,w:224,h:150};L.ctl.cx=L.ctl.x+54;L.ctl.cy=L.ctl.y+62;
  L.sby={cx:898,cy:148,D:88};
  L.sw={x:794,y:204,w:210,h:214};
  if(real){L.six2={x:48,w:328,cols:[100,212,324],rows:[96,208],D:104};L.tach2={x:442,w:72,cx:478,rows:[84,168],D:72};}
  else{L.nav={x:14,y:36,w:330,h:208};L.nav.plan={cx:L.nav.x+92,cy:L.nav.y+94,R:72};L.nav.prof=[L.nav.x+182,L.nav.y+14,136,160];
    L.rot={x:354,y:36,w:176,h:208};L.rot.cx=L.rot.x+88;L.rot.cy=L.rot.y+94;}
  // the moving parts' rectangles (nominal px) and where each sits in the atlas
  L.dyn=[{id:'c',r:[546,38,464,386],a:[0,0]},{id:'p',r:[1038,18,486,252],a:[468,0]},{id:'o',r:real?[36,18,486,252]:[4,24,532,232],a:[468,256]}];
  L.AW=1024;L.AH=492;
  return L;}
/* the switches of the centre column: the engines' main switches (a lever with a yellow knob: FLIGHT up, IDLE, OFF down), the FADEC's
   training selector, GEN I, BAT MSTR, GEN II, the fuel pumps (nominal px) */
function panelSwT(L){const s=L.sw,X=s.x,Y=s.y;return {eng:[[X+38,Y+52],[X+s.w-38,Y+52]],train:[X+s.w/2,Y+52],gen:[[X+36,Y+132],[X+s.w/2,Y+132],[X+s.w-36,Y+132]],pump:[[X+28,Y+188],[X+78,Y+188],[X+132,Y+188],[X+182,Y+188]]};}
function pnlToggle(x,X,Y,up,col){x.fillStyle='#0c0d0f';x.beginPath();x.arc(X,Y,6.5,0,7);x.fill();const g=x.createRadialGradient(X-1.5,Y-1.5,0,X,Y,5.5);g.addColorStop(0,'#9a9ea5');g.addColorStop(1,'#3a3c41');x.fillStyle=g;x.beginPath();x.arc(X,Y,5.2,0,7);x.fill();
  const ty=Y+(up?-1:1)*9;x.strokeStyle='#c9ccd1';x.lineWidth=3.2;x.lineCap='round';x.beginPath();x.moveTo(X,Y);x.lineTo(X,ty);x.stroke();x.lineCap='butt';x.fillStyle=col||'#d8dbe0';x.beginPath();x.arc(X,ty,3.4,0,7);x.fill();}
/* the T's static texture: the plate, the groups' housings, dials, bezels, placards (cached per resolution and profile) */
function panelStaticT(L,k){const key=['T',k,!!L.real,cfg.hud!==false].join('|');if(PANEL.tKey===key&&PANEL.tCv)return PANEL.tCv;
  const cv=PANEL.tCv||document.createElement('canvas');cv.width=Math.ceil(PNT.W*k);cv.height=Math.ceil(PNT.H*k);const x=cv.getContext('2d');x.setTransform(k,0,0,k,0,0);x.clearRect(0,0,PNT.W,PNT.H);
  const W=PNT.W,Hh=PNT.H,WH=PNT.WH,C0=PNT.C0,C1=PNT.C1;
  const tPath=()=>{x.beginPath();x.moveTo(0,0);x.lineTo(W,0);x.lineTo(W,WH);x.lineTo(C1,WH);x.lineTo(C1,Hh);x.lineTo(C0,Hh);x.lineTo(C0,WH);x.lineTo(0,WH);x.closePath();};   // the T: its corners are the 3D rim's
  // the plate: matte black-grey, a fine grain, lighter towards its foot (the light from the windows), the hood's shade along the top
  tPath();const g=x.createLinearGradient(0,0,0,Hh);g.addColorStop(0,'#1d1f22');g.addColorStop(0.5,'#26282c');g.addColorStop(1,'#2c2e33');x.fillStyle=g;x.fill();
  x.save();tPath();x.clip();{let sd=29;const rnd=()=>{sd=(sd*16807)%2147483647;return sd/2147483647;};for(let i=0;i<W*Hh/70;i++){const a=rnd();x.fillStyle=a<0.5?`rgba(255,255,255,${(a*0.05).toFixed(3)})`:`rgba(0,0,0,${((a-0.5)*0.12).toFixed(3)})`;x.fillRect(rnd()*W,rnd()*Hh,1.2,1.2);}}
  const sh=x.createLinearGradient(0,0,0,46);sh.addColorStop(0,'rgba(0,0,0,0.70)');sh.addColorStop(1,'rgba(0,0,0,0)');x.fillStyle=sh;x.fillRect(0,0,W,46);
  // the seams between the wings and the centre column, the edge's highlight
  x.strokeStyle='rgba(0,0,0,0.55)';x.lineWidth=1.6;x.beginPath();x.moveTo(C0+3,4);x.lineTo(C0+3,WH);x.moveTo(C1-3,4);x.lineTo(C1-3,WH);x.stroke();
  x.strokeStyle='rgba(255,255,255,0.06)';x.lineWidth=0.8;x.beginPath();x.moveTo(C0+4.5,4);x.lineTo(C0+4.5,WH);x.moveTo(C1-1.5,4);x.lineTo(C1-1.5,WH);x.stroke();
  for(const [sx,sy] of [[12,12],[W-12,12],[12,WH-12],[W-12,WH-12],[C0+12,Hh-12],[C1-12,Hh-12],[C0-12,WH-12],[C1+12,WH-12],[C0+12,12],[C1-12,12]])pnlScrew(x,sx,sy,2.6);
  x.restore();
  tPath();x.strokeStyle='rgba(255,255,255,0.10)';x.lineWidth=1.2;x.stroke();
  // the centre column: its plate, the EMER OFF switches under red guards and the standby horizon's button along the top
  pnlPlate(x,552,44,452,374,null);
  for(const [X,l] of [[566,'EMER OFF SW 1'],[938,'EMER OFF SW 2']]){pnlRR(x,X,10,52,22,3);x.fillStyle='#141517';x.fill();pnlRR(x,X+14,12,24,18,2);x.fillStyle='#8e1a14';x.fill();x.strokeStyle='rgba(0,0,0,0.6)';x.stroke();
    x.fillStyle='rgba(255,255,255,0.18)';x.fillRect(X+16,13,20,3);pnlLabel(x,l,X+26,38,5.2,'#c9ccd1');}
  {pnlRR(x,654,12,30,18,3);x.fillStyle='#2a2c30';x.fill();x.strokeStyle='rgba(255,255,255,0.15)';x.stroke();pnlLabel(x,'STBY',669,18,5,'#d8dbe0');pnlLabel(x,'HOR',669,25,5,'#d8dbe0');
   pnlRR(x,700,12,200,18,2);x.fillStyle='#101113';x.fill();pnlLabel(x,'OBSERVE THE LIMITATIONS OF THE FLIGHT MANUAL',800,21,4.6,'#7c8088');
   pnlRR(x,912,12,20,18,3);x.fillStyle='#2a2c30';x.fill();pnlLabel(x,'TEST',922,21,4.6,'#d8dbe0');}
  // the warning unit, the CAD (or the trainer's control positions), the VEMD
  {const wu=L.cpds.wu;pnlRR(x,wu.x,wu.y,wu.w,wu.h,3);x.fillStyle='#121315';x.fill();x.strokeStyle='rgba(255,255,255,0.08)';x.stroke();}
  if(L.real){pnlScreen(x,L.ctl.x,L.ctl.y,L.ctl.w,L.ctl.h,null,null);pnlLabel(x,'CAD',L.ctl.x+L.ctl.w-14,L.ctl.y+L.ctl.h-4,6.5,'#6f747c');}
  else pnlScreen(x,L.ctl.x,L.ctl.y,L.ctl.w,L.ctl.h,null,['STICK','COLL','PED','SKID']);
  {const v=L.cpds.vemd;pnlRR(x,v.x,v.y,v.w,v.h,5);x.fillStyle='#16181b';x.fill();x.strokeStyle='rgba(255,255,255,0.09)';x.stroke();x.fillStyle='#030405';pnlRR(x,v.x+7,v.y+7,v.w-14,v.h-26,3);x.fill();
   ['SCROLL','RESET','SELECT','+','–','OFF'].forEach((kk,i)=>{const kw=(v.w-14)/6,kx=v.x+7+i*kw;pnlRR(x,kx+1.5,v.y+v.h-16,kw-3,10,2);x.fillStyle='#3a3d43';x.fill();pnlLabel(x,kk,kx+kw/2,v.y+v.h-11,6,'#c8ccd2');});
   pnlLabel(x,'VEMD',v.x+v.w-18,v.y+v.h-26+9,6.5,'#6f747c');}
  // the standby horizon (2.5"): its housing, the bank scale, the fixed aircraft are drawn with the ball
  {const b=L.sby;pnlHousing(x,b.cx,b.cy,b.D);pnlLabel(x,'STBY',b.cx+b.D/2-16,b.cy+b.D/2-6,5,'#6f747c');}
  // the switch panel: the engines' main switches with their positions, the FADEC's training selector, GEN I, BAT MSTR, GEN II, the fuel pumps
  {const s=L.sw,P=panelSwT(L);pnlRR(x,s.x,s.y,s.w,s.h,4);x.fillStyle='#17181b';x.fill();x.strokeStyle='rgba(255,255,255,0.10)';x.lineWidth=1;x.stroke();
   for(const yy of [s.y+96,s.y+160]){x.strokeStyle='rgba(255,255,255,0.10)';x.beginPath();x.moveTo(s.x+8,yy);x.lineTo(s.x+s.w-8,yy);x.stroke();}
   P.eng.forEach(([X,Y],i)=>{pnlRR(x,X-22,Y-32,44,64,4);x.strokeStyle='rgba(255,255,255,0.22)';x.stroke();pnlLabel(x,'FLIGHT',X+(i?-1:1)*0,Y-38,5,'#e0e2e6');pnlLabel(x,'IDLE',X+(i?-15:15),Y,4.6,'#c9ccd1');pnlLabel(x,'OFF',X,Y+38,5,'#c9ccd1');pnlLabel(x,i?'ENG II':'ENG I',X,Y+48,6.2,'#e8eaee');
     x.fillStyle='#0b0c0e';pnlRR(x,X-4,Y-24,8,48,3);x.fill();});
   {const [X,Y]=P.train;pnlLabel(x,'FADEC',X,Y-36,5,'#c9ccd1');pnlLabel(x,'NORM',X,Y-24,4.6,'#c9ccd1');pnlLabel(x,'TRAIN',X,Y+22,4.6,'#c9ccd1');pnlLabel(x,'SEL',X,Y+29,4.6,'#c9ccd1');}
   pnlLabel(x,'NORM',s.x+s.w/2,s.y+108,4.8,'#c9ccd1');
   P.gen.forEach(([X,Y],i)=>{pnlLabel(x,['GEN I','BAT MSTR','GEN II'][i],X,Y+20,5.6,'#e8eaee');pnlLabel(x,'RESET',X,Y+28,4.4,'#9a9ea6');});
   pnlLabel(x,'FUEL PUMPS',s.x+s.w/2,s.y+168,5,'#9a9ea6');
   P.pump.forEach(([X,Y],i)=>pnlLabel(x,['PRIME 1','XFER F','XFER A','PRIME 2'][i],X,Y+16,4.6,'#c9ccd1'));}
  // along the column's foot: the light switches
  ['LDG LT','SRCH LT','A-COLL','NAV LT','PITOT','CPDS'].forEach((t,i)=>{const X=566+i*72;pnlRR(x,X,432,58,26,3);x.fillStyle='#202226';x.fill();x.strokeStyle='rgba(255,255,255,0.14)';x.stroke();pnlRR(x,X+6,436,46,8,2);x.fillStyle='#2c2f26';x.fill();pnlLabel(x,t,X+29,452,5.4,'#d8dbe0');});
  // the pilot's wing: the flight instruments, the triple tachometer and the clock, the selector buttons under the instruments
  pnlSixFaces(x,L.six);pnlTachFaces(x,L.tach);
  const btns=(cx0,list)=>list.forEach((t,i)=>{const X=cx0+i*40;pnlRR(x,X,282,34,18,3);x.fillStyle='#24262a';x.fill();x.strokeStyle='rgba(255,255,255,0.14)';x.stroke();pnlLabel(x,t,X+17,291,5,'#d8dbe0');});
  btns(1236,['GPS','VOR','HSI','DIM']);pnlLabel(x,'USE OF GPS LIMITED TO DAY VFR ONLY',1440,291,4.6,'#9a9ea6');
  if(L.real){pnlSixFaces(x,L.six2);pnlTachFaces(x,L.tach2);btns(64,['GPS','VOR','HSI','DIM']);}
  else if(cfg.hud!==false){pnlScreen(x,L.nav.x,L.nav.y,L.nav.w,L.nav.h,null,['MAP','PROF','RNG+','RNG–','PRED']);pnlScreen(x,L.rot.x,L.rot.y,L.rot.w,L.rot.h,null,['AoA','STALL','μ λ']);}
  else{pnlPlate(x,L.nav.x+40,L.nav.y+20,L.nav.w+L.rot.w-60,L.nav.h-40,null);}
  // the eyeball vents' recesses (the vents themselves are 3D)
  for(const [X,Y] of PNT_VENT){const rg=x.createRadialGradient(X,Y,18,X,Y,34);rg.addColorStop(0,'#050506');rg.addColorStop(0.8,'#101113');rg.addColorStop(1,'#2e3035');x.fillStyle=rg;x.beginPath();x.arc(X,Y,34,0,7);x.fill();}
  PANEL.tCv=cv;PANEL.tKey=key;return cv;}
/* the standby horizon's ball and its fixed aircraft */
function pnlSbyDyn(x,b){const [phi,th]=S.eul,cx=b.cx,cy=b.cy,r=b.D/2-8,kp=1.35;x.save();x.beginPath();x.arc(cx,cy,r,0,7);x.clip();x.translate(cx,cy);x.rotate(-phi);x.translate(0,th*RAD*kp);
  x.fillStyle='#4a7fb2';x.fillRect(-80,-160,160,160);x.fillStyle='#6b4524';x.fillRect(-80,0,160,160);x.strokeStyle='#fff';x.lineWidth=1.4;x.beginPath();x.moveTo(-80,0);x.lineTo(80,0);x.stroke();
  x.lineWidth=0.9;for(const d of [-20,-10,10,20]){const y=-d*kp,l=d%20?6:11;x.beginPath();x.moveTo(-l,y);x.lineTo(l,y);x.stroke();}x.restore();
  x.strokeStyle='#fff';x.lineWidth=1;for(const d of [-60,-30,-20,-10,0,10,20,30,60]){const a=-Math.PI/2+d*DEG;pnlTicks(x,cx,cy,r-(d%30?3:6),r,a,d%30?0.8:1.3,'#fff');}
  x.strokeStyle='#ffb000';x.lineWidth=2.4;x.beginPath();x.moveTo(cx-20,cy);x.lineTo(cx-7,cy);x.lineTo(cx-3,cy+4);x.moveTo(cx+20,cy);x.lineTo(cx+7,cy);x.lineTo(cx+3,cy+4);x.stroke();x.fillStyle='#ffb000';x.beginPath();x.arc(cx,cy,1.8,0,7);x.fill();pnlGlass(x,cx,cy,r+1);}
/* the switches' levers: where the engines' main switches stand, GEN and BAT on, the pumps on */
function pnlSwDyn(x,L){const P=panelSwT(L),es=S.eng.e;
  P.eng.forEach(([X,Y],i)=>{const e=es[i],pos=!e||!e.on&&e.sw!=='idle'&&e.startT<=0?'off':e.sw==='idle'?'idle':e.sw==='off'?'off':'flight',dy=pos==='flight'?-18:pos==='idle'?0:18;
    x.fillStyle='rgba(0,0,0,0.5)';x.beginPath();x.ellipse(X+2,Y+dy+3,8,5,0,0,7);x.fill();x.strokeStyle='#b8bcc2';x.lineWidth=4;x.lineCap='round';x.beginPath();x.moveTo(X,Y+dy*0.35);x.lineTo(X,Y+dy);x.stroke();x.lineCap='butt';
    const g=x.createRadialGradient(X-2,Y+dy-2,0,X,Y+dy,7.5);g.addColorStop(0,'#ffe28a');g.addColorStop(1,'#d9961a');x.fillStyle=g;x.beginPath();x.arc(X,Y+dy,7.5,0,7);x.fill();});
  {const [X,Y]=P.train;pnlToggle(x,X,Y,true);}
  P.gen.forEach(([X,Y])=>pnlToggle(x,X,Y,true));P.pump.forEach(([X,Y],i)=>pnlToggle(x,X,Y,i!==3||S.eng.e.length>1));}
/* the moving parts of one of the T's rectangles, in the T's nominal coordinates */
function panelDynT(x,L,id,k){
  if(id==='p'){panelSix(x,L,k);pnlTachDyn(x,L.tach);return;}
  if(id==='o'){if(L.real){panelSix(x,{six:L.six2},k);pnlTachDyn(x,L.tach2);}else if(cfg.hud!==false){hudNav(x,L.nav.plan.cx,L.nav.plan.cy,L.nav.plan.R,L.nav.prof);hudDisc(x,L.rot.cx,L.rot.cy);}return;}
  if(id==='c'){panelCpds(x,L);if(L.real)panelCad(x,L);else if(cfg.hud!==false){hudCtl(x,L.ctl.cx,L.ctl.cy);coachCtlCues(x,L.ctl.cx,L.ctl.cy);}pnlSbyDyn(x,L.sby);pnlSwDyn(x,L);}}
/* the whole panel; returns the layout, or null when it is not drawn. The trainer's screens are drawn
   by their own code inside the panel's scale (90_hud.js) */
function panelDraw2D(x,W,Hh,k){
  const a=panelVisible();HUD.panelA=a;if(a<0.02){HUD.panelTop=panel3dTop(Hh);HUD.panelA=HUD.panelTop<Hh?1:0;HUD.panelUp=0;PANEL.lay=null;return null;}
  const up=panelLift(W,Hh);HUD.panelUp=up;
  const L=panelLayout(W,Hh,up);PANEL.lay=L;HUD.panelTop=(L.t-8)*L.s;
  const cv=panelStatic(L,k);
  x.save();x.globalAlpha=a;
  if(up>0)panelChin(x,L,W,Hh);
  x.drawImage(cv,0,(L.t-14)*L.s,cv.width/k,cv.height/k);
  x.scale(L.s,L.s);panelSix(x,L,k*L.s);panelCpds(x,L);if(L.real)panelReal(x,L);x.restore();
  return L;}
/* ---- the approach view (2.12): the panel lifted to where it hangs, the chin windows under it ----
   The panel's top edge stays at the angle under the nose line where the normal view shows it (about 20°: the
   view's bottom, 36° down, holds the panel at the bottom of the screen), fixed to the airframe. As the gaze
   lowers (APR.k, 85_render.js) that edge climbs the screen; the panel is drawn there, and the band it leaves
   at the bottom shows the floor of the nose with the
   two chin windows, the frame in screen space over the same projection as the view: left of the pedestal the
   copilot's, right of it the pilot's, 2.0-2.75 m ahead of the CG and 0.24-0.80 m out, 0.95 m under the eye,
   which is 36°-60° down. The panel hides their upper part as the real one does. */
function panelLift(W,Hh){const kk=typeof APR==='object'?APR.k:0;if(!(kk>0)||!cfg.aprChin)return 0;const c=R3.cam;if(!c||c.gaze===undefined||DEV.look.on)return 0;   // (2.13) only with the chin windows
  const s=Math.min(1,W/PNL_W),y0=Hh-PNL_H*s,f0=cockpitFov(W/Math.max(1,Hh),0),top=f0.down+Math.atan((y0/Hh*2-1)*Math.tan(f0.v/2));   // the panel's top: its angle under the nose line in the normal view
  const lk=DEV.look,yPhys=Hh/2*(1+Math.tan(top-c.gaze+(lk.pitch||0))/Math.tan(c.fov/2));
  return clamp(y0-yPhys,0,Hh*0.6);}
/* the chin windows' corners on the screen (page pixels); m widens them by m metres */
function chinQuads(m){m=m||0;const R=qmat(S.q),P=(bx,by,bz)=>project(vadd(S.pos,mrot(R,[bx,by,bz])));
  const quads=[];for(const sy of [-1,1]){const q=[P(2.75+m,(0.24-m)*sy,0.60),P(2.75+m,(0.80+m)*sy,0.60),P(2.0-m,(0.80+m)*sy,0.60),P(2.0-m,(0.24-m)*sy,0.60)];if(q.every(v=>v))quads.push(q);}
  return quads;}
function panelChin(x,L,W,Hh){const yb=(L.t+PNL_H)*L.s;if(yb>=Hh-2)return;
  x.save();
  /* (2.12.8) the floor with the two openings as holes in one path (even-odd), no clip and no 'destination-out':
     a canvas on the GPU may fall back to the processor for that compositing mode, and read the whole overlay
     back every frame to do it */
  const quads=chinQuads(0),g=x.createLinearGradient(0,yb,0,Hh);g.addColorStop(0,'#232428');g.addColorStop(1,'#141517');x.fillStyle=g;
  x.beginPath();x.rect(0,yb-1,W,Hh-yb+1);
  const y0=yb-1,clipY=q=>{const o=[];for(let i=0;i<q.length;i++){const a=q[i],b=q[(i+1)%q.length],ia=a[1]>=y0,ib=b[1]>=y0;if(ia)o.push(a);if(ia!==ib){const t=(y0-a[1])/(b[1]-a[1]);o.push([a[0]+(b[0]-a[0])*t,y0]);}}return o;};   // each opening cut at the band's top edge, its sides kept
  for(const q of quads){const c=clipY(q);if(c.length<3)continue;x.moveTo(c[0][0],c[0][1]);for(let i=1;i<c.length;i++)x.lineTo(c[i][0],c[i][1]);x.closePath();}
  x.fill('evenodd');
  x.beginPath();x.rect(0,yb-1,W,Hh-yb+1);x.clip();   // the rims only below the panel
  /* (2.17.2) the glass: a faint green-grey over the window, darker towards its frame (the windows' own picture had it until 2.17.1) */
  for(const q of quads){const cy=(q[0][1]+q[2][1])/2,g2=x.createLinearGradient(0,Math.min(q[0][1],q[1][1]),0,Math.max(q[2][1],q[3][1]));g2.addColorStop(0,'rgba(150,175,185,0.10)');g2.addColorStop(0.5,'rgba(40,60,55,0.05)');g2.addColorStop(1,'rgba(10,14,12,0.16)');
    x.fillStyle=g2;x.beginPath();x.moveTo(q[0][0],q[0][1]);for(let i=1;i<4;i++)x.lineTo(q[i][0],q[i][1]);x.closePath();x.fill();}
  x.lineWidth=2.5;x.strokeStyle='rgba(255,255,255,0.16)';for(const q of quads){x.beginPath();x.moveTo(q[0][0],q[0][1]);for(let i=1;i<4;i++)x.lineTo(q[i][0],q[i][1]);x.closePath();x.stroke();}
  const sh=x.createLinearGradient(0,yb,0,yb+16);sh.addColorStop(0,'rgba(0,0,0,0.55)');sh.addColorStop(1,'rgba(0,0,0,0)');x.fillStyle=sh;x.fillRect(0,yb-1,W,18);
  x.restore();}
/* ---- (2.13) the cockpit's frame as the attitude reference ----
   A pilot reads the aircraft's attitude from the horizon against the frame: the windscreen's centre post, the
   door pillars, the roof's bow, the glareshield. The flat panel of 2.6 had kept only the glareshield; this
   draws the rest as thin lines, projected from the airframe through the camera (they bank and pitch with it
   and stay put when the head turns or glances), each as wide as a post of 2-4 cm at its distance. Points from
   the 3D cockpit of 2.0-2.5 (body axes, x forward, y right, z down, metres from the CG). */
const FRAME_LINES=(()=>{const L=[];for(const s of [-1,1]){   // (2.29.0) the 3D cockpit's frame (85_render.js buildCockpit)
    L.push([[2.57,0.79*s,0.52],[2.53,0.80*s,0.10],[2.41,0.81*s,-0.30],[2.19,0.80*s,-0.60],[1.96,0.78*s,-0.77]]);   // the A-pillars along the windscreen
    L.push([[0.84,0.80*s,-0.80],[0.84,0.825*s,0.48]]);                                                         // the B-pillars behind the doors
    L.push([[0.84,0.80*s,-0.80],[1.40,0.79*s,-0.80],[1.96,0.78*s,-0.77]]);                                    // the roof rails
    L.push([[1.96,0.78*s,-0.77],[1.985,0.46*s,-0.735],[1.995,0.16*s,-0.675]]);                                // the windscreen's top bow
    L.push([[0.86,0.826*s,0.30],[2.54,0.806*s,0.30]]);}                                                       // the doors' windows, lower edge
  L.push([[2.60,0,0.40],[2.56,0,0.07],[2.52,0,-0.045],[2.47,0,-0.28],[2.33,0,-0.50],[2.15,0,-0.62],[1.995,0,-0.655]]);   // the windscreen's centre post
  return L;})();
function frameDraw2D(x){if(cfg.view!=='cockpit'||cfg.panel3d||cfg.frame===false)return;const c=R3.cam;if(!c||!c.f)return;
  const R=qmat(S.q),f=R3.h/2/Math.tan(c.fov/2),P=b=>vadd(S.pos,mrot(R,b)),eye=c.pos;
  x.save();x.lineCap='round';x.lineJoin='round';
  for(const line of FRAME_LINES)for(let i=0;i<line.length-1;i++){const a=line[i],b=line[i+1];
    for(let k=0;k<6;k++){const p0=P(a.map((v,j)=>v+(b[j]-v)*k/6)),p1=P(a.map((v,j)=>v+(b[j]-v)*(k+1)/6)),q0=project(p0),q1=project(p1);if(!q0||!q1)continue;
      const d=vlen(vsub(vadd(p0,p1).map(v=>v/2),eye)),w=clamp(0.03*f/Math.max(d,0.3),1,7);
      x.strokeStyle='rgba(26,28,32,0.62)';x.lineWidth=w;x.beginPath();x.moveTo(q0[0],q0[1]);x.lineTo(q1[0],q1[1]);x.stroke();
      if(w>2.5){x.strokeStyle='rgba(255,255,255,0.10)';x.lineWidth=1;x.beginPath();x.moveTo(q0[0]-w*0.25,q0[1]);x.lineTo(q1[0]-w*0.25,q1[1]);x.stroke();}}}
  x.restore();}
