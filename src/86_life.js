/* ═══════════════ LIFE (2.9) ═══════════════
   What moves in the landscape besides the aircraft, all of it drawn, none of it in the physics:
   - cars on the roads and the town's streets, keeping to the right, turning round at the ends of their
     routes (main roads 50 to 85 km/h, the town 30 to 45), over the bridge on its deck;
   - three flocks of large birds circling over the lake, the western forest and the summit, flapping and
     gliding by turns, scattering from a helicopter that comes within 70 m;
   - smoke from three chimneys in the village and the factory's stack by the town, rising and drifting
     with the wind, thinning as it spreads;
   - a sailing boat crossing the lake, heeling a little and rocking;
   - (2.33.0) a second boat, a hot-air balloon drifting round the field, a tractor ploughing the nearest ploughed
     field with its dust; the lights (lifeLights); and all of it that is a mesh in one draw call (lifePut, lifeFlush).
   Time is R3.time, so a still frame (UI.freeze) holds everything where it is. */
const LIFE={ready:false,cars:[],routes:[],birds:[],smoke:[],rng:null};
function lifeInit(gl){if(LIFE.ready)return;LIFE.ready=true;const rng=makeRng(77);LIFE.rng=makeRng(78);
  const cols=[[0.72,0.10,0.08],[0.12,0.24,0.52],[0.86,0.86,0.83],[0.13,0.13,0.14],[0.55,0.56,0.58],[0.20,0.40,0.22],[0.85,0.62,0.12],[0.40,0.42,0.48]];
  LIFE.carM=cols.map(c=>{const b=new MB();const bd=gBox([0,0,-0.62],[2.15,0.88,0.42]);b.add(bd.P,bd.N,c,bd.I);const cb=gBox([-0.25,0,-1.28],[1.25,0.80,0.34]);b.add(cb.P,cb.N,[0.18,0.22,0.27],cb.I);
    for(const [x,y] of [[1.4,0.8],[1.4,-0.8],[-1.4,0.8],[-1.4,-0.8]]){const w=gBox([x,y,-0.32],[0.32,0.12,0.32]);b.add(w.P,w.N,[0.08,0.08,0.08],w.I);}return lifeTpl(b);});
  {const b=new MB();const bd=gBox([0,0,-1.5],[5.5,1.25,1.25]);b.add(bd.P,bd.N,[0.85,0.85,0.80],bd.I);const cb=gBox([4.6,0,-1.6],[0.9,1.22,1.1]);b.add(cb.P,cb.N,[0.70,0.15,0.12],cb.I);LIFE.truckM=lifeTpl(b);}
  const T=TERRAIN.town,st=k=>T.n0+64*k,se=k=>T.e0+64*k;
  const R=[{pts:[[-1500,-300],[1500,-300]],v:[17,24],k:7},{pts:[[280,-1500],[280,1500]],v:[17,24],k:6},
    {pts:[[-1500,-300],[-2000,-1180],[st(9),-1180],[st(9),T.e0]],v:[14,20],k:3},
    {pts:[[st(2),T.e0],[st(2),T.e1]],v:[8,12],k:2},{pts:[[st(7),T.e0],[st(7),T.e1]],v:[8,12],k:2},{pts:[[T.n0,se(3)],[T.n1,se(3)]],v:[8,12],k:2},{pts:[[T.n0,se(8)],[T.n1,se(8)]],v:[8,12],k:2}];
  for(const r of R){const S=[0];for(let i=1;i<r.pts.length;i++)S.push(S[i-1]+Math.hypot(r.pts[i][0]-r.pts[i-1][0],r.pts[i][1]-r.pts[i-1][1]));r.S=S;r.L=S[S.length-1];LIFE.routes.push(r);
    for(let i=0;i<r.k;i++)LIFE.cars.push({r,v:r.v[0]+(r.v[1]-r.v[0])*rng(),s0:rng()*2*r.L,m:rng()<0.12&&r.v[0]>12?-1:Math.floor(rng()*cols.length)});}
  // birds: a body and two wings each (six vertices), built anew every frame into one buffer
  const fl=[{n:-450,e:550,h:55,R:90,k:10},{n:250,e:-760,h:80,R:140,k:12},{n:2300,e:640,h:90,R:180,k:9}];
  for(const f of fl)for(let i=0;i<f.k;i++)LIFE.birds.push({f,ph:rng()*6.28,dr:(rng()-0.5)*0.35*f.R,dh:(rng()-0.5)*16,fp:rng()*6.28,fl:0});
  LIFE.birdBuf={vp:gl.createBuffer(),vn:gl.createBuffer(),vc:gl.createBuffer(),ib:gl.createBuffer(),n:LIFE.birds.length*6};
  {const I=new Uint16Array(LIFE.birds.length*6);for(let i=0;i<I.length;i++)I[i]=i;gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,LIFE.birdBuf.ib);gl.bufferData(gl.ELEMENT_ARRAY_BUFFER,I,gl.STATIC_DRAW);
   const C=new Float32Array(LIFE.birds.length*18);for(let i=0;i<C.length;i+=3){C[i]=0.22;C[i+1]=0.18;C[i+2]=0.14;}gl.bindBuffer(gl.ARRAY_BUFFER,LIFE.birdBuf.vc);gl.bufferData(gl.ARRAY_BUFFER,C,gl.STATIC_DRAW);}
  // smoke: the village's chimneys (85_render.js R3.chimneys) and the factory stack
  for(const c of (R3.chimneys||[]))LIFE.smoke.push({p:c,parts:[],next:0,rate:0.35,size:[0.8,5],life:11,col:[0.80,0.80,0.80]});
  LIFE.smoke.push({p:[-2100,-1150,-(TERRAIN.town.h+41)],parts:[],next:0,rate:0.18,size:[2.0,14],life:16,col:[0.86,0.86,0.85]});
  LIFE.smokeP=glProg(gl,VS_SMOKE,FS_SMOKE);LIFE.sBuf=gl.createBuffer();LIFE.sCBuf=gl.createBuffer();LIFE.sABuf=gl.createBuffer();
  // the boat: hull, mast, sail
  {const b=new MB();const h=gBox([0,0,-0.35],[2.6,0.95,0.35]);b.add(h.P,h.N,[0.92,0.92,0.90],h.I);const bow=gCone(2.6,0.95,4.0,0.05,4);b.add(bow.P,bow.N,[0.92,0.92,0.90],bow.I,{R:rotX(Math.PI/4),T:[0,0,-0.35]});
   const m=gBox([0.6,0,-4.2],[0.06,0.06,3.9]);b.add(m.P,m.N,[0.75,0.72,0.66],m.I);
   const P=[0.7,0,-0.9, 0.7,0,-7.8, -2.2,0,-1.0],N=[0,1,0,0,1,0,0,1,0];b.add(P,N,[0.97,0.97,0.95],[0,1,2,0,2,1]);LIFE.boatM=lifeTpl(b);}
  // (2.33.0) a second boat with a red sail, a hot-air balloon, a tractor with its plough
  {const b=new MB();const h=gBox([0,0,-0.30],[2.2,0.85,0.30]);b.add(h.P,h.N,[0.20,0.30,0.50],h.I);const bow=gCone(2.2,0.85,3.4,0.05,4);b.add(bow.P,bow.N,[0.20,0.30,0.50],bow.I,{R:rotX(Math.PI/4),T:[0,0,-0.30]});
   const m=gBox([0.5,0,-3.6],[0.05,0.05,3.3]);b.add(m.P,m.N,[0.75,0.72,0.66],m.I);b.add([0.6,0,-0.8, 0.6,0,-6.7, -1.9,0,-0.9],[0,1,0,0,1,0,0,1,0],[0.80,0.20,0.14],[0,1,2,0,2,1]);LIFE.boat2M=lifeTpl(b);}
  {const b=new MB(),sa=12,sb=8,P=[],N=[],C=[],I=[],cols=[[0.86,0.16,0.12],[0.96,0.80,0.16],[0.16,0.36,0.70],[0.95,0.95,0.92]];   // the envelope: a drop, 17 m across, in gores of four colours
   for(let j=0;j<=sb;j++){const t=j/sb,th=t*Math.PI*0.93,r=8.6*Math.sin(th)*(1+0.18*Math.cos(th)),z=-(13.5+9.2*Math.cos(th));for(let i=0;i<=sa;i++){const a=i/sa*2*Math.PI;P.push(r*Math.cos(a),r*Math.sin(a),z);const nn=vnorm([Math.sin(th)*Math.cos(a),Math.sin(th)*Math.sin(a),-Math.cos(th)]);N.push(nn[0],nn[1],nn[2]);C.push(cols[(i+(j>4?1:0))%4]);}}
   for(let j=0;j<sb;j++)for(let i=0;i<sa;i++){const q=j*(sa+1)+i;I.push(q,q+1,q+sa+1,q+1,q+sa+2,q+sa+1);}b.add(P,N,C,I);
   const bk=gBox([0,0,-0.6],[0.7,0.7,0.6]);b.add(bk.P,bk.N,[0.45,0.32,0.20],bk.I);for(const [x,y] of [[0.6,0.6],[0.6,-0.6],[-0.6,0.6],[-0.6,-0.6]])tube(b,[x,y,-1.2],[x*2.2,y*2.2,-4.6],0.03,0.03,[0.3,0.3,0.3],3);LIFE.balloonM=lifeTpl(b);}
  {const b=new MB(),g=[0.16,0.42,0.18];const bd=gBox([0.3,0,-1.25],[1.5,0.55,0.45]);b.add(bd.P,bd.N,g,bd.I);const cb=gBox([-0.7,0,-2.2],[0.75,0.62,0.55]);b.add(cb.P,cb.N,[0.20,0.24,0.28],cb.I);const rf=gBox([-0.7,0,-2.8],[0.85,0.70,0.05]);b.add(rf.P,rf.N,g,rf.I);
   for(const [x,y,r] of [[-0.9,0.85,0.85],[-0.9,-0.85,0.85],[1.35,0.75,0.5],[1.35,-0.75,0.5]]){const w=gBox([x,y,-r],[r,0.2,r]);b.add(w.P,w.N,[0.09,0.09,0.09],w.I);}
   const pl=gBox([-3.0,0,-0.45],[0.9,1.5,0.25]);b.add(pl.P,pl.N,[0.60,0.14,0.10],pl.I);LIFE.tractorM=lifeTpl(b);}
  {let best=null;const seen=new Set();for(let n=-1500;n<=1500;n+=22.5)for(let e=-1500;e<=1500;e+=22.5){const f=fieldAt(n,e),k=f.n0+','+f.e0;if(seen.has(k))continue;seen.add(k);const cn=f.n0+f.sn/2,ce=f.e0+f.se/2,d=Math.hypot(cn,ce);
     if(f.kind==='plough'&&f.safe&&f.sn>=45&&f.se>=45&&d>260&&fieldOpen(cn,ce)&&fieldOpen(f.n0+8,f.e0+8)&&fieldOpen(f.n0+f.sn-8,f.e0+f.se-8)&&(!best||d<best.d))best=Object.assign(f,{d});}
   LIFE.tractor=best;if(best)LIFE.smoke.push(LIFE.dust={p:[best.n0,best.e0,0],parts:[],next:0,rate:0.22,size:[1.2,7],life:7,col:[0.62,0.54,0.42]});}   // the nearest ploughed field with room for it; its dust with the smoke
  LIFE.bat={vp:gl.createBuffer(),vn:gl.createBuffer(),vc:gl.createBuffer(),vt:gl.createBuffer(),ib:gl.createBuffer(),cap:0,n:0,q:[[],[],[]],i1:0,i2:0,i3:0};}
