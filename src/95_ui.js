/* ═══════════════ UI, EXERCISES, MAIN LOOP ═══════════════ */
const UI={paused:false,phantom:null,ex:null,exT:0,acc:0,last:0,fps:0,briefing:''};
const EXERCISES={
  free:{name:'Free flight (trimmed hover)',reset:'hover',brief:'You take over a trimmed hover at 3 m: stick, pedal and collective are right, the attitude hold keeps the attitude. Watch first, then small nudges. The coach tells you what is missing.'},
  pad:{name:'Lift off from the pad',reset:'pad',brief:'Rotor at 100 %, skids on the pad. Raise the collective slowly (W or wheel); the attitude hold takes the trim attitude as you lift. Keep the drift arrow in the circle.'},
  cold:{name:'Cold start',reset:'cold',brief:'Rotor stopped, rotor brake on, both engine switches OFF. By hand: Shift+B releases the brake; Shift+1 puts engine 1 to IDLE: the starter turns it, it lights at about 12 % N1 and the TOT peaks on the VEMD, then it settles at ground idle (25 s) and the rotor turns at 70 %. Then Shift+2 for engine 2, and once both idle, Shift+1 and Shift+2 again to FLIGHT: the FADEC runs the rotor up to 100 %. Shift+E does the whole sequence. Collective fully down throughout.'},
  hover:{name:'Hover over the pad',reset:'hover',phantom:'hover',target:[0,0,3],brief:'Hold 3 m over the H, heading north. The phantom hovers 20 m to your right as a reference. Watch the drift vector, not the horizon.'},
  pedal:{name:'Pedal turns',reset:'hover',brief:'From the hover, a full turn left and a full turn right at 15 °/s. The collective moves with the pedal: left pedal takes power, right pedal gives it back (the EC135 rotor turns counterclockwise).'},
  quick:{name:'Quick stop',reset:'approach',brief:'From 70 kt at 500 ft, decelerate to a hover without climbing: aft cyclic and collective down together, then collective back in as the airspeed bleeds off. Watch the tail.'},
  slope:{name:'Slope landing',reset:'hover',target:[0,150,0],brief:'The mound 150 m east has 8° flanks. Land across the slope: upslope skid first, cyclic into the slope as the collective comes down. Beyond the critical angle the cyclic runs out.'},
  roof:{name:'Rooftop pad',reset:'approach',target:[-260,-420,3],brief:'The hospital pad, 22 m up at 500 m south-west of the field. No ground texture under the nose on short final: fly the approach on the pad markings and the perimeter lights, and keep an escape route until the skids are inside the ring.'},
  confined:{name:'Confined area',reset:'approach',brief:'The tree ring at 340 m to the south-east. A steep approach into it needs power in ground effect it will not have; plan the escape before committing.'},
  auto:{name:'Autorotation',reset:'high',trigger:'engfail',brief:'Both engines fail ten seconds after the reset. Collective down at once, 65-70 kt, NR in the green. Flare at 100 ft, level, cushion with the last of the rotor energy.'},
  vrs:{name:'Vortex ring state',reset:'high',brief:'Slow to below 15 kt and lower the collective until the sink passes about 1000 fpm (below about 800 fpm a vertical descent stays steady and answers the collective). When the VRS lamp comes on, recover: forward cyclic decisively with the collective up as power allows (the classical technique Airbus advises). With no room ahead, the Vuichard technique: take-off power, right cyclic to a 15–20° bank (toward the side the Fenestron pushes on this counterclockwise rotor), left pedal for the heading.'},
  approach:{name:'Approach with the phantom',reset:'approach',start:[-3400,0,830,0,80],phantom:'approach',brief:'A normal approach from almost 2 nm, 1000 ft above the field, 80 kt, the pad straight ahead. The phantom flies it ahead and to your right: level until the 6° glide path comes down to it, down the path at 70 kt, from about 900 m out slowing steadily to a hover at 10 ft, then a landing. Fly formation on it: keep it where it is in the windscreen, and you end over the H. It knows where the power comes in as the translational lift goes.'},
  peak:{name:'Mountain top (the Kuppe)',reset:'approach',start:[1250,700,380,0,60],target:[2350,700,3],brief:'The rounded summit 1.1 km ahead, 260 m high, with a pad on its flat top and a windsock. Up there the air is thinner and the wind comes over the crest: approach into the wind, a little steeper than usual, and keep the escape downhill in mind. The flanks fall away on all sides: no ground cushion until the last metres.'},
  clearing:{name:'Forest clearing',reset:'hover',start:[200,-220,150,270,30],target:[200,-880,3],brief:'A clearing of some 50 m in the forest 660 m west, beyond the power line along the road (the wires sag to about 9 m between the pylons). Cross the line well above the pylons, then a steep approach into the clearing. The trees stand 11 to 17 m and are obstacles: blades in the crowns end the flight. Above their tops there is no ground cushion, and the downwash recirculates.'},
  hill:{name:'Slope landing on the hill',reset:'approach',start:[1000,-988,120,0,50],target:[1550,-988,0],brief:'The hill 550 m north has a site on its western flank marked by four orange cones, about 8° of slope falling to the west. Land with the nose across the slope (north or south), upslope skid first, then lower the downslope skid as the cyclic goes into the slope.'},
  highrise:{name:'High-rise pad in the town',reset:'approach',start:[-1250,-650,240,225,70],target:[-2268,-1468,3],brief:'The town 1.3 km south-west: the glass tower with the pad on its roof, 66 m up, the crane beside it (its jib and the hoist cable are obstacles). Approach over the streets, not the crane; the roof gives no ground texture until the last moment, the windsock on its corner shows the wind up there.'},
  oei:{name:'Engine failure in the hover',reset:'hover',trigger:'oei',brief:'One engine quits five seconds after the reset. The remaining engine has a 30-second rating; FLI scale changes to OEI. Lower the nose, keep NR, land or fly away.'},
};
function refreshTexts(){
  const ex=document.getElementById('exercise');if(ex)for(const op of ex.options)op.textContent=EXERCISES[op.value].name;
  const ts=document.getElementById('tutorSel');if(ts)LESSONS.forEach((L,i)=>{ts.options[i].textContent=(i+1)+' · '+L.title;});
  const b=document.getElementById('brief');if(b&&EXERCISES[UI.ex])b.textContent=EXERCISES[UI.ex].brief;
  const k=document.getElementById('keys');if(k)k.innerHTML='<kbd>?</kbd> all keys <kbd>Esc</kbd> the menu';
}
/* (2.17.1) The menu: six tabs of cards (until 2.17.0 one long setup drawer and a side panel that held
   everything). Each card is [title, rows] or [title, rows, 'wide']; a row is [key, label, type, …] as before,
   plus the blocks the side panel used to carry: exercise, lessons, starts, failures, data, keylist, glinfo. */
const MENU=[
  ['fly','Fly',[
    ['Exercise',[['exercise','','exercise']]],
    ['Lessons',[['lessons','','lessons']]],
    ['Start from',[['starts','','starts']],'wide'],
  ]],
  ['aids','Aids',[
    ['Level',[['profile','Level','select',['beginner','intermediate','realistic','custom'],{beginner:'Beginner',intermediate:'Intermediate',realistic:'Realistic',custom:'Custom'}],['profNote','','profnote'],['resetAll','','reset']]],
    ['Stability aids',[['sas','SAS rate damping + trim feedforward','check'],['attHold','Attitude command around trim (centred stick = calm)','check'],['cycLaw','Cyclic in forward flight (attitude aid)','select',['auto','rcah','acah'],{auto:'auto (mouse attitude, stick rate)',rcah:'rate command',acah:'attitude + trim'}],['hdgHold','Heading hold (pedals centred)','check'],['hoverAssist','Hover assist (stick = velocity)  H','check']]],
    ['Coach',[['coachMode','Coach  K','select',['off','arrows','cues'],{off:'off',arrows:'arrows: what to do',cues:'cues: what the helicopter does (hover symbology)'}]]],
    ['Training displays',[['gpBar','Landing aid below 500 ft, in place of the altitude and V/S (skid height, sink rate, traffic light)','check'],['colBar','Collective lever: its position on a scale, with the position that holds the height','check'],['landPt','Landing point on the ground, with the tilt (below 500 ft)','check'],['predict','Predicted path  P','check'],['predictT','Prediction: seconds ahead (auto: 6 in the hover to 30 at speed)','select',['auto','4','8','15','30']],['fpm','Flight path marker  F','check'],['rotorDisc','Rotor-state map','check']]],
  ]],
  ['controls','Controls',[
    ['Mouse',[['mouse','Mouse cyclic','check'],['handFeel','Hand pace: a quick large move of the mouse or the thumb stick takes the time a hand on the cyclic takes','check'],['mouseButtons','Mouse buttons','select',['look','pedals'],{look:'look (right) · trim (left)',pedals:'pedals'}],['mouseTravel','Mouse travel (px for full stick)','range',300,2500,50,'px'],['mouseCurve','Mouse curve (stick per movement)','select',['linear','mild','strong']]]],
    ['Keyboard',[['kbdCol','Collective keys W/S','select',['metered','rate']],['kbdPed','Pedal keys A/D','select',['heading','rate']],['pedRate','Yaw rate per pedal key','range',10,45,5,'°/s']]],
    ['Gamepad / joystick',[['padMap','Template (this controller)','select',['gamepad','gamepad-ff','gamepad-raw','joystick','empty','custom'],{gamepad:'gamepad, standard layout','gamepad-ff':'gamepad, Firefox with 8 axes','gamepad-raw':'gamepad, Linux without the standard layout',joystick:'joystick',empty:'empty',custom:'its own mapping'}],['padColSpd','Collective speed (stick)','select',['slow','normal','fast'],{slow:'slow',normal:'normal',fast:'fast'}],['padLook','Look button','select',['both','hold'],{both:'click: on / off · held: while held',hold:'while held'}],['padPed','Pedal response','select',['rate','direct'],{rate:'yaw rate, heading held',direct:'pedal position'}],['padDead','Stick dead zone','range',0,0.2,0.01,''],['padCurve','Stick curve (cyclic, pedals)','select',['linear','mild','strong'],{linear:'linear',mild:'mild',strong:'strong'}],['padCyc','Cyclic response (thumb stick)','select',['gentle','normal','sharp'],{gentle:'gentle',normal:'normal (default)',sharp:'sharp (the whole cyclic)'}],['padPanel','','pad']],'wide'],
    ['All keys',[['keylist','','keylist']],'wide'],
  ]],
  ['weather','Weather & aircraft',[
    ['Aircraft',[['mass','Mass','range',1800,2910,10,'kg'],['cgx','CG offset','range',-0.15,0.15,0.01,'m'],['dT','ISA deviation','range',-20,35,1,'°C']]],
    ['Wind',[['weather','Weather','select',['calm','breeze','gusty','strong','custom'],{calm:'Calm',breeze:'Breeze 8 kt',gusty:'Gusty 14 kt',strong:'Strong 22 kt',custom:'Custom'}],['wdir','From','range',0,359,5,'°'],['wspd','Speed','range',0,35,1,'kt'],['wturb','Turbulence','range',0,3,0.25,''],['wgust','Gusts','range',0,20,1,'kt']]],
    ['Sky',[['cloud','Cloud cover','range',0,1,0.1,''],['tod','Time of day','range',6.5,19.5,0.5,'h'],['vis','Visibility','range',1.5,20,0.5,'km']]],
  ]],
  ['display','Display',[
    ['View',[['view','Camera  1/2/3','select',['cockpit','chase','tower']],['fov','Cockpit field of view (across)','range',50,90,2,'°'],['panel3d','3D cockpit (all of it)  5','check'],['cockpitOnly','Cockpit: no horizon lines or heading tape in the view (speed and altitude stay)','check'],['realPanel','The panel as in the EC135 (no trainer screens)','check'],['fov3d','3D cockpit field of view (across)','range',60,110,2,'°'],['frame','Cockpit frame (attitude reference)','check'],['apr','Approach view (gaze down)  4','select',['off','on']],['aprChin','… with chin windows','check']]],
    ['Extra windows',[['views','','views']]],
    ['HUD and sound',[['hud','HUD','check'],['sound','Sound','check'],['volume','Volume','range',0,100,5,'%']]],
    ['Graphics',[['gfx','Graphics (light for weak GPUs)','select',['auto','full','light']],['glinfo','','glinfo'],['perfTest','','perf']]],
    ['Head tracking',[['htPanel','','ht'],['htYaw','Head tracking: turn gain','range',1.5,6,0.25,'x'],['htPitch','Head tracking: nod gain','range',1,5,0.25,'x']]],
  ]],
  ['data','Failures & data',[
    ['Failures',[['failures','','failures'],['startFault','Next engine start','select',['none','hot1','hung1','hot2','hung2'],{none:'normal',hot1:'ENG 1: hot start',hung1:'ENG 1: hung start',hot2:'ENG 2: hot start',hung2:'ENG 2: hung start'}]]],
    ['Flight data',[['data','','data']]],
  ]],
];
if(cfg.apr!=='on')cfg.apr='off';
if(cfg.frame===undefined)cfg.frame=true;
if(cfg.aprChin===undefined)cfg.aprChin=true;   // (2.17.2) on: the windows cost little now
if(cfg.htYaw===undefined)cfg.htYaw=3.5;if(cfg.htPitch===undefined)cfg.htPitch=2.5;   // (2.13) head tracking gains   // (2.13) the approach view's chin windows: off by default (a second pass the integrated GPUs pay for)   // (2.13) the cockpit frame's lines   // (2.12.4) on or off by key, no 'auto' any more
if(cfg.fov===undefined)cfg.fov=72;if(cfg.fov3d===undefined)cfg.fov3d=90;if(cfg.panel3d===undefined)cfg.panel3d=true;   // cockpit field of view across, degrees (the vertical angle is kept between 46 and 62, see cockpitFov)
if(cfg.gfx===undefined){let g=null;try{g=localStorage.getItem('ec135fd.gfx');}catch(e){}cfg.gfx=['auto','full','light'].includes(g)?g:'auto';}   // graphics mode, see GFX in the renderer
/* (2.14) Profiles: one choice for the aids, the coach and the displays (2.16.1: not the weather any more; no wind unless chosen). Changing any of them by
   hand (in the setup or by key) makes it 'custom'. Realistic: rate damping only, no attitude
   command or heading hold, no coach (the hover cues can be switched on), no predictor or trainer displays, no wind of its own. */
const PROFILES={
  beginner:{cfg:{sas:true,attHold:true,hdgHold:true,hoverAssist:false,cycLaw:'auto',predict:true,fpm:true,rotorDisc:true,cockpitOnly:false,realPanel:false},coach:'arrows'},
  intermediate:{cfg:{sas:true,attHold:true,hdgHold:true,hoverAssist:false,cycLaw:'auto',predict:true,fpm:true,rotorDisc:true,cockpitOnly:false,realPanel:false},coach:'off'},
  realistic:{cfg:{sas:true,attHold:false,hdgHold:false,hoverAssist:false,cycLaw:'auto',predict:false,fpm:false,rotorDisc:false,cockpitOnly:true,realPanel:true},coach:'off'}};   // (2.30.1) the cues only when switched on (the coach's Cues, K)
const LEVEL_SHORT={beginner:'All aids, and the coach shows each correction',intermediate:'All aids, no coach',realistic:'As the EC135 flies: rate damping only, no coach'};   // (2.30.1) the welcome card's one line
const PROFILE_NOTE={beginner:'Sets the aids, the coach and the displays (the wind is set under Weather & aircraft). Beginner: all aids on, the coach shows the corrections, the predicted path.',intermediate:'All aids on, no coach, the predicted path.',
  realistic:'Rate damping only, as on the EC135\'s basic SAS: the stick is the cyclic, the pedals are the Fenestron (always the pedal position here). Hold the attitude you want, trim (T, the right stick\'s press), let go; beep trim for the cyclic\'s fine part. The left stick across is the pedals (pressed, it trims the pedal where it is), the triggers the collective. Keys A / D push the pedals while pressed (both: trim). Collective changes need pedal. No heading hold, predictor or rotor map; in the cockpit the panel\'s instruments as in the EC135, and of the HUD only the speed and the altitude (Display: the horizon lines and the heading tape back). For what your body would feel in the aircraft, switch on the coach\'s Cues (K) after the AH-64\'s hover symbology: around the centre of the view the drift as a line, a circle where it goes within a second (hold it on the cross), your hover point as a box, the radar altitude.',custom:'Changed by hand; pick a profile to start from one again.'};
