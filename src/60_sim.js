/* ═══════════════ SIMULATION ═══════════════ */
const DT=1/360;                                   // 55 steps per rotor revolution at 100 % NR
const cfg={
  mass:2500, cgx:0.0, dT:0, qnh:1013,             // aircraft & atmosphere
  sas:true, attHold:true, hdgHold:true, hoverAssist:false, assistK:1, cycLaw:'auto',   // stability augmentation (training aids); assistK blends hover assist with the raw stick; cycLaw: above 45 kt rate command (2.13.1) or attitude command
  kbdCol:'metered', kbdPed:'heading', pedRate:25,            // keyboard pilot models; yaw rate per pedal key, °/s
  mouse:true, handFeel:true, mouseMode:'stick', mouseTravel:1600, mouseCurve:'linear', mouseButtons:'look', pedSet:'auto', cockpitOnly:false, realPanel:false, padDead:0.06, padCurve:'mild', padCyc:'normal', padColSpd:'normal', padPed:'rate', padLook:'both',   // px of mouse movement for full stick (real stick: 80 mm lateral, 108 mm longitudinal per side)
  view:'cockpit', hud:true, rotorDisc:true, fpm:true, predict:true, gpBar:true, colBar:true, landPt:true, predictT:'auto', sound:true,volume:70, cloud:0.4,tod:11,vis:12,apr:'off',
  engFail:'none',
  profile:'beginner', weather:'calm',   // (2.14) the setup's profile and weather preset ('custom' once a setting differs)
};
const IN={col:0.45,lon:0,lat:0,ped:0,             // controls after the pilot models, [0..1] / [-1..1]
          raw:{col:0.45,lon:0,lat:0,ped:0},       // device values
          trimLon:0,trimLat:0,trimPed:0};
let S=null;
function newState(){
  return {
    t:0,frame:0,pos:[0,0,-1.30],vb:[0,0,0],q:qfromEuler(0,0,0),om:[0,0,0],omd:[0,0,0],
    rot:rotorState(H.rotor),fen:fenState(),eng:engState(H.eng),
    ctl:{col:0.45,lon:0,lat:0,ped:0},
    rho:1.225,aS:340,wind:[0,0,0],windB:[0,0,0],
    hAGL:0,gear:{contact:0,minH:0,maxSink:0,tail:false},onGround:true,
    NR:100,Pload:0,Pavail:0,Fb:[0,0,0],Mb:[0,0,0],
    ias:0,tas:0,vs:0,alt:0,eul:[0,0,0],nz:1,ay:0,
    crash:'',incident:null,touch:{air:false,vs:0},fuelBurn:0,m:cfg.mass,
    stats:{air:0,maxFli:0,minNr:200,maxNr:0,maxIas:0,maxBank:0,maxSink:0,touchVs:0,landings:0,incidents:0},tether:null,
    log:[],logT:0,logFreeze:0,
  };
}
function placeAt(n,e,altAGL,psi,ias){
  S=newState();
  const hg=terrainH(n,e);
  S.pos=[n,e,-(hg+altAGL+(altAGL<0.5?1.30:1.30))];
  S.q=qfromEuler(0,0,psi);
  S.vb=[ias*KT,0,0];
  S.onGround=altAGL<0.5;
  if(altAGL>0.5){S.rot.lam0=0.05;IN.col=0.52;S.ctl.col=0.52;}else{IN.col=0.05;S.ctl.col=0.05;}
  IN.lon=IN.lat=IN.ped=0;IN.trimLon=IN.trimLat=IN.trimPed=0;
  S.eng.int=0;for(const en of S.eng.e){en.P=altAGL>0.5?220e3:15e3;en.N1=80;en.on=true;en.fail=false;en.startT=0;en.sw='flight';en.dir=-1;en.TOT=altAGL>0.5?560:490;en.fault=null;en.damaged=false;}S.eng.brake=false;
  windReset();
  return S;
}
function reset(kind){
  if(kind==='cold'){placeAt(0,0,0,0,0);S.rot.Om=0;S.rot.lam0=0;S.eng.brake=true;for(const en of S.eng.e){en.on=false;en.P=0;en.N1=0;en.sw='off';en.dir=1;en.TOT=atmo(0,cfg.dT).T-273.15;}for(let k=0;k<H.rotor.N;k++)S.rot.beta[k]=-0.03;return S;}
  if(kind==='hover')return placeAt(0,0,3,0,0);
  if(kind==='high')return placeAt(-200,0,1000*FT,0,0);
  if(kind==='cruise')return placeAt(-1500,0,1500*FT,0,100);
  if(kind==='approach')return placeAt(-900,0,500*FT,0,70);
  return placeAt(0,0,0,0,0);   // pad
}
function inertia(){const I=H.I.slice();const k=S.m/H.m;for(let i=0;i<9;i++)I[i]*=k;return I;}
function inv3(a){const[a0,a1,a2,a3,a4,a5,a6,a7,a8]=a;const d=a0*(a4*a8-a5*a7)-a1*(a3*a8-a5*a6)+a2*(a3*a7-a4*a6);
  return[(a4*a8-a5*a7)/d,(a2*a7-a1*a8)/d,(a1*a5-a2*a4)/d,(a5*a6-a3*a8)/d,(a0*a8-a2*a6)/d,(a2*a3-a0*a5)/d,(a3*a7-a4*a6)/d,(a1*a6-a0*a7)/d,(a0*a4-a1*a3)/d];}