/* (2.33.0) One draw call for all that moves. Until 2.32 every car, parked car, windsock, turbine rotor and the boat was a
   draw call of its own with some twenty uniforms each (up to forty calls a frame near the roads, and as many again for
   their shadows). Now their shapes are kept as arrays (lifeTpl), turned and moved into one buffer each frame (a few
   thousand vertices) and drawn at once; the shadow pass draws the same buffer (the ground's height under each piece in
   aT, as the scenery's). Three groups in a row, so each pass takes a part of the index buffer: what only throws a
   shadow into the view (0), what is seen and throws one (1), what is only seen (2: further off than its shadow is drawn). */
function lifeTpl(b){const c=b.chunks[0];return {P:new Float32Array(c.P),N:new Float32Array(c.N),C:new Float32Array(c.C),I:new Uint16Array(c.I)};}
function lifePut(t,R,T,zg,k){LIFE.bat.q[k].push([t,R,T,zg]);}   // t: a template; R, T: its turn (3x3) and place; zg: the ground's z under it; k: the group
function lifeFlush(gl){const B=LIFE.bat;let nv=0,ni=0;for(const q of B.q)for(const o of q){nv+=o[0].P.length/3;ni+=o[0].I.length;}
  if(nv>B.cap){B.cap=Math.max(4096,nv*2);B.P=new Float32Array(B.cap*3);B.N=new Float32Array(B.cap*3);B.C=new Float32Array(B.cap*3);B.W=new Float32Array(B.cap*2);B.I=new Uint16Array(B.cap*3);}
  const P=B.P,N=B.N,C=B.C,W=B.W,I=B.I;let v=0,ix=0;const ends=[];
  for(const q of B.q){for(const [t,R,T,zg] of q){const p=t.P,n=t.N,m=p.length;if(ix+t.I.length>I.length||v+m/3>65535)break;
      for(let i=0;i<m;i+=3){const o=v*3+i,x=p[i],y=p[i+1],z=p[i+2],a=n[i],b=n[i+1],c=n[i+2];
        P[o]=R[0]*x+R[1]*y+R[2]*z+T[0];P[o+1]=R[3]*x+R[4]*y+R[5]*z+T[1];P[o+2]=R[6]*x+R[7]*y+R[8]*z+T[2];
        N[o]=R[0]*a+R[1]*b+R[2]*c;N[o+1]=R[3]*a+R[4]*b+R[5]*c;N[o+2]=R[6]*a+R[7]*b+R[8]*c;}
      C.set(t.C,v*3);for(let i=0;i<m/3;i++){W[(v+i)*2]=zg;W[(v+i)*2+1]=1;}
      const ti=t.I;for(let i=0;i<ti.length;i++)I[ix+i]=ti[i]+v;ix+=ti.length;v+=m/3;}
    ends.push(ix);q.length=0;}
  B.i1=ends[0];B.i2=ends[1];B.i3=ends[2];B.n=ix;if(!ix)return;
  const up=(buf,a,k)=>{gl.bindBuffer(gl.ARRAY_BUFFER,buf);gl.bufferData(gl.ARRAY_BUFFER,a.subarray(0,v*k),gl.DYNAMIC_DRAW);};up(B.vp,P,3);up(B.vn,N,3);up(B.vc,C,3);up(B.vt,W,2);
  gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,B.ib);gl.bufferData(gl.ELEMENT_ARRAY_BUFFER,I.subarray(0,ix),gl.DYNAMIC_DRAW);}