/* (2.14) Weather presets for the wind block (the direction stays) */
const WEATHER={calm:{spd:0,turb:0,gust:0},breeze:{spd:8,turb:0.5,gust:3},gusty:{spd:14,turb:1.0,gust:8},strong:{spd:22,turb:1.75,gust:12}};
function coachWant(m){UI.coachMode=m;if(UI.started)coachSet(m);}   // before the start the welcome card's buttons switch it on (the legend's 20 s begin there)
/* (2.16.1) A level or a weather preset chosen on the welcome card used to switch the wind at once while the
   trimmed hover waited behind the card: 14 kt into an aircraft trimmed for calm air drifts at 7 m/s within 5 s.
   Now the simulation holds while the card is open and the start trims anew in the chosen air; chosen in flight,
   the wind eases to the new values (2 kt a second), a change of weather rather than a blow. */
let WIND_T=null;
function weatherApply(w){const W_=WEATHER[w];if(!W_)return;cfg.weather=w;
  if(!UI.started){WIND.spd=W_.spd;WIND.turb=W_.turb;WIND.gust=W_.gust;WIND_T=null;return;}
  WIND_T={spd:W_.spd,turb:W_.turb,gust:W_.gust};if(typeof dlNote==='function')dlNote(`Weather: the wind goes to ${W_.spd} kt over ${Math.max(1,Math.round(Math.abs(W_.spd-WIND.spd)/2))} s`);}
function windEase(dt){if(!WIND_T)return;const r={spd:2,turb:0.25,gust:1.5};let done=true;
  for(const k in WIND_T){WIND[k]=approach(WIND[k],WIND_T[k],r[k]*dt);if(WIND[k]!==WIND_T[k])done=false;}if(done)WIND_T=null;}
function windNow(){return WIND_T||WIND;}   // what the wind is going to be
function profileApply(n){const P=PROFILES[n];if(!P)return;Object.assign(cfg,P.cfg);coachWant(P.coach);cfg.profile=n;if(typeof uiSync==='function')uiSync();if(typeof welcomeLevels==='function')welcomeLevels();}
function profileCheck(){   // a setting changed by hand: the profile and the weather say 'custom'
  const P=PROFILES[cfg.profile];if(P&&(Object.keys(P.cfg).some(k=>cfg[k]!==P.cfg[k])||(UI.started?coachMode():UI.coachMode)!==P.coach)){cfg.profile='custom';uiSync();}
  const W_=WEATHER[cfg.weather],Wn=windNow();if(W_&&(Wn.spd!==W_.spd||Wn.turb!==W_.turb||Wn.gust!==W_.gust)){cfg.weather='custom';uiSync();}}
/* (2.14) The settings stay in this browser (until 2.13 only the graphics and the gamepad's mapping did):
   saved once a second when something changed, never during a lesson or the performance test (they set
   their own), and read before the setup is built. */
const PERSIST=['pedSet','mass','cgx','dT','sas','attHold','hdgHold','hoverAssist','cycLaw','kbdCol','kbdPed','pedRate','mouse','handFeel','mouseButtons','mouseTravel','mouseCurve',
  'view','fov','fov3d','panel3d','cloud','tod','vis','frame','htYaw','htPitch','aprChin','hud','cockpitOnly','realPanel','rotorDisc','fpm','gpBar','colBar','landPt','predict','predictT','sound','volume','profile','weather'];
function settingsSnap(){const Wn=windNow(),o={v:9,cfg:{},wind:{dir:WIND.dir,spd:Wn.spd,turb:Wn.turb,gust:Wn.gust},coach:UI.started?coachMode():UI.coachMode};for(const k of PERSIST)if(cfg[k]!==undefined)o.cfg[k]=cfg[k];return o;}
function settingsSave(){if(TUTOR.on||PT.on||REPLAY.on)return;profileCheck();try{const j=JSON.stringify(settingsSnap());if(j!==UI.savedJ){localStorage.setItem('ec135fd.settings',j);UI.savedJ=j;}}catch(e){}}
function settingsLoad(){let o=null;try{o=JSON.parse(localStorage.getItem('ec135fd.settings')||'null');}catch(e){}
  if(!o||!o.cfg){profileApply('beginner');UI.coachMode='arrows';return false;}   // the first start: Beginner, every aid and the coach (the setup's Level takes them away)
  for(const k of PERSIST){const v=o.cfg[k];if(v!==undefined&&(cfg[k]===undefined||typeof v===typeof cfg[k]))cfg[k]=v;}
  if(o.wind&&(o.v||1)>=2)for(const k of ['dir','spd','turb','gust'])if(typeof o.wind[k]==='number')WIND[k]=o.wind[k];   // (2.16.1) until then a level set the wind: dropped, calm air
  if((o.v||1)<2)cfg.weather='calm';
  if((o.v||1)<4&&o.cfg.mouseCal)cfg.mouseTravel=1600;
  if((o.v||1)<5&&o.cfg.cycLaw==='rcah')cfg.cycLaw='auto';
  if((o.v||1)<7&&o.cfg.pedSet==='stay')cfg.pedSet='auto';
  if((o.v||1)<8&&o.cfg.profile==='realistic'){cfg.cockpitOnly=true;cfg.realPanel=true;}   // (2.28.0) the real cockpit belongs to Realistic   // (2.26.2) 'stay' was the default (2.25.0): with digital triggers it could not be flown
  if((o.v||1)<6)cfg.aprChin=true;   // (2.17.2) off was the default from 2.13 for the frame rate; the windows are drawn in the view's pass now   // (2.16.8) the rate command was the default until now: 'auto' gives the mouse the attitude command with trim   // (2.16.5) a travel set by the pad fitting (2.14 to 2.16.4) goes back to the default
  UI.coachMode=(o.v||1)<9?(o.coach==='off'?'off':'arrows'):['off','arrows','cues'].includes(o.coach)?o.coach:'arrows';UI.savedJ=JSON.stringify(o);return true;}   // (2.30.0) until then 'cues' were the arrows and 'voice' the arrows spoken
function settingsReset(){try{localStorage.removeItem('ec135fd.settings');localStorage.removeItem('ec135fd.gfx');}catch(e){}location.reload();}
function cfgGet(k){if(k==='startFault'){const x=ENGFAULT.next;return x?x.kind+(x.i+1):'none';}if(k==='coachMode')return coachMode();if(k==='wdir')return WIND.dir;if(k==='wspd')return WIND.spd;if(k==='wturb')return WIND.turb;if(k==='wgust')return WIND.gust;if(k==='padMap')return DEV.padMap;if(k==='padDead')return cfg.padDead;return cfg[k];}
function cfgSet(k,v){if(k==='startFault'){ENGFAULT.next=v==='none'?null:{kind:v.slice(0,-1),i:+v.slice(-1)-1};if(v!=='none')dlNote(`Armed: the next start of ENG ${v.slice(-1)} will be a ${v.startsWith('hot')?'hot':'hung'} start`);return;}if(k==='profile'){if(v!=='custom')profileApply(v);return;}if(k==='weather'){if(v!=='custom'){weatherApply(v);uiSync();}return;}if(k==='coachMode'){coachSet(v);return;}if(k==='wdir')WIND.dir=v;else if(k==='wspd')WIND.spd=v;else if(k==='wturb')WIND.turb=v;else if(k==='wgust')WIND.gust=v;else if(k==='padMap'){DEV.padMap=v;if(v!=='custom')padPreset(v);else padEdited();}else if(k==='padDead'){cfg.padDead=v;padSave();}else if(k==='padCurve'||k==='padCyc'||k==='padColSpd'||k==='padPed'||k==='padLook'){cfg[k]=v;padSave();}else cfg[k]=v;
  if(k==='view')setView(v);
  if(k==='gfx')gfxSet(v);
}
function setView(v){cfg.view=v;uiSync();}
function chaseBehind(){R3.cam.chaseYaw=0;R3.cam.chaseEl=0.32;}   // (2.31.2) the chase camera back behind the aircraft
/* (2.17.1) The menu built from MENU: a tab bar, per tab a grid of cards. The blocks that lived in the side panel
   keep their element ids, so the wiring in boot() and the updates elsewhere find them where they are now. */
const MENU_BLOCK={
  exercise:'<label class="row"><span>Exercise</span><select id="exercise"></select></label><div class="note">Its brief and score show in the side panel; <kbd>R</kbd> repeats it from its start.</div>',
  lessons:'<label class="row"><span>Lesson</span><select id="tutorSel"></select></label><div class="btns"><button id="tutorStart">Start lesson</button><button id="tutorStop">Stop</button></div><div class="note">The tutor hands the controls over one at a time. <kbd>N</kbd> next step · <kbd>B</kbd> back · <kbd>Shift+Q</kbd> ends the lesson.</div>',
  starts:'<div class="btns"><button id="rCold">Cold: engines off</button><button id="rPad">On the pad</button><button id="rHover">Hover</button><button id="rHigh">1000 ft</button><button id="rCruise">Cruise</button></div><div class="note">A fresh, trimmed start in calm air or the wind set under Weather; <kbd>R</kbd> repeats the last one.</div>',
  failures:'<div class="btns"><button id="eFail">One engine <kbd>G</kbd></button><button id="eBoth">Both engines</button><button id="eTail" title="Tail drive failure: the Fenestron stops giving thrust">Tail drive</button><button id="eRestore">Restore</button></div><div class="note">The engines by hand: <kbd>Shift+E</kbd> the start sequence, <kbd>Shift+1</kbd> <kbd>Shift+2</kbd> a main switch, <kbd>Shift+B</kbd> the rotor brake.</div>',
  data:'<canvas id="chart" width="420" height="80" style="width:100%;height:80px;display:block;background:#0f1722;border-radius:6px"></canvas><div class="btns"><button id="replay">Replay <kbd>L</kbd></button><button id="csv">Export CSV <kbd>X</kbd></button></div><div class="note">The last 20 s: rotor speed, FLI, vertical speed and the rotor limits met.</div>',
  glinfo:'<div id="gl" class="data note" style="white-space:normal"></div>',
};
function menuLabel(sp,label){const m=label.match(/^(.*\S)\s{2,}(\S.*)$/);sp.textContent=m?m[1]:label;if(m)for(const k of m[2].split(/\s+/)){const kb=document.createElement('kbd');kb.textContent=k;sp.appendChild(kb);}}
function buildSetup(){
  const tabs=document.getElementById('menuTabs'),root=document.getElementById('menuBody');tabs.innerHTML='';root.innerHTML='';
  for(const [id,name,cards] of MENU){
    const tb=document.createElement('button');tb.textContent=name;tb.dataset.tab=id;tb.onclick=()=>{menuTabSet(id);tb.blur();};tabs.appendChild(tb);
    const tab=document.createElement('div');tab.className='mtab';tab.dataset.tab=id;root.appendChild(tab);
    for(const [title,items,wide] of cards){const card=document.createElement('section');card.className='card'+(wide?' wide':'');const h=document.createElement('h4');h.textContent=title;card.appendChild(h);tab.appendChild(card);
      for(const it of items){
        const [k,label,type]=it;
        if(MENU_BLOCK[type]){const d=document.createElement('div');d.innerHTML=MENU_BLOCK[type];card.appendChild(d);continue;}
        if(type==='keylist'){const t=document.createElement('table');t.className='keys';for(const [kk,v] of KEYLIST){const tr=document.createElement('tr');const a=document.createElement('td');a.textContent=kk;const b=document.createElement('td');b.textContent=v;tr.appendChild(a);tr.appendChild(b);t.appendChild(tr);}card.appendChild(t);continue;}
        if(type==='profnote'){const d=document.createElement('div');d.className='note';d.id='profNote';d.textContent=PROFILE_NOTE[cfg.profile]||'';card.appendChild(d);continue;}
        if(type==='reset'){const d=document.createElement('div');d.className='btns';d.innerHTML='<button id="setReset" title="Back to the first start: beginner profile, default mouse travel, default graphics">Reset all settings</button>';card.appendChild(d);
          d.querySelector('#setReset').onclick=e=>{e.preventDefault();settingsReset();};continue;}
        if(type==='views'){const d=document.createElement('div');   // (2.20.0) the view out of the doors in windows of their own
          d.innerHTML='<div class="btns"><button id="viewL" title="The view out of the left door">Left view</button><button id="viewR" title="The view out of the right door">Right view</button><button id="viewX">Close them</button></div><div id="viewSt" class="data note">none open</div><div class="note">Each opens in a window of its own: drag it onto the screen beside this one (the browser cannot place it there), double-click it for full screen. It sits beside this view; drag in it to aim it, the wheel sets its field of view. Each window draws the scene again: in light graphics at 30 frames a second unless it is set otherwise. The keys and the controller work in it as here.</div>';
          card.appendChild(d);d.querySelector('#viewL').onclick=e=>{e.preventDefault();e.target.blur();viewOpen('left');};d.querySelector('#viewR').onclick=e=>{e.preventDefault();e.target.blur();viewOpen('right');};
          d.querySelector('#viewX').onclick=e=>{e.preventDefault();e.target.blur();viewCloseAll();};continue;}
        if(type==='pad'){const d=document.createElement('div');d.id='padPanel';card.appendChild(d);padPanelBuild(d);continue;}
        if(type==='ht'){const d=document.createElement('div');   // (2.13) head tracking by webcam
          d.innerHTML='<div class="btns"><button id="htRun" title="The camera picture stays in this browser; the face detector (about 10 MB) comes from jsDelivr the first time">Head tracking (webcam): start</button><button id="htCentre" title="Z">Centre <kbd>Z</kbd></button></div><div id="htStatus" class="data note">off</div>';
          card.appendChild(d);d.querySelector('#htRun').onclick=e=>{e.preventDefault();e.target.blur();if(HT.on)htStop();else htStart();};
          d.querySelector('#htCentre').onclick=e=>{e.preventDefault();e.target.blur();htCentre();};continue;}
        if(type==='perf'){const d=document.createElement('div');   // (2.12.3) the performance test
          d.innerHTML='<div class="btns"><button id="perfRun" title="Measures the view here, eight ways, 2.5 s each; hands off meanwhile">Performance test (here, 25 s)</button><button id="perfCopy">Copy the result</button></div><textarea id="perfOut" readonly rows="3" style="width:100%;margin-top:6px;font:10px/1.35 ui-monospace,monospace;background:#0f1722;color:var(--ink);border:1px solid #2a3b4e;border-radius:6px;resize:vertical"></textarea>';
          card.appendChild(d);d.querySelector('#perfRun').onclick=e=>{e.preventDefault();e.target.blur();perfStart();};
          d.querySelector('#perfCopy').onclick=e=>{e.preventDefault();const t=document.getElementById('perfOut');t.select();let ok=false;try{ok=document.execCommand('copy');}catch(_){}if(!ok&&navigator.clipboard)navigator.clipboard.writeText(t.value).catch(()=>{});e.target.blur();};continue;}
        const row=document.createElement('label');row.className='row';const sp=document.createElement('span');menuLabel(sp,label);row.appendChild(sp);
        let inp;
        if(type==='range'){inp=document.createElement('input');inp.type='range';inp.min=it[3];inp.max=it[4];inp.step=it[5];inp.value=cfgGet(k);const val=document.createElement('b');val.className='data';val.textContent=cfgGet(k)+' '+it[6];
          inp.oninput=()=>{cfgSet(k,parseFloat(inp.value));val.textContent=inp.value+' '+it[6];};row.appendChild(inp);row.appendChild(val);}
        else if(type==='check'){inp=document.createElement('input');inp.type='checkbox';inp.checked=!!cfgGet(k);inp.onchange=()=>{cfgSet(k,inp.checked);inp.blur();};row.appendChild(inp);}
        else{inp=document.createElement('select');for(const o of it[3]){const op=document.createElement('option');op.value=o;op.textContent=(it[4]&&it[4][o])||o;inp.appendChild(op);}inp.value=cfgGet(k);inp.onchange=()=>cfgSet(k,inp.value);row.appendChild(inp);}
        inp.dataset.key=k;if(type==='range')inp.dataset.unit=it[6];card.appendChild(row);
      }
    }
  }
  let t0='fly';try{const v=localStorage.getItem('ec135fd.menuTab');if(MENU.some(m=>m[0]===v))t0=v;}catch(e){}
  menuTabSet(t0);
  const ex=document.getElementById('exercise');ex.innerHTML='';for(const k in EXERCISES){const op=document.createElement('option');op.value=k;op.textContent=EXERCISES[k].name;ex.appendChild(op);}
  ex.onchange=()=>{startExercise(ex.value);ex.blur();};
}
function menuTabSet(id){UI.menuTab=id;{const m=MENU.find(x=>x[0]===id),h=document.getElementById('menuTitle');if(m&&h)h.textContent=m[1];}/* (2.22.0) the page's name on the screen */document.querySelectorAll('#menuTabs button').forEach(b=>b.classList.toggle('on',b.dataset.tab===id));document.querySelectorAll('#menuBody .mtab').forEach(t=>t.classList.toggle('on',t.dataset.tab===id));
  const b=document.getElementById('menuBody');if(b)b.scrollTop=0;try{localStorage.setItem('ec135fd.menuTab',id);}catch(e){}}
