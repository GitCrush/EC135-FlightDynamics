/* (2.24.0) The random flight campaign: flights with no fixed pattern, flown the way people fly, and read the way a log a
   pilot sends in is read.

   A flight: a level (Realistic, the assisted levels with each cyclic law, the hover assist, no SAS), a device (gamepad
   thumbs and triggers, a joystick with twist and throttle, the mouse with the keys, the keys alone), weather (wind, gusts,
   turbulence), mass and temperature, a start (hover, high hover, cruise, on the ground), all drawn from the seed. A pilot
   with reactions of his own (a delay of 0.15 to 0.35 s, gains of his own) strings intentions together at random:
   attitudes, speeds, turns, hovering, sideways and backwards, pedal turns, climbs and descents, hands off, pulses and
   doublets, slamming a control to the stop, holding a pedal through everything, trimming with the stick held, beep
   trim, dumping and pulling the collective, landing and lifting off, engaging an autopilot mode and flying against it.

   Watched every frame:
     G1  (Realistic, no SAS) the controls are the pilot's: datum + device share + the SAS damper, nothing else
     G2  (Realistic, no SAS) the datum moves only when the pilot trims
     GS  no control steps in one frame by more than the pilot's own input explains (a law, a mode, a switch kicking)
     G3  no step in the angular acceleration while the controls move smoothly and the skids are clear
     G4  finite numbers; the rotor speed held whenever the engines have power in hand
     GH  (attitude hold) hands off in calm air, the attitude and heading are held
   and after the flight, its log through test/loganalyze.js:
     CSV a control step or a rotation reversal that the log attributes to a law, not to the pilot.
   A finding keeps the flight's log (all of it, the export's columns) for test/loganalyze.js, and the seed flies it again. */
const fs=require('fs'),path=require('path');
const {loadFull}=require('../loadfull.js');
const {analyze}=require('../loganalyze.js');
const R2D=180/Math.PI,D2R=Math.PI/180,cl=(v,a)=>Math.max(-a,Math.min(a,v)),sat=v=>Math.max(-1,Math.min(1,v)),lim=(v,a,b)=>Math.max(a,Math.min(b,v));
function rng(seed){let s=(seed>>>0)||1;return()=>{s=(s*1664525+1013904223)>>>0;return s/4294967296;};}
const MODES={
  realistic:{sas:true,attHold:false,hdgHold:false,hoverAssist:false,cycLaw:'auto'},
  assisted:{sas:true,attHold:true,hdgHold:true,hoverAssist:false,cycLaw:'auto'},
  'assisted-acah':{sas:true,attHold:true,hdgHold:true,hoverAssist:false,cycLaw:'acah'},
  'assisted-rcah':{sas:true,attHold:true,hdgHold:true,hoverAssist:false,cycLaw:'rcah'},
  'assisted-nohdg':{sas:true,attHold:true,hdgHold:false,hoverAssist:false,cycLaw:'auto'},
  'hover-assist':{sas:true,attHold:true,hdgHold:true,hoverAssist:true,cycLaw:'auto'},
  'no-sas':{sas:false,attHold:false,hdgHold:false,hoverAssist:false,cycLaw:'auto'}};
const DEVICES=['pad','stick','mouse','keys'];
const INTENTS=['attitude','speed','speed','turn','turn','hover','translate','pedalTurn','climb','release','release','pulse','slam','trim','beep','collective','land','afcs','pedalHold','center','land','lowhover'];

function newPad(){return {index:0,id:'Test pad (STANDARD GAMEPAD)',mapping:'standard',connected:true,timestamp:0,axes:[0,0,0,0,0,0,0,0],buttons:Array.from({length:17},()=>({value:0,pressed:false}))};}