/* where a car is: along its route and back (it turns round at the ends), to the right of the centre line */
function lifeCar(c,t){const r=c.r,L=r.L;let s=(c.s0+c.v*t)%(2*L),back=false;if(s>L){s=2*L-s;back=true;}
  let i=1;while(i<r.S.length-1&&r.S[i]<s)i++;const a=r.pts[i-1],b=r.pts[i],f=(s-r.S[i-1])/Math.max(1e-6,r.S[i]-r.S[i-1]);
  let dn=b[0]-a[0],de=b[1]-a[1];const l=Math.hypot(dn,de)||1;dn/=l;de/=l;if(back){dn=-dn;de=-de;}
  const n=a[0]+(b[0]-a[0])*f-de*1.8,e=a[1]+(b[1]-a[1])*f+dn*1.8;let h=groundH(n,e);if(Math.abs(n-280)<6&&Math.abs(e-380)<75)h=Math.max(h,0.55);   // on the bridge's deck
  return {n,e,h,psi:Math.atan2(de,dn)};}
/* the parked cars (2.11: beside houses, in the farms' yards, at the hospital's car park; 85_render.js lists them) */
function lifeParked(){if(LIFE.parkedM)return LIFE.parkedM;const rng=makeRng(79),P=[];for(const [n,e,psi,g] of (R3.parked||[]))P.push({n,e,psi,g,m:Math.floor(rng()*LIFE.carM.length)});return LIFE.parkedM=P;}
/* the cars' shadows (2.11): every car within r of the eye, moving or parked, through the renderer's shadow pass */
function lifeShadows(){const B=LIFE.bat;if(!LIFE.ready||!B||!B.i2)return;R3.pr.shd.aTconst=null;drawMesh(R3.pr.shd,B,M4I,0.42,[{o:0,n:B.i2}]);}   // (2.33.0) groups 0 and 1 of the batch lifeDraw built
function lifeDraw(dt,rmax){const gl=R3.gl;if(!gl)return;lifeInit(gl);const t=R3.time,cp=R3.cam.pos,rp=rmax||2000,rc=rmax||2500,P=frustumPlanes(R3.vp),RS=400;   // rmax: only the cars within it, no boat or birds (the chin windows, 2.12.2); RS: shadows of what is nearer
  const grp=(d,vis,rv,rs)=>{const sh=d<rs,dr=vis&&d<rv;return sh&&dr?1:sh?0:dr?2:-1;};
  for(const p of lifeParked()){const k=grp(Math.hypot(p.n-cp[0],p.e-cp[1]),sphereVisible(P,[p.n,p.e,-p.g-1],4),rp,RS);if(k>=0)lifePut(LIFE.carM[p.m],p.R||(p.R=rotZ(p.psi)),[p.n,p.e,-p.g],-p.g,k);}
  // cars
  for(const c of LIFE.cars){const q=lifeCar(c,t),k=grp(Math.hypot(q.n-cp[0],q.e-cp[1]),sphereVisible(P,[q.n,q.e,-q.h-1.5],7),rc,RS);if(k>=0)lifePut(c.m<0?LIFE.truckM:LIFE.carM[c.m],rotZ(q.psi),[q.n,q.e,-q.h],-q.h,k);}
  // (2.33.0) the windsocks and the turbines' rotors (85_render.js lists them), in the same call
  {const w=S.wind,ws=Math.hypot(w[0],w[1]),az=ws>0.2?Math.atan2(w[1],w[0]):WIND.dir*DEG+Math.PI,droop=lerp(65*DEG,3*DEG,clamp(ws/7,0,1)),Rm=mmul(rotZ(az),rotY(-droop));   // windsock: points downwind, droops when calm
   for(const [n,e,hp] of R3.socks){const z=-terrainH(n,e)-hp;if(sphereVisible(P,[n,e,z],6))lifePut(R3.sockT,Rm,[n,e,z],z+hp,2);}
   const ta=ws>0.5?Math.atan2(-w[1],-w[0]):WIND.dir*DEG;R3.turb+=dt*clamp(ws/6,0.15,1)*1.3;const Rt=mmul(rotZ(ta),rotX(R3.turb));   // wind turbines: face the wind, turn with it
   for(const [n,e] of R3.turbines){const g=-terrainH(n,e),k=grp(Math.hypot(n-cp[0],e-cp[1]),sphereVisible(P,[n,e,g-60],75),1e9,900);if(k>=0)lifePut(R3.turbT,Rt,[n,e,g-60],g,k);}}
  // the boat
  if(!rmax){const L=TERRAIN.lake,a=t*0.035,n=L.n+70*Math.cos(a),e=L.e+48*Math.sin(a),psi=Math.atan2(48*Math.cos(a),-70*Math.sin(a));
   if(Math.hypot(n-cp[0],e-cp[1])<3000&&sphereVisible(P,[n,e,-4],9))lifePut(LIFE.boatM,mmul(rotZ(psi),rotX(0.10+0.04*Math.sin(t*1.3))),[n,e,-(L.h+0.4)+0.05*Math.sin(t*1.9)],-L.h,2);}
  if(!rmax){const L=TERRAIN.lake,a=2.4-t*0.027,n=L.n+52*Math.cos(a)-15,e=L.e+88*Math.sin(a),psi=Math.atan2(-88*Math.cos(a),52*Math.sin(a));   // the second boat, the other way round
   if(Math.hypot(n-cp[0],e-cp[1])<3000&&sphereVisible(P,[n,e,-4],9))lifePut(LIFE.boat2M,mmul(rotZ(psi),rotX(-0.09+0.04*Math.sin(t*1.1+1))),[n,e,-(L.h+0.4)+0.05*Math.sin(t*1.7+2)],-L.h,2);
   {const a=t*0.0045+0.8,n=-900+1500*Math.cos(a),e=1900*Math.sin(a),z=-(groundH(n,e)+330+60*Math.sin(t*0.011));if(sphereVisible(P,[n,e,z-12],16))lifePut(LIFE.balloonM,rotZ(t*0.02),[n,e,z],-groundH(n,e),2);}}   // the balloon: round the field 1.5 to 1.9 km out, 270 to 390 m up
  if(LIFE.tractor){const f=LIFE.tractor,m=8,W=(f.rowsE?f.sn:f.se)-2*m,Lr=(f.rowsE?f.se:f.sn)-2*m,rows=Math.max(1,Math.floor(W/3)),per=Lr/2.2,tt=t%(rows*per*2),pass=Math.floor(tt/per)%(rows*2),row=pass<rows?pass:2*rows-1-pass,u=(tt%per)/per,fwd=pass%2===0,al=m+(fwd?u:1-u)*Lr,ac=m+row*3+1.5;   // up and down the rows at 8 km/h
    const n=f.rowsE?f.n0+ac:f.n0+al,e=f.rowsE?f.e0+al:f.e0+ac,psi=(f.rowsE?Math.PI/2:0)+(fwd?0:Math.PI),g=groundH(n,e),k=grp(Math.hypot(n-cp[0],e-cp[1]),sphereVisible(P,[n,e,-g-1.5],6),2500,RS);
    if(k>=0)lifePut(LIFE.tractorM,rotZ(psi),[n,e,-g],-g,k);if(LIFE.dust){LIFE.dust.p[0]=n-3.2*Math.cos(psi);LIFE.dust.p[1]=e-3.2*Math.sin(psi);LIFE.dust.p[2]=-g-0.5;}}
  lifeFlush(gl);{const B=LIFE.bat;if(B.i3>B.i1)drawMesh(R3.pr.lit,B,M4I,1,[{o:B.i1*2,n:B.i3-B.i1}]);}
  if(rmax)return;
  // birds
  {const B=LIFE.birds,P=new Float32Array(B.length*18),N=new Float32Array(B.length*18),hp=S.pos;let k=0;
   for(const b of B){const f=b.f,R=f.R+b.dr,w=11/R,a=b.ph+w*t,g=terrainH(f.n,f.e);
     let p=[f.n+R*Math.cos(a),f.e+R*Math.sin(a),-(g+f.h+b.dh+4*Math.sin(t*0.3+b.ph))];
     const d=vsub(p,hp),dl=vlen(d);b.fl+=((dl<70?1:0)-b.fl)*Math.min(1,dt*(dl<70?2:0.3));   // a helicopter close by: they scatter and climb, and come back slowly
     if(b.fl>0.01)p=vadd(p,vadd(vscl(vnorm(d),b.fl*45),[0,0,-b.fl*20]));
     const hd=[-Math.sin(a),Math.cos(a),0],sd=[Math.cos(a),Math.sin(a),0],flap=Math.sin(t*0.7+b.fp)>0.2||b.fl>0.2?Math.sin(t*9+b.fp):0.15;   // flapping and gliding by turns
     const span=0.9,tipz=-flap*0.45,nose=vadd(p,vscl(hd,0.45)),tail=vadd(p,vscl(hd,-0.35));
     for(const sg of [-1,1]){const tip=vadd(vadd(p,vscl(sd,sg*span)),[0,0,tipz]);for(const v of [nose,tail,tip]){P[k]=v[0];P[k+1]=v[1];P[k+2]=v[2];N[k]=0;N[k+1]=0;N[k+2]=-1;k+=3;}}}
   const bb=LIFE.birdBuf;gl.bindBuffer(gl.ARRAY_BUFFER,bb.vp);gl.bufferData(gl.ARRAY_BUFFER,P,gl.DYNAMIC_DRAW);gl.bindBuffer(gl.ARRAY_BUFFER,bb.vn);gl.bufferData(gl.ARRAY_BUFFER,N,gl.DYNAMIC_DRAW);
   gl.disable(gl.CULL_FACE);drawMesh(R3.pr.lit,bb,M4I);gl.enable(gl.CULL_FACE);}}