/* open and close; the flight pauses while the menu is open (and goes on if it was not paused before) */
function menuShow(on,tab){const m=document.getElementById('menu');if(!m)return;on=!!on;
  if(on&&!UI.menu){UI.menuPaused=!UI.paused;UI.paused=true;if(DEV.mouse.armed&&document.exitPointerLock)document.exitPointerLock();if(UI.apMenu)apMenuShow(false);}
  else if(!on&&UI.menu&&UI.menuPaused){UI.paused=false;UI.menuPaused=false;}
  UI.menu=on;m.classList.toggle('open',on);if(tab)menuTabSet(tab);if(on){uiSync();if(typeof padPanelUpdate==='function')padPanelUpdate();}}
function menuToggle(tab){menuShow(!UI.menu,tab);}
function uiSync(){document.querySelectorAll('#menuBody [data-key]').forEach(el=>{const k=el.dataset.key;if(el.type==='checkbox')el.checked=!!cfgGet(k);else el.value=cfgGet(k);if(el.type==='range'&&el.nextSibling&&el.nextSibling.classList&&el.nextSibling.classList.contains('data'))el.nextSibling.textContent=cfgGet(k)+' '+(el.dataset.unit||'');});
  const pn=document.getElementById('profNote');if(pn)pn.textContent=PROFILE_NOTE[cfg.profile]||'';}
/* The autopilot trims the aircraft in fast time and hands it over: every
   airborne reset starts calm, with stick, pedal and collective at trim. */
/* (2.38.0) opt.settle: at speed, trimmed on until steady (up to 25 s more): two seconds, as the exercises' and lessons' own
   starts had them, handed the aircraft over still swinging (at 80 kt the nose 11° left, 10° of bank, the ball out).
   opt.back: then put back where it started, the trim kept (in fast time it flies on some hundred metres) */
function trimNow(sec,opt){opt=opt||{};const p0=S.pos.slice();
  S.alt=-S.pos[2];S.eul=qtoEuler(S.q);const v=vlen(S.vb);const hover=v<30*KT;AP.on=true;AP.auto=false;AP.mode=hover?'hover':'cruise';AP.ias=v/KT;AP.posN=hover?S.pos[0]:null;AP.posE=hover?S.pos[1]:null;AP.alt=S.alt;AP.hdg=S.eul[2];AP.vN=0;AP.vE=0;AP.pOnly=false;AP.freezeInt=false;apBumpless(AP);   // bumpless: zero integrators drop the collective first, near the limit that sinks into the ring
  /* Position hold first, then pure velocity hold until the aircraft is
     really still: the integrators then hold exactly the zero-acceleration
     trim, which is what gets handed over. */
  /* (2.16.1) trimmed in the mean wind: turbulence and gusts are held off while the autopilot trims and start from
     nothing at the hand-over (the first gust some seconds later), so the aircraft is not handed over in a gust */
  const wk={t:WIND.turb,g:WIND.gust};WIND.turb=0;WIND.gust=0;windReset();
  let o;for(let t=0;t<(sec||8);t+=DT){o=apStep(DT);IN.col=o.col;IN.lon=o.lon;IN.lat=o.lat;IN.ped=o.ped;step(DT);}
  if(!hover&&opt.settle)for(let t=0;t<25;t+=DT){o=apStep(DT);IN.col=o.col;IN.lon=o.lon;IN.lat=o.lat;IN.ped=o.ped;step(DT);
    if(t>3&&vlen(S.om)<0.3*DEG&&Math.abs(S.vs)<0.15&&Math.abs(S.ay||0)<0.08&&Math.abs(wrapPi(AP.hdg-S.eul[2]))<1.5*DEG)break;}
  if(!hover&&opt.back){S.pos[0]=p0[0];S.pos[1]=p0[1];}
  if(hover){for(let t=0;t<20;t+=DT){o=apStep(DT);IN.col=o.col;IN.lon=o.lon;IN.lat=o.lat;IN.ped=o.ped;step(DT);   // keep holding the spot until still and back on it
    if(t>4&&Math.hypot(S.vb[0],S.vb[1])<0.03&&Math.abs(S.vs)<0.03&&vlen(S.om)<0.2*DEG&&Math.hypot(S.pos[0]-AP.posN,S.pos[1]-AP.posE)<0.3)break;}}
  WIND.turb=wk.t;WIND.gust=wk.g;windReset();
  AP.on=false;AP.posN=AP.posE=null;trimHandover(o);DEV.kbd.col=o.col;DEV.kbd.psiRef=S.eul[2];DEV.kbd.ped=0;DEV.kbd.lon=DEV.kbd.lat=0;IN.trimLon=IN.trimLat=IN.trimPed=0;
  COACH.trimTh=S.eul[1];COACH.trimPhi=S.eul[0];S.log=[];S.t=0;S.logT=0;
}
function uiReset(kind){UI.debrief=null;UI.debriefT=0;afcsOff();   // (2.31.1) a restart takes the debrief away
  guideReset();AFCS_UI.note=null;AFCS_UI.trail=[];AFCS_UI.base=null;AP.on=false;AP.kci=undefined;PRED.res=null;PRED.past.length=0;PRED.Tauto=6;PRED.gen++;PRED.main=null;PRED.busy=false;reset(kind);SAS.init=false;if(typeof afcsButtons==='function')afcsButtons();if(HUD.aoaMap)HUD.aoaMap.fill(NaN);SCORE.n=0;SCORE.sum=0;SCORE.max=0;SCORE.hsum=0;const sc=document.getElementById('score');if(sc)sc.textContent='';DEV.kbd.col=IN.col;DEV.kbd.psiRef=S.eul[2];DEV.kbd.lon=DEV.kbd.lat=DEV.kbd.ped=0;R3.cam.chasePos=null;HUD.incText='';for(const k in INC_LAST)delete INC_LAST[k];
  if(kind!=='pad'&&kind!=='cold')trimNow(8);
  else{/* on the ground: find the hover trim for this mass, CG and wind in fast time at 3 m,
          then put the aircraft back on the pad. Lift-off then starts with the right stick. */
    const keepC=IN.col;reset('hover');trimNow(6);reset(kind);SAS.init=false;SAS.mode='';IN.col=keepC;DEV.kbd.col=IN.col;DEV.kbd.psiRef=S.eul[2];S.log=[];}
  DEV.colPend=0;DEV.colRun=0;DEV.wos=undefined;   // (2.47.0) no step of the lever left over from before
  Object.assign(IN.raw,{col:DEV.kbd.col,lon:0,lat:0,ped:0});}   // the controls as the next frame will read them (the predictor starts from them before that frame)
function startExercise(key){
  const ex=EXERCISES[key];UI.ex=key;UI.exT=0;UI.trig=false;cfg.resetKind=ex.reset;if(TUTOR.on)tutorStop();uiReset(ex.reset);
  if(ex.start){const [n,e,hft,psi,kt]=ex.start;placeAt(n,e,hft*FT,psi*DEG,kt);trimNow(kt>30?2:4,{settle:true,back:true});cfg.resetKind='ex:'+key;}   // (2.9) a start of its own, trimmed; R repeats it
  document.getElementById('brief').textContent=ex.brief;
  UI.phantom=null;
  if(ex.phantom){const P={S:null,ap:null,in:{col:0.5,lon:0,lat:0,ped:0},kind:ex.phantom};
    const keep=S;
    if(ex.phantom==='hover'){placeAt(0,20,3,0,0);P.S=S;}
    else{/* (2.38.0) the approach: a copy of the pilot's trimmed aircraft, 60 m ahead and 35 m to the right (clear of the windscreen's centre post), so it is in the
            windscreen from the start (until 2.37 it started 500 m behind the pilot, out of sight from the cockpit, and with
            Realistic's cockpit-only view never seen); its point the same 60 m ahead and 35 m right of the H */
      const ps=Math.atan2(-keep.pos[1],-keep.pos[0]),ca=Math.cos(ps),sa=Math.sin(ps),fw=60,rt=35;/* the course: from the start to the H */P.S=structuredClone(keep);P.S.log=[];
      P.S.pos[0]+=fw*ca-rt*sa;P.S.pos[1]+=fw*sa+rt*ca;P.in={col:keep.ctl.col,lon:keep.ctl.lon,lat:keep.ctl.lat,ped:keep.ctl.ped};
      P.crs=ps;P.tgt=[fw*ca-rt*sa,fw*sa+rt*ca];P.g0=terrainH(P.tgt[0],P.tgt[1]);P.alt0=P.S.pos[2]*-1;P.level=true;P.wc=0;P.still=0;P.landed=false;}
    P.S.phantom=true;S=keep;
    P.ap={on:true,mode:ex.phantom==='hover'?'hover':'cruise',vN:0,vE:0,ias:P.S.ias/KT||70,alt:-P.S.pos[2],vs:0,hdg:P.crs||0,auto:false,posN:null,posE:null,pOnly:false,freezeInt:false,kci:ex.phantom==='approach'?0.03:undefined,thTrim:0,phTrim:0,
      int:{lon:0,lat:0,col:0,ped:0,attL:0,attR:0},out:{col:0.5,lon:0,lat:0,ped:0}};
    if(ex.phantom==='approach'){S=P.S;apBumpless(P.ap);S=keep;}   // its autopilot takes the trimmed controls over without a jolt
    UI.phantom=P;}
}
/* (2.38.0) The phantom's approach: a normal approach, as a pilot flies it. Level at the start's height until the 6° glide
   path to its point comes down to it, then down the path; 70 kt on it, and from about 900 m out a steady deceleration
   (0.75 m/s², the ground speed, so the same in any wind) to a hover at 3 m over its point; the course held by the track
   over the ground (the crab angle into a crosswind found by itself). After 8 s of a steady hover it lands. Flown in
   formation, the pilot does the same 60 m behind and 35 m to the left: over the H. */
const PH_DEC=0.75,PH_GP=Math.tan(6*DEG);
function phantomApproach(P,dt){const R=qmat(S.q),v=mrot(R,S.vb),ca=Math.cos(P.crs),sa=Math.sin(P.crs);
  const dn=P.tgt[0]-S.pos[0],de=P.tgt[1]-S.pos[1],along=dn*ca+de*sa,cross=-dn*sa+de*ca,gsA=v[0]*ca+v[1]*sa,hs=S.alt-P.g0-1.3;
  const gp=3+Math.max(0,along)*PH_GP,vt=Math.sqrt(2*PH_DEC*Math.max(0,along));
  const vs=()=>clamp(-gsA*PH_GP+(gp-hs)*0.4,S.ias>40*KT?-6:-2.5,2);   // steeper with a tailwind; slow, never more than 500 fpm (the vortex ring)
  if(P.landing){AP.mode='hover';AP.posN=P.tgt[0];AP.posE=P.tgt[1];AP.hdg=P.crs;AP.alt=null;AP.vs=hs>1?-0.6:-0.35;return;}
  if(along<10){AP.mode='hover';AP.posN=P.tgt[0];AP.posE=P.tgt[1];AP.hdg=P.crs;AP.alt=P.g0+1.3+3;   // over its point: the hover, then the landing
    P.still=vlen(v)<1&&Math.abs(hs-3)<1.2?P.still+dt:Math.max(0,P.still-dt);if(P.still>8)P.landing=true;return;}   // steady enough in gusts too
  if(P.level&&hs>=gp-1)P.level=false;   // the glide path has come down to it
  if(P.level){AP.alt=P.alt0;}else{AP.alt=null;AP.vs=vs();}
  if(vt>30*KT||S.ias>35*KT){/* the course by the track: aim at the line ahead, and let the crab angle grow until the track is the one wanted */
    const trD=P.crs+Math.atan2(cross,Math.max(120,0.25*along)),trk=Math.hypot(v[0],v[1])>3?Math.atan2(v[1],v[0]):P.crs;
    P.wc=clamp(P.wc+wrapPi(trD-trk)*dt*0.25,-0.4,0.4);AP.mode='cruise';AP.posN=AP.posE=null;AP.hdg=trD+P.wc;
    AP.ias=Math.min(P.level?80:70,(vt-(S.wind[0]*ca+S.wind[1]*sa))/KT);}   // the airspeed, until the ground speed's deceleration asks for less (later into a headwind)
  else{const vl=clamp(cross*0.3,-3,3);AP.mode='hover';AP.posN=AP.posE=null;AP.hdg=P.crs;AP.vN=vt*ca-vl*sa;AP.vE=vt*sa+vl*ca;}}
/* (2.38.0) where the phantom is, in every level (Realistic's cockpit-only view too): a bracket round it with its distance (no name),
   an arrow at the edge of the view when it is out of the windscreen */
const PH_COL='#8fd0ff';
function phantomDraw(x,W,Hh){const P=UI.phantom;if(!P||!P.S||REPLAY.on)return;const p=P.S.pos,d=Math.hypot(p[0]-S.pos[0],p[1]-S.pos[1],p[2]-S.pos[2]);
  const q=project(p),rel=wrapPi(Math.atan2(p[1]-S.pos[1],p[0]-S.pos[0])-S.eul[2]),on=q&&q[0]>30&&q[0]<W-30&&q[1]>40&&q[1]<Hh-60&&Math.abs(rel)<1.4;
  const t=guideDist(d);x.save();   // the distance alone: no name in the viewx.font='bold 12px B612,"Arial Narrow",sans-serif';x.lineJoin='round';
  if(on){const s=clamp(1400/Math.max(d,1),10,60);for(const [cl,w] of [['rgba(8,14,22,0.75)',4],[PH_COL,1.6]]){x.strokeStyle=cl;x.lineWidth=w;x.beginPath();
      for(const [sx,sy] of [[-1,-1],[1,-1],[1,1],[-1,1]]){x.moveTo(q[0]+sx*s,q[1]+sy*s*0.6-sy*8);x.lineTo(q[0]+sx*s,q[1]+sy*s*0.6);x.lineTo(q[0]+sx*s-sx*8,q[1]+sy*s*0.6);}x.stroke();}
    x.textAlign='center';x.fillStyle='#0d0c0a';x.fillText(t,q[0]+1,q[1]+s*0.6+17);x.fillStyle=PH_COL;x.fillText(t,q[0],q[1]+s*0.6+16);}
  else{const sd=Math.sign(rel)||1,X=W/2+sd*(W/2-46),Y=Hh*0.24;for(const [cl,w] of [['rgba(8,14,22,0.8)',5],[PH_COL,2.5]]){x.strokeStyle=cl;x.lineWidth=w;x.beginPath();x.moveTo(X-sd*10,Y-14);x.lineTo(X+sd*4,Y);x.lineTo(X-sd*10,Y+14);x.stroke();}
    x.textAlign=sd>0?'right':'left';x.fillStyle='#0d0c0a';x.fillText(t,X-sd*16+1,Y+33);x.fillStyle=PH_COL;x.fillText(t,X-sd*16,Y+32);}
  x.restore();}
/* The phantom is a second aircraft flown by the autopilot through the
   same physics. It borrows the globals for one step at a time. */
function phantomStep(dt){
  const P=UI.phantom;if(!P||!P.S)return;
  const keepS=S,keepIn={col:IN.col,lon:IN.lon,lat:IN.lat,ped:IN.ped},keepAp={};for(const k in AP)keepAp[k]=AP[k];
  S=P.S;Object.assign(AP,P.ap);IN.col=P.in.col;IN.lon=P.in.lon;IN.lat=P.in.lat;IN.ped=P.in.ped;
  if(P.kind==='approach')phantomApproach(P,dt);
  const o=apStep(dt);
  if(P.landed){IN.col=Math.max(0,IN.col-0.25*dt);IN.ped=o.ped;}   // on the ground: the collective down, the feet on the heading, the stick where it was
  else{IN.col=o.col;IN.lon=o.lon;IN.lat=o.lat;IN.ped=o.ped;}
  step(dt);if(P.landing&&S.onGround)P.landed=true;
  P.in={col:IN.col,lon:IN.lon,lat:IN.lat,ped:IN.ped};for(const k in AP)P.ap[k]=AP[k];
  S=keepS;Object.assign(AP,keepAp);IN.col=keepIn.col;IN.lon=keepIn.lon;IN.lat=keepIn.lat;IN.ped=keepIn.ped;
}
/* V: the autopilot takes the aircraft and holds the hover (or the cruise
   above 40 kt); the student watches the controls move, then takes it back
   with V. A demonstration, not an aid: the SAS settings stay as they are. */
