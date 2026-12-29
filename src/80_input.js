/* ═══════════════ INPUT DEVICES AND PILOT MODELS ═══════════════
   A key is on or off; a hand on the collective is not. Every device
   therefore gets its own model of what the pilot's limb does between
   the device and the control, and the models are switchable so that a
   pilot with a real collective lever gets the raw control.
     mouse     a click in the view captures the pointer (Pointer Lock);
               from then on the mouse is a virtual stick driven by its
               movement, starting at neutral, full deflection after
               cfg.mouseTravel pixels, shaped by cfg.mouseCurve (linear by default,
               2.12.5; expo 1.5 until then). Esc releases it. Held C
               or the middle button steers the head instead of the stick.
     wheel     collective
     W/S       collective lever: 'metered' (power-aware rate: stops at the
               limit, slows against a drooping rotor) or 'rate'; a tap is fine
               (0.3 %), a hold is fast (2.12.7)
     A/D       pedals: 'heading' (key = yaw rate demand, heading held when
               released) or 'rate' (pedal position moves while pressed)
     arrows    cyclic: 'attitude' (key = attitude demand, held when
               released) or 'rate'
     gamepad   any axis of any connected device per function (cyclic
               lateral / longitudinal, pedals, collective as rate or as
               position), learned in the setup or from a preset; scaled
               dead zone on sticks; (2.18.3) the triggers as the pedals (right minus left) */
const DEV={keys:{},mouse:{x:0,y:0,on:false,down:false,armed:false,vx:0,vy:0},pad:null,padMap:'gamepad',lastPad:0,
           kbd:{col:0.45,ped:0,lon:0,lat:0,thRef:0,phiRef:0,psiRef:0},
           look:{on:false,yaw:0,pitch:0,yawT:0,pitchT:0,locked:false,ownLock:false,stage:null}};
/* Look around: hold C or the middle mouse button. While the stick has the
   pointer captured, the same movement steers the head and the stick is
   frozen; without a capture the look takes its own lock and releases it. */
/* (2.16.8) Trim (T or a left click): the commanded attitude becomes the centre; the HUD says so for a moment */
function trimKey(){trimSet();if(typeof HUD!=='undefined'){HUD.trimT=performance.now()/1000;HUD.trimPed=false;}
  /* (2.22.1) A spring stick cannot stay where the trim put the cyclic: held deflected through the trim, it would add its deflection
     a second time, and let go, take it away again. As the force trim of the real cyclic holds the stick where it was: from the trim
     on the controller's cyclic is ignored (and its lag emptied) until the stick is back at its centre, then it flies from there. */
  /* (2.33.1) The trim is the cyclic's alone. Until 2.33.0 in Realistic it took the pedal too: a thumb holding the yaw on the left
     stick while R3 trimmed the cyclic moved the pedals' datum with it, trim by trim, once to 96 % right (a pilot's log: the left
     thumb then held against it all the time, the Fenestron swung from stop to stop and the aircraft with it). The pedals have
     their own (pedTrim): the left stick's press, both pedal buttons or keys together. */
  if(typeof PAD!=='undefined'){PAD.trimHold=true;PAD.cf={lat:0,lon:0};}}
/* (2.32.0) The hand on the cyclic. A thumb stick springs from the stop to the centre and a mouse flicks across the whole travel in
   a few hundredths of a second; a hand on a cyclic cannot (the arm's mass, the control's friction). With cfg.handFeel (Controls,
   Mouse) a large quick move is carried out at a hand's pace: about 25 cm/s at the cyclic, gathered and stopped at 3 m/s². The
   small corrections of the hover are slower than that and pass as they were. h: {x, v} per axis; u: where the device is. */
function handStep(h,k,u,dt,vmax,amax){const x=h[k]||0,v=h[k+'v']||0,e=u-x;
  if(Math.abs(e)<1e-5&&Math.abs(v)<1e-3){h[k]=u;h[k+'v']=0;return u;}
  const vd=Math.sign(e)*Math.min(vmax,Math.sqrt(2*amax*Math.abs(e)),Math.abs(e)/dt);   // as fast as allowed, and slow enough to stop on the spot
  const nv=v+clamp(vd-v,-amax*dt,amax*dt);let nx=x+nv*dt;if((u-nx)*e<0){nx=u;h[k+'v']=0;}else h[k+'v']=nv;h[k]=nx;return nx;}
const HAND={pad:[5,80],mouse:[[3.1,40],[2.3,30]]};   // stick units per s and per s²: the thumb stick's (its share of the cyclic, half: 200 mm/s), the mouse's across and fore and aft (±80 / ±107 mm)
function lookStart(){if(DEV.look.on)return;DEV.look.on=true;
  if(!DEV.mouse.armed){const st=DEV.look.stage;if(st&&st.requestPointerLock){try{const r=st.requestPointerLock();if(r&&r.catch)r.catch(()=>{});}catch(e){}}DEV.look.ownLock=true;}}
function lookStop(){if(!DEV.look.on)return;DEV.look.on=false;
  if(DEV.look.ownLock){DEV.look.ownLock=false;if(document.pointerLockElement&&document.exitPointerLock)document.exitPointerLock();}}
/* Gamepad mapping per function: device index d, axis a, inverted, and for
   the collective whether the axis is a spring stick (rate) or a slider /
   throttle (position). Positive means: stick right, stick forward, right
   pedal, collective up. */
const PAD_PRESETS={
  /* (2.18.3) the gamepad: the right stick the cyclic, the left stick up and down the collective; (2.19.0) the triggers the pedals
     (right minus left); (2.19.3) a press on the left stick (L3) looks around with the left stick (lookX / lookY: a click, on until
     the next click; held, while held), the right stick flying on and the collective held meanwhile; LB and RB glance left and
     right; A trims: a GameSir G7 Pro's L5 / R5 send nothing until they are given a button on the controller (M + L5 held until
     the Xbox light flashes, then A; the same for R5) */
  /* (2.27.0) the pilot's layout: the pedals on the left stick across (a position: the stick's deflection the pedal's push from the
     datum, fully over the stop), the collective on the triggers (right up, left down; digital ones as the W / S keys, a tap fine,
     held faster), the left stick's press trims the pedals (the datum takes the pedal, the stick goes back to the centre), the
     right stick's press the cyclic (2.33.1; until 2.33.0 all). The left stick up and down does nothing: a thumb pushing the pedals across does not move
     the collective. Look around has no button by default (LB and RB glance). */
  gamepad:{lat:{d:0,a:2,inv:false},lon:{d:0,a:3,inv:true},ped:{d:0,a:0,inv:false},pedR:null,pedL:null,col:null,colU:{d:0,b:7},colD:{d:0,b:6},lookX:null,lookY:null,trig:false,
    btn:{trim:{d:0,b:11},pedTrim:{d:0,b:10},glanceL:{d:0,b:4},glanceR:{d:0,b:5},beepU:{d:0,b:12},beepD:{d:0,b:13},beepL:{d:0,b:14},beepR:{d:0,b:15},pause:{d:0,b:9},reset:{d:0,b:8},apdemo:{d:0,b:3},view:{d:0,b:1},hover:{d:0,b:2}}},
  /* (2.18.5) Firefox on Linux calls some controllers 'standard' and still passes the driver's axes: a GameSir G7 Pro (3537-1022)
     measured with 8 axes, the left stick on 0 and 1, 2 and 3 dead, the right stick on 4 and 5, the triggers on 6 and 7 (resting
     at -1 once touched, before that 0) and as digital buttons 6 and 7 as well; the buttons where the standard puts them. Which
     trigger axis is which side is checked by the trigger buttons at the first squeeze (pairB). */
  'gamepad-ff':{lat:{d:0,a:4,inv:false},lon:{d:0,a:5,inv:true},ped:{d:0,a:0,inv:false},pedR:null,pedL:null,col:null,colU:{d:0,a:7,rest:-1,full:1,pairB:7,pairAx:[6,7]},colD:{d:0,a:6,rest:-1,full:1,pairB:6,pairAx:[6,7]},lookX:null,lookY:null,trig:false,
    btn:{trim:{d:0,b:11},pedTrim:{d:0,b:10},glanceL:{d:0,b:4},glanceR:{d:0,b:5},beepU:{d:0,b:12},beepD:{d:0,b:13},beepL:{d:0,b:14},beepR:{d:0,b:15},pause:{d:0,b:9},reset:{d:0,b:8},apdemo:{d:0,b:3},view:{d:0,b:1},hover:{d:0,b:2}}},
  /* (2.18.3) the same controller as Linux reports it without the standard layout (Firefox: an Xbox-type pad through the kernel's
     driver): the right stick on axes 3 and 4, the triggers on axes 2 and 5 resting at -1, the D-pad on axes 6 and 7 */
  'gamepad-raw':{lat:{d:0,a:3,inv:false},lon:{d:0,a:4,inv:true},ped:{d:0,a:0,inv:false},pedR:null,pedL:null,col:null,colU:{d:0,a:5,rest:-1,full:1},colD:{d:0,a:2,rest:-1,full:1},lookX:null,lookY:null,trig:false,
    btn:{trim:{d:0,b:10},pedTrim:{d:0,b:9},glanceL:{d:0,b:4},glanceR:{d:0,b:5},beepU:{d:0,a:7,dir:-1},beepD:{d:0,a:7,dir:1},beepL:{d:0,a:6,dir:-1},beepR:{d:0,a:6,dir:1},pause:{d:0,b:7},reset:{d:0,b:6},apdemo:{d:0,b:3},view:{d:0,b:1},hover:{d:0,b:2}}},
  joystick:{lat:{d:0,a:0,inv:false},lon:{d:0,a:1,inv:true},ped:{d:0,a:2,inv:false},col:{d:0,a:3,inv:true,mode:'position'},trig:false,
    btn:{trim:{d:0,b:0},look:{d:0,b:1}}},
};
/* (2.21.0) These are templates now, not the mapping: every controller keeps a mapping of its own (a profile under the name the
   browser gives it), made from the template that fits its layout the first time it is seen and changed on the mapping screen from
   there; the gamepad templates are the standard layout and the forms Firefox and Linux report it in (measured on a GameSir G7 Pro),
   'joystick' a long-travel stick with a twist grip and a throttle, 'empty' nothing assigned. A binding names its controller
   (id) as well as its place in the browser's list (d), so a stick, a throttle and pedals plugged in another order still find their
   own controls. The profile's kind, 'gamepad' (thumb sticks) or 'stick' (long travel), sets the cyclic's curve, lag and rate. */
PAD_PRESETS.empty={lat:null,lon:null,ped:null,col:null,trig:false,btn:{}};
/* (2.36.0) The recommended controller is the GameSir G7 Pro: the gamepad templates are its layout (2.27.0, 2.33.1), made on it;
   any gamepad in the standard layout (Xbox, PlayStation) gets the same. A controller seen for the first time gets one of them
   unless its name says it is a joystick */
const PAD_TPL={gamepad:'GameSir G7 Pro · recommended (standard layout: Xbox, PlayStation fit too)','gamepad-ff':'GameSir G7 Pro · Firefox with 8 axes','gamepad-raw':'GameSir G7 Pro · Linux without the standard layout',
  joystick:'Joystick · stick, twist grip as pedals, throttle as collective',empty:'Empty · assign every function yourself'};