/* smoke, after everything opaque: points that grow and fade (alpha per particle in aN.x) */
const VS_SMOKE=`attribute vec3 aP;attribute vec4 aC;attribute vec3 aN;uniform mat4 uMVP;uniform float uScale;varying vec4 vC;varying float vA;
void main(){vec4 c=uMVP*vec4(aP,1.0);gl_Position=c;gl_PointSize=clamp(aC.a*uScale/max(c.w,0.5),1.0,256.0);vC=aC;vA=aN.x;}`;
const FS_SMOKE=`${GLSL_PREC}varying vec4 vC;varying float vA;uniform float uAlpha;void main(){vec2 q=gl_PointCoord-0.5;float r=dot(q,q)*4.0;if(r>1.0)discard;gl_FragColor=vec4(vC.rgb,(1.0-r)*(1.0-r)*uAlpha*vA);}`;
function lifeSmoke(dt){const gl=R3.gl;if(!gl||!LIFE.ready)return;const run=!UI.paused&&!UI.freeze,rng=LIFE.rng,w=R3.windXY||[0,0];const P=[],C=[],A=[];
  for(const s of LIFE.smoke){if(run){s.next-=dt;if(s.next<=0){s.next=s.rate*(0.7+0.6*rng());s.parts.push({p:s.p.slice(),v:[(rng()-0.5)*0.3,(rng()-0.5)*0.3,-1.1-0.4*rng()],age:0});}
      for(const q of s.parts){q.age+=dt;q.v[0]+=(w[0]*0.9-q.v[0])*Math.min(1,dt*0.5);q.v[1]+=(w[1]*0.9-q.v[1])*Math.min(1,dt*0.5);q.v[2]*=Math.exp(-dt*0.15);q.p=vadd(q.p,vscl(q.v,dt));}
      s.parts=s.parts.filter(q=>q.age<s.life);}
    for(const q of s.parts){const f=q.age/s.life;P.push(q.p[0],q.p[1],q.p[2]);C.push(s.col[0],s.col[1],s.col[2],s.size[0]+(s.size[1]-s.size[0])*Math.sqrt(f));A.push((1-f)*Math.min(1,q.age*2),0,0);}}
  const n=P.length/3;if(!n)return;const pr=LIFE.smokeP;gl.useProgram(pr.p);
  gl.bindBuffer(gl.ARRAY_BUFFER,LIFE.sBuf);gl.bufferData(gl.ARRAY_BUFFER,new Float32Array(P),gl.DYNAMIC_DRAW);gl.enableVertexAttribArray(pr.a.aP);gl.vertexAttribPointer(pr.a.aP,3,gl.FLOAT,false,0,0);
  gl.bindBuffer(gl.ARRAY_BUFFER,LIFE.sCBuf);gl.bufferData(gl.ARRAY_BUFFER,new Float32Array(C),gl.DYNAMIC_DRAW);gl.enableVertexAttribArray(pr.a.aC);gl.vertexAttribPointer(pr.a.aC,4,gl.FLOAT,false,0,0);
  gl.bindBuffer(gl.ARRAY_BUFFER,LIFE.sABuf);gl.bufferData(gl.ARRAY_BUFFER,new Float32Array(A),gl.DYNAMIC_DRAW);gl.enableVertexAttribArray(pr.a.aN);gl.vertexAttribPointer(pr.a.aN,3,gl.FLOAT,false,0,0);
  gl.uniformMatrix4fv(pr.u.uMVP,false,R3.vp);gl.uniform1f(pr.u.uScale,(R3.ph||R3.h)*0.9/Math.tan(R3.cam.fov/2)*0.5);gl.uniform1f(pr.u.uAlpha,0.30);
  gl.enable(gl.BLEND);gl.blendFunc(gl.SRC_ALPHA,gl.ONE_MINUS_SRC_ALPHA);gl.depthMask(false);gl.drawArrays(gl.POINTS,0,n);gl.depthMask(true);gl.disable(gl.BLEND);
  gl.disableVertexAttribArray(pr.a.aN);}