function apDemoToggle(){if(!UI.apDemo)afcsOffAll();UI.apDemo=!UI.apDemo;if(UI.apDemo){AP.on=true;AP.auto=false;AP.mode=S.ias>40*KT?'cruise':'hover';AP.ias=S.ias/KT;AP.posN=AP.mode==='hover'?S.pos[0]:null;AP.posE=AP.mode==='hover'?S.pos[1]:null;AP.alt=S.alt;AP.hdg=S.eul[2];apBumpless(AP);}
  else{if(!TUTOR.on){AP.on=false;AP.posN=AP.posE=null;}trimHandover(AP.out);DEV.kbd.col=IN.col;DEV.kbd.psiRef=S.eul[2];}}
function apDemoStep(dt){if(!UI.apDemo||TUTOR.on)return;const o=apStep(dt);IN.col=o.col;IN.lon=o.lon;IN.lat=o.lat;IN.ped=o.ped;}
function engineFailure(kind){if(kind==='restore'){for(const en of S.eng.e){if(en.damaged){en.fail=false;en.damaged=false;en.dmgSaid=false;en.on=false;en.sw='off';en.dir=1;}else{en.fail=false;en.on=true;}}S.fen.failed=false;return;}   // (2.17.1) a turbine damaged in a start comes back repaired and off, to be started again
  if(kind==='tail'){S.fen.failed=true;return;}
  if(kind==='both'){for(const en of S.eng.e)en.fail=true;return;}
  const en=S.eng.e.find(e=>!e.fail);if(en)en.fail=true;}
/* CSV of the 20-s log: the browser saves it from a blob link. */
const DL={};
function dlNote(t){const k=document.getElementById('keys');if(!k)return;k.textContent=t;clearTimeout(DL.tm);DL.tm=setTimeout(refreshTexts,4000);}
function dlFile(name,data,type){   // (2.36.0) any file: the log, the controller mapping
  const a=document.createElement('a');a.href=URL.createObjectURL(new Blob([data],{type}));a.download=name;a.click();}
function downloadCSV(){const csv=exportCSV();if(!csv)return;dlFile('ec135-flight-dynamics-log.csv',csv,'text/csv');}
/* (2.12.3) The performance test (setup, View). At the present place, the simulation held, the view is drawn
   for 2.5 s in each of eight ways: the normal cockpit view and the approach view, the approach view without its
   chin windows and with them at full resolution and in the full shader (2.12.4), both views in light graphics and with half the pixels.
   Per frame: the interval in the page's own loop (what the eye sees), the time to issue the frame (JavaScript),
   the time until the GPU has drawn it (a one-pixel read waits for it) and the overlay's. One block of text to
   copy: it says where the time goes on this machine. */
const PT={on:false,i:0,t:0,a:[],keep:null,res:[]};
const PT_LIST=[['normal',{apr:'off'}],['approach',{apr:'on'}],['approach, no chin',{apr:'on',noChin:1}],
  ['normal, light gfx',{apr:'off',gfx:'light'}],['approach, light gfx',{apr:'on',gfx:'light'}],['normal, 1/2 pixels',{apr:'off',scale:Math.SQRT1_2}],['approach, 1/2 pixels',{apr:'on',scale:Math.SQRT1_2}]];
function perfOut(t){const o=document.getElementById('perfOut');if(o){o.value=t;o.rows=Math.min(14,t.split('\n').length+1);}}
function perfApply(o){cfg.apr=o.apr;APR.k=o.apr==='on'?1:0;PERF.noChin=!!o.noChin;PERF.chinFull=!!o.chinFull;PERF.scale=o.scale||1;cfg.gfx=o.gfx||PT.keep.gfx;}
function perfSync(){const gl=R3.gl;if(gl){PT.px=PT.px||new Uint8Array(4);gl.readPixels(0,0,1,1,gl.RGBA,gl.UNSIGNED_BYTE,PT.px);}}
function perfStart(){if(PT.on)return;PT.keep={view:cfg.view,apr:cfg.apr,k:APR.k,armed:APR.armed,freeze:UI.freeze,gfx:cfg.gfx,drs:DRS.s};
  menuShow(false);
  UI.freeze=true;cfg.view='cockpit';PT.on=true;PERF.on=true;PT.i=0;PT.t=0;PT.a=[];PT.res=[];perfApply(PT_LIST[0][1]);perfOut('running: about 25 s, hands off');}
function perfFrame(dt,js,draw,hud){PT.t+=dt;if(PT.t>0.6)PT.a.push([dt*1000,js,draw,hud]);if(PT.t<3.1)return;
  const med=k=>{const b=PT.a.map(r=>r[k]).sort((x,y)=>x-y);return b[b.length>>1]||0;},p90=k=>{const b=PT.a.map(r=>r[k]).sort((x,y)=>x-y);return b[Math.floor(b.length*0.9)]||0;};
  PT.res.push([PT_LIST[PT.i][0],med(0),p90(0),med(1),med(2),med(3),R3.canvas.width+'x'+R3.canvas.height]);PT.i++;PT.t=0;PT.a=[];
  if(PT.i<PT_LIST.length){perfApply(PT_LIST[PT.i][1]);return;}
  PT.on=false;PERF.on=false;PERF.noChin=false;PERF.chinFull=false;PERF.scale=1;
  const k=PT.keep;cfg.view=k.view;cfg.apr=k.apr;cfg.gfx=k.gfx;APR.k=k.k;APR.armed=k.armed;UI.freeze=k.freeze;
  const f=v=>v.toFixed(1).padStart(6),L=['EC135 '+APP_VERSION+' performance test · '+(()=>{const u=navigator.userAgent,b=(u.match(/Firefox\/[\d.]+/)||u.match(/Edg\/[\d.]+/)||u.match(/Chrome\/[\d.]+/)||u.match(/Version\/[\d.]+(?= .*Safari)/)||['?'])[0],o=(u.match(/Linux|Windows|Mac OS X|Android|iPhone|iPad|CrOS/)||['?'])[0];return b+' '+o+(/Wayland/i.test(u)?' Wayland':'');})()+' · '+String(R3.info&&R3.info.renderer||'?')+' · page '+R3.w+'x'+R3.h+' · '+cfg.gfx+' (DRS '+Math.round(k.drs*100)+' %) · at '+Math.round(S.pos[0])+','+Math.round(S.pos[1])+' '+Math.round(S.hAGL)+' m',
    'ms per frame:           interval   p90    js  drawn  hud  buffer'];
  for(const r of PT.res)L.push(r[0].padEnd(22)+f(r[1])+f(r[2])+f(r[3])+f(r[4])+f(r[5])+'  '+r[6]);
  perfOut(L.join('\n'));menuShow(true,'display');}
function loop(now){
  requestAnimationFrame(loop);
  let dtF=Math.min(0.1,(now-UI.last)/1000||0);UI.last=now;
  const wel=UI.welEl||(UI.welEl=document.getElementById('welcome')),hold=!!(wel&&wel.style.display!=='none');   // (2.16.1) nothing moves behind the welcome card
  if(typeof padButtonsStep==='function'&&(!hold||PC.open)){padPoll();padButtonsStep(dtF);}   // (2.17.0) the controller's buttons, also while paused
  if(PC.open)pcUpdate();   // (2.19.0) the mapping screen
  if(!UI.paused&&!UI.freeze&&!hold){   // UI.freeze: still frame without the pause text (screenshots)
    windEase(dtF);
    inputStep(dtF);tutorStep(dtF);apDemoStep(dtF);afcsStep(dtF);coachStep(dtF);
    UI.acc+=dtF;let n=0;
    while(UI.acc>=DT&&n<60){step(DT);phantomStep(DT);UI.acc-=DT;n++;}
    UI.exT+=dtF;
    const ex=EXERCISES[UI.ex];
    if(ex&&ex.trigger==='engfail'&&UI.exT>10&&!UI.trig){UI.trig=true;engineFailure('both');}
    if(ex&&ex.trigger==='oei'&&UI.exT>5&&!UI.trig){UI.trig=true;engineFailure('one');}
  }
  if(!UI.paused&&!UI.freeze&&!hold)predStep();
  htStep(dtF);   // (2.13) the head, by webcam
  replayFrame(dtF);
  if(PT.on){const t0=performance.now();render(dtF);const t1=performance.now();perfSync();const t2=performance.now();hudDraw(dtF);perfFrame(dtF,t1-t0,t2-t0,performance.now()-t2);}   // (2.12.3) the performance test
  else{render(dtF);hudDraw(dtF);}
  soundUpdate(dtF);
  sideUpdate(dtF);
  viewSend(hold);   // (2.20.0) the extra windows
  if(now-(UI.saveAt||0)>1000){UI.saveAt=now;settingsSave();}   // (2.14) once a second of real time (a slow frame's dt is capped)
  replayAfter();
}
/* Score: position hold against the exercise target over the last 30 s. */
const SCORE={n:0,sum:0,max:0,hsum:0};
function scoreUpdate(dtF){
  const ex=EXERCISES[UI.ex];if(!ex||!ex.target){return;}
  const t=ex.target,d=Math.hypot(S.pos[0]-t[0],S.pos[1]-t[1],(S.hAGL)-t[2]);
  const h=Math.abs(wrapPi(S.eul[2]))*RAD;
  SCORE.n++;SCORE.sum+=d;SCORE.max=Math.max(SCORE.max,d);SCORE.hsum+=h;
  if(SCORE.n>1800){SCORE.n*=0.5;SCORE.sum*=0.5;SCORE.hsum*=0.5;}   // ~30 s memory
  document.getElementById('score').textContent=`hold: mean ${(SCORE.sum/SCORE.n).toFixed(1)} m, max ${SCORE.max.toFixed(1)} m, heading ±${(SCORE.hsum/SCORE.n).toFixed(0)}°`;
}
/* Strip chart of the 20 s log: the logger of the rally sim, for the rotor. */
function chartDraw(){
  const c=document.getElementById('chart');if(!c)return;const x=c.getContext('2d');const W=c.width,Hh=c.height;
  x.fillStyle='#0f1722';x.fillRect(0,0,W,Hh);const L=S.log;if(L.length<2)return;
  const n=L.length,t0=L[0].t,t1=L[n-1].t,dtT=Math.max(t1-t0,1);
  const trace=(key,lo,hi,col,label,dy)=>{x.strokeStyle=col;x.lineWidth=1.2;x.beginPath();for(let i=0;i<n;i++){const px=(L[i].t-t0)/dtT*W,py=Hh-(clamp(L[i][key],lo,hi)-lo)/(hi-lo)*(Hh-14)-2;if(i)x.lineTo(px,py);else x.moveTo(px,py);}x.stroke();x.fillStyle=col;x.font='10px B612,"Arial Narrow",sans-serif';x.fillText(label,4,dy);};
  trace('nr',88,112,'#e6edf3','NR 88-112',10);trace('fli',0,12.5,'#ffb020','FLI 0-12.5',20);trace('vs',-2000,2000,'#3fd0e8','V/S ±2000',30);trace('vrs',0,1,'#ff4b3e','VRS',40);trace('stall',0,1,'#ff8a3b','stall',50);
  if(S.incident&&S.incident.t>=t0){const px=(S.incident.t-t0)/dtT*W;x.strokeStyle='#ff3b1f';x.setLineDash([3,3]);x.beginPath();x.moveTo(px,0);x.lineTo(px,Hh);x.stroke();x.setLineDash([]);}
  if(S.logFreeze>0){x.fillStyle='#ffb300';x.fillText('frozen for review',W-88,10);}
  if(REPLAY.on){const px=(REPLAY.log[REPLAY.i].t-t0)/dtT*W;x.strokeStyle='#ffb300';x.beginPath();x.moveTo(px,0);x.lineTo(px,Hh);x.stroke();}
}
/* Debrief: when the aircraft has been airborne in an exercise and sits on
   the ground again for three seconds, the numbers that matter appear once. */
function debriefCheck(dtF){
  if(TUTOR.on||REPLAY.on)return;
  if(!S.onGround||S.stats.air<5){UI.debriefT=0;if(!S.onGround)UI.debriefShown=false;return;}
  UI.debriefT=(UI.debriefT||0)+dtF;
  if(UI.debriefT>3&&!UI.debriefShown){UI.debriefShown=true;const st=S.stats,ex=EXERCISES[UI.ex];
    const tgt=ex&&ex.target?Math.hypot(S.pos[0]-ex.target[0],S.pos[1]-ex.target[1]):null;
    const rows=[['Airborne',`${st.air.toFixed(0)} s`],['Touchdown',`${(st.touchVs/FPM).toFixed(0)} fpm${st.touchVs>H.gear.hardVs?(' – hard'):''}`],
      tgt!==null?['Distance to target',`${tgt.toFixed(1)} m`]:null,['Max FLI',st.maxFli.toFixed(1)],['NR min / max',`${st.minNr.toFixed(0)} / ${st.maxNr.toFixed(0)} %`],
      ['Max speed / bank',`${(st.maxIas/KT).toFixed(0)} kt / ${(st.maxBank*RAD).toFixed(0)}°`],['Incidents',String(st.incidents)]].filter(Boolean);
    UI.debrief={t:S.t,rows,title:'Debrief'};S.stats={air:0,maxFli:0,minNr:200,maxNr:0,maxIas:0,maxBank:0,maxSink:0,touchVs:0,landings:0,incidents:0};}
}
/* Gamepad test panel: every axis of every connected device as a bar, the
   buttons as dots, the mapping per function with a learn button. */
const PAD_FN=[['lat','Cyclic lateral','to the right'],['lon','Cyclic fore/aft','forward'],['ped','Pedals','right pedal'],['col','Collective','up']];
/* ═══ (2.19.0) THE CONTROLLER MAPPING SCREEN ═══
   Every function of the controller in one list: what it is bound to, what it gives right now, Assign (then move or press the
   control), Invert, clear. Beside it what the aircraft gets from it (the cyclic, the collective's rate, the pedals' yaw rate, the
   look), as inputStep takes it through padSample, and every raw axis and button with the function on it. Presets, the step-by-step
   setup, a code to copy the mapping out and to paste it back. It pauses the simulation and keeps the buttons' actions off while open.
   Opened from Menu › Controls (Controller mapping…) or with #controller after the file's name. */
const PC={open:false,busy:null,built:false,msg:'',fromMenu:false,lastT:0,th:{},trigDigital:false};
const PC_AX=[['lat','ax','Cyclic left / right','move it to the RIGHT'],['lon','ax','Cyclic forward / back','push it FORWARD (away from you)'],['col','ax','Collective on an axis','push it UP (away from you)'],
  ['colU','tr','Collective up (trigger or button)','squeeze it fully'],['colD','tr','Collective down (trigger or button)','squeeze it fully'],
  ['ped','ax','Pedals on one axis','move it to the RIGHT'],['pedL','tr','Left pedal (trigger, optional)','squeeze it fully'],['pedR','tr','Right pedal (trigger, optional)','squeeze it fully'],['lookX','ax','Look around: left / right','move it to the RIGHT'],['lookY','ax','Look around: up / down','push it UP (away from you)']];
function pcEl(id){return document.getElementById(id);}
function pcMapOf(key){const [k,f]=key.split(':');return k==='bt'?(PAD.map.btn||{})[f]:PAD.map[f];}
function pcSrcKey(m){if(!m)return null;const g=padDev(m),d=g?g.index:m.d;if(m.b!==undefined)return 'b'+d+':'+m.b;if(m.dir)return 'h'+d+':'+m.a+(m.dir>0?'+':'-');return 'a'+d+':'+m.a;}
function pcSrcText(key,m){if(!m)return '—';const g=padDev(m),many=PAD.pads.filter(p=>p&&p.connected).length>1,dev=!g&&m.id?` · ${padShort(m.id)} (not connected)`:many&&g?` · ${padShort(g.id)}`:m.d?` · device ${m.d}`:'';const [k]=key.split(':');
  if(m.b!==undefined)return `button ${m.b}`+(k==='tr'?' (analogue)':'')+dev;
  if(m.dir)return `axis ${m.a} ${m.dir>0?'+':'−'}`+dev;
  if(k==='tr')return `axis ${m.a}`+(m.rest<-0.5?' (rests at −1)':'')+dev;
  return `axis ${m.a}`+(m.inv?' reversed':'')+(m.mode==='position'?' · slider':'')+dev;}