function step(dt){
  const m=Math.max(H.mEmpty,cfg.mass-S.fuelBurn), rt=H.rotor, R=qmat(S.q);
  S.m=m;
  /* ---- Atmosphere and wind at the aircraft ---- */
  S.alt=-S.pos[2];
  const at=atmo(S.alt,cfg.dT); S.rho=at.rho; S.aS=at.a;
  const hg=terrainH(S.pos[0],S.pos[1]); S.hAGL=S.alt-hg-1.30;   // skid height above ground
  const vNED=mrot(R,S.vb);
  {const vN=mrot(R,S.vb),w0=S.wind||[0,0,0];S.wind=windAt(dt,Math.hypot(vN[0]-w0[0],vN[1]-w0[1],vN[2]-w0[2]),S.hAGL+1.3,S.pos);}   // (2.17.1) the eddies pass at the speed through the air; the terrain under the wind
  S.windB=mrotT(R,S.wind);
  /* ---- Actuators: hydraulic servos, full travel in 0.45 s, and a
     first-order lag (time constant H.ctlTau) for the linkage and servo
     valve at small amplitude ---- */
  const rate=dt/0.45, kf=Math.min(1,dt/Math.max(H.ctlTau||0,dt));
  const srv=(cur,cmd,r)=>approach(cur,cur+(cmd-cur)*kf,r);
  S.ctl.col=srv(S.ctl.col,clamp(IN.col,0,1),rate);
  let lonCmd=sat(IN.lon,1);   // (2.16) H.lonDelay: the pitch channel's equivalent delay, a short ring of the last commands
  if(H.lonDelay>0){const n=Math.max(1,Math.round(H.lonDelay/dt)),B=S.lonBuf||(S.lonBuf=[]);B.push(lonCmd);while(B.length>n)B.shift();lonCmd=B[0];}
  S.ctl.lon=srv(S.ctl.lon,lonCmd,2*rate);
  S.ctl.lat=srv(S.ctl.lat,sat(IN.lat,1),2*rate);
  S.ctl.ped=srv(S.ctl.ped,sat(IN.ped,1),2*rate);
  const th0=rt.col0+S.ctl.col*(rt.col1-rt.col0);
  /* ---- Main rotor ---- */
  const hubW=vadd(S.pos,mrot(R,rt.hub));
  const hubAGL=-(hubW[2]+terrainH(hubW[0],hubW[1]));
  const st=S.rot;
  const Qdrive=S.eng.Qmast;   // the airframe reacts the torque in the main-rotor mast only
  const thLon=rt.lonC+S.ctl.lon*rt.lonH;                               // linear gearing, range centred forward
  rotorStep(rt,st,dt,S.vb,S.om,S.omd,S.windB,S.rho,S.aS,hubAGL,th0,thLon,S.ctl.lat*rt.lat,Qdrive);
  /* ---- Fenestron ---- */
  const wakeT=1.2*st.lam0*st.Om*rt.R*sm(0.10,0.02,st.mu);          // rotor wake at the tail, hover to transition
  const fe=fenStep(H.fen,S.fen,dt,S.vb,S.om,S.windB,S.rho,S.aS,st.Om,S.ctl.ped,wakeT,rt.s);
  /* ---- Engines and rotor speed ----
     I Om' = Q_drive - Q_rotor - Q_fen(referred) - Q_accessories */
  S.NR=st.Om/rt.Om0*100;
  const Pfen=Math.max(0,S.fen.P);
  S.Pload=st.P+Pfen;                                                    // aerodynamic load: rotor and Fenestron
  const Qaux=H.eng.acc/rt.Om0+H.eng.qFric*Math.min(1,st.Om/2);   // gearbox accessories (constant torque) and friction
  S.Peng=(S.Pload+Qaux*st.Om)/(1-H.eng.mesh);   // what the engines must deliver: plus accessories, friction and the gear mesh losses
  /* one-revolution averages of thrust and power (diagnostics: the 4/rev of a
     four-bladed rotor at speed aliases when sampled at a few hertz) */
  {const n=Math.round(2*Math.PI/(rt.Om0*dt)),b=S.revAvg||(S.revAvg={T:new Float64Array(n),P:new Float64Array(n),i:0,sT:0,sP:0,n:0});
   const i=b.i%b.T.length;b.sT+=st.T-b.T[i];b.sP+=S.Peng-b.P[i];b.T[i]=st.T;b.P[i]=S.Peng;b.i=i+1;b.n=Math.min(b.n+1,b.T.length);
   S.Tbar=b.sT/b.n;S.Pbar=b.sP/b.n;}
  /* Run-up only: below 60 % NR the torque the turbine can pass is limited.
     Above that there is no cap: a drooping rotor in an overpitch must
     still get full power, the FLI sits at the limit while NR bleeds. */
  const qCap=S.NR<60?H.eng.qMax+Math.pow(S.NR/60,3)*26000:1e9;
  const lapse=H.eng.thk*(at.p/101325)*Math.pow(at.T/288.15,-H.eng.thb);   // turbine power in the present air
  S.eng.oat=at.T-273.15;   // (2.16) for the turbine outlet temperature
  const Ptot=engStep(H.eng,S.eng,dt,S.NR,S.Peng,0,(IN.col-S.ctl.col),qCap*Math.max(st.Om,1)+H.eng.idle*2,lapse);
  const Qeng=Math.min(Math.max(0,Ptot)/Math.max(st.Om,5),qCap);                  // freewheel
  const Qmesh=H.eng.mesh*Math.max(Qeng,Pfen/Math.max(st.Om,5)+H.eng.acc/rt.Om0);   // mesh losses on the torque the gearbox passes
  const Qload=st.Q+Pfen/Math.max(st.Om,5)+Qaux+Qmesh;
  S.eng.Qdrive=Qeng;
  /* Torque in the mast = what the gearbox passes to the main rotor. The
     tail drive, the accessories and the friction are internal to the
     airframe; only the mast torque is reacted in yaw. (Until 1.7 the whole
     engine torque was, which made the pedal margins pessimistic.) */
  S.eng.Qmast=Qeng-Pfen/Math.max(st.Om,5)-Qaux-Qmesh;
  /* The rotor turns relative to the airframe; its angular momentum is
     absolute. A yaw acceleration in the rotor's sense takes relative rotor
     speed away (the airframe turns under the rotor), the governor puts it
     back, and its torque reaction resists the yaw: a governed rotor adds
     its polar inertia to the yaw axis. Shaft axis in body: (-sin tilt, 0, cos tilt). */
  const omdShaft=-Math.sin(rt.tilt)*S.omd[0]+Math.cos(rt.tilt)*S.omd[2];
  st.Om=Math.max(0,st.Om+((Qeng-Qload)/rt.Ir-rt.s*omdShaft)*dt);
  if(S.eng.brake)st.Om=Math.max(0,st.Om-dt*0.05*rt.Om0);   // (2.16) the rotor brake: 5 % NR a second down to standstill
  // fuel: burned mass comes off the take-off mass
  S.fuelBurn+=Ptot/3.6e6*H.eng.sfc*dt;
  S.Pavail=S.eng.Pavail;
  /* ---- Fuselage, empennage, gear, gravity ---- */
  const va=vsub(S.vb,S.windB);
  const fu=fuselage(H.fus,va,S.rho,st.T,S.om,st.chi);
  /* (2.32.0) the downwash at the stabiliser beyond the 1 g wake (H.fus.stab.kw): the induced velocity is proportional to the thrust
     at a given airspeed, so the thrust above the weight adds vi·(T-W)/T; it reaches the stabiliser after the time the air takes to
     travel there (a lag of |x|/V). The 1 g part is in the stabiliser's incidence; above 25-45 kt only (below, the wake model in
     stabiliser() has the whole of it). */
  let dwx=0;{const sb=H.fus.stab,V=Math.hypot(va[0],va[2]),f=sb.kw?sm(25*KT,45*KT,V):0;
    if(f>0){const W=S.m*9.81,vi=st.lam0*st.Om*rt.R,tgt=sb.kw*f*2*vi/Math.max(st.T,0.3*W)*(st.T-W),tau=Math.max(0.03,Math.abs(sb.x)/Math.max(V,10));
      S.dwS=S.dwS===undefined?tgt:S.dwS+(tgt-S.dwS)*Math.min(1,dt/tau);dwx=S.dwS;}else S.dwS=0;}
  const sb=stabiliser(H.fus,S.vb,S.om,S.windB,S.rho,st.lam0,st.Om*rt.R,st.mu,dwx);
  const fi=fin(H.fus,S.vb,S.om,S.windB,S.rho,rt.s);
  const ge=gearStep(H.gear,S,R);
  const gB=mrotT(R,[0,0,9.81*m]);
  /* Training tether: a stiff spring-damper on the CG to a point on the
     ground plane. The aircraft can pitch and roll but not translate: the
     stick-to-attitude link can be learned without the consequences. */
  let Ft=[0,0,0];
  if(S.tether){const k=m*10,c=2*0.7*Math.sqrt(k*m);const dN=S.pos[0]-S.tether[0],dE=S.pos[1]-S.tether[1];
    const Fn=[-k*dN-c*vNED[0],-k*dE-c*vNED[1],0];Ft=mrotT(R,Fn);}
  S.ftet=S.tether?[Ft[0]/m,Ft[1]/m,Ft[2]/m]:null;   // (2.35.0) the pole's push, which the cues leave out: they show what the rotor would do to a free aircraft
  const F=[st.F[0]+fe.F[0]+fu.F[0]+sb.F[0]+fi.F[0]+ge.F[0]+gB[0]+Ft[0],
           st.F[1]+fe.F[1]+fu.F[1]+sb.F[1]+fi.F[1]+ge.F[1]+gB[1]+Ft[1],
           st.F[2]+fe.F[2]+fu.F[2]+sb.F[2]+fi.F[2]+ge.F[2]+gB[2]+Ft[2]];
  const cgOff=[cfg.cgx,0,0];                                   // CG shift: moves every arm
  const M=[st.M[0]+fe.M[0]+fu.M[0]+sb.M[0]+fi.M[0]+ge.M[0],
           st.M[1]+fe.M[1]+fu.M[1]+sb.M[1]+fi.M[1]+ge.M[1],
           st.M[2]+fe.M[2]+fu.M[2]+sb.M[2]+fi.M[2]+ge.M[2]];
  const Mc=vsub(M,vcross(cgOff,vsub(F,gB)));
  S.Fb=F;S.Mb=Mc;S.Mz={rot:st.M[2],fen:fe.M[2],fus:fu.M[2],stab:sb.M[2],fin:fi.M[2],gear:ge.M[2]};   // yaw moment budget (diagnostics)
  S.Fy={rot:st.F[1],fen:fe.F[1],fus:fu.F[1],stab:sb.F[1],fin:fi.F[1],grav:gB[1]};S.Mx={rot:st.M[0],fen:fe.M[0],fus:fu.M[0],stab:sb.M[0],fin:fi.M[0]};   // side force and roll budget (diagnostics)
  /* ---- Rigid body: I w' + w x (I w + H_rotor) = M ---- */
  const I=inertia(), Iinv=inv3(I);
  /* Gyroscopic term of the rotating parts that are rigidly attached: hub
     and gearbox only. The blades' angular momentum reaches the body
     through the flap hinges, and that path is already in the flap
     equation (the Coriolis term) and the transmitted hinge moments;
     adding the blade inertia here would count the precession twice. */
  const Hrot=mrot(rt.Rbh,[0,0,rt.s*rt.Ihub*st.Om]);
  const Iw=mrot(I,S.om);
  const gyro=vcross(S.om,vadd(Iw,Hrot));
  S.omd=mrot(Iinv,vsub(Mc,gyro));
  const acc=vsub(vscl(F,1/m),vcross(S.om,S.vb));
  S.nz=-(acc[2]-gB[2]/m+ (vcross(S.om,S.vb))[2])/9.81; S.ay=(F[1]-gB[1])/m; S.ax=(F[0]-gB[0])/m;   // specific force
  S.om=vadd(S.om,vscl(S.omd,dt));
  S.vb=vadd(S.vb,vscl(acc,dt));
  S.q=qstep(S.q,S.om,dt);
  S.pos=vadd(S.pos,vscl(mrot(qmat(S.q),S.vb),dt));
  /* ---- Derived, ground state, blade strike ---- */
  S.eul=qtoEuler(S.q);
  S.tas=vlen(va);
  /* (2.16.6) The indicated airspeed as the pitot reads it: the whole flow within 20° of the tube's axis, less
     beyond, nothing from the side or from behind. Until now it was the whole airspeed vector, so a vertical
     descent of 4200 fpm read 41 kt: the vortex-ring warning (below 30 kt) could not fire in a deep ring, and the
     forward-flight laws took a steep descent for forward flight (test/stress.js S18). */
  {const ang=Math.acos(clamp(va[0]/Math.max(S.tas,1e-6),-1,1)),k=ang<20*DEG?1:ang<90*DEG?Math.cos((ang-20*DEG)*9/7):0;S.ias=S.tas*k*Math.sqrt(S.rho/1.225);}
  S.vs=-vNED[2];
  S.gear=ge;
  const wasGround=S.onGround; S.onGround=ge.contact>0;
  if(S.onGround&&!wasGround){S.touch={air:false,vs:ge.maxSink,t:S.t};S.stats.touchVs=ge.maxSink;S.stats.landings++;}
  if(!S.onGround){S.stats.air+=dt;S.stats.maxFli=Math.max(S.stats.maxFli,S.eng.fli);S.stats.minNr=Math.min(S.stats.minNr,S.NR);S.stats.maxNr=Math.max(S.stats.maxNr,S.NR);S.stats.maxIas=Math.max(S.stats.maxIas,S.ias);S.stats.maxBank=Math.max(S.stats.maxBank,Math.abs(S.eul[0]));S.stats.maxSink=Math.max(S.stats.maxSink,-S.vs);}
  if(!S.crash){
    // main rotor tips against the terrain
    for(let k=0;k<rt.N;k++){
      const psi=st.psi+2*Math.PI*k/rt.N, b=st.beta[k];
      const ph=[-Math.cos(psi)*rt.R*Math.cos(b),-rt.s*Math.sin(psi)*rt.R*Math.cos(b),-rt.R*Math.sin(b)];
      const pw=vadd(S.pos,mrot(R,vadd(rt.hub,mrot(rt.Rbh,ph))));
      if(pw[2]+terrainH(pw[0],pw[1])>0){S.crash='Blade strike';break;}
      if(S.hAGL<26&&pw[2]+groundH(pw[0],pw[1])+canopyH(pw[0],pw[1])>0){S.crash='Blade strike: trees';break;}   // (2.9) the forest's canopy
    }
    if(ge.contact&&(Math.abs(S.eul[0])>0.9||Math.abs(S.eul[1])>0.9))S.crash='Rolled over';
    if(ge.contact&&inLake(S.pos[0],S.pos[1]))S.crash='Ditched in the lake';
    if(ge.contact&&inRiver(S.pos[0],S.pos[1]))S.crash='Ditched in the river';
    /* wires (2.9): one passing through the disc (within the rotor radius of the hub and 0.8 m of its plane: the
       closest point with the height scaled by R/0.8) or within 1.6 m of the cabin */
    {const hb=vadd(S.pos,mrot(R,rt.hub)),kz=rt.R/0.8;
     for(const w of WIRES){if(hb[0]<Math.min(w[0],w[3])-7||hb[0]>Math.max(w[0],w[3])+7||hb[1]<Math.min(w[1],w[4])-7||hb[1]>Math.max(w[1],w[4])+7)continue;
       const near=(p,k)=>{const a=[w[0],w[1],-w[2]*k],b=[w[3],w[4],-w[5]*k],q=[p[0],p[1],p[2]*k],ab=vsub(b,a),t=clamp(vdot(vsub(q,a),ab)/vdot(ab,ab),0,1);return vlen(vsub(q,vadd(a,vscl(ab,t))));};
       if(near(hb,kz)<rt.R||near(S.pos,1)<1.6){S.crash='Wire strike';break;}}}
    if(ge.contact&&ge.maxSink>6)S.crash='Crash landing';
  }
  if(S.crash){st.Om=Math.max(0,st.Om-dt*8);for(const en of S.eng.e)en.fail=true;}
  S.t+=dt;S.frame++;
  logger(dt);
}
/* ---- Logger (20 s at 60 Hz) with the incident detector ---- */
const LOG_HZ=60,LOG_N=20*LOG_HZ;
function logger(dt){
  S.logT+=dt;if(S.logT<1/LOG_HZ)return;S.logT-=1/LOG_HZ;
  const st=S.rot;
  const rec={t:S.t,alt:S.alt,agl:S.hAGL,ias:S.ias/KT,vs:S.vs/FPM,nr:S.NR,fli:S.eng.fli,
    phi:S.eul[0]*RAD,th:S.eul[1]*RAD,psi:S.eul[2]*RAD,p:S.om[0]*RAD,q:S.om[1]*RAD,r:S.om[2]*RAD,
    col:S.ctl.col,lon:S.ctl.lon,lat:S.ctl.lat,ped:S.ctl.ped,T:st.T,P:S.Pload,vrs:st.vrs,stall:st.stall,ge:st.ge,
    fen:S.fen.stall,nz:S.nz,mu:st.mu,vy:S.vb[1],n:S.pos[0],e:S.pos[1],d:S.pos[2],u:S.vb[0],w:S.vb[2],rpsi:st.psi,b0:st.beta[0],b1:st.beta[1],b2:st.beta[2],b3:st.beta[3],lam0:st.lam0,cont:S.gear.contact,mode:S.eng.mode,crash:S.crash?1:0,
    /* (2.23.0) the pilot's hands and feet (the devices, before the laws), what the laws commanded, the datum, and which law flew:
       a flight log alone explains a reaction now (until 2.22.1 only the controls at the rotor were logged) */
    pl:IN.raw?IN.raw.lon:0,pr:IN.raw?IN.raw.lat:0,pp:IN.raw?IN.raw.ped:0,pc:IN.raw?IN.raw.col:0,yc:IN.raw&&IN.raw.yawCmd?IN.raw.yawCmd*RAD:0,
    cl:IN.lon,cr:IN.lat,cp:IN.ped,tl:typeof TRIM!=='undefined'?TRIM.lon:0,tr:typeof TRIM!=='undefined'?TRIM.lat:0,tp:typeof TRIM!=='undefined'?TRIM.ped:0,
    law:typeof SAS!=='undefined'?(SAS.mode||'-')+(SAS.rc?'/rc':''):'-',yl:typeof SAS!=='undefined'?(SAS.yawLaw||'-'):'-',dev:IN.raw&&IN.raw.dev||'-',
    aoa:st.aoa.map(a=>Float32Array.from(a))};   // per-blade angles of attack: the rotor map in the replay
  if(S.logFreeze>0){S.logFreeze-=1/LOG_HZ;}
  else{S.log.push(rec);if(S.log.length>LOG_N)S.log.shift();}
  incidentCheck(rec);
}
/* The detector names the mechanism, not just the symptom. Each rule is
   the textbook condition; the message tells the pilot what the rotor is
   doing and the standard recovery. */