/* (2.33.0) Lights: points that glow, all in one call (the smoke's program, added to the picture instead of laid over it).
   Always: the aircraft's own, the red beacon on the cowling flashing 40 times a minute, the red and the green position
   light on the stabiliser's end plates, the white one at the fin, the landing light under the nose. As the sun goes
   under 13° (R3.night): the runway's edge and end lights, the taxiway's blue, the pads' yellow rings, the town's street
   lamps (462: every 32 m along the streets), a lamp at every house, the cars' head and tail lights, the boat's
   masthead light, and the red obstacle lights on the turbines, the pylons, the crane, the stack, the tower and the
   high-rise (the turbines' flashing together). A light further off than its size would show is kept at 3.4 pixels and
   dimmed instead, as a real one is seen long before its lamp can be made out. */
function lightsBuild(){const L=[],gz=(n,e)=>-terrainH(n,e),add=(n,e,z,c,s,k)=>L.push({p:[n,e,z],c,s,k:k||0});
  const W=[1,0.96,0.84],Y=[1,0.80,0.28],R=[1,0.10,0.06],G=[0.2,1,0.35],B=[0.22,0.42,1],WW=[1,0.78,0.48],T=TERRAIN.town;
  for(let n=-900;n<=-100;n+=50)for(const e of [-161,-139])add(n,e,gz(n,e)-0.45,n===-900?G:n===-100?R:W,0.5);   // the runway
  for(let n=-95;n<=-45;n+=12.5)for(const e of [-155.5,-144.5])add(n,e,gz(n,e)-0.3,B,0.3);for(let e=-140;e<=-55;e+=14)for(const n of [-45.5,-34.5])add(n,e,gz(n,e)-0.3,B,0.3);   // the taxiway
  for(let i=0;i<12;i++){const a=i/12*2*Math.PI;add(9*Math.cos(a),9*Math.sin(a),gz(0,0)-0.2,Y,0.35);}   // the pad
  for(const bd of BUILDINGS)if(bd.pad){const z=-groundH(bd.n,bd.e)-bd.h-1.2;for(let i=0;i<8;i++){const a=i/8*2*Math.PI;add(bd.n+13*Math.cos(a),bd.e+13*Math.sin(a),z,Y,0.35);}add(bd.n+bd.w,bd.e+bd.l,z-1.5,R,0.5,1);add(bd.n-bd.w,bd.e-bd.l,z-1.5,R,0.5,1);}
  for(const bd of TOWN_B){const z=-T.h-bd.h;if(bd.pad)for(let i=0;i<8;i++){const a=i/8*2*Math.PI;add(bd.n+10*Math.cos(a),bd.e+10*Math.sin(a),z-0.4,Y,0.35);}
    if(bd.kind==='mast'){add(bd.n,bd.e,z-6.5,R,0.7,1);add(bd.n,bd.e+38,z-1.4,R,0.6,1);}else if(bd.h>40)for(const [a,c] of [[1,1],[-1,-1]])add(bd.n+a*bd.w,bd.e+c*bd.l,z-1.2,R,0.6,1);}
  for(let k=0;k<=10;k++)for(let m=0;m<=20;m++){add(T.n0+64*k+5.5,T.e0+32*m,-T.h-7.5,WW,0.55);add(T.n0+32*m,T.e0+64*k+5.5,-T.h-7.5,WW,0.55);}   // the streets
  for(const [n,e] of (R3.houses||[]))add(n+1.5,e+1.5,gz(n,e)-2.4,WW,0.4);
  for(const f of farmSites())add(f.n+3,f.e+3,gz(f.n,f.e)-4.5,WW,0.6);
  for(let i=0;i<4;i++)add(-130+21,150+i*44,gz(-130,150+i*44)-9.5,W,0.7);add(-70,55,gz(-70,55)-15.2,R,0.6,1);add(-70,-80,gz(-70,-80)-4.2,W,0.6);   // the hangars' doors, the tower, the fuel station
  for(const [n,e] of (R3.turbines||[]))add(n,e,gz(n,e)-61.8,R,0.9,2);
  for(const [n,e] of [[1180,-260],[1160,-20],[1140,220],[1120,460],[1100,700]])add(n,e,gz(n,e)-24.6,R,0.5,1);   // the valley line's pylons
  add(-2100,-1150,gz(-2100,-1150)-40.6,R,0.8,1);add(-2100,-1150,gz(-2100,-1150)-20,R,0.6,1);   // the stack
  add(409.5,600,gz(400,600)-27.5,R,0.4,1);   // the church's spire
  return L;}