function pcRows(){const rows=PC_AX.map(([f,k,l,how])=>({key:k+':'+f,f,kind:k,label:l,how}));
  for(const [f,l] of PAD_BTN)rows.push({key:'bt:'+f,f,kind:'bt',label:l.replace(/\s*\(.*\)$/,''),hint:(l.match(/\((.*)\)$/)||[])[1]||'',how:'press it'});return rows;}
function pcBuild(){const map=pcEl('pcMap');map.replaceChildren();const rows=pcRows();
  const sect=(t)=>{const h=document.createElement('h4');h.textContent=t;map.appendChild(h);const tb=document.createElement('table');map.appendChild(tb);return tb;};
  let tb=sect('Flight controls');
  rows.forEach((r,i)=>{if(i===PC_AX.length)tb=sect('Buttons');const tr=document.createElement('tr');tr.id='pcr_'+r.key.replace(':','_');
    const fn=document.createElement('td');fn.className='fn';fn.textContent=r.label;if(r.hint)fn.title=r.hint;
    const src=document.createElement('td');src.className='src';
    const lv=document.createElement('td');lv.innerHTML=r.kind==='bt'?'<span class="dot"></span>':'<span class="lv">'+(r.kind==='ax'?'<u></u>':'')+'<i></i></span>';
    const act=document.createElement('td');act.className='act';
    const a=document.createElement('button');a.textContent='Assign';a.onclick=()=>{pcAssign(r);a.blur();};act.appendChild(a);
    if(r.kind==='ax'){const v=document.createElement('button');v.textContent='Invert';v.title='Reverse this axis';v.onclick=()=>{const m=PAD.map[r.f];if(m){m.inv=!m.inv;padEdited();}v.blur();};act.appendChild(v);}
    const x=document.createElement('button');x.textContent='×';x.title='Clear';x.onclick=()=>{if(r.kind==='bt')PAD.map.btn[r.f]=null;else PAD.map[r.f]=null;padEdited();x.blur();};act.appendChild(x);
    tr.append(fn,src,lv,act);tb.appendChild(tr);});
  // the options that change what the aircraft gets
  const opt=pcEl('pcOpt');opt.replaceChildren();
  for(const [k,label,vals,names] of [['padCurve','Stick curve',['linear','mild','strong'],{linear:'linear',mild:'mild',strong:'strong'}],['padCyc','Cyclic response',['gentle','normal','sharp'],{gentle:'gentle',normal:'normal (default)',sharp:'sharp'}],['padColSpd','Collective speed',['slow','normal','fast'],null],
    ['pedSet','Pedals in Realistic',['auto','stay','spring'],{auto:'by the device: a thumb stick and buttons push from the datum, analog triggers stay',stay:'stay where left (both triggers: back to the trim)',spring:'spring back (hold them)'}],['padPed','Pedals give',['rate','direct'],{rate:'a yaw rate, heading held (with attitude hold)',direct:'the pedal position'}],['padLook','Look button',['both','hold'],{both:'click on / off, or hold',hold:'while held'}]]){
    const l=document.createElement('label');l.textContent=label+' ';const s=document.createElement('select');s.id='pcO_'+k;
    for(const v of vals){const o=document.createElement('option');o.value=v;o.textContent=names?names[v]:v;s.appendChild(o);}
    s.onchange=()=>{cfgSet(k,s.value);s.blur();};l.appendChild(s);opt.appendChild(l);}
  /* (2.21.0) the controller's type: thumb sticks get the cubic curve, the 0.1 s lag and the gentler rate; a long-travel stick its
     own travel, the pedals as positions */
  {const l=document.createElement('label');l.textContent='Controller type ';const s=document.createElement('select');s.id='pcO_padKind';
   for(const [v,t] of [['gamepad','gamepad (thumb sticks)'],['stick','joystick (long travel)']]){const o=document.createElement('option');o.value=v;o.textContent=t;s.appendChild(o);}
   s.onchange=()=>{const p=padProf();if(p){p.kind=s.value==='stick'?'stick':'gamepad';padSave();}PAD.cf=null;s.blur();};l.appendChild(s);opt.appendChild(l);}
  {const l=document.createElement('label');l.textContent='Dead zone ';const r=document.createElement('input');r.type='range';r.min='0';r.max='0.25';r.step='0.01';r.id='pcO_padDead';
   const o=document.createElement('span');o.className='data';o.id='pcO_padDeadV';r.oninput=()=>{cfgSet('padDead',+r.value);};l.append(r,o);opt.appendChild(l);}
  const ps=pcEl('pcPreset');ps.replaceChildren();for(const v in PAD_TPL){const o=document.createElement('option');o.value=v;o.textContent=PAD_TPL[v];ps.appendChild(o);}
  // (2.21.0) the mappings kept in this browser, one per controller
  {const box=pcEl('pcProf');if(box){box.replaceChildren();const s=document.createElement('select');s.id='pcProfSel';s.setAttribute('aria-label','Mapping');
     const u=document.createElement('button');u.id='pcProfUse';u.textContent='Use';u.title='Fly with this mapping';
     const d=document.createElement('button');d.id='pcProfDel';d.textContent='Delete';d.title='Forget this mapping (a controller without one gets a new one from its template)';
     s.onchange=()=>s.blur();u.onclick=()=>{const k=s.value;if(PAD.prof[k]){pcCancel();padUse(k);PC.msg='Mapping in use: '+padShort(k||'(none yet)');}u.blur();};
     d.onclick=()=>{const k=s.value;if(!PAD.prof[k]||Object.keys(PAD.prof).length<2){PC.msg='The only mapping stays.';d.blur();return;}
       delete PAD.prof[k];if(PAD.active===k){const g=PAD.pads.find(p=>p&&p.connected&&PAD.prof[p.id]);padUse(g?g.id:Object.keys(PAD.prof)[0]);}else padSave();PC.profSig='';PC.msg='Mapping deleted.';d.blur();};
     /* (2.36.0) to another controller's name, and as a file */
     const t=document.createElement('button');t.id='pcProfTake';t.textContent='Give to this controller';t.title='Copy this mapping to the controller connected now (made in another browser or on another computer, the same controller has another name)';
     const x=document.createElement('button');x.id='pcExport';x.textContent='Export…';x.title='Save every mapping and the controller settings as a file';
     const im=document.createElement('button');im.id='pcImport';im.textContent='Import…';im.title='Load the mappings of such a file; they are kept in this browser';
     const fi=document.createElement('input');fi.type='file';fi.accept='.json,application/json';fi.style.display='none';fi.setAttribute('aria-hidden','true');
     t.onclick=()=>{pcCancel();PC.msg=padTakeOver(s.value);PC.profSig='';t.blur();};
     x.onclick=()=>{dlFile('ec135-controller-mapping.json',padExportJSON(),'application/json');PC.msg='Exported: every mapping and the settings.';x.blur();};
     im.onclick=()=>{pcCancel();fi.value='';fi.click();im.blur();};
     fi.onchange=()=>{const f=fi.files&&fi.files[0];if(!f)return;if(f.size>512e3){PC.msg='Too large for a mapping file.';return;}
       f.text().then(tx=>{const r=padImportJSON(tx);PC.msg=r.msg;PC.profSig='';}).catch(()=>{PC.msg='The file could not be read.';});};
     box.append(s,u,t,d,x,im,fi);}}
  PC.built=true;}
function pcAssign(r){pcCancel();PC.busy=r.key;PC.before=JSON.stringify(pcMapOf(r.key)||null);PC.msg='';PC.t0=performance.now();padPoll();
  if(r.kind==='ax')padLearnStart(r.f);else if(r.kind==='tr')padLearnTStart(r.f);else padLearnBStart(r.f);}
/* (2.37.0) a controller no template knows: the mapping screen opens and asks for the recommended layout, control by control */
function pcAutoSetup(id){setTimeout(()=>{if(REPLAY.on||PAD.wiz)return;pcOpen(true);pcCancel();padWizStart();PC.msg='';PC.auto=padShort(id);},300);}
function pcCancel(){if(PC.busy){PAD.learn=PAD.learnT=PAD.learnB=null;PC.busy=null;}if(PAD.wiz){PAD.wiz=null;PAD.learn=PAD.learnT=PAD.learnB=null;}}
function pcOpen(on){const el=pcEl('padCfg');if(!el)return;on=!!on;if(on===PC.open)return;
  if(on){PC.fromMenu=!!UI.menu;if(UI.menu)menuShow(false);PC.wasPaused=UI.paused;UI.paused=true;if(DEV.mouse.armed&&document.exitPointerLock)document.exitPointerLock();if(UI.apMenu)apMenuShow(false);if(!PC.built)pcBuild();padPoll();}
  else{pcCancel();UI.paused=!!PC.wasPaused;}
  PC.open=on;el.classList.toggle('open',on);
  if(on)pcUpdate(true);else if(PC.fromMenu)menuShow(true,'controls');}
function pcUpdate(force){const now=performance.now();if(!force&&now-PC.lastT<33)return;PC.lastT=now;
  const pads=PAD.pads.filter(p=>p&&p.connected),p0=pads[0];
  const pr=padProf(),mine=pr&&pr.name?padShort(pr.name):'the first controller seen',how=!pr?'':pr.edited||!pr.tpl?'its own':(PAD_TPL[pr.tpl]||pr.tpl).split(' · ')[0].toLowerCase()+' template';
  pcEl('pcDev').textContent=PAD.blocked?'The browser blocks the controller on this page: open the downloaded file directly.':pads.length?pads.map(p=>`${p.index}: ${padShort(p.id)} (${p.mapping||'no standard layout'}, ${p.axes.length} axes, ${p.buttons.length} buttons)`).join(' · ')+` — mapping of ${mine}: ${how}`:'No controller: connect it and press a button on it.';
  pcEl('pcDev').title=pads.map(p=>p.id).join('\n');
  {const sel=pcEl('pcProfSel'),sig=Object.keys(PAD.prof).join('|')+'#'+PAD.active+'#'+pads.map(p=>p.id).join('|');if(sel&&PC.profSig!==sig&&document.activeElement!==sel){PC.profSig=sig;sel.replaceChildren();
    for(const k in PAD.prof){const o=document.createElement('option');o.value=k;o.textContent=(k===PAD.active?'● ':'')+(k&&k!=='default'?padShort(k):'(not yet a controller’s)')+(padProfOn(k)?' · connected':'');sel.appendChild(o);}sel.value=PAD.active;}}
  // a learner finished, or ran out of time
  if(PC.busy&&!PAD.learn&&!PAD.learnT&&!PAD.learnB){const after=JSON.stringify(pcMapOf(PC.busy)||null);PC.msg=after!==PC.before?'Assigned.':'Nothing came: try again and move it further.';PC.busy=null;}
  // who uses what: two functions on one control are marked
  const rows=pcRows(),use={};for(const r of rows){const k=pcSrcKey(pcMapOf(r.key));if(k)(use[k]=use[k]||[]).push(r.label);}
  for(const r of rows){const tr=pcEl('pcr_'+r.key.replace(':','_'));if(!tr)continue;const m=pcMapOf(r.key),busy=PC.busy===r.key;tr.classList.toggle('busy',busy);
    const src=tr.children[1],k=pcSrcKey(m),others=k?use[k].filter(l=>l!==r.label):[];
    src.textContent=busy?`now ${r.how} …`:pcSrcText(r.key,m)+(others.length?` · also ${others.join(', ')}`:'');src.classList.toggle('warn',!busy&&others.length>0);
    const cell=tr.children[2];
    if(r.kind==='bt'){const on=!!m&&padBtnOn(r.f);cell.firstChild.classList.toggle('on',on);}
    else{const i=cell.querySelector('i');let v=0;if(m){if(r.kind==='tr')v=padTrig(m);else v=padAxis(m,!(r.f==='col'&&m.mode==='position'))||0;}
      if(r.kind==='tr'&&m&&!busy){const h=PC.th[r.key]||(PC.th[r.key]={mid:0,full:0});const u=padSrc(m);if(u>0.06&&u<0.94)h.mid++;else if(u>=0.94)h.full++;   // (2.19.1) only ever 0 or 100 %: no analogue travel arrives
        if(h.full>45&&h.mid<2){src.textContent+=' · only on / off arrives';src.classList.add('warn');PC.trigDigital=true;}}
      if(r.kind==='tr'){i.style.left='0';i.style.width=(v*100).toFixed(0)+'%';}else{const l=50+Math.min(0,v)*50;i.style.left=l+'%';i.style.width=(Math.abs(v)*50).toFixed(1)+'%';}}}
  // what the aircraft gets
  const G=pads.length?padSample():{lat:0,lon:0,ped:0,pedT:0,cv:null},o=padPedOut(G.ped,G.pedT),M=PAD.map;
  let col='—';if(G.colT){const an=padTrigAnalog(M.colU,M.colD);const a=Math.abs(G.colT),f=cfg.padColSpd==='slow'?0.6:cfg.padColSpd==='fast'?1.6:1;col=an?(a<0.15?'held':`${G.colT>0?'up':'down'}: ${a>COL_HOME?'coarse':'fine'}, a press ${(COL_STEP*100).toFixed(1)} %, held ${((a>COL_HOME?COL_COARSE:COL_FINE)*f*100).toFixed(1)} %/s`):`${G.colT>0?'up':'down'} (as W / S)`;}   // (2.47.0) the steps
  else if((M.colU||M.colD)&&!M.col)col='held';
  if(M.col&&G.cv!==null){if(M.col.mode==='position')col=`lever ${(clamp((G.cv+1)/2,0,1)*100).toFixed(0)} %`;else{const kk=cfg.padColSpd==='slow'?0.2:cfg.padColSpd==='fast'?0.6:0.36,r=Math.sign(G.cv)*G.cv*G.cv*kk*0.28*100;col=Math.abs(r)<0.05?'held':`${r>0?'up':'down'} ${Math.abs(r).toFixed(1)} %/s`;}}
  const ped=o.rate!==undefined?(Math.abs(o.rate)<0.1?'heading held':`turning ${o.rate>0?'right':'left'} ${Math.abs(o.rate).toFixed(1)} °/s`):`pedal ${(o.pos*100).toFixed(0)} %`;
  const L=DEV.look,look=L.on&&L.pad?(L.padToggled?'on (clicked: click again to end)':'on while held'):(padBtnOn('glanceL')?'glance left':padBtnOn('glanceR')?'glance right':'off');
  const f2=v=>(v>=0?'+':'−')+Math.abs(v).toFixed(2);
  pcEl('pcOut').innerHTML='';for(const [a,b] of [['Cyclic',`${f2(G.lat)} across · ${f2(G.lon)} fore and aft`],['Collective',col],['Pedals',ped],['Looking',look]]){const d=document.createElement('div');const s=document.createElement('b');s.textContent=a+' ';d.append(s,document.createTextNode(b));pcEl('pcOut').appendChild(d);}
  pcDraw(G,o);
  // the raw inputs with the functions on them
  // (2.21.0) every controller's inputs, each under its name (a stick, a throttle and pedals are three)
  const raw=pcEl('pcRaw');if(p0){const names=k=>(use[k]||[]).join(', ');const sig=pads.map(p=>p.index+':'+p.axes.length+':'+p.buttons.length).join('|');
    if(raw.dataset.sig!==sig){raw.dataset.sig=sig;raw.replaceChildren();for(const p of pads){const h=document.createElement('div');h.className='dv';h.textContent=`${p.index}: ${padShort(p.id)}`;h.title=p.id;raw.appendChild(h);
      for(let a=0;a<p.axes.length+p.buttons.length;a++){const s=document.createElement('span');raw.appendChild(s);}}}
    let c=0;for(const p of pads){c++;const pk=p0===p?'':`${p.index}·`;
      p.axes.forEach((v,a)=>{const s=raw.children[c++],n=names('a'+p.index+':'+a);if(!s)return;s.textContent=`${pk}A${a} ${f2(v)}`+(n?' '+n:'');s.title=n;s.classList.toggle('on',Math.abs(v)>0.3&&!(v<=-0.95&&n&&/pedal/i.test(n)));});
      p.buttons.forEach((b,i)=>{const s=raw.children[c++],n=names('b'+p.index+':'+i);if(!s)return;s.textContent=`${pk}B${i}`+(n?' '+n:'');s.title=n;s.classList.toggle('on',b.value>0.5||b.pressed);});}}
  else{raw.replaceChildren();raw.dataset.sig='';}
  // status and the options' values
  if(PC.auto&&!PAD.wiz){PC.msg=`${PC.auto} set up in the recommended layout. Done (Esc) to fly; Export… keeps it as a file.`;PC.auto=null;}
  pcEl('pcMsg').textContent=PAD.wiz?`${PC.auto?'New controller, the recommended layout · ':''}Step ${PAD.wiz.i+1} of ${PAD.wiz.steps.length}: ${PAD.wiz.pending?'let go, then: ':''}${PAD.wiz.steps[PAD.wiz.i][2]} … (Space skips, Esc stops)`:PC.trigDigital&&!PC.msg?'A trigger sends only on / off: switch its hair-trigger mode off and its trigger stop to full travel (a GameSir G7 Pro: M + that trigger for 2 s).':PC.msg;
  pcEl('pcWiz').textContent=PAD.wiz?'Stop setting up':'Set up step by step';
  {const k=pcEl('pcSkip');if(k){const v=PAD.wiz?'':'none';if(k.style.display!==v)k.style.display=v;}}
  for(const k of ['padCurve','padCyc','padColSpd','pedSet','padPed','padLook']){const s=pcEl('pcO_'+k);if(s&&document.activeElement!==s)s.value=cfg[k];}
  {const s=pcEl('pcO_padKind');if(s&&document.activeElement!==s)s.value=padKind();}
  {const r=pcEl('pcO_padDead');if(r&&document.activeElement!==r)r.value=cfg.padDead;pcEl('pcO_padDeadV').textContent=' '+(+cfg.padDead).toFixed(2);}
  {const s=pcEl('pcPreset');if(s&&document.activeElement!==s&&PAD_PRESETS[DEV.padMap])s.value=DEV.padMap;}}