function fly(opt){
  const {seed,mode,device,dur}=opt,v1=opt.pilot===1,rnd=rng(seed*7919+13),U=(a,b)=>a+(b-a)*rnd(),pick=a=>a[Math.floor(rnd()*a.length)];
  const F=loadFull(),DT=F.DT,cfgM=MODES[mode];
  const calm=rnd()<0.3;
  F.WIND.spd=calm?0:U(1,12);F.WIND.dir=U(0,360);F.WIND.turb=calm?0:U(0,0.5);F.WIND.gust=calm?0:U(0,5);
  F.cfg.mass=U(2100,2900);F.cfg.dT=U(-15,20);
  Object.assign(F.cfg,{sas:true,attHold:true,hdgHold:true,hoverAssist:false,mouse:device==='mouse',kbdCol:'metered',kbdPed:pick(['heading','rate']),pedRate:25,predict:false});
  const start=pick(['hover','high','cruise','cruise','ground']);
  F.uiReset(start==='ground'?'hover':start);
  if(start==='ground'){for(let i=0;i<Math.round(8/DT);i++){F.DEV.kbd.col=Math.max(0.05,F.DEV.kbd.col-0.3*DT);F.inputStep(DT);F.afcsStep(DT);F.step(DT);if(F.S.onGround&&F.S.vs>-0.1&&i*DT>4)break;}}
  Object.assign(F.cfg,cfgM);
  const pad=newPad();
  /* (2.27.0) the gamepad's layout: the pedals on the left stick, the collective on the triggers; the flights flown before
     (pilot 1, or layout 'trig') keep the triggers as the pedals and the left stick up and down as the collective */
  const trigLayout=device==='pad'&&(v1||opt.layout==='trig');
  if(device==='pad'){F.padPreset('gamepad');F.pads[0]=pad;const M=F.PAD.map;
    if(trigLayout)Object.assign(M,{pedL:{d:0,b:6},pedR:{d:0,b:7},colU:null,colD:null,ped:null,col:{d:0,a:1,inv:true,mode:'rate'}});
    F.PAD.trigAn={};for(const m of [M.pedL,M.pedR,M.colU,M.colD])if(m)F.PAD.trigAn[m.d]=true;}   // (2.26.2) the robot's triggers are analog
  if(device==='stick'){F.padPreset('joystick');F.DEV.padMap='joystick';F.pads[0]=pad;pad.axes[3]=1-2*F.DEV.kbd.col;}
  if(device==='mouse'){F.DEV.mouse.armed=true;F.DEV.cycDev='mouse';}
  const keys=F.DEV.keys;
  /* the pilot */
  const P={delay:Math.round(U(0.15,0.35)/DT),kth:U(1.6,2.8),kq:U(0.6,1.1),kph:U(1.8,3.0),kp:U(0.6,1.1),kv:U(0.04,0.09),kvs:U(0.2,0.45),kr:U(1.0,2.0),kb:U(1.5,3.0)};
  const hist=[];
  let colRateBoost=false,home=[F.S.pos[0],F.S.pos[1]],I={kind:'hover',t0:0,t1:3},pedHold=0,stickPos=0,colPos=F.DEV.kbd.col,relT=-1,trimmedAt=-9,afcsAt=-9,releaseRef=null,mx=0;
  const finds={};const flag=(k,msg)=>{(finds[k]=finds[k]||{n:0,ex:[]}).n++;if(finds[k].ex.length<3)finds[k].ex.push(msg);};
  const ctx=()=>{const s=F.S;return `seed ${seed} ${mode}/${device} t ${s.t.toFixed(2)} s: ${(s.ias/F.KT).toFixed(0)} kt, ${s.hAGL.toFixed(0)} m, pitch ${(s.eul[1]*R2D).toFixed(1)}°, bank ${(s.eul[0]*R2D).toFixed(1)}°, p/q/r ${s.om.map(v=>(v*R2D).toFixed(0)).join('/')} °/s, NR ${s.NR.toFixed(1)} %, law ${F.SAS.mode}${F.SAS.rc?'/rc':''}/${F.SAS.yawLaw||'-'}, intent ${I.kind}`;};
  const rows=[];let lastRec=null;
  const ihist=[];
  const newIntent=t=>{const s=F.S,kind=pick(INTENTS);ihist.push(`${I.kind}@${I.t0.toFixed(1)}`);if(ihist.length>4)ihist.shift();I={kind,t0:t,t1:t+U(2,9)};const v=s.ias/F.KT;
    if(kind==='attitude'){I.th=U(-12,10)*D2R;I.ph=U(-30,30)*D2R;}
    if(kind==='speed'){I.v=pick([0,20,40,60,80,100,120,135]);}
    if(kind==='turn'){I.ph=(rnd()<0.5?-1:1)*U(10,45)*D2R;I.v=Math.max(v,40);}
    if(kind==='translate'){I.vx=pick([-1,0,0,1])*U(2,7);I.vy=pick([-1,1])*U(2,7);}
    if(kind==='pedalTurn'){I.r=(rnd()<0.5?-1:1)*U(10,60)*D2R;}
    if(kind==='pulse'||kind==='slam'){I.axis=pick(['lon','lat','ped','col']);I.amp=(rnd()<0.5?-1:1)*(kind==='slam'?1:U(0.2,0.8));I.w=kind==='slam'?U(0.3,1.5):U(0.1,0.6);I.doublet=rnd()<0.5;I.t1=t+I.w*(I.doublet?2:1)+U(1,3);}
    if(kind==='center'){I.t1=t+U(0.4,1.2);}
    /* (2.26.1) a test pilot climbs to a safe height before an upset or letting go (in 2.26.0 a quarter of the flights
       ended in the ground, most after a slam or a hands-off low down) */
    if(!v1&&(kind==='slam'||kind==='release'||kind==='attitude')&&s.hAGL<40){I.kind='climb';I.vs=U(2,4);I.t1=t+U(4,9);return;}
    if(!v1&&kind==='pulse'&&s.hAGL<40){I.amp=cl(I.amp,0.3);if(I.axis==='col')I.amp=Math.abs(I.amp);}
    if(kind==='beep'){I.dl=[pick([-1,0,1]),pick([-1,0,1])];I.t1=t+U(0.2,2);}
    if(kind==='collective'){I.rate=(rnd()<0.5?-1:1);I.t1=t+U(0.3,1.2);}
    /* (2.25.2) landings where there is room: near the start (the pad), else a hover; and the approach flown as one is,
       slowing to a walk before the last 15 m, then down at a third of a metre a second (2.25.1: 40 % of the flights ended
       in the ground, landings and low flight were thin) */
    if(kind==='land'){const s0=F.S;if(Math.hypot(s0.pos[0]-home[0],s0.pos[1]-home[1])>60)I.kind='hover';else I.t1=t+U(25,45);}
    if(kind==='lowhover'){const s0=F.S;if(!v1&&Math.hypot(s0.pos[0]-home[0],s0.pos[1]-home[1])>60)I.kind='hover';else{I.t1=t+U(8,20);I.h=U(2,8);}}   // (2.26.1) over the clearing: elsewhere the trees stand 15 to 25 m
    if(kind==='pedalHold'){pedHold=rnd()<0.3?0:U(-0.8,0.8);I.kind='speed';I.v=pick([0,40,80]);}
    if(kind==='afcs'){I.kind='release';if(cfgM.attHold&&F.afcsToggle){const m=pick(['alt','vs','hdg','ias','hov']);try{F.afcsToggle(m,true);}catch(e){}afcsAt=t;}}
    I.vs=s.hAGL<25?U(0,3):s.hAGL>700?U(-6,0):U(-5,5);
    if(kind==='release')releaseRef=null;};
  const n=Math.round(dur/DT);let ghPrev=[],ghMv=0,ghT=0,prevDW=0,prevPil=0,prevD=null,prevOm=null,prevContact=false,prevIN=null,prevRaw=null,prevW=null,prevWd=null,wHist=[],lowT=0,sepT=0;
  let colRef=F.IN.col,gA=1,sAct=0,lastL=[0,0];
  for(let i=0;i<n;i++){
    const s=F.S,t=i*DT;
    if(s.crash){flag('crash (not judged)',`${s.crash} | ${ctx()} (since ${I.t0.toFixed(1)} s; before: ${ihist.join(' ')})`);break;}
    /* (2.26.1) an upset: the pilot drops what he was doing and recovers, wings level first, then the nose */
    if(!v1&&I.kind!=='recover'&&(Math.abs(s.eul[0])>55*D2R||Math.abs(s.eul[1])>32*D2R)){ihist.push(`${I.kind}@${I.t0.toFixed(1)}`);if(ihist.length>4)ihist.shift();I={kind:'recover',t0:t,t1:t+20,vs:2};pedHold=0;relT=-1;}
    if(I.kind==='recover'&&Math.abs(s.eul[0])<12*D2R&&Math.abs(s.eul[1])<10*D2R&&t-I.t0>1.5)I.t1=t;
    if(t>=I.t1)newIntent(t);
    hist.push({th:s.eul[1],ph:s.eul[0],psi:s.eul[2],om:s.om.slice(),vb:s.vb.slice(),vs:s.vs,ias:s.ias,h:s.hAGL,R:F.qmat(s.q)});if(hist.length>P.delay+1)hist.shift();
    const o=hist[0];
    /* what the pilot wants: attitude targets from the intention, flown with his gains */
    let th=0,ph=0,vs=I.vs,ped=0,colRate=0;
    const vN=F.mrot(o.R,o.vb),cps=Math.cos(o.psi),sps=Math.sin(o.psi),vx=vN[0]*cps+vN[1]*sps,vy=-vN[0]*sps+vN[1]*cps,v=o.ias/F.KT;
    const spd=vt=>cl(-P.kv*(vt-v)*D2R*10,14*D2R);
    switch(I.kind){
      case 'attitude':th=I.th;ph=I.ph;break;
      case 'speed':th=spd(I.v);break;
      case 'turn':th=spd(I.v);ph=I.ph;break;
      case 'hover':case 'pedalTurn':th=cl(0.04*vx,0.2)+3*D2R;ph=cl(-0.05*vy,0.2);break;
      case 'translate':th=cl(-0.05*(I.vx-vx),0.2)+3*D2R;ph=cl(0.06*(I.vy-vy),0.25);break;
      case 'climb':th=spd(Math.max(v,30));break;
      case 'recover':ph=0;th=Math.abs(o.ph)>30*D2R?o.th*0.5:2*D2R;vs=Math.max(vs,0);break;
      case 'land':{const sp=Math.hypot(vx,vy);th=cl(0.05*vx,0.12)+3*D2R;ph=cl(-0.06*vy,0.15);
        vs=o.h>40?-3:o.h>15?(sp>3?0:-1.5):o.h>3?-0.6:-0.3;if(s.onGround&&t-I.t0>4)vs=t>I.t1-6?2:-0.5;break;}
      case 'lowhover':th=cl(0.05*vx,0.12)+3*D2R;ph=cl(-0.06*vy,0.15);vs=v1?0.8:lim(0.6*(I.h-o.h),-0.8,1.2);break;
      case 'release':case 'trim':case 'beep':case 'collective':case 'pulse':case 'slam':case 'center':th=o.th;ph=o.ph;break;}
    /* survival: low and sinking, or low and fast nose down */
    if(I.kind!=='land'&&I.kind!=='lowhover'&&(o.h<30&&o.vs<-2||o.h<15)){vs=Math.max(vs,3);th=v1?4*D2R:lim(th,-4*D2R,8*D2R);ph=v1?0.12:lim(ph,-0.12,0.12);}
    /* (2.26.1) low down and away from the clearing a pilot keeps the attitudes small and does not let her sink */
    if(!v1&&I.kind!=='land'&&I.kind!=='lowhover'&&I.kind!=='recover'&&o.h<45){th=lim(th,-6*D2R,12*D2R);ph=lim(ph,-0.35,0.35);vs=Math.max(vs,o.h<30?1:-1);}
    if(o.h<60&&o.vs<-6){vs=6;th=v1?3*D2R:lim(th,-3*D2R,10*D2R);ph=v1?0.1:lim(ph,-0.1,0.1);colRateBoost=true;}
    let lon=sat((v1?1:gA)*(P.kth*(o.th-th)+P.kq*o.om[1])),lat=sat((v1?1:gA)*(P.kph*(ph-o.ph)-P.kp*o.om[0]));
    /* (2.26.1) a pilot who finds himself pumping the stick (his own delay against the aircraft: a 1 Hz roll at ±70 °/s, the
       cyclic stop to stop, with the attitude command at 17 kt) backs off his gains, and takes them up again slowly */
    if(!v1){const act=(Math.abs(lon-lastL[0])+Math.abs(lat-lastL[1]))/DT;lastL=[lon,lat];sAct+=(act-sAct)*DT/1.0;
      gA=sAct>2.5?Math.max(0.3,gA*Math.exp(-DT/0.3)):Math.min(1,gA+DT/10);}
    /* (2.26.1) the collective flown as a pilot flies it: towards a position (where it sat, plus a share for the
       climb he wants), not pushed at a rate until the climb shows (with the lag of the climb and his own that wound up:
       0.45 to 0.69 and back to nought from a hover) */
    colRef+=(F.IN.col-colRef)*DT/3;
    const colWant=lim(colRef+(colRateBoost?2:1)*0.25*P.kvs*(vs-o.vs),0,1);
    colRate=v1?sat((colRateBoost?3:1)*P.kvs*(vs-o.vs)):sat(6*(colWant-F.IN.col));colRateBoost=false;
    const beta=Math.atan2(o.vb[1],Math.max(o.vb[0],1)),wS=Math.min(1,Math.max(0,(v-25)/30));
    ped=I.kind==='pedalTurn'?sat(P.kr*(I.r-o.om[2])):sat(-(1-wS)*P.kr*o.om[2]*(cfgM.attHold?0.3:1)-wS*P.kb*beta*(cfgM.attHold?0.2:1));
    if(pedHold)ped=pedHold;
    const hands=I.kind==='release'||t<relT;
    if(hands){lon=0;lat=0;colRate=0;if(!pedHold)ped=0;}
    if(I.kind==='pulse'||I.kind==='slam'){const tt=t-I.t0,a=tt<I.w?I.amp:I.doublet&&tt<2*I.w?-I.amp:null;
      if(a!==null){if(I.axis==='lon')lon=a;else if(I.axis==='lat')lat=a;else if(I.axis==='ped')ped=a;else colRate=a;}}
    if(I.kind==='collective')colRate=I.rate;
    /* events */
    let ev=false;
    /* (2.26.3) with keys that push the pedals, every other trim is the pedals' alone: both keys held 0.35 s (deterministic, the
       random sequence stays as it was) */
    const pressDev=!v1&&(mode==='realistic'||mode==='no-sas')&&F.cfg.pedSet==='auto'&&(device==='keys'||device==='mouse');
    const pedTrimNow=pressDev&&I.kind==='trim'&&Math.floor(I.t0)%2===1&&t-I.t0<0.35;
    if(pedTrimNow)ev=true;
    if(I.kind==='trim'&&!I.done&&!(pressDev&&Math.floor(I.t0)%2===1)){F.trimKey();I.done=true;relT=t+0.35;trimmedAt=t;ev=true;}
    if(I.kind==='beep'){F.trimBeep(I.dl,DT);ev=true;}
    if(t-afcsAt<DT*1.5)ev=true;
    /* devices */
    for(const k of ['ArrowUp','ArrowDown','ArrowLeft','ArrowRight','KeyW','KeyS','KeyA','KeyD'])keys[k]=false;
    /* (2.26.2) with 'auto' only the analog triggers stay; the keys (and the mouse device's keys) push while pressed */
    const stay=(mode==='realistic'||mode==='no-sas')&&(F.cfg.pedSet==='stay'?(device==='pad'||device==='keys'||device==='mouse'):F.cfg.pedSet==='auto'&&device==='pad'&&trigLayout);
    const press=!v1&&(mode==='realistic'||mode==='no-sas')&&!stay&&(device==='keys'||device==='mouse');
    let pv=ped,centre=false;
    if(stay){centre=I.kind==='center';const e=ped*0.6-(F.DEV.pedSet||0);pv=centre?0:sat(4*e);if(Math.abs(e)<0.01)pv=0;}
    if(device==='pad'&&trigLayout){pad.axes[3]=-lon;pad.axes[2]=lat;pad.axes[1]=-colRate;pad.buttons[6].value=centre?0.8:pv<0?-pv:0;pad.buttons[7].value=centre?0.8:pv>0?pv:0;}
    else if(device==='pad'){pad.axes[3]=-lon;pad.axes[2]=lat;pad.axes[0]=sat(ped);pad.buttons[7].value=colRate>0?Math.min(1,colRate):0;pad.buttons[6].value=colRate<0?Math.min(1,-colRate):0;}   // (2.27.0) the pedals a position on the left stick, the collective on the triggers
    else if(device==='stick'){pad.axes[0]=lat;pad.axes[1]=-lon;pad.axes[2]=ped;colPos=v1?0:lim(colPos+colRate*0.35*DT,0,1);pad.axes[3]=1-2*colPos;}
    else{
      const kb=F.DEV.kbd,hy=0.06;
      if(device==='mouse'){F.DEV.mouse.vy=-lon;F.DEV.mouse.vx=lat;}
      else{if(lon>kb.lon+hy)keys.ArrowUp=true;else if(lon<kb.lon-hy)keys.ArrowDown=true;if(lat>kb.lat+hy)keys.ArrowRight=true;else if(lat<kb.lat-hy)keys.ArrowLeft=true;}
      if(colRate>0.25)keys.KeyW=true;else if(colRate<-0.25)keys.KeyS=true;
      if(pedTrimNow){keys.KeyA=true;keys.KeyD=true;}
      else if(centre&&!press){keys.KeyA=true;keys.KeyD=true;}else if(centre){}else if(stay){if(pv>0.2)keys.KeyD=true;else if(pv<-0.2)keys.KeyA=true;}
      else if(press){const d=F.DEV.pedDig||0;if(ped>0.1&&d<ped)keys.KeyD=true;else if(ped<-0.1&&d>ped)keys.KeyA=true;}   // holds the key until the pedal is as far as he wants it
      else if(ped>0.3)keys.KeyD=true;else if(ped<-0.3)keys.KeyA=true;}
    const T0={lon:F.TRIM.lon,lat:F.TRIM.lat,ped:F.TRIM.ped};
    F.inputStep(DT);F.tutorStep(DT);F.afcsStep(DT);
    const raw=F.IN.raw,dK=raw.dK||1,[p,q,r]=s.om;
    if(opt.trace&&opt.trace[2]===2&&s.t>=opt.trace[0]&&s.t<=opt.trace[1]&&i%18===0)console.log(`S.t ${s.t.toFixed(2)} th ${(s.eul[1]*R2D).toFixed(1)} thC ${((F.SAS.thC||0)*R2D).toFixed(1)} refTh ${((F.SAS.refTh||0)*R2D).toFixed(1)} TRIMth ${(F.TRIM.th*R2D).toFixed(1)} intL ${(+F.SAS.intL).toFixed(3)} outLon ${(+F.SAS.outLon).toFixed(3)} IN.lon ${F.IN.lon.toFixed(3)} raw ${(+raw.lon).toFixed(3)} q ${(q*R2D).toFixed(1)} ias ${(s.ias/F.KT).toFixed(0)} col ${F.IN.col.toFixed(2)} vs ${(s.vs/F.FPM).toFixed(0)} rc ${F.SAS.rc?1:0} fwd ${F.SAS.fwd?1:0} intent ${I.kind}`);
    if(opt.trace&&opt.trace[2]===1&&t>=opt.trace[0]&&t<=opt.trace[1]&&i%36===0)console.log(`t ${t.toFixed(2)} S.t ${s.t.toFixed(2)} NR ${s.NR.toFixed(2)} int ${(s.eng.int/1e3).toFixed(1)} cmd ${(s.eng.Pdemand/1e3).toFixed(0)} ffP ${((s.eng.ffP||0)/1e3).toFixed(0)} Pload ${(s.Pload/1e3).toFixed(0)} Peng ${(s.Peng/1e3).toFixed(0)} col ${s.ctl.col.toFixed(3)} eP ${s.eng.e.map(e=>(e.P/1e3).toFixed(0)).join('/')}`);
    else if(opt.trace&&!opt.trace[2]&&s.t>=opt.trace[0]&&s.t<=opt.trace[1])console.log(`t ${t.toFixed(4)} IN ${['lon','lat','ped','col'].map(a=>F.IN[a].toFixed(3)).join('/')} raw ${['lon','lat','ped','col'].map(a=>(+raw[a]).toFixed(3)).join('/')} ${F.SAS.mode}${F.SAS.rc?'/rc':''}/${F.SAS.yawLaw} gnd ${s.onGround?1:0} contact ${s.gear.contact?1:0} T/W ${(s.rot.T/(s.m*9.81)).toFixed(3)} intL ${(+F.SAS.intL).toFixed(3)} intR ${(+F.SAS.intR).toFixed(3)} TRIM ${F.TRIM.lon.toFixed(3)}/${F.TRIM.lat.toFixed(3)} AGL ${s.hAGL.toFixed(2)} Tcol ${F.TRIM.col.toFixed(3)} qm ${(F.TRIM.qm/1e3).toFixed(2)} Qmast ${(s.eng.Qmast/1e3).toFixed(2)} ias ${(s.ias/F.KT).toFixed(2)} AFCS ${['alt','vs','hdg','ias','hov'].filter(m=>F.AFCS[m]).join('+')||'-'} held ${Object.entries(F.AFCS.held||{}).filter(([k,v])=>v).map(([k])=>k).join('+')||'-'} fast ${F.AFCS.fast?1:0} intP ${(+F.SAS.intP).toFixed(3)} bump ${(+F.SAS.pedBump||0).toFixed(3)} hold ${F.SAS.hold?1:0} rCmd ${((F.SAS.rCmd||0)*R2D).toFixed(2)} yc ${((raw.yawCmd||0)*R2D).toFixed(2)} fwd ${F.SAS.fwd?1:0} refPhi ${((F.SAS.refPhi||0)*R2D).toFixed(2)} phC ${((F.SAS.phC||0)*R2D).toFixed(2)} TRIMphi ${(F.TRIM.phi*R2D).toFixed(2)} holdF ${F.SAS.holdF?1:0} toTrim ${F.SAS.toTrim?1:0} rcR ${(+F.SAS.rcR||0).toFixed(3)} phi ${(s.eul[0]*R2D).toFixed(2)} p ${(p*R2D).toFixed(1)}`);
    /* G1, G2: the direct levels */
    if((mode==='realistic'||mode==='no-sas')&&(F.SAS.mode==='damp'||F.SAS.mode==='raw')){const k=F.SAS.mode==='damp'?1:0;
      if(!F.AFCS||!(F.AFCS.alt||F.AFCS.vs||F.AFCS.hdg||F.AFCS.ias||F.AFCS.hov)){
        const e={lon:sat(F.TRIM.lon+raw.lon*dK+k*cl(0.35*q,0.15)),lat:sat(F.TRIM.lat+raw.lat*dK-k*cl(0.35*p,0.15)),ped:sat((raw.pAbs?cl(F.TRIM.ped+raw.ped,1):F.TRIM.ped+F.pedReach(raw.ped,raw.pK||1,F.TRIM.ped))-(F.cfg.sas?1:0)*cl(0.4*r,0.15)+(F.SAS.pedBump||0)),col:raw.col};   // pedBump: a level changed in flight (the start), washing out
        for(const a of ['lon','lat','ped','col'])if(Math.abs(F.IN[a]-e[a])>1e-6)flag(`G1 ${a} not the pilot's`,`out ${F.IN[a].toFixed(3)}, pilot + damper ${e[a].toFixed(3)} | ${ctx()}`);}
      if(I.kind!=='trim'&&I.kind!=='beep'&&t>1)for(const a of ['lon','lat','ped'])if(Math.abs(F.TRIM[a]-T0[a])>1e-9)flag(`G2 datum moved by itself: ${a}`,`${T0[a].toFixed(4)} -> ${F.TRIM[a].toFixed(4)} | ${ctx()}`);}
    /* GS: steps in one frame beyond the pilot's own */
    const cur={lon:F.IN.lon,lat:F.IN.lat,ped:F.IN.ped,col:F.IN.col},cr={lon:raw.lon,lat:raw.lat,ped:raw.ped+(raw.yawCmd||0)*0.5,col:raw.col};
    const contact=s.gear.contact||s.onGround||(prevContact)||s.hAGL<1.5;prevContact=s.gear.contact||s.onGround||s.hAGL<1.5;   // near the ground the tail strikes too: an impact, not a law
    const dW0=prevOm?Math.max(...s.om.map((x,k)=>Math.abs(x-prevOm[k]))):0,dW=Math.max(dW0,prevDW);prevDW=dW0;prevOm=s.om.slice();   // the loops' rate terms follow the rates (about 1 per rad/s)
    const dPil=prevRaw?Math.max(...['lon','lat','ped','col'].map(b=>Math.abs(cr[b]-prevRaw[b]))):0,pilMove=Math.max(dPil,prevPil);prevPil=dPil;   // this frame's or the last one's: a step shows in both differences
    /* a step is a change in one frame out of line with the frames before (a law kicking); a fast but steady slew is not */
    if(prevIN&&!ev&&t-trimmedAt>0.05&&cfgM.attHold&&t>1&&!contact)for(const a of ['lon','lat','ped','col']){if(Math.abs(cur[a])>=0.999||Math.abs(prevIN[a])>=0.999)continue;   // at the stop the slope breaks by itself
      const d=Math.abs((cur[a]-prevIN[a])-(prevD?prevD[a]:cur[a]-prevIN[a])),dp=pilMove;   // the laws couple the axes (torque to pedal, collective to bank): a slam on one moves the others
      if(d>0.03+3*dp+1.0*dW)flag(`GS ${a} stepped without the pilot`,`${prevIN[a].toFixed(3)} -> ${cur[a].toFixed(3)} in one frame (pilot ${dp.toFixed(3)}) | ${ctx()}`);}
    const gsOn=prevIN&&!ev&&t-trimmedAt>0.05&&!contact;
    prevD=gsOn?{lon:cur.lon-prevIN.lon,lat:cur.lat-prevIN.lat,ped:cur.ped-prevIN.ped,col:cur.col-prevIN.col}:null;prevIN=cur;prevRaw=cr;
    /* GH: hands off in calm air with the attitude hold */
    /* GH: hands off the attitude goes where the law commands it (the commanded attitude may move: easing to the trim, the
       heading hold's bank) and the yaw stops; the hover assist flies attitudes for its velocity hold, so not there */
    if(cfgM.attHold&&!cfgM.hoverAssist&&F.SAS.mode==='att'&&F.IN.col>0.4&&I.kind==='release'&&!pedHold&&F.WIND.turb===0&&F.WIND.gust===0&&!s.onGround&&s.hAGL>15&&t-I.t0>3&&!(F.AFCS.alt||F.AFCS.vs||F.AFCS.hdg||F.AFCS.ias||F.AFCS.hov)){
      const dth=Math.abs(s.eul[1]-F.SAS.thC)*R2D,dph=Math.abs(s.eul[0]-F.SAS.phC)*R2D,rr=F.SAS.fwd?0:Math.abs(r)*R2D;   // at speed a held bank is a turn: the yaw follows it
      const cmdMv=Math.abs((F.SAS.thC||0)-(ghPrev[0]??F.SAS.thC))+Math.abs((F.SAS.phC||0)-(ghPrev[1]??F.SAS.phC));ghPrev=[F.SAS.thC,F.SAS.phC];
      ghMv=Math.max(cmdMv/DT,ghMv*Math.exp(-DT/1.0));   // the command moving (easing to the trim, 2 °/s): the aircraft follows it with a lag
      ghT=(ghMv<0.5*D2R)&&(dth>4||dph>4||rr>4)?ghT+DT:0;   // a transient the loop catches is not a failure to hold: more than a second is
      if(ghT>1)flag('GH hands off: not held',`pitch ${dth.toFixed(1)}° and bank ${dph.toFixed(1)}° from the command, yaw ${rr.toFixed(1)} °/s | ${ctx()}`);}
    const sepSum=st=>{let a=0;if(st.sep)for(const b of st.sep)for(const x of b)a+=x;return a;};
    const c0={col:s.ctl.col,lon:s.ctl.lon,lat:s.ctl.lat,ped:s.ctl.ped},gnd0=s.onGround||s.gear.contact,stall0=s.rot.stall,sep0=sepSum(s.rot);
    F.step(DT);
    const s2=F.S;if(opt.hook)opt.hook(F,t);if(s2.crash)continue;
    if(s2.log.length&&s2.log[s2.log.length-1]!==lastRec){lastRec=s2.log[s2.log.length-1];rows.push(lastRec);}
    /* G3 */
    const w=s2.om.slice();
    /* (2.26.1) a section separating or reattaching anywhere on a blade (also inboard, which the stall fraction leaves out) twists
       the blade within two frames: the buffet, as accepted; left out for three frames (seed 28, 0.66 rad/s² at 90 °/s) */
    sepT=Math.abs(sepSum(s2.rot)-sep0)>0.2?3:Math.max(0,sepT-1);
    if(prevW){const wd=w.map((x,k)=>(x-prevW[k])/DT);
      if(prevWd&&!gnd0&&!s2.onGround&&!s2.gear.contact&&s2.hAGL>1.5&&F.WIND.turb===0&&s2.rot.stall===stall0&&!(s2.rot.stall>0.05)&&!sepT){   /* a blade section separating is buffet (accepted, docs/REALISM_AUDIT.md) */
        const dd=Math.max(...wd.map((x,k)=>Math.abs(x-prevWd[k])));wHist.push(dd);if(wHist.length>360)wHist.shift();
        const med=[...wHist].sort((a,b)=>a-b)[wHist.length>>1]||0;
        if(wHist.length>100&&dd>Math.max(12*med,0.5))flag('G3 step in the angular acceleration',`${dd.toFixed(2)} rad/s² between two frames (usual ${med.toFixed(3)}), controls moved ${Math.max(...['col','lon','lat','ped'].map(k=>Math.abs(s2.ctl[k]-c0[k]))).toFixed(4)} | ${ctx()}`);}
      prevWd=wd;}
    prevW=w;
    /* G4 */
    if(!w.every(Number.isFinite)||!Number.isFinite(s2.NR))flag('G4 not a number',ctx());
    const idle=s2.NR<97&&s2.eng.mode==='twin'&&s2.eng.Pdemand<0.9*s2.eng.Pavail&&!s2.onGround;lowT=idle?lowT+DT:0;
    if(lowT>1||s2.NR>150)flag('G4 rotor speed with power in hand',`${s2.NR.toFixed(1)} %, engines ${(s2.eng.Pdemand/1e3).toFixed(0)} of ${(s2.eng.Pavail/1e3).toFixed(0)} kW for ${lowT.toFixed(1)} s | ${ctx()}`);
  }
  /* CSV: the flight's log read as a pilot's log is read */
  /* a step a law made: never in the direct levels; in the assisted ones the loops act by design, so only a large one
     (0.15 in 0.1 s) in calm air counts. Reversals are left to the reader: the aircraft's own stability makes them too. */
  const direct=mode==='realistic'||mode==='no-sas',t0=rows.length?rows[0].t+1:0;
  const nearGround=tt=>rows.some(r=>Math.abs(r.t-tt)<0.5&&(r.cont>0||r.agl<1.5));   // a touchdown is an impact the laws answer
  for(const e of analyze(rows)){if(e.who!=='law'||e.kind!=='step'||e.t<t0||nearGround(e.t))continue;
    const m=/step (-?[\d.]+) -> (-?[\d.]+)/.exec(e.text),d=m?Math.abs(+m[2]-+m[1]):1;
    const changed=/law (\S+) -> (\S+), yaw law (\S+) -> (\S+)/.exec(e.text),sw=changed&&(changed[1]!==changed[2]||changed[3]!==changed[4]);
    const inp=/input (-?[\d.]+)/.exec(e.text),moved=inp&&Math.abs(+inp[1])>=0.03;   // the pilot let go and a law takes over as designed
    if(direct||(calm&&d>=0.15&&sw&&!moved))flag(`CSV control step by a law`,`${e.text} | seed ${seed} ${mode}/${device}`);}
  const real=Object.keys(finds).filter(k=>!k.startsWith('crash'));
  if(real.length&&opt.out){fs.mkdirSync(opt.out,{recursive:true});const keysR=Object.keys(rows[0]||{}).filter(k=>k!=='aoa');
    fs.writeFileSync(path.join(opt.out,`seed${seed}-${mode}-${device}.csv`),keysR.join(',')+'\n'+rows.map(r=>keysR.map(k=>typeof r[k]==='number'?r[k].toFixed(4):r[k]).join(',')).join('\n'));}
  return {seed,mode,device,flown:F.S.t,vmax:0,finds};
}
/* the n-th flight of a campaign: level and device go round so every pair is flown, the rest from the seed */
function plan(n,base,modes,devices){const out=[];for(let i=0;i<n;i++){const seed=base+i;out.push({seed,mode:modes[i%modes.length],device:devices[Math.floor(i/modes.length)%devices.length]});}return out;}
module.exports={fly,plan,MODES,DEVICES};