const INC_RULES=[
  {id:'tailfail',test:r=>S.fen.failed&&!S.onGround,
   text:r=>`Tail drive failure: no anti-torque. In the hover, lower the collective at once (less torque, less spin) and land. In cruise keep the airspeed, the fin holds the nose; plan a run-on landing and close the throttles at touchdown if the yaw cannot be held.`},
  {id:'vrs',test:r=>r.vrs>0.65&&r.vs<-500&&r.ias<30,   // (2.41.0) the developed ring (about 0.4 vh); the lamp lights earlier, at its onset
   text:r=>`Vortex ring state: sinking ${(-r.vs).toFixed(0)} fpm at ${r.ias.toFixed(0)} kt, the rotor is recirculating its own wake. More collective alone does not stop it. Recover as Airbus advises: forward cyclic decisively to gain airspeed, collective up as power allows. With no room ahead (Vuichard): take-off power, lateral cyclic to a 15–20° bank toward the side the Fenestron pushes (${H.rotor.s<0?'right with this counterclockwise rotor':'left with a clockwise rotor'}), ${H.rotor.s<0?'left':'right'} pedal to hold the heading.`},
  {id:'lownr',test:r=>r.nr<H.nr.minPowerOn-2.5&&r.fli>9.5&&S.eng.mode!=='start',
   text:r=>`Rotor speed ${r.nr.toFixed(1)} %: the collective demands more power than ${S.eng.mode==='oei'?'one engine':'the engines'} can deliver (FLI ${r.fli.toFixed(1)}). Lower the collective to recover NR, then trade airspeed for height.`},
  {id:'lownrauto',test:r=>r.nr<H.nr.minAuto&&r.fli<3&&S.eng.mode!=='off'&&S.eng.mode!=='start'&&!S.onGround,
   text:r=>`Rotor speed ${r.nr.toFixed(1)} % in autorotation: the disc is not driven enough. Lower the collective, aft cyclic to load the rotor.`},
  {id:'overspeed',test:r=>r.nr>H.nr.maxAuto||(r.nr>H.nr.maxPowerOn+0.5&&r.fli>1.5),
   text:r=>`Rotor overspeed ${r.nr.toFixed(1)} % (limits ${r.fli>1.5?H.nr.maxPowerOn+' % power on':H.nr.maxAuto+' % power off'}): raise the collective to load the disc.`},
  {id:'toptime',test:r=>S.eng.mode==='twin'&&S.eng.tAbove>H.eng.tTop,
   text:r=>`Take-off power for more than ${H.eng.tTop/60} minutes: time limit exceeded. Reduce to maximum continuous power (FLI 10).`},
  {id:'oei30',test:r=>S.eng.mode==='oei'&&S.eng.tAbove30>H.eng.tOei30,
   text:r=>`OEI 30-second rating exceeded: more than 30 s above the 2-minute rating (FLI 11). Reduce power now; within the remaining 2 minutes fly away or land.`},
  {id:'oei2',test:r=>S.eng.mode==='oei'&&S.eng.tAbove>H.eng.tOei2,
   text:r=>`OEI 2-minute rating exceeded: above OEI maximum continuous power (FLI 10) for more than 2.5 minutes in all. The remaining engine is beyond its time limit; land as soon as possible.`},
  {id:'rbs',test:r=>r.stall>0.28&&r.ias>90,
   text:r=>`Retreating blade stall at ${r.ias.toFixed(0)} kt: the retreating side of the disc is beyond its stall angle, the nose pitches up and the aircraft rolls toward the retreating side. Reduce collective and airspeed, ease the g.`},
  {id:'fen',test:r=>r.fen>0.6&&Math.abs(r.ped)>0.9,
   text:r=>`Fenestron at its limit: pedal ${(r.ped*100).toFixed(0)} %, blades stalled. Yaw authority is gone until power comes off or airspeed comes on. Reduce collective, get the nose into wind.`},
  {id:'overtorque',test:r=>r.fli>(S.eng.mode==='oei'?12.4:11.5),
   text:r=>`Above the ${S.eng.mode==='oei'?'OEI 30-second':'take-off'} limit (FLI ${r.fli.toFixed(1)}): overtorque. Lower the collective.`},
  {id:'rollover',test:r=>S.onGround&&S.gear.contact<4&&S.gear.contact>0&&Math.abs(r.phi)>7&&Math.sign(r.p)===Math.sign(r.phi)&&Math.abs(r.p)>4,
   text:r=>`Dynamic rollover: pivoting on one skid at ${Math.abs(r.phi).toFixed(0)}° with the rotor pulling sideways. Lower the collective smoothly. Cyclic alone cannot stop it once the critical angle is passed.`},
  {id:'hard',test:r=>S.touch&&S.touch.t&&S.t-S.touch.t<0.5&&S.touch.vs>H.gear.hardVs&&!S.touch.air,
   text:r=>`Hard landing: ${(S.touch.vs/FPM).toFixed(0)} fpm at touchdown.`},
  /* (2.17.1) the start's limits (35_fenestron.js): a hot start, a hung start, a turbine damaged by one */
  {id:'engdmg',test:r=>S.eng.e.some(en=>en.damaged&&!en.dmgSaid&&(en.dmgSaid=true)),text:r=>{const i=S.eng.e.findIndex(en=>en.damaged);return `ENG ${i+1} overtemperature in the start (${Math.round(S.eng.e[i].peakTOT)} °C, above 875 °C for more than 2 s): the turbine is damaged and the engine is out. Restore repairs it.`;}},
  {id:'hotstart',test:r=>S.eng.e.some(en=>en.on&&en.startT>0&&en.TOT>760),text:r=>{const i=S.eng.e.findIndex(en=>en.on&&en.startT>0&&en.TOT>760);return `Hot start, ENG ${i+1}: TOT ${Math.round(S.eng.e[i].TOT)} °C, above the 760 °C of a start (875 °C for 2 s at most). Abort: ENG ${i+1} to OFF (Shift+${i+1}), before it passes 875 °C.`;}},
  {id:'hungstart',test:r=>S.eng.e.some(en=>en.on&&en.startT>0&&(en.hungT||0)>5),text:r=>{const i=S.eng.e.findIndex(en=>en.on&&en.startT>0&&(en.hungT||0)>5);return `Hung start, ENG ${i+1}: N1 has stopped at ${Math.round(S.eng.e[i].N1)} %, short of idle, and the TOT is creeping up. Abort: ENG ${i+1} to OFF (Shift+${i+1}).`;}},
  {id:'vne',test:r=>r.ias>H.vne+3,text:r=>`Above Vne (${H.vne} kt).`},
  /* (2.16.7) The load factor against the limit manoeuvring load factors of CS 27.337 (+3.5 / -1.0 g), in the air only
     (a touchdown is judged by the landing rules above). A collective dumped at 150 kt reached -2.5 g with no word. */
  {id:'gload',test:r=>!S.onGround&&S.gear.contact===0&&(r.nz>3.5||r.nz<-1.0),
   text:r=>r.nz<0?`Load factor ${r.nz.toFixed(1)} g, beyond the structural limit of -1.0 g: the rotor is pushing the aircraft down. Ease the cyclic back and raise the collective smoothly; never dump the lever at high speed.`
     :`Load factor ${r.nz.toFixed(1)} g, beyond the structural limit of +3.5 g. Ease the cyclic forward and the collective down.`},
  {id:'crash',test:r=>!!S.crash,text:r=>S.crash+'.'},
];
const INC_LAST={};
function incidentCheck(rec){
  for(const rule of INC_RULES){
    if(rule.test(rec)){
      if(INC_LAST[rule.id]&&S.t-INC_LAST[rule.id]<8)return;
      INC_LAST[rule.id]=S.t;S.stats.incidents++;
      S.incident={id:rule.id,t:S.t,text:rule.text(rec)};
      if(rule.id==='crash'||rule.id==='rollover'||rule.id==='hard')S.logFreeze=6;
      return;
    }
  }
}
function exportCSV(){
  if(!S.log.length)return '';
  const keys=Object.keys(S.log[0]).filter(k=>k!=='aoa');
  return keys.join(',')+'\n'+S.log.map(r=>keys.map(k=>typeof r[k]==='number'?r[k].toFixed(4):r[k]).join(',')).join('\n');
}
rotorInit(H.rotor);fenInit(H.fen);