// the cyclic's square, the collective's and the pedals' bars, as the aircraft gets them
function pcDraw(G,o){const cv=pcEl('pcCv');if(!cv)return;const x=cv.getContext('2d'),W=cv.width,H=cv.height;x.clearRect(0,0,W,H);
  const ink='#e6edf3',mute='#8b9aa9',amb='#ffb020',ok='#5be37d',grid='#22303f';x.font='700 22px B612,"Arial Narrow",sans-serif';x.textAlign='center';x.textBaseline='alphabetic';
  // cyclic
  const cx=170,cy=H/2+6,R=110;x.strokeStyle=grid;x.lineWidth=2;x.strokeRect(cx-R,cy-R,2*R,2*R);x.beginPath();x.moveTo(cx-R,cy);x.lineTo(cx+R,cy);x.moveTo(cx,cy-R);x.lineTo(cx,cy+R);x.stroke();
  x.fillStyle=mute;x.fillText('CYCLIC',cx,cy-R-10);x.fillStyle=DEV.look.on&&DEV.look.pad?mute:ok;x.beginPath();x.arc(cx+G.lat*R,cy-G.lon*R,13,0,7);x.fill();
  if(DEV.look.on&&DEV.look.pad){x.fillStyle=amb;x.fillText('looking',cx,cy+R+28);}
  // collective (its rate as an arrow, or the lever)
  const kx=400,top=cy-R,h=2*R,M=PAD.map;x.strokeStyle=grid;x.strokeRect(kx-18,top,36,h);x.fillStyle=mute;x.fillText('COLL',kx,top-10);
  if(M.col&&G.cv!==null){x.fillStyle=amb;if(M.col.mode==='position'){const v=clamp((G.cv+1)/2,0,1);x.fillRect(kx-15,top+h-h*v,30,h*v);}else{const v=G.cv;x.fillRect(kx-15,cy-Math.max(0,v)*R,30,Math.abs(v)*R);}}
  if(G.colT){x.fillStyle=amb;const v=clamp(G.colT,-1,1);x.fillRect(kx-15,cy-Math.max(0,v)*R,30,Math.abs(v)*R);}   // (2.27.0) the triggers' collective
  // pedals
  const py=cy+R-6,pw=270,px=600;x.strokeStyle=grid;x.strokeRect(px-pw/2,py-16,pw,32);x.beginPath();x.moveTo(px,py-22);x.lineTo(px,py+22);x.stroke();x.fillStyle=mute;x.fillText('PEDALS',px,py-30);
  const pv=o.rate!==undefined?o.rate/(cfg.pedRate||25):o.pos;x.fillStyle=ok;x.fillRect(px+Math.min(0,pv)*pw/2,py-13,Math.abs(pv)*pw/2,26);
  x.fillStyle=amb;const t=G.pedT;x.fillRect(px+Math.min(0,t)*pw/2,py+18,Math.abs(t)*pw/2,5);   // the triggers' share, thin below
  x.fillStyle=ink;}

function pcWire(){const e=pcEl;if(!e('padCfg'))return;e('pcClose').onclick=()=>pcOpen(false);
  e('pcLoad').onclick=()=>{const v=e('pcPreset').value;pcCancel();DEV.padMap=v;padPreset(v);PAD.pair={};PC.msg='Template loaded: this controller’s mapping starts from it.';e('pcLoad').blur();};
  {const k=e('pcSkip');if(k)k.onclick=()=>{padWizSkip();k.blur();};}
  e('pcWiz').onclick=()=>{if(PAD.wiz){pcCancel();PC.msg='Setting up stopped.';}else{pcCancel();padWizStart();}e('pcWiz').blur();};
  window.addEventListener('keydown',ev=>{if(!PC.open)return;if(ev.code==='Escape'){ev.preventDefault();ev.stopImmediatePropagation();if(PC.busy||PAD.wiz){pcCancel();PC.msg=PC.auto?'Stopped: what was set so far stays; Set up step by step goes on, Load template takes a template.':'Stopped.';PC.auto=null;}else pcOpen(false);return;}
    if(ev.code==='Space'&&PAD.wiz){ev.preventDefault();ev.stopImmediatePropagation();padWizSkip();return;}   // (2.37.0) a control it has not: the next
    if(ev.target&&ev.target.tagName==='INPUT')return;ev.stopImmediatePropagation();},true);   // nothing else reaches the aircraft while it is open
  if(location.hash==='#controller')setTimeout(()=>pcOpen(true),400);
  /* (2.36.0) a mapping file dropped anywhere on the page is imported, as by Import…: in a private window, whose storage is gone
     when it closes, one drag at the start brings the mapping back */
  window.addEventListener('dragover',ev=>{const dt=ev.dataTransfer;if(dt&&Array.from(dt.types||[]).includes('Files'))ev.preventDefault();});
  window.addEventListener('drop',ev=>{const f=ev.dataTransfer&&ev.dataTransfer.files&&ev.dataTransfer.files[0];if(!f)return;ev.preventDefault();
    if(!/\.json$/i.test(f.name)||f.size>512e3){dlNote('Only a controller mapping file (.json) can be dropped here');return;}
    f.text().then(tx=>{const r=padImportJSON(tx);dlNote(r.msg);PC.msg=r.msg;PC.profSig='';}).catch(()=>dlNote('The file could not be read.'));});}
function padPanelBuild(root){
  root.innerHTML='';const st=document.createElement('div');st.id='padStatus';st.className='note';root.appendChild(st);
  {const row=document.createElement('div');row.className='row';const ob=document.createElement('button');ob.textContent='Controller mapping…';ob.title='Every function, what it is on, what the aircraft gets (also: #controller after the file name)';ob.style.cssText='border-color:var(--amber);color:var(--amber)';ob.onclick=()=>{ob.blur();pcOpen(true);};row.appendChild(ob);root.appendChild(row);}   // (2.19.0)
  {const row=document.createElement('div');row.className='row';const wb=document.createElement('button');wb.id='padWiz';wb.textContent='Set up step by step';wb.title='Right stick, collective, the two triggers, trim and look, one after the other';
   wb.onclick=()=>{if(PAD.wiz){PAD.wiz=null;PAD.learn=PAD.learnT=PAD.learnB=null;}else padWizStart();wb.blur();};row.appendChild(wb);const lv=document.createElement('span');lv.id='padLive';lv.style.cssText='flex:1;text-align:right;font-variant-numeric:tabular-nums';row.appendChild(lv);root.appendChild(row);}   // (2.18.3)
  const cv=document.createElement('canvas');cv.id='padCanvas';cv.width=262;cv.height=110;cv.style.cssText='width:100%;height:110px;background:#0f1722;border-radius:6px;display:block;margin:4px 0';root.appendChild(cv);
  for(const [f] of PAD_FN){const row=document.createElement('div');row.className='row';row.innerHTML=`<span id="padLbl_${f}"></span><b id="padMap_${f}" style="width:auto;flex:1;text-align:left;color:var(--ink)"></b>`;
    const b=document.createElement('button');b.id='padLearn_'+f;b.onclick=()=>{padLearnStart(f);b.blur();};row.appendChild(b);
    const iv=document.createElement('button');iv.id='padInv_'+f;iv.textContent='Invert';iv.title='Reverse this axis';iv.onclick=()=>{const m=PAD.map[f];if(m){m.inv=!m.inv;padEdited();uiSync();}iv.blur();};row.appendChild(iv);
    const cx=document.createElement('button');cx.textContent='×';cx.title='Clear';cx.onclick=()=>{PAD.map[f]=null;padEdited();uiSync();cx.blur();};row.appendChild(cx);root.appendChild(row);}
  // (2.18.3) the pedals by the triggers: right minus left
  for(const [f,label] of [['pedR','Right pedal (trigger)'],['pedL','Left pedal (trigger)']]){const row=document.createElement('div');row.className='row';row.innerHTML=`<span>${label}</span><b id="padMap_${f}" style="width:auto;flex:1;text-align:left;color:var(--ink)"></b>`;
    const b=document.createElement('button');b.id='padLearn_'+f;b.onclick=()=>{padLearnTStart(f);b.blur();};row.appendChild(b);
    const cx=document.createElement('button');cx.textContent='×';cx.title='Clear';cx.onclick=()=>{PAD.map[f]=null;padEdited();uiSync();cx.blur();};row.appendChild(cx);root.appendChild(row);}
  // (2.17.0) the buttons: learn (press the button) or clear
  const h=document.createElement('div');h.className='note';h.textContent='Buttons: Learn, then press the button (10 s); × clears.';root.appendChild(h);
  for(const [f,label] of PAD_BTN){const row=document.createElement('div');row.className='row';row.innerHTML=`<span>${label}</span><b id="padBtn_${f}" style="width:auto;flex:1;text-align:left;color:var(--ink)"></b>`;
    const b=document.createElement('button');b.id='padBtnLearn_'+f;b.onclick=()=>{padLearnBStart(f);b.blur();};row.appendChild(b);
    const x=document.createElement('button');x.textContent='×';x.title='Clear';x.onclick=()=>{PAD.map.btn[f]=null;padEdited();uiSync();x.blur();};row.appendChild(x);root.appendChild(row);}
}
function padPanelUpdate(){
  const el=id=>document.getElementById(id);const st=el('padStatus');if(!st)return;
  const pads=PAD.pads.filter(p=>p&&p.connected);
  st.textContent=PAD.blocked?('Gamepad access is blocked in this embedded frame – download the file and open it locally in the browser.')
    :!pads.length?('No device found. Connect it (cable or dongle) and press any button once.')
    :PAD.wiz?(`Step ${PAD.wiz.i+1} of ${PAD.wiz.steps.length}: ${PAD.wiz.pending?'let go, then: ':''}${PAD.wiz.steps[PAD.wiz.i][2]} …`)
    :PAD.learn?(`Now move the ${PAD_FN.find(x=>x[0]===PAD.learn.f)[1].toLowerCase()} firmly ${PAD_FN.find(x=>x[0]===PAD.learn.f)[2]} …`)
    :PAD.learnT?(`Now squeeze the trigger for ${({pedR:'the right pedal',pedL:'the left pedal',colU:'collective up',colD:'collective down'})[PAD.learnT.f]||PAD.learnT.f} …`)
    :PAD.learnB?(`Now press the button for “${PAD_BTN.find(x=>x[0]===PAD.learnB.f)[1]}” …`)
    :pads.map(p=>`${p.index}: ${p.id.slice(0,38)} (${p.mapping||'raw'})`).join(' · ');
  const cv=el('padCanvas');if(cv)cv.style.display=pads.length?'block':'none';if(cv&&pads.length){const x=cv.getContext('2d');x.fillStyle='#0f1722';x.fillRect(0,0,cv.width,cv.height);x.font='10px Arial Narrow,sans-serif';let y=4;
    const used={};for(const [f] of PAD_FN){const m=PAD.map[f];if(m)used[m.d+':'+m.a]=f;}
    for(const p of pads){for(let a=0;a<p.axes.length&&y<cv.height-14;a++){const v=p.axes[a],k=p.index+':'+a;x.fillStyle='#8a8274';x.fillText(`${p.index}:${a}`,2,y+8);
        x.fillStyle='#2a2620';x.fillRect(30,y+1,170,8);x.fillStyle=used[k]?'#49e36b':'#6fd3e0';const c=115;x.fillRect(Math.min(c,c+v*85),y+1,Math.abs(v*85),8);x.fillStyle='#e8e2d6';x.fillRect(c,y,1,10);
        x.fillStyle=used[k]?'#49e36b':'#8a8274';x.fillText(used[k]?(PAD_FN.find(q=>q[0]===used[k])[1]):v.toFixed(2),206,y+8);y+=12;}
      let bx=2;for(let b=0;b<p.buttons.length;b++){const on=p.buttons[b].value>0.1;x.fillStyle=on?'#ffb300':'#2a2620';x.beginPath();x.arc(bx+5,cv.height-6,4,0,7);x.fill();bx+=12;}}}
  for(const [f,label] of PAD_FN){const m=PAD.map[f];const l=el('padLbl_'+f);if(l)l.textContent=label;
    const t=el('padMap_'+f);if(t)t.textContent=m?`dev ${m.d} · axis ${m.a}${m.inv?(' · inverted'):''}${f==='col'?' · '+(m.mode==='position'?('position'):('rate'))+(PAD.map.trig?(' + triggers'):''):''}`:'–';
    const b=el('padLearn_'+f);if(b)b.textContent=PAD.learn&&PAD.learn.f===f?'…':('Learn');}
  for(const f of ['pedR','pedL']){const m=PAD.map[f],t=el('padMap_'+f);if(t)t.textContent=!m?'–':m.b!==undefined?`dev ${m.d} · button ${m.b} (analogue)`:`dev ${m.d} · axis ${m.a}`+(m.rest<-0.5?' (rests at -1)':'');
    const b=el('padLearn_'+f);if(b)b.textContent=PAD.learnT&&PAD.learnT.f===f?'…':'Learn';}
  {const wb=el('padWiz');if(wb)wb.textContent=PAD.wiz?'Stop setting up':'Set up step by step';const lv=el('padLive');
   if(lv){const M=PAD.map,f2=v=>(v>=0?'+':'')+v.toFixed(2),la=padAxis(M.lat,true)||0,lo=padAxis(M.lon,true)||0,co=(padAxis(M.col,!M.col||M.col.mode!=='position')||0)+((M.colU||M.colD)?padTrig(M.colU)-padTrig(M.colD):0),pe=clamp((padAxis(M.ped,true)||0)+padTrig(M.pedR)-padTrig(M.pedL),-1,1);
     lv.textContent=pads.length?`stick ${f2(la)} ${f2(lo)} · coll ${f2(co)} · ped ${f2(pe)}`:'';}}   // what the aircraft gets (before the curve)
  for(const [f] of PAD_BTN){const m=PAD.map.btn&&PAD.map.btn[f],t=el('padBtn_'+f);if(t)t.textContent=m?(m.b!==undefined?`dev ${m.d} · button ${m.b}`:`dev ${m.d} · axis ${m.a} ${m.dir>0?'+':'−'}`)+(PAD.bst&&PAD.bst[f]?' ●':''):'–';
    const b=el('padBtnLearn_'+f);if(b)b.textContent=PAD.learnB&&PAD.learnB.f===f?'…':'Learn';}
}
/* The autopilot menu: built in the page (html/template.html), filled here. Open or closed with J, the
   Autopilot tab at the top left of the view, Menu in the side panel; Esc closes it. Flying goes on. */