function padTplKind(t){return t==='joystick'?'stick':'gamepad';}
function padShort(id){return String(id||'').replace(/\s*\((?:STANDARD GAMEPAD\s*)?Vendor:.*$/i,'').replace(/^[0-9a-f]{4}-[0-9a-f]{4}-/i,'').trim()||String(id||'controller');}
/* (2.17.0) The buttons, per function a device and a button (the standard mapping's numbers in the gamepad
   preset: RB trim, LB held look around, the D-pad the beep trim, Start pause, Back reset, Y the autopilot
   demonstration, X the hover assist, B the next view; the joystick: the trigger trims, the thumb button looks).
   'edge' acts once per press, 'hold' while held. Learned like the axes: press the button. */
const PAD_BTN=[['trim','Trim the cyclic (release)','edge'],['pedTrim','Trim the pedals (Realistic: the datum takes the pedal; the stick is ignored until back at the centre)','edge'],['glanceL','Glance left (held)','hold'],['glanceR','Glance right (held)','hold'],['approach','Approach view on / off (key 4)','edge'],['cockpit3d','3D cockpit / flat panel (key 5)','edge'],['look','Look around (a click: on / off; held: while held; the look stick pans the head)','hold'],['beepU','Beep trim forward','hold'],['beepD','Beep trim aft','hold'],
  ['beepL','Beep trim left','hold'],['beepR','Beep trim right','hold'],['pause','Pause','edge'],['reset','Reset','edge'],['apdemo','Autopilot demonstration','edge'],['view','Next view','edge'],['hover','Hover assist','edge']];
const PAD={map:JSON.parse(JSON.stringify(PAD_PRESETS.gamepad)),prof:{},active:'default',learn:null,pads:[],blocked:false,colPosSeen:null,seen:{},known:{},wiz:null,pair:{},mv:{}};
PAD.prof.default={name:'',kind:'gamepad',tpl:'gamepad',edited:false,map:PAD.map};   // (2.21.0) until a controller claims it
function padProf(){return PAD.prof[PAD.active]||null;}
function padKind(){const p=padProf();return p&&p.kind?p.kind:DEV.padMap==='joystick'?'stick':'gamepad';}
// the controller a binding names: by its id (the one at the same place in the list first), else by its place
function padDev(m){if(!m)return null;const ps=PAD.pads;if(m.id){let f=null;for(const p of ps)if(p&&p.connected&&p.id===m.id){if(p.index===m.d)return p;if(!f)f=p;}if(f)return f;if(ps.some(p=>p&&p.connected&&p.id))return null;}
  const p=ps[m.d];return p&&p.connected?p:null;}
function padIdAt(d){const p=PAD.pads[d];return p&&p.id?p.id:undefined;}
// a template's bindings onto the profile's own controller (its name), where it is in the list now
function padBind(pr){if(!pr||!pr.name)return;const g=PAD.pads.find(p=>p&&p.connected&&p.id===pr.name);if(!g)return;const set=m=>{if(m&&typeof m==='object'){m.id=g.id;if(typeof g.index==='number')m.d=g.index;}};
  for(const k in pr.map){if(k==='btn'){for(const b in pr.map.btn)set(pr.map.btn[b]);}else set(pr.map[k]);}}
function padUse(key){const pr=PAD.prof[key];if(!pr)return;PAD.active=key;PAD.map=pr.map;if(!PAD.map.btn)PAD.map.btn={};DEV.padMap=pr.edited?'custom':(pr.tpl||'custom');PAD.pair={};PAD.mv={};PAD.colPosSeen=null;padSave();}
function padEdited(){DEV.padMap='custom';const p=padProf();if(p)p.edited=true;padSave();}
function padProfOn(key){return !!key&&PAD.pads.some(p=>p&&p.connected&&p.id===key);}
function padPreset(name){if(!PAD_PRESETS[name])return;PAD.map=JSON.parse(JSON.stringify(PAD_PRESETS[name]));PAD.colPosSeen=null;
  const p=padProf();if(p){p.map=PAD.map;p.tpl=name;p.edited=false;p.kind=padTplKind(name);padBind(p);}DEV.padMap=name;padSave();}
function padSave(){try{localStorage.setItem('ec135fd.pad',JSON.stringify({v:12,prof:PAD.prof,active:PAD.active,map:PAD.map,dead:cfg.padDead,curve:cfg.padCurve,cyc:cfg.padCyc,colSpd:cfg.padColSpd,ped:cfg.padPed,look:cfg.padLook,preset:DEV.padMap}));}catch(e){}}
/* (2.36.0) The mappings as a file: every controller's mapping and the controller settings, the same record the browser keeps
   (padSave), to carry to another browser or computer or to keep. An import is checked field by field (numbers, flags, short
   names; nothing else is taken), joins the mappings kept here (one of the same controller is replaced) and is kept at once. */
const PAD_FILE='ec135fd-controller-mapping';
function padExportJSON(){return JSON.stringify({format:PAD_FILE,app:APP_VERSION,saved:new Date().toISOString(),v:12,prof:PAD.prof,active:PAD.active,
  dead:cfg.padDead,curve:cfg.padCurve,cyc:cfg.padCyc,colSpd:cfg.padColSpd,ped:cfg.padPed,look:cfg.padLook},null,1);}
function padClean(v,dep){if(typeof v==='number')return isFinite(v)?v:0;if(typeof v==='boolean')return v;if(typeof v==='string')return v.slice(0,200);
  if(v===null||dep>5)return null;if(Array.isArray(v))return v.slice(0,8).map(e=>typeof e==='number'&&isFinite(e)?e:0);
  if(typeof v==='object'){const o={};for(const k of Object.keys(v).slice(0,60))if(/^[A-Za-z][A-Za-z0-9_]{0,23}$/.test(k))o[k]=padClean(v[k],dep+1);return o;}return null;}
function padImportJSON(text){let j;try{j=JSON.parse(text);}catch(e){return {ok:false,msg:'Not a mapping file: it is not JSON.'};}
  if(!j||typeof j!=='object'||!j.prof||typeof j.prof!=='object'||Array.isArray(j.prof)||(j.format!==undefined&&j.format!==PAD_FILE))return {ok:false,msg:'Not a mapping file of this simulator.'};
  const got=[];for(const k of Object.keys(j.prof).slice(0,32)){const pr=j.prof[k];if(!pr||typeof pr!=='object'||!pr.map||typeof pr.map!=='object')continue;
    const map=padClean(pr.map,0);if(!map.btn||typeof map.btn!=='object')map.btn={};
    const key=String(k).slice(0,200);PAD.prof[key]={name:typeof pr.name==='string'?pr.name.slice(0,200):'',kind:pr.kind==='stick'?'stick':'gamepad',tpl:typeof pr.tpl==='string'&&PAD_TPL[pr.tpl]?pr.tpl:'',edited:pr.edited!==false||!PAD_TPL[pr.tpl],map};got.push(key);}
  if(!got.length)return {ok:false,msg:'The file holds no mapping.'};
  if(typeof j.dead==='number'&&isFinite(j.dead)&&j.dead>=0&&j.dead<=0.25)cfg.padDead=j.dead;   // the settings: the dead zone in its range, the others one of their words (95_ui.js)
  for(const [f,k,ok] of [['curve','padCurve',['linear','mild','strong']],['cyc','padCyc',['gentle','normal','sharp']],['colSpd','padColSpd',['slow','normal','fast']],['ped','padPed',['rate','direct']],['look','padLook',['both','hold']]])
    if(ok.includes(j[f]))cfg[k]=j[f];
  /* in use: a connected controller's mapping from the file; else, where the connected controller has only its template (the same
     controller under another browser's name, or a fresh private window), the file's own given to it; a mapping of its own stays */
  const on=PAD.pads.filter(p=>p&&p.connected),mine=on.find(p=>got.includes(p.id)),src=got.includes(j.active)?j.active:got[0];let tail='';
  if(mine)padUse(mine.id);
  else if(on.length){const g=on[0],cur=PAD.prof[g.id];if(!cur||!cur.edited){padTakeOver(src);tail=` Given to ${padShort(g.id)}, which this browser names differently.`;}
    else{padUse(g.id);tail=' The connected controller keeps its own mapping: to fly with an imported one, choose it under “Mappings in this browser” and “Give to this controller”.';}}
  else padUse(src);
  return {ok:true,n:got.length,msg:`Imported: ${got.length} mapping${got.length>1?'s':''} (${got.map(k=>k&&k!=='default'?padShort(k):'not yet a controller’s').join(', ')}) and the settings, kept in this browser.`+tail};}
/* a mapping made under another name (another browser names the same controller differently, or another computer's): copied to the
   controller connected now, its bindings of the old controller moved to it; a stick, throttle or pedals it also names keep theirs */
function padTakeOver(key){const pr=PAD.prof[key],g=PAD.pads.find(p=>p&&p.connected);if(!pr)return 'No such mapping.';if(!g)return 'No controller connected: connect it and press a button on it.';
  if(key===g.id)return 'This is already its mapping.';const old=pr.name,cp=JSON.parse(JSON.stringify(pr));cp.name=g.id;
  const set=m=>{if(m&&typeof m==='object'&&(!m.id||m.id===old||m.id===key)){m.id=g.id;if(typeof g.index==='number')m.d=g.index;}};
  for(const k in cp.map){if(k==='btn'){for(const b in cp.map.btn)set(cp.map.btn[b]);}else set(cp.map[k]);}
  PAD.prof[g.id]=cp;padUse(g.id);return 'Mapping given to '+padShort(g.id)+'.';}
function padLoad(){try{const j=JSON.parse(localStorage.getItem('ec135fd.pad')||'null');
  /* (2.21.2) 'Cyclic response' saved before 2.21.1 meant less (the rate command only): it starts at normal again, the default */
  if(j&&(j.v||1)>=9&&j.prof&&typeof j.prof==='object'&&Object.keys(j.prof).length){   // (2.21.0) a mapping per controller
    if(j.dead!==undefined)cfg.padDead=j.dead;if(j.curve)cfg.padCurve=j.curve;if(j.cyc&&(j.v||1)>=10)cfg.padCyc=j.cyc;if(j.colSpd)cfg.padColSpd=j.colSpd;if(j.ped)cfg.padPed=j.ped;if(j.look)cfg.padLook=j.look;
    PAD.prof=j.prof;for(const k in PAD.prof){const pr=PAD.prof[k];if(!pr||!pr.map)delete PAD.prof[k];else{if(!pr.map.btn)pr.map.btn={};if(pr.kind!=='stick')pr.kind='gamepad';}}
    const key=PAD.prof[j.active]?j.active:Object.keys(PAD.prof)[0];if(key){const pr=PAD.prof[key];PAD.active=key;PAD.map=pr.map;DEV.padMap=pr.edited?'custom':(pr.tpl||'custom');}}
  else if(j&&j.map){PAD.map=j.map;if(j.dead!==undefined)cfg.padDead=j.dead;if(j.curve)cfg.padCurve=j.curve;if(j.cyc&&(j.v||1)>=10)cfg.padCyc=j.cyc;if(j.colSpd)cfg.padColSpd=j.colSpd;if(j.ped)cfg.padPed=j.ped;if(j.look)cfg.padLook=j.look;if(j.preset)DEV.padMap=j.preset;
    if((j.v||1)<3&&DEV.padMap!=='joystick'){DEV.padMap='gamepad';PAD.map=JSON.parse(JSON.stringify(PAD_PRESETS.gamepad));}   // (2.18.5) and again: the pedals back on the stick
    else if((j.v||1)<5&&DEV.padMap!=='joystick'){if(PAD_PRESETS[DEV.padMap])PAD.map=JSON.parse(JSON.stringify(PAD_PRESETS[DEV.padMap]));else{if(PAD.map.ped&&PAD.map.ped.a===0)PAD.map.ped=null;}}   // (2.19.0) the pedals off the left stick, R3 looks
    if((j.v||1)<6&&DEV.padMap!=='joystick'){if(PAD_PRESETS[DEV.padMap])PAD.map=JSON.parse(JSON.stringify(PAD_PRESETS[DEV.padMap]));   // (2.19.1) LB looks, the stick clicks glance
      else if(PAD.map.btn){const B=PAD.map.btn,used=b=>Object.keys(B).some(k=>B[k]&&B[k].b===b);
        if(B.glanceL&&B.glanceL.b===17)B.glanceL=null;if(B.glanceR&&B.glanceR.b===18)B.glanceR=null;
        if(B.look&&B.look.b===11){B.look=null;if(!used(4))B.look={d:0,b:4};}
        if(!B.glanceL&&!used(10))B.glanceL={d:0,b:10};if(!B.glanceR&&!used(11))B.glanceR={d:0,b:11};}}
    if((j.v||1)<7&&DEV.padMap!=='joystick'){if(PAD_PRESETS[DEV.padMap])PAD.map=JSON.parse(JSON.stringify(PAD_PRESETS[DEV.padMap]));   // (2.19.2) L3 looks, LB and A glance
      else if(PAD.map.btn){const B=PAD.map.btn,is=(m,b)=>m&&m.b===b;if(is(B.look,4)&&is(B.glanceL,10)&&is(B.glanceR,11)){B.look={d:0,b:10};B.glanceL={d:0,b:4};B.glanceR={d:0,b:0};}}}
    if((j.v||1)<8&&DEV.padMap!=='joystick'){DEV.padMap='gamepad';PAD.map=JSON.parse(JSON.stringify(PAD_PRESETS.gamepad));}}
  /* (2.25.0) The trim on the right stick's press: the thumb stays on the stick that holds the attitude, presses, and lets it
     come back (with A the thumb left the stick first, the stick sprang to the centre before the trim). A gamepad mapping
     that still trims with A (the old default) moves to it, if nothing else uses the press. */
  if(j&&(j.v||1)<11){const mig=(m,tpl)=>{if(!m||!m.btn||!m.btn.trim||m.btn.trim.b!==0)return;const r3=tpl==='gamepad-raw'?10:11;
      if(!Object.keys(m.btn).some(k=>k!=='trim'&&m.btn[k]&&m.btn[k].b===r3))m.btn.trim={d:m.btn.trim.d||0,b:r3};};
    for(const k in PAD.prof){const pr=PAD.prof[k];if(pr&&pr.kind!=='stick')mig(pr.map,pr.tpl);}
    if(DEV.padMap!=='joystick')mig(PAD.map,DEV.padMap);}
  /* (2.27.0) a gamepad mapping as its template made it (not changed on the mapping screen) takes the new layout: the pedals on the
     left stick, the collective on the triggers, the left stick's press trims the pedals */
  if(j&&(j.v||1)<12){for(const k in PAD.prof){const pr=PAD.prof[k];if(pr&&pr.kind!=='stick'&&!pr.edited&&['gamepad','gamepad-ff','gamepad-raw'].includes(pr.tpl)){const old=pr.map;pr.map=JSON.parse(JSON.stringify(PAD_PRESETS[pr.tpl]));
      if(old)for(const f in pr.map){const o=old[f];if(f!=='btn'&&pr.map[f]&&o&&o.id)pr.map[f].id=o.id;}if(old&&old.btn)for(const b in pr.map.btn){const o=Object.values(old.btn).find(x=>x&&x.id);if(o&&pr.map.btn[b])pr.map.btn[b].id=o.id;}}}
    const pa=PAD.prof[PAD.active];if(pa)PAD.map=pa.map;}}catch(e){}   // (2.19.3) A trims, LB / RB glance, L3 looks with the left stick   // (2.18.3) a gamepad mapping from before (preset or learned): the new layout, the triggers are the pedals now
  if(!PAD.map.btn)PAD.map.btn=JSON.parse(JSON.stringify(PAD_PRESETS[DEV.padMap==='joystick'?'joystick':'gamepad'].btn));
  {const pr=PAD_PRESETS[DEV.padMap];if(pr&&pr.btn)for(const k in pr.btn)if(PAD.map.btn[k]===undefined)PAD.map.btn[k]=JSON.parse(JSON.stringify(pr.btn[k]));}
  // (2.21.0) a mapping from before 2.21 (one for every controller): the first controller seen takes it as its own
  {const pr=padProf();if(!pr||pr.map!==PAD.map){PAD.prof={default:{name:'',kind:DEV.padMap==='joystick'?'stick':'gamepad',tpl:PAD_PRESETS[DEV.padMap]?DEV.padMap:null,edited:DEV.padMap==='custom',map:PAD.map}};PAD.active='default';}}}   // (2.17.0) a mapping saved before the buttons gets the preset's; (2.18.6) a function added since: the preset's button
function padPoll(){
  if(PAD.blocked||typeof navigator==='undefined'||!navigator.getGamepads){PAD.pads=[];return PAD.pads;}
  try{PAD.pads=Array.from(navigator.getGamepads()||[]);}
  catch(e){PAD.blocked=true;PAD.pads=[];}
  {const fw=typeof viewPadIn==='function'?viewPadIn():null;if(fw)PAD.pads=fw;}   // (2.20.0) from the extra window in front   // embedded frames may forbid the Gamepad API: check once, then stay quiet
  /* (2.21.0) a controller unplugged is new again when it comes back; the mapping in use whose controller is gone gives way to the
     mapping of one still there */
  {const on={};for(const g of PAD.pads)if(g&&g.connected)on[g.index+'|'+g.id]=1;for(const k in PAD.known)if(!on[k])delete PAD.known[k];
   if(PAD.active!=='default'&&!padProfOn(PAD.active)&&!PAD.learn&&!PAD.learnT&&!PAD.learnB&&!PAD.wiz){const g=PAD.pads.find(p=>p&&p.connected&&p.id&&PAD.prof[p.id]);if(g){padUse(g.id);dlNote(`Controller: ${padShort(g.id)} · its own mapping`);}
     else{const n=PAD.pads.find(p=>p&&p.connected&&p.id&&!padAside(p.id));if(n){PAD.active='default';PAD.prof.default=null;delete PAD.prof.default;padNew(n);}}}}
  for(const g of PAD.pads)if(g&&g.connected){const k=g.index+'|'+g.id;if(!PAD.known[k]){PAD.known[k]=true;padSeen(g);}   // (2.18.3) a new controller
    /* (2.18.4) some systems report a trigger axis as 0 until it is first touched: both resting at -1 for 0.7 s after that, under the
       standard preset on a pad without the standard layout, is the Linux layout */
    if(g.index===0&&g.mapping==='standard'&&g.axes.length>=6&&(DEV.padMap==='gamepad'||DEV.padMap==='gamepad-ff')&&(PAD.active===g.id||PAD.active==='default')){const mv=PAD.mv;for(const a of [2,3,4,5])if(Math.abs(g.axes[a])>0.6)mv[a]=true;   // (2.18.5) which pair the thumb really moves
      const pre=(mv[4]||mv[5])&&!mv[2]&&!mv[3]?'gamepad-ff':(mv[2]||mv[3])&&!mv[4]&&!mv[5]?'gamepad':null;
      if(pre&&pre!==DEV.padMap){DEV.padMap=pre;padPreset(pre);dlNote('Gamepad: the right stick found on axes '+(pre==='gamepad'?'2/3':'4/5')+', mapping corrected');}}
    if(DEV.padMap==='gamepad'&&(PAD.active===g.id||PAD.active==='default')&&g.mapping!=='standard'&&g.axes.length>=6&&g.axes[2]<-0.9&&g.axes[5]<-0.9){const now=performance.now();if(!PAD.rawT)PAD.rawT=now;else if(now-PAD.rawT>700){PAD.rawT=0;padAutoLayout(g);}}else PAD.rawT=0;}
  return PAD.pads;
}
/* (2.18.3) A source of 0..1: a button's value (the standard layout's triggers are analogue buttons), an axis from its rest to
   its full travel (a trigger reported as an axis, resting at -1: it counts once seen at rest, some systems report 0 until it first
   moves), or an axis as a button (dir: the D-pad as a hat). */
function padSrc(m){if(!m)return 0;const p=padDev(m);if(!p)return 0;
  if(m.b!==undefined){const b=p.buttons[m.b];return b?clamp(+b.value||0,0,1):0;}
  if(m.pairB!==undefined&&m.pairAx){const pk=m.d+':'+m.pairB;let a=PAD.pair[pk];   // (2.18.5) the axis that rises with this trigger's button
    if(a===undefined){const b=p.buttons[m.pairB];if(b&&(b.value>0.5||b.pressed)){const up=m.pairAx.filter(i=>p.axes[i]>0.2);if(up.length===1){a=PAD.pair[pk]=up[0];}}}
    if(a!==undefined&&a!==m.a)m=Object.assign({},m,{a});}
  const v=p.axes[m.a];if(v===undefined||v===null)return 0;if(m.dir)return v*m.dir>0.5?1:0;
  const k=m.d+':'+m.a,full=m.full||1;if(v!==0)PAD.seen[k]=true;if(v<-0.9)(PAD.neg||(PAD.neg={}))[k]=true;   // seen: anything but the exact 0 of an axis not yet reported
  const rest=(m.rest||0)>-0.5&&full>0&&PAD.neg&&PAD.neg[k]?-1:(m.rest||0);   // (2.18.5) learned at 0 before its first touch, it rests at -1
  if(rest<-0.5&&!PAD.seen[k])return 0;
  return clamp((v-rest)/(full-rest),0,1);}
/* (2.19.0) What the controller gives, as the aircraft takes it (inputStep) and the mapping screen shows it: the cyclic and the pedal
   axis through the dead zone and the curve, the triggers' difference, the collective's raw value. Whatever is assigned works: the
   pedals by an axis and by the triggers add up. */
function padSample(){const M=PAD.map;let lat=padAxis(M.lat,true)||0,lon=padAxis(M.lon,true)||0,ped=padAxis(M.ped,true)||0;const pedT=(M.pedR||M.pedL)?padTrig(M.pedR)-padTrig(M.pedL):0;
  if(ped&&M.ped&&M.col&&M.ped.d===M.col.d&&Math.abs(M.ped.a-M.col.a)===1){const a=Math.abs(ped),dz=0.12;ped=a<dz?0:Math.sign(ped)*(a-dz)/(1-dz);}   // on the collective's stick: a wider dead band, the thumb pushing up drifts sideways
  /* (2.17.0) the stick curve (setup): 'mild' (the default) expo 1.25, 'strong' 1.5, on the cyclic and the pedals; a thumb stick
     has a few millimetres of travel, and around its centre the small corrections are most of the flying */
  const pc=cfg.padCurve==='strong'?1.5:cfg.padCurve==='linear'?1:1.25,pex=v=>Math.sign(v)*Math.pow(Math.abs(v),pc);
  /* (2.20.0) the thumb stick's cyclic: a cubic blend, (1-e)·x + e·x³ with e 0.6 ('mild') or 0.8 ('strong'). The power 1.25 left
     half the travel 42 % of the command, and a thumb rarely moves less: 30 % of the travel is now 14 %, half 27 %, the stop the full
     command. A joystick (long travel) keeps the power curve. */
  const e=cfg.padCurve==='strong'?0.86:cfg.padCurve==='linear'?0:0.72,cx=padKind()==='stick'?pex:v=>(1-e)*v+e*v*v*v;
  /* (2.32.0) e 0.72 and 0.86 (0.6 and 0.8 until 2.31): the centre gentler by a third, where the hover's corrections are (a third
     of the travel 8 % instead of 11 %, half 20 % instead of 25 %), the stop as before */
  /* (2.21.1) A thumb pushing the stick forward drifts sideways on its arc: a cross dead zone that grows with the other axis (a
     quarter of its deflection, the 'bowtie'), so straight forward or back does not also roll; a diagonal stays a diagonal */
  /* (2.22.1) only beyond a fifth of the other axis (a quarter of it at the stop as before): the small corrections of the hover, both
     axes at once, are no longer swallowed, a push across the arc is still straight */
  if(padKind()!=='stick'){const cr=(v,o)=>{const d=0.25*Math.max(0,Math.abs(o)-0.2)/0.8;return Math.abs(v)<=d?0:Math.sign(v)*(Math.abs(v)-d)/(1-d);},x=lat,y=lon;lat=cr(x,y);lon=cr(y,x);}
  /* (2.27.1) the pedals on a thumb stick in Realistic (the push from the datum): a cubic blend as the cyclic's, stronger, e 0.85 ('mild')
     or 0.92 ('strong'). A pedal has ten centimetres for the feet where the thumb has one: with the power 1.25 half the travel was
     0.42 of the pedal, 45 °/s of yaw in the hover a second later; now 0.18 (17 °/s), a fifth 0.04 (4 °/s), the stop the stop. In the
     assisted levels the stick is a yaw rate, shaped there. */
  const ep=cfg.padCurve==='strong'?0.92:cfg.padCurve==='linear'?0:0.85,pc3=padKind()!=='stick'&&typeof yawDirectLaw==='function'&&yawDirectLaw()?(v=>(1-ep)*v+ep*v*v*v):pex;
  return {lat:cx(lat),lon:cx(lon),ped:pc3(ped),pedT,tL:M.pedL?padTrig(M.pedL):0,tR:M.pedR?padTrig(M.pedR):0,cv:padAxis(M.col,!M.col||M.col.mode!=='position'),colT:(M.colU||M.colD)?padTrig(M.colU)-padTrig(M.colD):0};}
// the yaw-rate demand (°/s, rate mode) or the pedal position the pedal inputs make
function padPedOut(ped,pedT,direct){const st=Math.sign(ped)*Math.pow(Math.abs(ped),1.3),tr=Math.sign(pedT)*Math.pow(Math.abs(pedT),1.6);
  /* (2.23.0) the direct yaw law (Realistic): the device's whole deflection and its share (the triggers half the pedal, as below);
     sasApply's pedReach takes the last of the travel to the stop, wherever the datum is */
  if(direct)return Math.abs(pedT)>Math.abs(ped)?{pos:clamp(tr,-1,1),k:0.5}:{pos:clamp(ped,-1,1),k:1};
  return cfg.padPed==='direct'||padKind()==='stick'?{pos:clamp(ped+tr*0.5,-1,1)}:{rate:clamp(st+tr,-1,1)*(cfg.pedRate||25)};}
function padTrig(m){const u=padSrc(m);if(m&&u>0.1&&u<0.9)(PAD.trigAn||(PAD.trigAn={}))[m.d]=true;return u<0.04?0:(u-0.04)/0.96;}   // a small dead band: a trigger at rest is not quite 0
/* (2.26.2) an analog trigger shows itself by passing through the middle of its travel; a digital one (the Switch Pro controller's ZL
   and ZR, a button mapped to the pedals) is only ever 0 or 1 */
function pedTrim(){if(SAS.stkPed!==undefined)TRIM.ped=clamp(SAS.stkPed,-1,1);DEV.pedDig=0;DEV.pedHT=0;DEV.pedSide=0;DEV.pedBT=0;DEV.pedSet=0;DEV.kbd.ped=0;PAD.trimHoldP=true;   // (2.33.1) a pedal that stays (pedSet) goes into the datum too: the only pedal trim now
  if(typeof HUD!=='undefined'){HUD.trimT=performance.now()/1000;HUD.trimPed=true;}}
function padTrigAnalog(m1,m2){const M=PAD.map,a=PAD.trigAn||{};if(m1===undefined){m1=M.pedR;m2=M.pedL;}return !!((m1&&a[m1.d])||(m2&&a[m2.d]));}
function padAxis(m,stick){
  if(!m)return null;const p=padDev(m);if(!p)return null;let v=p.axes[m.a];if(v===undefined||v===null)return null;
  if(m.inv)v=-v;
  if(stick){const dz=cfg.padDead||0;const a=Math.abs(v);v=a<dz?0:Math.sign(v)*(a-dz)/(1-dz);}   // scaled dead zone: no step at its edge
  return clamp(v,-1,1);
}
/* Learning: remember every axis, wait for one to move by half its range in
   the direction the student was asked for, take it. A collective axis that
   rests far from centre is a slider or throttle: position mode. */
function padLearnStart(f){padPoll();PAD.learn={f,base:PAD.pads.map(p=>p&&p.connected?p.axes.slice():null),t:0};}
function padLearnStep(dt){
  const L=PAD.learn;if(!L)return;L.t+=dt;if(L.t>10){PAD.learn=null;return;}
  let best=null;PAD.pads.forEach((p,d)=>{if(!p||!p.connected||!L.base[d])return;p.axes.forEach((v,a)=>{const dv=v-(L.base[d][a]||0);if(!best||Math.abs(dv)>Math.abs(best.dv))best={d,a,dv,base:L.base[d][a]||0};});});
  // (2.18.3) the axis has to go out towards an end: a stick let go back to the centre is not a movement
  if(best&&Math.abs(best.dv)>0.5&&Math.abs(best.base+best.dv)>0.5){const m={d:best.d,a:best.a,inv:best.dv<0,id:padIdAt(best.d)};if(L.f==='col')m.mode=Math.abs(best.base)>0.5?'position':'rate';
    PAD.map[L.f]=m;PAD.learn=null;PAD.colPosSeen=null;padEdited();}
}
function padBtnOn(f){const m=PAD.map.btn&&PAD.map.btn[f];if(!m)return false;if(m.b===undefined)return padSrc(m)>0.5;const p=padDev(m);const b=p&&p.buttons[m.b];return !!b&&b.value>0.5;}
function padBtnAct(f){if(f==='trim')trimKey();else if(f==='pedTrim'){if(yawDirectLaw())pedTrim();}else if(f==='approach')keyAction('Digit4');else if(f==='cockpit3d')keyAction('Digit5');else if(f==='pause')UI.paused=!UI.paused;else if(f==='reset')keyAction('KeyR');else if(f==='apdemo')keyAction('KeyV');else if(f==='hover')keyAction('KeyH');
  else if(f==='view'){const v=['cockpit','chase','tower'];setView(v[(v.indexOf(cfg.view)+1)%v.length]);}}
/* Each frame from the main loop, also while paused (the pause button has to come back) */
function padButtonsStep(dt){
  if(UI.paused||UI.freeze){if(PAD.learn)padLearnStep(dt);if(PAD.learnT)padLearnTStep(dt);}   // (2.18.3) the menu pauses: learning has to go on there
  else if(PAD.learnT)padLearnTStep(dt);
  if(PAD.wiz)padWizStep(dt);
  if(PAD.learnB){padLearnBStep(dt);return;}
  if(PAD.learnT)return;
  if(PAD.learn||!PAD.pads.some(p=>p&&p.connected))return;
  const st=PAD.bst||(PAD.bst={});
  if(PC.open){for(const [f] of PAD_BTN)st[f]=padBtnOn(f);return;}   // (2.19.0) the mapping screen open: the buttons only show
  for(const [f,,kind] of PAD_BTN){const on=padBtnOn(f),was=!!st[f];st[f]=on;
    if(kind==='edge'&&on&&!was)padBtnAct(f);
    if(f==='look'){const L=DEV.look;
      if(on&&!was){if(L.on&&L.pad&&L.padToggled){L.pad=false;L.padToggled=false;lookStop();}else if(!L.on){L.pad=true;L.padToggled=false;PAD.lookT0=performance.now();lookStart();}}
      else if(!on&&was&&L.pad&&!L.padToggled){if(cfg.padLook!=='hold'&&performance.now()-(PAD.lookT0||0)<350)L.padToggled=true;else{L.pad=false;lookStop();}}}}}   // (2.19.0) a short click: on until the next click; held longer: while held
/* (2.18.3) Learning a pedal trigger: the button whose value rises past half, or the axis that moves half its range (its rest kept) */
function padLearnTStart(f){padPoll();PAD.learn=null;PAD.learnB=null;PAD.learnT={f,ax:PAD.pads.map(p=>p&&p.connected?p.axes.slice():null),bt:PAD.pads.map(p=>p&&p.connected?p.buttons.map(b=>+b.value||0):null),t:0};}
function padLearnTStep(dt){const L=PAD.learnT;if(!L)return;L.t+=dt;if(L.t>10){PAD.learnT=null;return;}let got=null;
  PAD.pads.forEach((p,d)=>{if(got||!p||!p.connected||!L.bt[d])return;p.buttons.forEach((b,i)=>{if(!got&&(+b.value||0)>0.5&&(L.bt[d][i]||0)<0.2)got={d,b:i};});
    if(!got)p.axes.forEach((v,a)=>{const b0=L.ax[d][a]||0;if(!got&&Math.abs(v-b0)>0.5&&Math.abs(v)>0.5)got={d,a,rest:b0<-0.5?-1:Math.round(b0*100)/100,full:v>b0?1:-1};});});
  if(got){got.id=padIdAt(got.d);PAD.map[L.f]=got;PAD.map.trig=false;PAD.learnT=null;padEdited();}}
function padLearnBStart(f){padPoll();PAD.learn=null;PAD.learnT=null;PAD.learnB={f,base:PAD.pads.map(p=>p&&p.connected?p.buttons.map(b=>b.value>0.5):null),ax:PAD.pads.map(p=>p&&p.connected?p.axes.slice():null),t:0};}
function padLearnBStep(dt){const L=PAD.learnB;L.t+=dt;if(L.t>10){PAD.learnB=null;return;}
  PAD.pads.forEach((p,d)=>{if(!PAD.learnB||!p||!p.connected||!L.base[d])return;p.buttons.forEach((b,i)=>{if(PAD.learnB&&b.value>0.5&&!L.base[d][i]){if(!PAD.map.btn)PAD.map.btn={};PAD.map.btn[L.f]={d,b:i,id:padIdAt(d)};PAD.learnB=null;PAD.bst=PAD.bst||{};PAD.bst[L.f]=true;padEdited();}});});
  /* (2.37.0) a D-pad some controllers report as two axes (Linux without the standard layout): an axis that jumps past 0.6 is a
     button on its side */
  if(PAD.learnB&&L.ax)PAD.pads.forEach((p,d)=>{if(!PAD.learnB||!p||!p.connected||!L.ax[d])return;p.axes.forEach((v,a)=>{const b0=L.ax[d][a]||0;
    if(PAD.learnB&&Math.abs(v-b0)>0.6&&Math.abs(v)>0.6){if(!PAD.map.btn)PAD.map.btn={};PAD.map.btn[L.f]={d,a,dir:v>0?1:-1,id:padIdAt(d)};PAD.learnB=null;PAD.bst=PAD.bst||{};PAD.bst[L.f]=true;padEdited();}});});}
/* (2.18.3) Setting up step by step: each function learned in turn (the right stick, the collective, the two triggers, trim and
   look); a step not answered within 10 s is skipped and keeps what it had */
function padWizSteps(){return padKind()==='stick'?PAD_WIZ_STICK:PAD_WIZ;}   // (2.27.0) the pedals on the left stick, the collective on the triggers
const PAD_WIZ=[['lat','ax','Move the RIGHT stick to the right'],['lon','ax','Push the RIGHT stick forward'],['ped','ax','Push the LEFT stick to the right (right pedal)'],
  ['colU','tr','Squeeze the RIGHT trigger (collective up)'],['colD','tr','Squeeze the LEFT trigger (collective down)'],['trim','bt','Press the trim button (press the right stick)'],['pedTrim','bt','Press the pedal trim (press the left stick)'],['glanceL','bt','Press the button for a glance to the left (LB)'],['glanceR','bt','Press the button for a glance to the right (RB)'],
  /* (2.37.0) and the rest of the recommended layout (the GameSir's), so a controller nobody measured ends up with all of it */
  ['beepU','bt','Press the D-pad UP (beep trim forward)'],['beepD','bt','Press the D-pad DOWN (beep trim aft)'],['beepL','bt','Press the D-pad LEFT (beep trim left)'],['beepR','bt','Press the D-pad RIGHT (beep trim right)'],
  ['pause','bt','Press Start / Menu (pause)'],['reset','bt','Press Back / View (repeat)'],['apdemo','bt','Press Y / triangle (autopilot demonstration)'],['view','bt','Press B / circle (next view)'],['hover','bt','Press X / square (hover assist)']];
// (2.21.0) a long-travel stick: the pedals on an axis (rudder pedals or the twist grip), the collective on the throttle
const PAD_WIZ_STICK=[['lat','ax','Move the stick to the right'],['lon','ax','Push the stick forward'],['col','ax','Move the collective (the throttle lever) up / forward'],['ped','ax','Push the right pedal (or twist the stick to the right)'],
  ['trim','bt','Press the trim button (the trigger, say)'],['look','bt','Press the look-around button'],['glanceL','bt','Press the button for a glance to the left'],['glanceR','bt','Press the button for a glance to the right']];
function padWizStart(){padPoll();PAD.learn=PAD.learnT=PAD.learnB=null;PAD.wiz={i:0,steps:padWizSteps(),pending:true,qT:0,rest:PAD.pads.map(p=>p&&p.connected?p.axes.slice():null)};}
// (2.37.0) a control the controller has not, or one to leave as it is: on to the next step (Space on the mapping screen)
function padWizSkip(){const W=PAD.wiz;if(!W)return;W.pending=false;PAD.learn=PAD.learnT=PAD.learnB=null;}
/* the control just learned let go for 0.3 s before the next step listens (2.18.5: only that one: Firefox reports a trigger axis as 0
   until it is first touched and at -1 after, so 'everything back where it was' never came) */
function padQuiet(){const W=PAD.wiz,L=W.last;if(!L)return PAD.pads.every(p=>!p||!p.connected||p.buttons.every(b=>(+b.value||0)<0.2));const p=PAD.pads[L.d];if(!p||!p.connected)return true;
  if(L.b!==undefined){const b=p.buttons[L.b];return !b||((+b.value||0)<0.2&&!b.pressed);}
  const v=p.axes[L.a],r=(W.rest[L.d]||[])[L.a]||0;return Math.abs(v-r)<0.3||(L.trig&&v<=-0.95);}
function padWizStep(dt){const W=PAD.wiz;if(!W)return;
  if(W.pending){W.qT=padQuiet()?W.qT+dt:0;if(W.qT>=0.3){W.pending=false;const [f,kind]=W.steps[W.i];if(kind==='ax')padLearnStart(f);else if(kind==='tr')padLearnTStart(f);else padLearnBStart(f);}return;}
  if(!PAD.learn&&!PAD.learnT&&!PAD.learnB){const [f0,k0]=W.steps[W.i],m0=k0==='bt'?(PAD.map.btn||{})[f0]:PAD.map[f0];W.last=m0?Object.assign({trig:k0==='tr'},m0):null;W.i++;if(W.i>=W.steps.length){PAD.wiz=null;dlNote('Controller set up: try it in the air, Menu › Controls shows what each control gives');return;}W.pending=true;W.qT=0;}}
/* (2.21.0) A controller seen for the first time on this page: its own mapping if it has one (unless the one flying is plugged in
   too); the single mapping from before 2.21 goes to the first controller seen; a controller that only adds to the one flying (a
   throttle, pedals) changes nothing, its controls can be assigned; any other gets a mapping from the template that fits it. */
function padSeen(g){const P=PAD.prof,cur=P[PAD.active];if(!g.id){padAutoLayout(g);return;}   // nameless: the mapping in use
  if(P[g.id]){if(PAD.active!==g.id&&!(PAD.active!=='default'&&padProfOn(PAD.active))){padUse(g.id);dlNote(`Controller: ${padShort(g.id)} · its own mapping`);}else if(PAD.active===g.id)padAutoLayout(g);return;}
  if(padAside(g.id)){dlNote(`Controller connected: ${padShort(g.id)} · its controls can be assigned in the controller mapping`);return;}   // pedals, a throttle: beside a stick, never its own
  if(PAD.active==='default'&&cur&&!cur.edited&&padUnknown(g)){delete P.default;padNew(g);return;}   // (2.37.0) the first controller seen, unknown: set up, not the gamepad template
  if(PAD.active==='default'&&cur){delete P.default;P[g.id]=cur;cur.name=g.id;PAD.active=g.id;if(!cur.edited)padBind(cur);padSave();padAutoLayout(g);return;}
  if(cur&&padProfOn(PAD.active)){dlNote(`Controller connected: ${padShort(g.id)} · its controls can be assigned in the controller mapping`);return;}
  padNew(g);}
// a mapping of its own for a controller, from the template its layout and name suggest
/* (2.37.0) A controller no template knows (no standard layout, not the GameSir, not a joystick by its name) gets nothing assigned,
   rather than the gamepad template's numbers, which on it would be other controls (a reset on some button); the mapping screen
   opens and the setup asks for the recommended layout one control after the other (95_ui.js pcAutoSetup) */
function padUnknown(g){return !!g&&g.mapping!=='standard'&&!padGameSir(g)&&padGuess(g)==='gamepad';}
function padNew(g){const unk=padUnknown(g),tpl=unk?'empty':padGuess(g);PAD.prof[g.id]={name:g.id,kind:padTplKind(tpl),tpl,edited:false,map:JSON.parse(JSON.stringify(PAD_PRESETS[tpl]))};padUse(g.id);padBind(PAD.prof[g.id]);padSave();
  if(!unk){padAutoLayout(g);return;}
  dlNote(`New controller: ${padShort(g.id)} · set it up in the recommended layout (the mapping screen asks for each control)`);if(typeof pcAutoSetup==='function')pcAutoSetup(g.id);}
/* a controller that goes beside a stick: pedals or a throttle by its name, or one whose controls another controller's mapping
   uses */
function padUses(pr,id){const M=pr&&pr.map;if(!M)return false;for(const k in M){if(k==='btn'){for(const b in M.btn)if(M.btn[b]&&M.btn[b].id===id)return true;}else if(M[k]&&M[k].id===id)return true;}return false;}
function padAside(id){return /pedal|rudder|throttle|crosswind|quadrant|\btpr\b|tfrp|twcs/i.test(String(id))||Object.keys(PAD.prof).some(k=>k!==id&&padUses(PAD.prof[k],id));}
// the template a controller's layout and name suggest
function padGameSir(g){return /gamesir|vendor: ?3537|^3537-/i.test(String(g&&g.id||''));}   // (2.36.0) by its name or its maker's number (Chrome: Vendor: 3537, Firefox: 3537-…)
function padGuess(g){const n=String(g.id||'').toLowerCase();
  if(g.mapping==='standard')return g.axes.length>=6?'gamepad-ff':'gamepad';
  if(padGameSir(g))return g.axes.length>=6?'gamepad-raw':'gamepad';   // (2.37.0) the GameSir without the standard layout: Linux's form, recognised by name (its triggers read 0 until first touched)
  if(/joystick|flight|stick|hotas|throttle|t\.?16000|t\.?flight|x5[256]|extreme 3d|warthog|saitek|vkb|virpil|winwing|thrustmaster|ch products|sidewinder|cyborg/.test(n))return 'joystick';
  if(g.axes.length>=6&&g.axes[2]<-0.5&&g.axes[5]<-0.5)return 'gamepad-raw';
  return 'gamepad';}
/* (2.18.3) A controller seen for the first time: under the gamepad presets the one that fits its layout, and a word on the
   sidebar's line what it does or that it wants setting up */
function padAutoLayout(g){if(!g||(DEV.padMap!=='gamepad'&&DEV.padMap!=='gamepad-raw'&&DEV.padMap!=='gamepad-ff')){if(g)dlNote(`Controller: ${padShort(g.id)} · `+(DEV.padMap==='custom'?'its own mapping':DEV.padMap==='joystick'?'joystick template: check it in Menu › Controls › Controller mapping':'nothing assigned yet: Menu › Controls › Controller mapping'));return;}
  let pre=null;if(g.mapping==='standard')pre=g.axes.length>=6?'gamepad-ff':'gamepad';else if(g.axes.length>=6&&g.axes[2]<-0.5&&g.axes[5]<-0.5)pre='gamepad-raw';   // (2.18.5) a 'standard' with more than 4 axes: Firefox passing the driver's on
  if(pre){if(DEV.padMap!==pre){DEV.padMap=pre;padPreset(pre);}dlNote((padGameSir(g)?'GameSir recognised, the recommended layout':'Gamepad, the GameSir layout')+': right stick cyclic · left stick across the pedals · triggers the collective in steps (right up, left down; pressed home: coarse) · R3 trims the cyclic · L3 trims the pedals · LB / RB glance');}
  else dlNote('Controller without the standard layout: Menu › Controls › Controller mapping › “Set up step by step”');}
/* (2.13.3) The stick wants the mouse's own movement: with the system's pointer acceleration a quick move out and a
   slow one back do not meet, and the stick creeps. Chrome passes the raw movement where it can (unadjustedMovement:
   Windows, macOS, ChromeOS; web.dev "Disable mouse acceleration"); elsewhere, or if it refuses, the plain lock, and
   the hint on the first capture says where to switch the acceleration off. */
function mouseArm(stage){if(DEV.mouse.armed||!stage.requestPointerLock)return;
  const plain=()=>{try{const r=stage.requestPointerLock();if(r&&r.catch)r.catch(()=>{});}catch(e){}};
  const plat=(typeof navigator!=='undefined'&&navigator.userAgentData&&navigator.userAgentData.platform)||'';
  if(!/Windows|macOS|Chrome OS/.test(plat)){DEV.mouse.raw=false;plain();return;}
  try{const r=stage.requestPointerLock({unadjustedMovement:true});if(r&&r.then)r.then(()=>{DEV.mouse.raw=true;},()=>{DEV.mouse.raw=false;plain();});else DEV.mouse.raw=false;}catch(e){DEV.mouse.raw=false;plain();}}
/* (2.16.5) The fitting of the stick to the mouse pad (2.14: on the first capture a sweep across the pad set
   the travel to 45 % of it) is gone. A slow or short sweep, or one with the pointer acceleration on, gave a
   travel of 600 to 900 px instead of 1600: twice the stick per millimetre, the 3 % dead centre of the rate
   command half as wide, and the stick nervous around the centre. The travel is the setup's slider again. */
function mouseDisarm(){DEV.mouse.armed=false;DEV.mouse.l=DEV.mouse.r=false;if(DEV.look.stage)DEV.look.stage.classList.remove('armed');}
function inputInit(stage){
  if(typeof window==='undefined')return;
  DEV.look.stage=stage;
  window.addEventListener('keydown',e=>{if(e.target.tagName==='INPUT'||e.target.tagName==='SELECT')return;if(e.code==='KeyC'&&!e.repeat)lookStart();if(e.code==='KeyM'&&!e.repeat)aimStart();DEV.keys[e.code]=true;if(!e.repeat)keyAction(e.code);if(e.key==='?'&&e.code!=='Slash'&&!e.repeat)UI.showKeys=!UI.showKeys;if(['Space','ArrowUp','ArrowDown','ArrowLeft','ArrowRight','F1','Slash'].includes(e.code))e.preventDefault();});
  window.addEventListener('keyup',e=>{DEV.keys[e.code]=false;if(e.code==='KeyC')lookStop();if(e.code==='KeyM')aimStop();});
  stage.addEventListener('mousemove',e=>{
    const dx=e.movementX||0,dy=e.movementY||0;
    if(AIM.on){const r=(R3.canvas||stage).getBoundingClientRect();aimMove(dx,dy,e.clientX-r.left,e.clientY-r.top);return;}   // click to fly: the cursor moves, the stick stays
    if(DEV.look.on){DEV.look.yawT=sat(DEV.look.yawT+dx*0.0022,2.6);DEV.look.pitchT=clamp(DEV.look.pitchT-dy*0.0022,-1.0,1.2);return;}   // stick frozen while looking; the camera follows smoothly
    if(DEV.mouse.armed){const t=Math.max(200,cfg.mouseTravel),M=DEV.mouse;if(cfg.handFeel){if(M.tx===undefined||M.vx!==M.lx){M.tx=M.vx;}if(M.ty===undefined||M.vy!==M.ly){M.ty=M.vy;}M.tx=sat(M.tx+dx/t,1);M.ty=sat(M.ty+dy/t,1);}else{M.vx=sat(M.vx+dx/t,1);M.vy=sat(M.vy+dy/t,1);}if(Math.abs(dx)+Math.abs(dy)>=3)DEV.cycDev='mouse';}   // virtual stick, ±1 = full deflection
    const r=stage.getBoundingClientRect();DEV.mouse.x=(e.clientX-r.left)/r.width*2-1;DEV.mouse.y=(e.clientY-r.top)/r.height*2-1;});
  document.addEventListener('pointerlockchange',()=>{const locked=document.pointerLockElement===stage;DEV.look.locked=locked;
    if(locked&&!DEV.look.ownLock){DEV.mouse.armed=true;DEV.mouse.vx=0;DEV.mouse.vy=0;DEV.cycDev='mouse';stage.classList.add('armed');if(DEV.mouse.firstArm===undefined)DEV.mouse.firstArm=performance.now()/1000;}   // captured: the stick starts at neutral; the first time, the hint on the pointer acceleration
    if(!locked){if(DEV.look.on)DEV.look.on=false;DEV.look.ownLock=false;mouseDisarm();}});
  stage.addEventListener('mouseenter',()=>{DEV.mouse.on=true;});
  stage.addEventListener('mouseleave',()=>{DEV.mouse.on=false;});
  stage.addEventListener('contextmenu',e=>e.preventDefault());
  stage.addEventListener('mousedown',e=>{
    if(!(e.target===stage||e.target.id==='ovl'||e.target.id==='world'))return;   // clicks on the welcome card or the setup panel are not the hand
    if(AIM.on){aimClick(e.button);e.preventDefault();return;}   // click to fly: left sets the target, right clears it (not a pedal, not a capture)
    /* (2.16.8) The buttons: 'look' (the default) = the right button held looks around, as C does, and a left click
       trims, as T does (the trim release on a cyclic: the attitude flown becomes the centre, the stick goes back
       to it); 'pedals' = left and right are the pedals (until 2.16.7 the only choice). The middle button looks in both. */
    const pedals=cfg.mouseButtons==='pedals';
    if(e.button===2&&!pedals&&cfg.mouse){e.preventDefault();DEV.look.btn=true;lookStart();return;}
    if(e.button===0&&!DEV.mouse.armed&&!DEV.look.on&&cfg.mouse){mouseArm(stage);return;}   // capture the pointer; the stick starts neutral
    if(!DEV.mouse.armed)return;
    if(e.button===0&&!pedals){if(!DEV.look.on)trimKey();return;}
    if(pedals){if(e.button===0)DEV.mouse.l=true;if(e.button===2)DEV.mouse.r=true;}
    if(e.button===1){e.preventDefault();lookStart();}});
  window.addEventListener('mouseup',e=>{if(e.button===0)DEV.mouse.l=false;if(e.button===2){DEV.mouse.r=false;if(DEV.look.btn){DEV.look.btn=false;lookStop();}}if(e.button===1)lookStop();});
  stage.addEventListener('mousedown',e=>{DEV.mouse.down=true;soundStart&&soundStart();});
  window.addEventListener('mouseup',()=>{DEV.mouse.down=false;});
  stage.addEventListener('wheel',e=>{if(e.target&&e.target.closest&&e.target.closest('#apMenu,#menu'))return;   // a panel scrolls, the lever stays
    if(AIM.on){aimWheel(e.deltaY*(e.deltaMode===1?33:e.deltaMode===2?400:1));e.preventDefault();return;}   // click to fly: the wheel sets the target's height
    /* (2.12.7) The wheel as the collective: one notch 0.4 % of the lever (0.06° of blade pitch, ~55 fpm of steady
       climb in the hover), the same in every browser (the delta comes in pixels, lines or pages: normalised to
       notches of 100 px). Until 2.12.6 a notch was 4 % in Chrome on Windows (~500 fpm, a 0.1 g jolt), 2 % in
       Chrome on Linux and 0.1 % in Firefox. Spun fast the steps grow, up to four-fold (more than about two
       notches within a quarter second), so a large lever movement does not take fifty notches. */
    const px=e.deltaY*(e.deltaMode===1?33:e.deltaMode===2?400:1),n=clamp(px/100,-3,3),now=performance.now(),W=DEV.wh||(DEV.wh={t:now,r:0});
    W.r=W.r*Math.exp(-Math.max(0,now-W.t)/250)+Math.abs(n);W.t=now;
    DEV.kbd.col=clamp(DEV.kbd.col-n*COL_STEP*clamp(1+(W.r-2)/2,1,4),0,1);DEV.colPend=0;DEV.wheel=true;e.preventDefault();},{passive:false});   // (2.47.0) a notch is one step of the lever, 0.5 % (was 0.4 %)
  window.addEventListener('gamepadconnected',e=>{DEV.pad=e.gamepad.index;PAD.connectedT=performance.now();padPoll();});   // (2.18.3) padPoll sees it new and says what it does
  padLoad();
}
/* (2.16) The engines by hand: Shift+1 and Shift+2 move an engine's main switch one step (OFF - IDLE - FLIGHT,
   then back down), Shift+B the rotor brake, Shift+E the whole sequence (brake off, engine 1 to IDLE, engine 2
   once the first is at idle, both to FLIGHT; running: both to IDLE, again: OFF). */
const ENG_SEQ={on:false};
function engNote(t,col){if(typeof afcsNote==='function')afcsNote(t,col||'#6fd3e0');}
const ENG_WHY={brake:'rotor brake on: Shift+B releases it',failed:'the engine has failed',off:'start it first: IDLE',engines:'engines off first',nr:'only below 50 % NR'};
function engKey(i){const en=S.eng.e[i];if(!en)return;ENG_SEQ.on=false;const sw=en.on?(en.sw==='idle'?'idle':'flight'):'off';
  const to=sw==='off'?'idle':sw==='flight'?'idle':en.dir<0?'off':'flight';const why=engSwitch(S.eng,i,to);
  if(why){engNote(`ENG ${i+1}: ${ENG_WHY[why]||why}`,'#ffb300');return;}en.dir=to==='flight'?-1:to==='off'?1:en.dir;engNote(`ENG ${i+1} ${to.toUpperCase()}`+(sw==='off'?' – starting':''));}
function engAuto(){const E=S.eng.e,run=E.some(x=>x.on&&!x.fail);
  if(!run){ENG_SEQ.on=true;ENG_SEQ.stage=0;if(S.eng.brake){engBrake(S.eng,false);engNote('Rotor brake off');}return;}
  ENG_SEQ.on=false;const fl=E.some(x=>x.on&&x.sw!=='idle');E.forEach((x,i)=>{engSwitch(S.eng,i,fl?'idle':'off');x.dir=fl?x.dir:1;});engNote(fl?'Both engines IDLE':'Both engines OFF');}
function engSeqStep(){if(!ENG_SEQ.on||!S)return;const E=S.eng.e,ready=x=>x.on&&x.startT<=0;
  {const k=ENG_SEQ.stage-1,x=E[k];if(x&&ENG_SEQ.stage<3&&(x.fail||!x.on)){ENG_SEQ.on=false;engNote(`Start sequence stopped: ENG ${k+1} ${x.fail?'failed':'off'}`,'#ffb300');return;}}   // (2.17.1)
  if(ENG_SEQ.stage===0){if(engSwitch(S.eng,0,'idle')===''){engNote('ENG 1 IDLE – starting');ENG_SEQ.stage=1;}else ENG_SEQ.on=false;}
  else if(ENG_SEQ.stage===1&&ready(E[0])){engSwitch(S.eng,1,'idle');engNote('ENG 2 IDLE – starting');ENG_SEQ.stage=2;}
  else if(ENG_SEQ.stage===2&&ready(E[1])){E.forEach((x,i)=>{engSwitch(S.eng,i,'flight');x.dir=-1;});engNote('Both engines FLIGHT – rotor running up');ENG_SEQ.on=false;}}
function keyAction(code){
  if(replayKey(code))return;
  const shift=DEV.keys.ShiftLeft||DEV.keys.ShiftRight;
  if(shift&&(code==='Digit1'||code==='Digit2')){engKey(code==='Digit1'?0:1);return;}
  if(shift&&code==='KeyB'){const on=!S.eng.brake,why=engBrake(S.eng,on,S.NR);engNote(why?`Rotor brake: ${ENG_WHY[why]}`:on?'Rotor brake ON':'Rotor brake off',why?'#ffb300':undefined);return;}
  const map={KeyL:()=>replayStart(),KeyV:()=>apDemoToggle(),KeyU:()=>afcsToggle('alt'),KeyI:()=>afcsToggle(S.ias>40*KT?'ias':'hov'),KeyO:()=>afcsToggle('hdg'),KeyJ:()=>apMenuToggle(),Escape:()=>{if(UI.apMenu)apMenuShow(false);else menuToggle();},KeyK:()=>coachCycle(),Slash:()=>{UI.showKeys=!UI.showKeys;},F1:()=>{UI.showKeys=!UI.showKeys;},KeyR:()=>{const k=cfg.resetKind||'pad';if(k.startsWith('ex:'))startExercise(k.slice(3));else uiReset(k);},Digit1:()=>setView('cockpit'),Digit2:()=>{if(cfg.view==='chase'){chaseBehind();dlNote('Chase camera back behind the aircraft');}else setView('chase');},Digit3:()=>setView('tower'),Digit5:()=>{cfg.panel3d=!cfg.panel3d;if(cfg.view!=='cockpit')setView('cockpit');dlNote(cfg.panel3d?'3D cockpit · C or the right button to look around · 5 back to the flat panel':'Flat panel · 5 for the 3D cockpit');if(typeof uiSync==='function')uiSync();},Digit4:()=>{cfg.apr=cfg.apr==='on'?'off':'on';APR.ack=true;APR.fpsCmp={t:performance.now(),f0:UI.fps||0,on:cfg.apr==='on'};uiSync();dlNote('Approach view '+(cfg.apr==='on'?(cfg.aprChin?'on: the gaze lowers, the chin windows come into view (4: back)':'on: the gaze lowers 15° (4: back)'):'off'));},
    KeyZ:()=>{if(DEV.keys.ShiftLeft||DEV.keys.ShiftRight){if(HT.on)htStop();else htStart();dlNote(HT.on?'Head tracking off':'Head tracking: starting the webcam…');}else if(HT.on){htCentre();dlNote('Head tracking: centred');}},   // (2.13) Shift+Z head tracking on/off, Z centres it
    KeyT:()=>trimKey(),
    KeyY:()=>trimClear(),
    KeyH:()=>{cfg.hoverAssist=!cfg.hoverAssist;uiSync();},
    KeyG:()=>{engineFailure('one');},
    KeyE:()=>{if(!(DEV.keys.ShiftLeft||DEV.keys.ShiftRight))return;engAuto();},   // (2.13) Shift+E: E alone is the glance right; (2.16) the whole sequence
    KeyX:()=>{downloadCSV();},
    KeyP:()=>{cfg.predict=!cfg.predict;uiSync();},
    Space:()=>{UI.paused=!UI.paused;},
    KeyF:()=>{cfg.fpm=!cfg.fpm;uiSync();},
    KeyN:()=>tutorNext(),Enter:()=>tutorNext(),KeyB:()=>tutorBack(),KeyQ:()=>{if(DEV.keys.ShiftLeft||DEV.keys.ShiftRight)tutorStop();}};   // (2.13) Shift+Q: Q alone is the glance left
  if(map[code])map[code]();
}
/* (2.47.0) the collective's steps (see inputStep): a step and a coarse step of the lever (0..1), the hold's delay (s), the fine and
   the coarse rate held (1/s), the speed a step is made at, an analog trigger 'pressed home' */
const COL_STEP=0.005,COL_STEP_COARSE=0.02,COL_DELAY=0.30,COL_FINE=0.025,COL_COARSE=0.10,COL_STEP_V=0.10,COL_HOME=0.80;
/* Reads all devices and fills IN.raw; the models turn keys into limbs. */
function inputStep(dt){
  if(REPLAY.on)return;
  const k=DEV.keys, raw=IN.raw;
  const [phi,th,psi]=S.eul;
  // ---- gamepad(s), through the learned or preset mapping
  padPoll();padLearnStep(dt);
  let gLon=0,gLat=0,gPed=0,gPedT=0,gBoth=0,gColRate=0,gColPos=null,padActive=false,padColKey=0,padColCoarse=false;
  if(PAD.pads.some(p=>p&&p.connected)&&!PAD.learn){
    const M=PAD.map,G=padSample();gLat=G.lat;gLon=G.lon;gPed=G.ped;gPedT=G.pedT;gBoth=Math.min(G.tL,G.tR);
    /* (2.19.0) looking around with the controller as with the right mouse button: the cyclic stick pans the head (its deflection the
       speed, up to 160°/s across and 90°/s up and down), the head stays where it was panned to until the look ends; the stick input is
       centred meanwhile (a spring stick let go: the attitude is held) */
    let cv=G.cv;
    /* (2.19.3) with a look stick mapped (lookX / lookY, the left one by default) that stick pans the head and the cyclic flies on;
       what else sits on it (the collective) holds meanwhile; without one the cyclic stick pans as before */
    if(DEV.look.on&&DEV.look.pad){const q=v=>Math.sign(v)*v*v,lx=padAxis(M.lookX,true),ly=padAxis(M.lookY,true),own=lx!==null||ly!==null;
      DEV.look.yawT=clamp((DEV.look.yawT||0)+q(own?lx||0:gLat)*2.8*dt,-2.6,2.6);DEV.look.pitchT=clamp((DEV.look.pitchT||0)+q(own?ly||0:gLon)*1.6*dt,-1,1.2);
      if(!own){gLat=0;gLon=0;}
      else{const on=m=>m&&[M.lookX,M.lookY].some(l=>l&&l.d===m.d&&l.a===m.a);if(on(M.col)&&M.col.mode!=='position')cv=0;if(on(M.ped))gPed=0;if(on(M.lat)||on(M.lon)){gLat=0;gLon=0;}}}
    /* (2.20.0) a hand on a cyclic has mass, a thumb flicks the stick across in 20 ms: the gamepad's cyclic follows through a lag of
       0.1 s (not a joystick's), so a flick of the thumb is not a full-stick step into the attitude loop */
    if(PAD.trimHold){if(Math.hypot(G.lat,G.lon)<0.05){PAD.trimHold=false;PAD.trimHeld=false;}else{gLat=0;gLon=0;PAD.trimHeld=true;}}   // (2.22.1) the trim: see trimKey
    /* (2.22.1) without the attitude hold (realistic: the stick is the cyclic) the lag is 0.05 s: there the thumb moves half the
       cyclic, not a whole attitude command, and every 0.1 s more between the hand and the rotor is felt in the hover */
    if(padKind()!=='stick'){const F=PAD.cf||(PAD.cf={lat:0,lon:0}),tau=typeof SAS!=='undefined'&&(SAS.mode==='damp'||SAS.mode==='raw')?0.05:0.1,a=1-Math.exp(-dt/tau);F.lat+=(gLat-F.lat)*a;F.lon+=(gLon-F.lon)*a;
      if(Math.abs(F.lat)<0.004&&!gLat)F.lat=0;if(Math.abs(F.lon)<0.004&&!gLon)F.lon=0;gLat=F.lat;gLon=F.lon;
      if(cfg.handFeel){gLat=handStep(F,'hl',gLat,dt,HAND.pad[0],HAND.pad[1]);gLon=handStep(F,'ho',gLon,dt,HAND.pad[0],HAND.pad[1]);}}   // (2.32.0) the hand (handStep); the trim empties it with the lag
    if(cv!==null){if(M.col&&M.col.mode==='position'){const pos=clamp((cv+1)/2,0,1);if(PAD.colPosSeen===null)PAD.colPosSeen=pos;if(Math.abs(pos-PAD.colPosSeen)>0.02)PAD.colPosSeen=-1;if(PAD.colPosSeen===-1)gColPos=pos;}   // a slider takes over once it has been moved
      else{const k=cfg.padColSpd==='slow'?0.2:cfg.padColSpd==='fast'?0.6:0.36;gColRate=Math.sign(cv)*cv*cv*k;}}   // (2.18.3) a thumb stick has a few millimetres: squared and a third of the keys' rate, full stick 10 %/s, half 2.5 %/s (about 300 fpm a second)
    if(M.trig){const p=padDev(M.lat)||PAD.pads[0];const bt=p&&p.buttons;if(bt){const up=bt[7]?bt[7].value:0,dn=bt[6]?bt[6].value:0;if(up>0.05)gColRate+=up;if(dn>0.05)gColRate-=dn;}}
    /* (2.27.0) the collective on two triggers or buttons (colU up, colD down). (2.47.0) They are the W / S keys' steps (see the
       collective below): a digital one as a key; an analog one from 15 % of its travel (off below 8 %), and pressed home (past 80 %,
       back under 70 %) its hold runs at the coarse rate. Until 2.46 an analog trigger was a rate by the square of the squeeze. */
    if(G.colT){const a=Math.abs(G.colT);if(padTrigAnalog(M.colU,M.colD)){PAD.colTOn=a>(PAD.colTOn?0.08:0.15);PAD.colTHome=a>(PAD.colTHome?0.70:COL_HOME);if(PAD.colTOn){padColKey=Math.sign(G.colT);padColCoarse=PAD.colTHome;}}
      else if(a>0.3)padColKey=Math.sign(G.colT);}
    else{PAD.colTOn=false;PAD.colTHome=false;}
    padActive=Math.abs(gLon)+Math.abs(gLat)+Math.abs(gPed)+Math.abs(gPedT)+Math.abs(gColRate)+Math.abs(padColKey)>0.02||gColPos!==null;
    if(padActive)DEV.lastPad=S.t;
  }
  /* The pilot takes a control the autopilot's modes drive (70_pilot.js AFCS): a key, the wheel, the
     gamepad, or the mouse stick moved (more than ~25 px within a moment) releases the modes on it,
     bumplessly, before the stability augmentation reads the devices below. */
  if(afcsAny()&&!UI.apDemo&&!TUTOR.on){const H_=AFCS.held,ov=AFCS_UI.ovAcc;
    ov.lon=Math.max(0,ov.lon-dt*0.08)+(H_.lon?Math.abs(DEV.mouse.vy):0);ov.lat=Math.max(0,ov.lat-dt*0.08)+(H_.lat?Math.abs(DEV.mouse.vx):0);
    if(H_.col&&((k.KeyW||k.KeyS)||padColKey||DEV.wheel||Math.abs(gColRate)>0.15||(gColPos!==null&&padActive)))afcsPilotTakes('col');
    if(H_.ped&&((k.KeyA||k.KeyD)||(cfg.mouseButtons==='pedals'&&DEV.mouse.armed&&(DEV.mouse.l||DEV.mouse.r))||Math.abs(gPed)+Math.abs(gPedT)>0.15))afcsPilotTakes('ped');
    if(H_.lon&&(k.ArrowUp||k.ArrowDown||Math.abs(gLon)>0.15||ov.lon>0.016))afcsPilotTakes('lon');
    if(H_.lat&&(k.ArrowLeft||k.ArrowRight||Math.abs(gLat)>0.15||ov.lat>0.016))afcsPilotTakes('lat');}
  DEV.wheel=false;
  // ---- collective
  /* (2.47.0) THE LEVER IN STEPS. A real collective is a position: the hand sets it, it stays, and the aircraft follows it with its
     lag. Keys and triggers can only say 'more' or 'less', and until 2.46 how much depended on how long: 9 % of the rate for 0.6 s,
     then a ramp to the full rate by 2 s (0.5 s of W 1.3 %, 1 s 3.2 %, 1.5 s 10 %, 2 s 18 %; S 1.4 times that). Half a second more
     on the key trebled the lever's travel, and at the release the vertical speed showed an eighth of what the lever had been given:
     nothing for a long time, then it shot off (asked 2.46.1). Now the lever moves in steps that can be counted:
     - a press is one step of 0.5 % (about 70 fpm in the end, in the hover), whatever its length up to 0.3 s;
     - held longer it runs on at 2.5 %/s, five steps a second, without getting faster; let go, it finishes the step it is in, so
       every press and every hold moves it a whole number of steps;
     - the same up and down (lowering was 1.4 times faster);
     - coarse, for the large movements (lifting off, a go-around, a quick stop): Shift with W / S, or an analog trigger pressed home:
       steps of 2 %, held 10 %/s. On the ground, with weight on the skids, a hold runs coarse by itself (flat pitch to light on
       the skids and back), and fine again once the skids carry less than 15 % of the weight.
     Unchanged: raising slows and stops at the first limit (metered), engines out or the rotor drooping the lever is thrown down,
     a thumb stick on the collective is a rate by its deflection, a joystick's lever is the lever's position. */
  const shiftK=!!(k.ShiftLeft||k.ShiftRight),kc=(k.KeyW?1:0)-(k.KeyS?1:0);
  let colKey=clamp(kc+padColKey,-1,1);const coarseAsk=kc!==0?shiftK:padColCoarse,keyed=colKey!==0&&!(Math.abs(gColRate)>0),sgPrev=DEV.colSign||0;
  if(Math.abs(gColRate)>0)colKey=gColRate;
  DEV.colHold=keyed&&Math.sign(colKey)===DEV.colSign?(DEV.colHold||0)+dt:0;DEV.colSign=keyed?Math.sign(colKey):0;   // (2.12.7) how long W or S has been held
  {const L=S.gear&&S.gear.loads,w=S.onGround&&L?clamp((L[0]+L[1]+L[2]+L[3])/(S.m*9.81),0,1.5):S.onGround?1:0;DEV.wos=DEV.wos===undefined?w:DEV.wos+(w-DEV.wos)*(1-Math.exp(-dt/0.2));}   // the share of the weight on the skids, over 0.2 s
  if(gColPos!==null&&padActive){DEV.kbd.col=gColPos;DEV.colPend=0;DEV.colRun=0;}
  else{
    const metered=cfg.kbdCol==='metered',throwDown=colKey<0&&metered&&(S.eng.mode==='off'||S.NR<96);
    /* The metered lever: the pilot watches the FLI and the rotor. Raising slows down near the limit and stops when the rotor
       droops; lowering is never metered (that is the escape from every rotor emergency). */
    let m=1;if(metered&&colKey>0){const fli=Math.max(S.eng.fli,S.eng.fliDem||0),lim=S.eng.mode==='oei'?12:11;   // the demand leads the gauge: metering on the gauge alone overshot into the limit and drooped NR to 96 %; the top of the scale: take-off, or the OEI 30-s rating
      m=clamp((lim-0.15-fli)/1.5,0,1);if(S.NR<H.nr.minPowerOn+0.5&&S.eng.mode!=='off')m=0;}   // stops just short of the limit: the governor needs some margin to hold NR
    if(throwDown){DEV.kbd.col=clamp(DEV.kbd.col+colKey*1.4*dt,0,1);DEV.colPend=0;DEV.colRun=0;}   // with the engines out or the rotor drooping the hand throws the lever down, as trained
    else if(Math.abs(gColRate)>0){DEV.kbd.col=clamp(DEV.kbd.col+gColRate*0.28*m*dt,0,1);DEV.colPend=0;DEV.colRun=0;}   // a thumb stick: full deflection 10 %/s at 'normal', (2.47.0) the same down as up
    else{
      if(keyed){const sg=Math.sign(colKey),coarse=coarseAsk||DEV.wos>0.15,f=padColKey&&!kc?(cfg.padColSpd==='slow'?0.6:cfg.padColSpd==='fast'?1.6:1):1;
        if(DEV.colHold===0){DEV.colRun=0;DEV.colPend=m>0.02?sg*(kc!==0&&shiftK?COL_STEP_COARSE:COL_STEP):0;DEV.colPendV=COL_STEP_V;}   // the press: one step (the coarse one with Shift only: a trigger pressed home at once is still one fine step)
        else if(DEV.colHold>=COL_DELAY&&!DEV.colPend){const v=(coarse?COL_COARSE:COL_FINE)*f*m,d=v*dt;DEV.kbd.col=clamp(DEV.kbd.col+sg*d,0,1);DEV.colRun+=d;DEV.colPendV=Math.max(v,COL_FINE);}}   // held: it runs on, evenly
      else if(DEV.colRun>0){const r=DEV.colRun/COL_STEP,rest=(Math.ceil(r-1e-6)-r)*COL_STEP;DEV.colPend=sgPrev*rest;DEV.colRun=0;}   // let go: the step it is in is finished
      if(DEV.colPend){const lim=DEV.colPend>0?m:1,d=Math.sign(DEV.colPend)*Math.min(Math.abs(DEV.colPend),(DEV.colPendV||COL_STEP_V)*dt),c0=DEV.kbd.col;
        if(lim<=0.02)DEV.colPend=0;else{DEV.kbd.col=clamp(c0+d,0,1);DEV.colPend=Math.abs(DEV.colPend-d)<1e-9||DEV.kbd.col===c0?0:DEV.colPend-d;}}
    }
  }
  raw.col=DEV.kbd.col;
  engSeqStep();   // (2.16) Shift+E's sequence, one step when the engines are ready
  // ---- pedals: an offset from the trim pedal; 'heading' = key is a yaw-rate demand, the SAS holds the heading when released
  let pedKey=(k.KeyD?1:0)-(k.KeyA?1:0)+(cfg.mouseButtons==='pedals'&&DEV.mouse.armed?((DEV.mouse.r?1:0)-(DEV.mouse.l?1:0)):0);
  const pedBothKeys=!!(k.KeyA&&k.KeyD)||!!(cfg.mouseButtons==='pedals'&&DEV.mouse.armed&&DEV.mouse.l&&DEV.mouse.r);
  raw.yawCmd=0;raw.pK=1;
  /* (2.23.0) Without the attitude hold (Realistic) the yaw law is direct: every pedal device gives a pedal position (the yaw-rate
     demand of the assisted levels does not exist there), and a spring pedal (stick, triggers) held through the trim is ignored
     until it is back at rest, as the cyclic (trimKey). */
  const pedDirect=yawDirectLaw();
  if(PAD.trimHoldP){if(Math.abs(gPed)<0.05&&Math.abs(gPedT)<0.05&&gBoth<0.05&&!pedKey&&!pedBothKeys)PAD.trimHoldP=false;else{gPed=0;gPedT=0;gBoth=0;pedKey=0;}}
  /* (2.25.0) Pedals that stay where they are left (Realistic, setup 'Pedals in Realistic', the default): a real pedal has no
     spring, the foot leaves it where the torque wants it. A spring device (triggers, a thumb stick's axis, the A/D keys) moves
     the pedal while it is pressed, the further the faster (a touch 0.1 of the travel a second, fully the whole travel in a
     second), and leaves it there; both triggers (or A and D) together bring it back to the datum. A joystick's twist stays a
     position, as rudder pedals are. Until 2.24.0 the triggers sprang back: the torque's pedal had to be held all the time. */
  /* (2.26.2) Buttons are not pedals. A digital trigger or key is all or nothing: as a pedal that stays (2.25.0) it moved the pedal
     at the full rate, the whole travel in half a second, and every correction overshot to the other side; the yaw then answered
     the integral of the button, and could not be flown. What a button can give is a foot pushing while it is pressed: the pedal
     goes over from the datum as long as the button is held, a tap a tenth of the travel, a second 0.6, then to the stop, and
     comes back to the datum when it is let go. The datum is the pedals' trim's (both together, 2.26.3; until 2.33.0 the trim button
     took it too), and the held button is ignored until it is let go (as the cyclic). 'auto' (the default) chooses by what the device is: buttons, keys
     and digital triggers press, analog triggers and a thumb stick's axis set a pedal that stays. */
  raw.pAbs=false;
  const trigOn=padActive&&Math.abs(gPedT)>0,axOn=padActive&&Math.abs(gPed)>0,pedStick=padActive&&padKind()==='stick';
  if(pedDirect&&!pedStick&&(trigOn||axOn||pedKey||pedBothKeys||gBoth>0.3)){
    const dig=trigOn||gBoth>0.3?!padTrigAnalog():axOn?false:true,axis=!(trigOn||gBoth>0.3)&&axOn;
    /* (2.27.0) a thumb stick's axis in 'auto' is a position: the stick springs back, its deflection the push from the datum, fully
       over to the stop; the stick's press (pedTrim) keeps the pedal where it is (2.33.1: that alone) */
    const m=cfg.pedSet==='stay'?'stay':cfg.pedSet==='spring'?(dig?'press':'spring'):(dig?'press':axis?'spring':'stay');
    if(m!==DEV.pedMode){if(m==='press')DEV.pedDig=DEV.pedMode==='stay'?(DEV.pedSet||0):0;if(m==='stay')DEV.pedSet=DEV.pedMode==='press'?(DEV.pedDig||0):(DEV.pedSet||0);DEV.pedMode=m;}
    DEV.pedDigital=dig;}
  if(!pedDirect)DEV.pedMode=undefined;
  const pm=pedDirect&&!pedStick?(DEV.pedMode||(cfg.pedSet==='spring'?'spring':cfg.pedSet==='stay'?'stay':'press')):null;
  /* (2.26.3) Both together trim the pedals, and only them: hold the one the aircraft needs until the yaw stops, add the other,
     and the datum takes the pedal where it is (no thumb off the cyclic, no cyclic trimmed with it). Held both for a fifth of a
     second, so that rolling from one to the other is not a trim: meanwhile the pedal stays where it is. The buttons are then
     ignored until both are let go. */
  if(pm==='press'){
    if(DEV.pedDig===undefined){DEV.pedDig=0;DEV.pedHT=0;DEV.pedSide=0;}
    const both=!PAD.trimHoldP&&(gBoth>0.3||pedBothKeys);
    if(both){DEV.pedBT=(DEV.pedBT||0)+dt;if(DEV.pedBT>=0.2)pedTrim();}
    else{DEV.pedBT=0;
      const u=trigOn?gPedT:axOn?gPed:pedKey,sg=Math.abs(u)>0.3?Math.sign(u):0;
      if(sg){if(sg!==DEV.pedSide){DEV.pedSide=sg;DEV.pedHT=0;}DEV.pedHT+=dt;}else{DEV.pedSide=0;DEV.pedHT=0;}
      const tgt=sg?sg*Math.min(1,0.1+0.5*DEV.pedHT):0;
      DEV.pedDig+=(tgt-DEV.pedDig)*Math.min(1,dt/0.08);}   // a foot, not a switch: a twelfth of a second to follow
    raw.ped=DEV.pedDig;raw.pK=1;}
  else if(pm==='stay'){
    if(DEV.pedSet===undefined)DEV.pedSet=0;
    const both=gBoth>0.3||pedBothKeys;
    const u=both?0:padActive&&(Math.abs(gPedT)>0||Math.abs(gPed)>0)?(Math.abs(gPedT)>Math.abs(gPed)?gPedT:gPed):pedKey;
    if(both)DEV.pedSet=approach(DEV.pedSet,0,3*dt);
    /* (2.26.2) a digital source set to stay (by choice): a beep, 0.15 of the travel a second, rising to 0.6 if held */
    else if(u){if(DEV.pedDigital){DEV.pedHT=(DEV.pedHT||0)+dt;}else DEV.pedHT=0;
      const v=DEV.pedDigital?Math.sign(u)*(0.15+0.45*Math.min(1,DEV.pedHT/1.5)):Math.sign(u)*(0.1+1.9*Math.pow(Math.abs(u),2));
      DEV.pedSet=clamp(DEV.pedSet+v*dt,-1-TRIM.ped,1-TRIM.ped);}
    else DEV.pedHT=0;
    raw.ped=DEV.pedSet;raw.pAbs=true;raw.pK=1;}
  else if(padActive&&(Math.abs(gPed)>0||Math.abs(gPedT)>0)){const o=padPedOut(gPed,gPedT,pedDirect);raw.pK=o.k||1;if(o.pos!==undefined)raw.ped=o.pos;else{raw.ped=0;raw.yawCmd=o.rate*DEG;}}   // (2.18.5) a spring stick: a yaw-rate demand, the heading held when let go (half way about 9°/s); 'direct': the pedal position. (2.18.6) the triggers added
  /* (2.18.4) The triggers spring back and travel a centimetre: as pedal positions (2.18.3) a light squeeze was a large pedal and
     letting go threw the pedals back. Now, like the pedal keys, a yaw-rate demand the SAS flies, the heading held when both are
     let go: squeezed half way 8°/s, fully 25°/s (the curve 1.6). 'direct': pedal positions at half travel, squared. */
  else if(cfg.kbdPed==='heading'&&!pedDirect){raw.ped=0;raw.yawCmd=sat(pedKey,1)*(cfg.pedRate||25)*DEG;}   // key = yaw-rate demand; the SAS closes the loop
  else{if(pedKey!==0)DEV.kbd.ped=sat(DEV.kbd.ped+pedKey*1.2*dt,1);else DEV.kbd.ped=approach(DEV.kbd.ped,0,0.8*dt);raw.ped=DEV.kbd.ped;}
  // ---- cyclic: mouse (virtual stick), gamepad, or arrow keys (stick moves while pressed, centres when released)
  /* An axis the tutor, the autopilot demonstration or an autopilot mode drives is not in the
     student's hand: its stick stays centred, so handing it over is bumpless. */
  const held=UI.apDemo||false, lkLon=held||(TUTOR.on?TUTOR.lockLon:AFCS.held.lon), lkLat=held||(TUTOR.on?TUTOR.lockLat:AFCS.held.lat);
  if(lkLon){DEV.mouse.vy=0;DEV.kbd.lon=0;} if(lkLat){DEV.mouse.vx=0;DEV.kbd.lat=0;}
  const kx=(k.ArrowRight?1:0)-(k.ArrowLeft?1:0), ky=(k.ArrowUp?1:0)-(k.ArrowDown?1:0);
  {const M=DEV.mouse;   // (2.32.0) the mouse moves the stick at a hand's pace (handStep); a stick set from outside (the trim, a handover) is taken as it is
   if(cfg.handFeel&&M.armed&&M.tx!==undefined){if(M.vx!==M.lx)M.tx=M.vx;if(M.vy!==M.ly)M.ty=M.vy;const h=M.h||(M.h={x:M.vx,y:M.vy});h.x=M.vx;h.y=M.vy;
     M.vx=handStep(h,'x',M.tx,dt,HAND.mouse[0][0],HAND.mouse[0][1]);M.vy=handStep(h,'y',M.ty,dt,HAND.mouse[1][0],HAND.mouse[1][1]);}
   else{M.tx=M.vx;M.ty=M.vy;if(M.h){M.h.xv=0;M.h.yv=0;}}
   M.lx=M.vx;M.ly=M.vy;}
  let lon=0,lat=0,src='none';
  if(padActive&&(Math.abs(gLon)+Math.abs(gLat)>0)){lon=gLon;lat=gLat;src='pad';}
  else if(cfg.mouse&&DEV.mouse.armed){
    /* virtual stick, then the curve (2.12.5: cfg.mouseCurve). Until 2.12.4 always expo 1.5 (half the travel 35 %
       stick); on top of the attitude command's own shaping (70_pilot.js: 20° + 20° x stick³ of bank) the response
       per pixel grew 35-fold from the centre to the stop: nearly nothing around the centre, then suddenly a lot,
       and long ways for a reversal. 'linear' (the default) leaves the shaping to the attitude command alone (4-fold
       from centre to stop), 'mild' is expo 1.25, 'strong' the old 1.5. */
    const xp=cfg.mouseCurve==='strong'?1.5:cfg.mouseCurve==='mild'?1.25:1,ex=v=>Math.sign(v)*Math.pow(Math.min(Math.abs(v),1),xp);
    lon=ex(-DEV.mouse.vy);lat=ex(DEV.mouse.vx);src='mouse';}
  const beep=k.ShiftLeft||k.ShiftRight;
  {const b=PAD.bst||{},bl=(b.beepU?1:0)-(b.beepD?1:0),br=(b.beepR?1:0)-(b.beepL?1:0);if(bl||br)trimBeep([bl,br],dt);}   // (2.17.0) the D-pad: beep trim
  if(beep&&(kx||ky)){trimBeep([ky,kx],dt);DEV.kbd.lon=approach(DEV.kbd.lon,0,1.5*dt);DEV.kbd.lat=approach(DEV.kbd.lat,0,1.5*dt);}   // Shift + arrows: beep trim
  else{/* two-stage ramp per axis: quickly to 60 % (a tap stays fine), then slowly to the stop
          (full stick after about 2 s of holding); an axis without its key centres */
    const ramp=(v,d)=>{if(!d)return approach(v,0,1.5*dt);const out=v===0||Math.sign(d)===Math.sign(v);return sat(v+d*(out&&Math.abs(v)>=0.6?0.3:1.2)*dt,1);};
    DEV.kbd.lon=ramp(DEV.kbd.lon,ky);DEV.kbd.lat=ramp(DEV.kbd.lat,kx);}

  lon+=DEV.kbd.lon;lat+=DEV.kbd.lat;if(src==='none'&&(kx||ky))src='keys';
  if(padActive&&Math.abs(gLon)+Math.abs(gLat)>0.1)DEV.cycDev='pad';else if((kx||ky)&&!beep)DEV.cycDev='keys';   // (2.16.8) the device that last moved the cyclic chooses the law under 'auto'
  raw.dev=DEV.cycDev||'mouse';
  /* (2.20.0, 2.21.1) A thumb stick has a centimetre where a cyclic has a hand's travel (setup 'Cyclic response', gentle / normal /
     sharp): the rate command's gains in pitch and roll (normal 24 and 40 °/s at the stop), the attitude command's share and the rate it
     follows the stick at (normal 0.65 and 30 °/s), and without the attitude hold the thumb's share of the cyclic around the trim
     (normal half). 'sharp' and a long-travel stick: the whole of each. */
  {const pk=raw.dev==='pad'&&padKind()!=='stick'?(cfg.padCyc||'normal'):null,G={gentle:[0.45,0.3,0.5,20,0.35],normal:[0.6,0.45,0.65,30,0.5]}[pk]||[1,1,1,0,1];
   raw.rcK=G[0];raw.rcKr=G[1];raw.acK=G[2];raw.acR=G[3];raw.dK=G[4];}
  raw.att=false;
  raw.lon=sat(lon,1);raw.lat=sat(lat,1);raw.ped=sat(raw.ped,1);   // the trim lives in TRIM (SAS), not as a stick offset
  raw.src=src;
  // ---- stability augmentation, then the controls the airframe sees
  const o=sasApply(dt,raw);
  IN.col=o.col;IN.lon=o.lon;IN.lat=o.lat;IN.ped=o.ped;
}