function lifeLights(){const gl=R3.gl;if(!gl||!LIFE.ready||!LIFE.smokeP)return;const ng=R3.night||0,t=R3.time,cp=R3.cam.pos,sc=(R3.ph||R3.h)*0.9/Math.tan(R3.cam.fov/2)*0.5,P=[],C=[],A=[];
  const put=(x,y,z,c,s,a)=>{const d=Math.hypot(x-cp[0],y-cp[1],z-cp[2]);if(d>7000||a<=0.01)return;const sz=s*2.2,smin=3.4*d/sc,k=Math.min(1,sz/smin);P.push(x,y,z);C.push(c[0],c[1],c[2],Math.max(sz,smin));A.push(a*(0.45+0.55*k),0,0);};   // (the glow 2.2 times the lamp)
  {const R=qmat(S.q),at=(b,c,s,a)=>{const w=vadd(S.pos,mrot(R,b));put(w[0],w[1],w[2],c,s,a);},day=0.55+0.45*ng,on=S.eng&&S.eng.e&&S.eng.e.some(e=>e.on||e.startT>0)||S.rot.Om>5;   // the aircraft's own, with the electrics on
   if(on){at([-4.9,-1.37,-0.42],[1,0.10,0.06],0.22,day);at([-4.9,1.37,-0.42],[0.15,1,0.3],0.22,day);at([-7.08,0,-1.6],[1,1,0.95],0.20,day*0.8);
     if((t*0.667)%1<0.12)at([-1.6,0,-1.46],[1,0.12,0.08],0.55,1);   // the beacon
     if(cfg.view!=='cockpit')at([2.98,0,0.68],[1,0.98,0.90],0.45,0.5+0.5*ng);}}
  if(ng>0.02){const L=LIFE.lights||(LIFE.lights=lightsBuild()),fl=(t*0.5)%1<0.5?1:0.12;
    for(const l of L)put(l.p[0],l.p[1],l.p[2],l.c,l.s,ng*(l.k===2?fl:l.k===1?0.9:1));
    for(const c of LIFE.cars){const q=lifeCar(c,t);if(Math.abs(q.n-cp[0])+Math.abs(q.e-cp[1])>3500)continue;const cs=Math.cos(q.psi),sn=Math.sin(q.psi),f=c.m<0?5.6:2.2;
      for(const y of [-0.6,0.6])put(q.n+cs*f-sn*y,q.e+sn*f+cs*y,-q.h-0.7,[1,0.97,0.85],0.35,ng);put(q.n-cs*f,q.e-sn*f,-q.h-0.75,[1,0.08,0.05],0.45,ng*0.8);}
    {const Lk=TERRAIN.lake,a=t*0.035;put(Lk.n+70*Math.cos(a),Lk.e+48*Math.sin(a),-(Lk.h+8.2),[1,1,0.95],0.3,ng);}}
  const n=P.length/3;if(!n)return;const pr=LIFE.smokeP;gl.useProgram(pr.p);
  gl.bindBuffer(gl.ARRAY_BUFFER,LIFE.sBuf);gl.bufferData(gl.ARRAY_BUFFER,new Float32Array(P),gl.DYNAMIC_DRAW);gl.enableVertexAttribArray(pr.a.aP);gl.vertexAttribPointer(pr.a.aP,3,gl.FLOAT,false,0,0);
  gl.bindBuffer(gl.ARRAY_BUFFER,LIFE.sCBuf);gl.bufferData(gl.ARRAY_BUFFER,new Float32Array(C),gl.DYNAMIC_DRAW);gl.enableVertexAttribArray(pr.a.aC);gl.vertexAttribPointer(pr.a.aC,4,gl.FLOAT,false,0,0);
  gl.bindBuffer(gl.ARRAY_BUFFER,LIFE.sABuf);gl.bufferData(gl.ARRAY_BUFFER,new Float32Array(A),gl.DYNAMIC_DRAW);gl.enableVertexAttribArray(pr.a.aN);gl.vertexAttribPointer(pr.a.aN,3,gl.FLOAT,false,0,0);
  gl.uniformMatrix4fv(pr.u.uMVP,false,R3.vp);gl.uniform1f(pr.u.uScale,sc);gl.uniform1f(pr.u.uAlpha,1.0);
  gl.enable(gl.BLEND);gl.blendFunc(gl.SRC_ALPHA,gl.ONE);gl.depthMask(false);gl.drawArrays(gl.POINTS,0,n);gl.depthMask(true);gl.disable(gl.BLEND);gl.blendFunc(gl.SRC_ALPHA,gl.ONE_MINUS_SRC_ALPHA);
  gl.disableVertexAttribArray(pr.a.aN);}