function apMenuShow(on){UI.apMenu=!!on;const m=document.getElementById('apMenu'),t=document.getElementById('apTab');if(m)m.classList.toggle('open',UI.apMenu);if(t)t.style.display=UI.apMenu?'none':'';if(UI.apMenu)apMenuSync();}
function apMenuToggle(){apMenuShow(!UI.apMenu);}
function apMenuSync(){
  const el=id=>document.getElementById(id),m=el('apMenu');if(!m)return;
  const t=el('apTab');if(t)t.classList.toggle('hold',afcsAny());
  if(!UI.apMenu)return;
  const f=S.ias>40*KT,bl=afcsBlocked();
  for(const k of ['alt','vs','hdg','hov','ias']){const b=el('amM'+k);if(!b)continue;b.classList.toggle('on',!!AFCS[k]);
    const avail=!bl&&!(AFCS[k]?false:afcsUnavailable(k));b.disabled=!avail&&!AFCS[k];const tx=el('amT'+k);if(tx)tx.textContent=AFCS[k]?afcsTargetText(k):'';}
  const ch=el('amChdg');if(ch)ch.textContent=f?'bank + pedals':'pedals';
  el('amMhov').style.display=f&&!AFCS.hov?'none':'';el('amMias').style.display=!f&&!AFCS.ias?'none':'';
  const row=(id,on,val,hint)=>{const r=el('amR'+id);if(!r)return;r.classList.toggle('off',!on);r.querySelectorAll('button').forEach(b=>{b.disabled=!on;});const v=el('amV'+id);if(v)v.textContent=on?val:hint;};
  row('alt',AFCS.alt&&!bl,afcsTargetText('alt'),'ALT off');row('vs',AFCS.vs&&!bl,afcsTargetText('vs'),'V/S off');
  row('hdg',AFCS.hdg&&!bl,afcsTargetText('hdg'),'HDG off');row('ias',AFCS.ias&&!bl,afcsTargetText('ias'),f?'IAS off':'above 40 kt');
  row('hov',AFCS.hov&&!bl,'','');
  el('amRhov').style.display=f?'none':'';el('amRias').style.display=f?'':'none';
  const w=el('amWhy');if(w)w.textContent=bl||AFCS_UI.msg||'';
}
function apMenuInit(){
  const el=id=>document.getElementById(id),m=el('apMenu');if(!m)return;
  const after=b=>{if(b&&b.blur)b.blur();apMenuSync();};
  el('apTab').onclick=()=>apMenuShow(true);el('amClose').onclick=()=>apMenuShow(false);
  const sm=el('asMenu');if(sm)sm.onclick=()=>{apMenuToggle();sm.blur();};
  m.querySelectorAll('[data-mode]').forEach(b=>{b.onclick=()=>{afcsToggle(b.dataset.mode);after(b);};});
  m.querySelectorAll('[data-adj]').forEach(b=>{b.onclick=()=>{const d=b.dataset.d;afcsAdjust(b.dataset.adj,b.dataset.adj==='hov'?d:parseFloat(d));after(b);};});
  el('amOff').onclick=()=>{afcsOffAll();after(el('amOff'));};
  apMenuSync();
}
function afcsButtons(){const f=S.ias>40*KT,b=id=>document.getElementById(id);
  if(b('asAlt'))b('asAlt').classList.toggle('on',AFCS.alt||AFCS.vs);if(b('asHdg'))b('asHdg').classList.toggle('on',AFCS.hdg);
  const sp=b('asSpd');if(sp){sp.textContent=f?'IAS':'HOV';sp.classList.toggle('on',f?AFCS.ias:AFCS.hov);}apMenuSync();}
function coachButtons(){const m={off:'coachOff',arrows:'coachArrows',cues:'coachCues'}[coachMode()];for(const id of ['coachOff','coachArrows','coachCues']){const b=document.getElementById(id);if(b)b.classList.toggle('on',id===m);}}
function sideUpdate(dtF){
  debriefCheck(dtF||1/60);
  const el=id=>document.getElementById(id);const f0=v=>String(Math.round(v)||0);   // no "-0"
  UI.sideT=(UI.sideT||0)+1;if(UI.sideT%6===0){chartDraw();scoreUpdate();apMenuSync();}
  /* (2.12.8) frames per second (the average over about a second) in the GL line, and after the approach view
     is switched, the rate before and 3 s after: one number to compare on any machine */
  if(dtF>0&&dtF<0.5)UI.fps=UI.fps?UI.fps+(1/dtF-UI.fps)*Math.min(1,dtF/1):1/dtF;
  if(APR.fpsCmp&&performance.now()-APR.fpsCmp.t>3000){const c=APR.fpsCmp;APR.fpsCmp=null;APR.fpsNote=`approach view ${c.on?'on':'off'}: ${Math.round(c.f0)} → ${Math.round(UI.fps)} fps`;APR.fpsNoteT=performance.now();dlNote(APR.fpsNote[0].toUpperCase()+APR.fpsNote.slice(1));}
  if(UI.sideT%3===0&&UI.menu&&UI.menuTab==='controls')padPanelUpdate();
  if(UI.sideT%10===0){const hs=document.getElementById('htStatus'),hb=document.getElementById('htRun');if(hs&&hs.textContent!==HT.status)hs.textContent=HT.status;if(hb){const t=HT.busy?'Head tracking: starting…':HT.on?'Head tracking: stop':'Head tracking (webcam): start';if(hb.textContent!==t)hb.textContent=t;}}
  /* the numbers at 15 Hz, and only what changed: every text change costs the page a style and layout
     pass (2.2 rewrote all of them every frame) */
  UI.sideAcc=(UI.sideAcc||0)+(dtF||1/60);if(UI.sideAcc<1/15)return;UI.sideAcc=0;
  if(UI.sideT%15===0)afcsButtons();
  const set=(id,v)=>{const e=el(id);if(e&&e.__t!==v){e.__t=v;e.textContent=v;}},col=(id,v)=>{const e=el(id);if(e&&e.__c!==v){e.__c=v;e.style.color=v;}};
  /* (2.28.0) 'the instruments only' in the cockpit: the side panel's flight figures go too (the EC135 has none of them) */
  {const e=document.querySelector('#hud .pfd'),off=cfg.cockpitOnly&&cfg.view==='cockpit';if(e&&e.__off!==off){e.__off=off;e.style.display=off?'none':'';}}
  set('bigIas',f0(S.ias/KT));set('bigAlt',f0(S.hAGL/FT));set('bigVs',f0(S.vs/FPM));
  set('bigNr',S.NR.toFixed(1));set('bigFli',S.eng.fli.toFixed(1));
  {const tu=TUTOR.on,L=tu?LESSONS[TUTOR.li]:null,vis=(id,v)=>{const e=el(id);if(e&&e.__v!==v){e.__v=v;e.style.display=v?'':'none';}};   // (2.17.1) what is flown now
   set('nowKind',tu?'Lesson':REPLAY.on?'Replay':'Exercise');set('nowKeys',tu?'N next · B back':'R repeats');
   set('nowTitle',tu?`${TUTOR.li+1} · ${L.title} — step ${Math.min(TUTOR.si+1,L.steps.length)} of ${L.steps.length}`:((EXERCISES[UI.ex]||{}).name||'Free flight'));
   vis('nowBack',tu);vis('nowNext',tu);vis('nowRepeat',!tu);vis('brief',!tu);vis('score',!tu);
   vis('softWarn',!!R3.soft);}
  col('bigNr',(S.NR<H.nr.minPowerOn||S.NR>H.nr.maxPowerOn)&&S.eng.mode!=='off'?'var(--hot)':'var(--ink)');
  col('bigFli',S.eng.fli>11?'var(--hot)':S.eng.fli>10?'var(--amber)':'var(--ink)');
  if(R3.info&&R3.canvas){const g=el('gl');set('gl',(R3.soft?'SOFTWARE RENDERING (the browser is not using the GPU: switch on hardware acceleration) · ':'')+`GL ${R3.info.depthBits}-bit depth · ${R3.info.fragHighp?'highp':'mediump only'} · ${GFX.mode}${cfg.gfx==='auto'?' (auto)':''} · ${R3.canvas.width}×${R3.canvas.height} px · ${Math.round(UI.fps||0)} fps${APR.fpsNote&&performance.now()-APR.fpsNoteT<60000?' · '+APR.fpsNote:''} · ${String(R3.info.renderer).slice(0,40)}`);const ti=R3.info.renderer+(GFX.why?' · '+GFX.why:'');if(g&&g.title!==ti)g.title=ti;col('gl',R3.soft?'var(--amber)':'');}
  set('stat',`${S.eng.mode.toUpperCase().padEnd(5)}${f0((S.Peng||S.Pload)/1e3).padStart(4)}kW N1 ${S.eng.e.map(e=>f0(e.N1).padStart(3)).join('/')} ${f0(S.m)}kg DA${f0(atmo(S.alt,cfg.dT).dalt/FT).padStart(6)}ft${f0(S.t).padStart(5)}s`);
  if(S.incident){const inc=el('inc');if(inc.dataset.t!==String(S.incident.t)){inc.dataset.t=String(S.incident.t);inc.textContent=S.incident.text;inc.title=S.incident.text;}
    set('incAge',`${Math.max(0,S.t-S.incident.t).toFixed(0)} s ago`);}
}
/* (2.14) the welcome card's level: the three profiles, the saved one marked */
function welcomeLevels(){const box=document.getElementById('wLevel');if(!box)return;
  if(!box.childElementCount){for(const [n,l] of [['beginner','Beginner'],['intermediate','Intermediate'],['realistic','Realistic']]){const b=document.createElement('button');b.dataset.p=n;b.textContent=l;b.title=PROFILE_NOTE[n];b.onclick=()=>{profileApply(n);b.blur();};box.appendChild(b);}}
  for(const b of box.querySelectorAll('button'))b.classList.toggle('on',b.dataset.p===cfg.profile);
  const t=document.getElementById('wLevelNote');if(t)t.textContent=LEVEL_SHORT[cfg.profile]||'Your own settings';}
/* ═══ (2.20.0) EXTRA WINDOWS: THE VIEW OUT OF THE DOORS ═══
   Menu › Display › Extra windows opens the view out of the left or the right door in a window of its own, to drag onto another
   screen beside this one (a browser cannot place a window on a screen of its choosing, and under Wayland not at all). The extra
   window is this same file in its view mode (#view=left or #view=right after the name): it flies nothing, it draws. This window
   sends it the aircraft's state every frame (postMessage, which also works between files opened from the disk); it draws the
   scene from the pilot's seat turned to the side, the cockpit's frame and doors in it, and carries the aircraft on by its own
   velocity and rates for the few milliseconds between two messages, so it does not judder. It aims itself beside this view
   (its middle the main view's half width plus its own half width to the side, the same gaze down), and is aimed by dragging in
   it, its field of view set by the wheel. Every extra window draws the scene again: by default in light graphics at 30 frames a
   second, the instrument panel in it 4 times a second, so an integrated GPU (Vega 7) can feed two. The keys and the controller
   work in it as here (it passes them on), and clicking into it does not pause the flight. */
const VIEW={side:null,wins:{},msg:null,rxT:0,helloT:0,padT:0,last:0,lastDraw:0,n:0,focusT:-1e9,padIn:null,padInT:-1e9,
  yaw:0,pitch:0,fov:90,frame:true,q:'light',barT:0,drag:null,p0:null,q0:null,psi0:0};
function viewSideOf(){const m=/(?:^|[#&])view=(left|right)\b/.exec(location.hash||'')||/^ec135view-(left|right)$/.exec(typeof window!=='undefined'&&window.name||'');return m?m[1]:null;}
function viewOpenCount(){let n=0;for(const k in VIEW.wins){const w=VIEW.wins[k];if(w&&!w.closed)n++;else delete VIEW.wins[k];}return n;}
// ---- this window: open, feed, listen
function viewOpen(side){const w0=VIEW.wins[side];if(w0&&!w0.closed){try{w0.focus();}catch(e){}return;}
  const sw=(typeof screen!=='undefined'&&screen.availWidth)||1600,W=Math.round(Math.min(sw,1920)*0.45),Hh=Math.round(W*0.62);
  let w=null;try{w=window.open(location.href.split('#')[0]+'#view='+side,'ec135view-'+side,`popup=yes,width=${W},height=${Hh},left=${side==='left'?0:Math.max(0,sw-W)},top=60`);}catch(e){}
  if(!w){dlNote('The browser did not open the window: allow pop-ups for this page');return;}
  VIEW.wins[side]=w;viewMenuSync();}
function viewCloseAll(){for(const k in VIEW.wins){try{VIEW.wins[k].close();}catch(e){}}VIEW.wins={};viewMenuSync();}
function viewMenuSync(){const el=document.getElementById('viewSt');if(!el)return;const o=Object.keys(VIEW.wins).filter(k=>VIEW.wins[k]&&!VIEW.wins[k].closed);
  el.textContent=o.length?'open: '+o.map(k=>k==='left'?'left':'right').join(', '):'none open';}
function viewSend(hold){if(!viewOpenCount())return;VIEW.n++;
  const {log,...s}=S,c=R3.cam,asp=R3.w/Math.max(1,R3.h);
  const m={ec135view:'s',wt:performance.timeOrigin+performance.now(),time:R3.time,paused:!!(UI.paused||UI.freeze||hold),S:s,IN:{col:IN.col,lon:IN.lon,lat:IN.lat,ped:IN.ped},W:{...WIND},
    tgt:TUTOR.target||null,hfov:cfg.view==='cockpit'&&c.fov?2*Math.atan(Math.tan(c.fov/2)*asp)/DEG:(cfg.fov3d||90),gaze:cfg.view==='cockpit'&&c.gaze!==undefined?c.gaze:null};
  if(VIEW.n%30===1)m.cfg=cfg;
  for(const k in VIEW.wins){try{VIEW.wins[k].postMessage(m,'*');}catch(e){delete VIEW.wins[k];}}
  if(VIEW.n%60===1)viewMenuSync();}
function viewListen(){
  window.addEventListener('message',e=>{const d=e.data;if(!d||typeof d!=='object'||typeof d.ec135view!=='string')return;
    const src=e.source;let mine=false;for(const k in VIEW.wins)if(VIEW.wins[k]===src)mine=true;
    if(d.ec135view==='hello'){let ours=false;try{ours=!!src&&src.opener===window;}catch(_){}if(ours&&(d.side==='left'||d.side==='right')){VIEW.wins[d.side]=src;viewMenuSync();}return;}   // also after this window was reloaded: they say hello again
    if(!mine)return;
    if(d.ec135view==='key'&&(d.type==='keydown'||d.type==='keyup')){try{window.dispatchEvent(new KeyboardEvent(d.type,{code:String(d.code),key:String(d.key),shiftKey:!!d.shift,ctrlKey:!!d.ctrl,altKey:!!d.alt,metaKey:!!d.meta,repeat:!!d.repeat}));}catch(_){}}
    else if(d.ec135view==='focus'){VIEW.focusT=performance.now();if(UI.autoPaused){UI.paused=false;UI.autoPaused=false;}}   // a click into an extra window is not leaving the simulator
    else if(d.ec135view==='blur'){setTimeout(()=>{if(document.hasFocus()||performance.now()-VIEW.focusT<250)return;if(!UI.paused){UI.paused=true;UI.autoPaused=true;}},200);}
    else if(d.ec135view==='pad'&&Array.isArray(d.pads)){VIEW.padIn=d.pads;VIEW.padInT=performance.now();}
    else if(d.ec135view==='bye'){for(const k in VIEW.wins)if(VIEW.wins[k]===src)delete VIEW.wins[k];viewMenuSync();}});
  window.addEventListener('pagehide',()=>{for(const k in VIEW.wins){try{VIEW.wins[k].postMessage({ec135view:'bye'},'*');}catch(e){}}});}
/* the controller from an extra window that has the focus: a browser gives the controller's state to the window in front (Firefox
   in any case), so the one in front passes it on, and this window flies with it while it is not in front itself */
function viewPadIn(){return VIEW.padIn&&performance.now()-VIEW.padInT<300&&!document.hasFocus()?VIEW.padIn:null;}
// ---- the extra window itself
function viewPrefsLoad(){try{const o=JSON.parse(localStorage.getItem('ec135fd.view.'+VIEW.side)||'null');if(o){for(const k of ['yaw','pitch','fov'])if(typeof o[k]==='number'&&isFinite(o[k]))VIEW[k]=o[k];if(typeof o.frame==='boolean')VIEW.frame=o.frame;if(o.q==='light'||o.q==='same')VIEW.q=o.q;}}catch(e){}}
function viewPrefsSave(){try{localStorage.setItem('ec135fd.view.'+VIEW.side,JSON.stringify({yaw:VIEW.yaw,pitch:VIEW.pitch,fov:VIEW.fov,frame:VIEW.frame,q:VIEW.q}));}catch(e){}}
function viewCfg(c){for(const k in c)if(k!=='view')cfg[k]=c[k];
  cfg.view='cockpit';cfg.panel3d=true;cfg.hud=false;cfg.predict=false;cfg.sound=false;cfg.apr='off';cfg.fpm=false;
  if(VIEW.q==='light')cfg.gfx='light';VIEW.cfgGfx=c.gfx;}
function viewYaw(){const m=VIEW.msg,h=m&&m.hfov?m.hfov:90,base=(h/2+VIEW.fov/2)*(VIEW.side==='left'?-1:1);return base+VIEW.yaw;}   // beside the main view, plus the window's own aim
function viewBoot(side){
  VIEW.side=side;document.body.classList.add('viewmode');document.title=`EC135 · ${side} view`;
  viewPrefsLoad();viewCfg({...cfg});
  const stage=document.getElementById('stage'),cv=document.getElementById('world');
  glInit(cv);hudInit(document.getElementById('ovl'));
  const bar=document.createElement('div');bar.id='viewBar';
  bar.innerHTML=`<b>${side==='left'?'Left':'Right'} view</b><button data-a="yl" title="aim further left">◀</button><span class="data" id="vbYaw"></span><button data-a="yr" title="aim further right">▶</button>`+
    `<button data-a="pu" title="aim higher">▲</button><button data-a="pd" title="aim lower">▼</button><button data-a="fm" title="narrower (wheel)">−</button><span class="data" id="vbFov"></span><button data-a="fp" title="wider (wheel)">+</button>`+
    `<button data-a="fr" id="vbFr">Frame</button><button data-a="q" id="vbQ"></button><button data-a="fs" title="double-click into the view">Full screen</button><button data-a="re" title="beside the main view again">Reset</button>`;
  stage.appendChild(bar);
  const act=a=>{if(a==='yl')VIEW.yaw-=5;else if(a==='yr')VIEW.yaw+=5;else if(a==='pu')VIEW.pitch+=3;else if(a==='pd')VIEW.pitch-=3;else if(a==='fm')VIEW.fov=Math.max(30,VIEW.fov-5);else if(a==='fp')VIEW.fov=Math.min(120,VIEW.fov+5);
    else if(a==='fr')VIEW.frame=!VIEW.frame;else if(a==='q'){VIEW.q=VIEW.q==='light'?'same':'light';cfg.gfx=VIEW.q==='light'?'light':(VIEW.cfgGfx||'auto');drsReset();}
    else if(a==='fs'){viewFull();}else if(a==='re'){VIEW.yaw=0;VIEW.pitch=0;VIEW.fov=VIEW.msg&&VIEW.msg.cfg?VIEW.msg.cfg.fov3d||90:90;}
    VIEW.pitch=clamp(VIEW.pitch,-45,30);viewPrefsSave();viewBarSync();};
  bar.addEventListener('click',e=>{const b=e.target.closest('button');if(b){act(b.dataset.a);b.blur();}});
  const show=()=>{VIEW.barT=performance.now();bar.classList.add('on');};
  stage.addEventListener('mousemove',e=>{show();const d=VIEW.drag;if(d){VIEW.yaw=d.yaw-(e.clientX-d.x)*VIEW.fov/Math.max(200,cv.clientWidth);VIEW.pitch=clamp(d.pitch+(e.clientY-d.y)*VIEW.fov/Math.max(200,cv.clientWidth),-45,30);viewBarSync();}});
  stage.addEventListener('mousedown',e=>{if(e.target.closest('#viewBar'))return;VIEW.drag={x:e.clientX,y:e.clientY,yaw:VIEW.yaw,pitch:VIEW.pitch};e.preventDefault();});
  window.addEventListener('mouseup',()=>{if(VIEW.drag){VIEW.drag=null;viewPrefsSave();}});
  stage.addEventListener('wheel',e=>{e.preventDefault();VIEW.fov=clamp(VIEW.fov+(e.deltaY>0?3:-3),30,120);viewPrefsSave();viewBarSync();show();},{passive:false});
  stage.addEventListener('dblclick',e=>{if(!e.target.closest('#viewBar'))viewFull();});
  // the keys fly the aircraft in the main window
  const fwd=e=>{const o=window.opener;if(!o||o.closed)return;if(e.code==='F11')return;
    try{o.postMessage({ec135view:'key',type:e.type,code:e.code,key:e.key,shift:e.shiftKey,ctrl:e.ctrlKey,alt:e.altKey,meta:e.metaKey,repeat:e.repeat},'*');}catch(_){}
    if(['Space','ArrowUp','ArrowDown','ArrowLeft','ArrowRight','F1','Slash','Tab'].includes(e.code))e.preventDefault();};
  window.addEventListener('keydown',fwd);window.addEventListener('keyup',fwd);
  const say=k=>{const o=window.opener;if(o&&!o.closed)try{o.postMessage({ec135view:k,side},'*');}catch(_){}};
  window.addEventListener('focus',()=>say('focus'));window.addEventListener('blur',()=>say('blur'));window.addEventListener('mousedown',()=>say('focus'));
  window.addEventListener('pagehide',()=>say('bye'));
  window.addEventListener('message',e=>{if(!window.opener||e.source!==window.opener)return;const d=e.data;if(!d||typeof d!=='object')return;
    if(d.ec135view==='s'){VIEW.msg=d;VIEW.rxT=performance.now();VIEW.p0=d.S.pos.slice();VIEW.q0=d.S.q.slice();if(d.cfg)viewCfg(d.cfg);}
    else if(d.ec135view==='bye'){VIEW.rxT=-1e9;}});
  say('hello');VIEW.helloT=performance.now();viewBarSync();show();
  requestAnimationFrame(viewLoop);}
function viewFull(){const d=document;try{if(d.fullscreenElement)d.exitFullscreen();else d.documentElement.requestFullscreen();}catch(e){}}
function viewBarSync(){const y=document.getElementById('vbYaw'),f=document.getElementById('vbFov'),fr=document.getElementById('vbFr'),q=document.getElementById('vbQ');
  if(y)y.textContent=`${Math.round(viewYaw())}°`+(VIEW.pitch?` ${VIEW.pitch>0?'+':''}${Math.round(VIEW.pitch)}°`:'');if(f)f.textContent=`${Math.round(VIEW.fov)}°`;
  if(fr)fr.classList.toggle('on',VIEW.frame);if(q){q.textContent=VIEW.q==='light'?'Light · 30 fps':'As main window';q.title='light graphics at 30 frames a second, or the main window\'s graphics at its rate';}}
function viewLoop(now){
  requestAnimationFrame(viewLoop);
  const o=window.opener;
  if(!o||o.closed){VIEW.gone=(VIEW.gone||0)+1;if(VIEW.gone>90&&o&&o.closed){try{window.close();}catch(e){}}}   // the main window closed: this one goes too
  if(now-VIEW.rxT>1000&&now-VIEW.helloT>1000&&o&&!o.closed){VIEW.helloT=now;try{o.postMessage({ec135view:'hello',side:VIEW.side},'*');}catch(e){}}   // until it answers (its reload included)
  // in front, this window gets the controller: pass it on
  if(o&&!o.closed&&document.hasFocus()&&now-VIEW.padT>12&&navigator.getGamepads){VIEW.padT=now;let ps=null;try{ps=Array.from(navigator.getGamepads()||[]);}catch(e){}
    if(ps&&ps.some(g=>g&&g.connected))try{o.postMessage({ec135view:'pad',pads:ps.map(g=>g&&g.connected?{id:g.id,index:g.index,connected:true,mapping:g.mapping,axes:Array.from(g.axes),buttons:Array.from(g.buttons,b=>({pressed:b.pressed,touched:!!b.touched,value:b.value}))}:null)},'*');}catch(e){}}
  if(VIEW.barT&&now-VIEW.barT>2500&&!VIEW.drag){VIEW.barT=0;const b=document.getElementById('viewBar');if(b)b.classList.remove('on');}
  if(VIEW.q==='light'&&now-VIEW.lastDraw<1000/31)return;   // 30 frames a second
  const dt=Math.min(0.1,(now-(VIEW.lastDraw||now))/1000);VIEW.lastDraw=now;
  const m=VIEW.msg,live=m&&now-VIEW.rxT<1500;
  if(m){S=m.S;Object.assign(WIND,m.W);Object.assign(IN,m.IN);TUTOR.target=m.tgt;UI.paused=m.paused;
    const age=m.paused?0:clamp((performance.timeOrigin+performance.now()-m.wt)/1000,0,0.06);   // carried on to now by its own velocity and rates
    const R=qmat(VIEW.q0),v=mrot(R,S.vb);S.pos=[VIEW.p0[0]+v[0]*age,VIEW.p0[1]+v[1]*age,VIEW.p0[2]+v[2]*age];S.q=qstep(VIEW.q0,S.om,age);S.eul=qtoEuler(S.q);
    R3.time=m.time+age-dt;}
  const lk=DEV.look;lk.on=true;lk.pad=false;lk.yaw=lk.yawT=viewYaw()*DEG;lk.pitch=lk.pitchT=VIEW.pitch*DEG;
  if(m)render(dt);
  viewOverlay(m?(live?'':'No signal from the main window'):'Waiting for the main window …',m);}
function viewOverlay(t,m){const c=HUD.c,x=HUD.x;if(!c||!x)return;const W=c.clientWidth|0,Hh=c.clientHeight|0,r=Math.min(2,devicePixelRatio||1);
  if(c.width!==Math.round(W*r)||c.height!==Math.round(Hh*r)){c.width=Math.round(W*r);c.height=Math.round(Hh*r);}
  x.setTransform(r,0,0,r,0,0);x.clearRect(0,0,W,Hh);
  if(!m){x.fillStyle='#0a1018';x.fillRect(0,0,W,Hh);}
  if(!t)return;x.font='14px B612,"Arial Narrow",sans-serif';x.textAlign='center';const w=x.measureText(t).width+28;
  x.fillStyle='rgba(8,14,22,0.88)';x.fillRect(W/2-w/2,Hh/2-34,w,46);x.fillStyle='#ffb020';x.fillText(t,W/2,Hh/2-14);
  x.fillStyle='#8b9aa9';x.font='11px B612,"Arial Narrow",sans-serif';x.fillText(window.opener?'it feeds this window while it flies':'open it from the main window: Menu › Display › Extra windows',W/2,Hh/2+3);x.textAlign='left';}

function boot(){
  {const vs=viewSideOf();if(vs){try{settingsLoad();}catch(e){}viewBoot(vs);return;}}   // (2.20.0) an extra window: it only draws
  const stage=document.getElementById('stage');
  viewListen();
  settingsLoad();   // (2.14) before anything reads the settings
  window.addEventListener('pagehide',settingsSave);   // and what changed in the last second
  glInit(document.getElementById('world'));hudInit(document.getElementById('ovl'));inputInit(stage);buildSetup();
  for(const id of ['menuTab','menuBtn'])document.getElementById(id).onclick=e=>{menuToggle();e.target.blur();};
  document.getElementById('menuClose').onclick=()=>menuShow(false);
  pcWire();   // (2.19.0) the controller mapping screen
  document.getElementById('menu').addEventListener('mousedown',e=>{if(e.target.id==='menu')menuShow(false);});   // a click beside the window closes it
  document.getElementById('nowBack').onclick=e=>{tutorBack();e.target.blur();};document.getElementById('nowNext').onclick=e=>{tutorNext();e.target.blur();};
  document.getElementById('nowRepeat').onclick=e=>{keyAction('KeyR');e.target.blur();};document.getElementById('nowChange').onclick=e=>{menuShow(true,'fly');e.target.blur();};
  for(const [id,fn] of [['rCold',()=>{cfg.resetKind='cold';uiReset('cold');}],['rPad',()=>{cfg.resetKind='pad';uiReset('pad');}],['rHover',()=>{cfg.resetKind='hover';uiReset('hover');}],['rHigh',()=>{cfg.resetKind='high';uiReset('high');}],['rCruise',()=>{cfg.resetKind='cruise';uiReset('cruise');}],
    ['eFail',()=>engineFailure('one')],['eBoth',()=>engineFailure('both')],['eRestore',()=>engineFailure('restore')],['eTail',()=>engineFailure('tail')],['csv',downloadCSV],['replay',()=>{REPLAY.on?replayStop():replayStart();}]])document.getElementById(id).onclick=fn;
  startExercise('free');UI.trig=false;
  document.getElementById('exercise').value='free';
  const ts=document.getElementById('tutorSel');{let grp=null,gname=null;LESSONS.forEach((L,i)=>{const ch=L.chapter||'The basics: hover and the controls';if(ch!==gname){gname=ch;grp=document.createElement('optgroup');grp.label=ch;ts.appendChild(grp);}   // (2.34.0) the lessons by chapter
    const op=document.createElement('option');op.value=String(i);op.textContent=(i+1)+' · '+L.title;grp.appendChild(op);});}
  document.getElementById('tutorStart').onclick=()=>{tutorStart(parseInt(ts.value));document.getElementById('tutorStart').blur();};
  {const b=document.getElementById('coachLearn');if(b)b.onclick=()=>{const i=LESSONS.findIndex(L=>L.dark);if(i>=0)tutorStart(i);b.blur();};}   // (2.35.0) the cue trainer's first lesson
  document.getElementById('tutorStop').onclick=()=>tutorStop();
  for(const [id,m] of [['coachOff','off'],['coachArrows','arrows'],['coachCues','cues']])document.getElementById(id).onclick=()=>{coachSet(m);document.getElementById(id).blur();};
  coachSet(UI.coachMode||'arrows');   // (2.16.1) the saved or the level's coach from the first frame
  for(const [id,k] of [['asAlt',()=>AFCS.vs?'vs':'alt'],['asHdg',()=>'hdg'],['asSpd',()=>S.ias>40*KT?'ias':'hov']])document.getElementById(id).onclick=()=>{afcsToggle(k());document.getElementById(id).blur();};afcsButtons();apMenuInit();
  ts.onchange=()=>{if(TUTOR.on)tutorStart(parseInt(ts.value));ts.blur();};
  document.querySelectorAll('#menuBody select').forEach(el=>el.addEventListener('change',()=>el.blur()));
  // welcome card: the first thing a new pilot sees
  const w=document.getElementById('welcome');
  /* (2.22.0) two ways in, each saying what it does; the level chosen here. (2.30.1) A line to say what it is, the controls as
     keys along the foot; nothing else on the screen until the start */
  const wl=()=>{w.querySelector('h1').textContent='EC135 Flight Dynamics';
    w.querySelector('.lead').textContent='Learn to fly a helicopter, one control at a time.';
    const c=document.getElementById('wCtl');if(c)c.innerHTML='<span><kbd>Click</kbd> mouse stick</span><span><kbd>W</kbd><kbd>S</kbd> collective</span><span><kbd>A</kbd><kbd>D</kbd> pedals</span><span><kbd>?</kbd> all keys</span><span>gamepad: plug in (recommended: GameSir G7 Pro)</span>';
    const b=(id,t,s)=>{const e=document.getElementById(id);e.textContent=t;const m=document.createElement('small');m.textContent=s;e.appendChild(m);};
    b('wTutor','Start lesson 1',`${LESSONS.length} guided lessons`);b('wFree','Fly free','From a trimmed hover');};
  wl();
  welcomeLevels();
  const go=()=>{w.style.display='none';document.body.classList.remove('welcoming');UI.started=true;soundStart();coachSet(UI.coachMode||'arrows');};
  document.getElementById('wTutor').onclick=()=>{go();tutorStart(0);};
  document.getElementById('wFree').onclick=()=>{go();startExercise(UI.ex||'free');};   // (2.16.1) trimmed anew in the air the level chose
  window.addEventListener('blur',()=>{const p=()=>{if(!UI.paused){UI.paused=true;UI.autoPaused=true;}};if(viewOpenCount())setTimeout(()=>{if(!document.hasFocus()&&performance.now()-VIEW.focusT>400)p();},200);else p();});   // (2.20.0) into an extra window it flies on
  stage.addEventListener('mousedown',()=>{if(UI.autoPaused){UI.paused=false;UI.autoPaused=false;}});
  refreshTexts();
  requestAnimationFrame(loop);
}
