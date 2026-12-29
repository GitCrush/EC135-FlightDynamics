/* ═══════════════════════════════════════════════════════════════════════════════════════════════════════════
   THE HIGH-QUALITY BUILD (index-hq.html, experimental since 2.48.0).

   Asked: better graphics as a second version beside the single file; the single file stays as it is and stays
   alone, the second one may need contents delivered with it, and everything that is not graphics follows by
   itself. So: one source tree, two builds. build.py writes index.html from src/NN_*.js as ever, and
   index-hq.html from the same modules with src/hq/*.js after them. Nothing in src/hq/ reaches the single file
   or the tests' harness. The classic renderer calls hqInit(gl) at the end of its glInit when that function
   exists; from there this file adds to the renderer what the contents allow. (A second hook, in drawForest,
   asks 20_veg.js for each tree shape.)

   The contents are assets/ beside the page, in the repository (2.50.0): one script a picture, named by
   assets/manifest.js, made by tools/hq_assets.py from hq/assets.json (free sources, CC0) when they change.
   The page adds them to itself as scripts (see HQ_ASSETS below): that works wherever the page is opened from,
   the disk included. Until 2.49 they were pictures fetched over http, which needed a server started for every
   flight or a folder picked by hand; a page from the disk may not read its neighbours, and a picture it shows
   that way may not become a texture.

   Step 1, this file: THE GROUND'S MATERIALS. The classic ground is painted by a formula: fields, forest floor,
   rock, the paved surfaces, each a colour with noise. From the air that reads well; in the hover the ground
   is a flat tint with nothing to judge height or drift by. Here four photographed materials (grass, forest
   floor, rock, asphalt) are worked into that same shader:
   - each colour map divided by its own mean and multiplied in, so the formula's colour stays (the fields'
     pattern, the roads) and the photograph adds what it has: blades, litter, cracks, grit. At three scales,
     tiles of 2.6 m, 11 m and 47 m, each turned against the others so that no repeat lines up: the first is
     what the skids hang over (it fades out by 140 m, where a pixel is wider than a blade), the second reads
     as tufts and patches out to 500 m, the third as the land's mottle out to 1400 m;
   - each normal map tilts the ground's normal before the sun is applied (within 140 m): the low sun rakes the
     grass and the asphalt's grain, which a flat tint cannot show.
   Which material where is the classic shader's own decision (its rock by slope and height, its forest floor
   by the trees' density, its paved surfaces), repeated here from the same quantities.
   Cost: up to thirteen texture reads a ground pixel within 900 m.

   (2.49.0) QUALITY LEVELS, AND WHATEVER THE MACHINE IS. Asked: work in quality levels here too; the same
   machine is not always in the same state, and the work will move between workstations and environments, so
   assume nothing about the machine and get the most out of each. So:
   - five levels, classic / low / medium / high / ultra (HQ_TIERS): each says what every feature of this build
     does at that level. Features to come (shadows, trees, buildings, haze) put their settings in the same
     table, and what a level needs (WebGL 2, an extension, WebGPU) decides whether a machine can have it;
   - auto, the default: starts from what the graphics adapter calls itself (software: classic, a card of its
     own: high, anything else: medium) and then goes by the frame time alone, in windows of 30 frames against
     60 a second (hqGovStep, the dynamic resolution's method): a late window steps one level down, and if the
     next one is not faster the level was not the cause, so the step is undone and held for two minutes; five
     windows with room and the resolution back at full try one level up, and a level that has to be taken
     back is not tried again for a minute, then two, four, up to sixteen. Levels go before pixels: the dynamic resolution gets a fresh
     window whenever a level changes, so it lowers the resolution only at the lowest level left;
   - what the machine offers (hqProbe): WebGL 1 and 2, WebGPU and its adapter, the limits, the extensions
     the coming features need, the compressed texture formats. The panel behind the chip lists it and copies
     it as a report, so a machine can be described from where it stands.
   WebGPU is looked for and reported, not used yet: this renderer is WebGL, and a second one in another
   shading language is worth writing once a feature needs what only WebGPU has (compute, far more draw calls).
   Shadows, haze, instanced trees and texture arrays are all within WebGL 2, which every browser on every
   system here has. The levels are where a WebGPU path will plug in: as what 'ultra' means on a machine that
   has it.
   ═══════════════════════════════════════════════════════════════════════════════════════════════════════════ */
const HQ={v:3,gl:null,man:null,state:'init',msg:'',want:'auto',tier:0,aim:0,fetching:false,prog:{},tex:[],units:0,caps:null,gov:null,ft:{acc:0,n:0,ms:0,worst:0,last:0,w:0,win:[]},chip:null,panel:null,err:null};
/* the levels: what each feature does at each (ground: how many of the three tile scales, the relief, the anisotropic filter's limit) */
const HQ_TIERS=[
  {id:'classic',what:'as the single file: no contents used'},
  {id:'low',what:'ground: colour detail near and in the middle distance; trees as the single file',ground:{scales:2,relief:false,aniso:8}},
  {id:'medium',what:'ground: colour detail at all three scales; trees: foliage on the classic shapes; photographed roofs, boards and plaster',ground:{scales:3,relief:false,aniso:8},veg:{scales:1,shape:0,flutter:false,aniso:4},build:{}},
  {id:'high',what:'ground: colour and relief; trees: foliage at two scales on finer shapes, leaves moving in the wind; shadows that fall on buildings, trees and the aircraft',ground:{scales:3,relief:true,aniso:8},veg:{scales:2,shape:1,flutter:true,aniso:8},build:{},shadow:{size:2048,range:200}},
  {id:'ultra',what:'as high, with the sharpest filtering the adapter has and finer shadows over a wider square',ground:{scales:3,relief:true,aniso:16},veg:{scales:2,shape:1,flutter:true,aniso:16},build:{},shadow:{size:4096,range:260}}];
const HQ_GOV={win:30,late:20,room:17.7,up:5,capS:60,floorS:120};   // frames a window; ms: late above, room below; windows with room before a step up; s a failed step up is not repeated (doubling each time, to 16 times), s a useless step down is held
function hqTierIx(id){return HQ_TIERS.findIndex(t=>t.id===id);}
/* where auto starts: by the adapter's own name */
function hqClass(renderer,soft){const r=String(renderer||'');if(soft||/swiftshader|llvmpipe|softpipe|software|basic render/i.test(r))return 'software';
  if(/nvidia|geforce|rtx|gtx|quadro|radeon (rx|pro)|radeon\(tm\) rx|\barc\b|apple m\d/i.test(r))return 'discrete';if(/intel|uhd|iris|radeon|adreno|mali|apple/i.test(r))return 'integrated';return 'unknown';}
function hqStartTier(cls){return cls==='software'?0:cls==='discrete'?hqTierIx('high'):hqTierIx('medium');}
/* the governor: G its state, mean the last window's frame time (ms), canUp whether the dynamic resolution is back at full */
function hqGovInit(start,max){return {tier:Math.min(start,max),max,floor:0,floorT:0,cap:max,capT:0,capN:0,good:0,check:null,why:''};}
function hqGovStep(G,mean,canUp){const dtw=mean*HQ_GOV.win/1000;
  if(G.capT>0&&(G.capT-=dtw)<=0)G.cap=G.max;if(G.floorT>0&&(G.floorT-=dtw)<=0)G.floor=0;
  if(G.check){const c=G.check;G.check=null;
    if(c.down&&mean>c.mean*0.94){G.tier=G.floor=c.tier;G.floorT=HQ_GOV.floorS;G.good=0;G.why='the level is not what the frame waits for';return G.tier;}
    if(!c.down&&mean>HQ_GOV.late){G.tier=G.cap=c.tier;G.capT=HQ_GOV.capS*Math.pow(2,Math.min(G.capN++,4));G.good=0;G.why='one level more was too much';return G.tier;}}
  if(mean>HQ_GOV.late){G.good=0;if(G.tier>G.floor){G.check={down:true,tier:G.tier,mean};G.tier--;G.why=`${mean.toFixed(0)} ms a frame`;}return G.tier;}
  if(mean<HQ_GOV.room){if(++G.good>=HQ_GOV.up&&canUp&&G.tier<G.cap){G.check={down:false,tier:G.tier,mean};G.tier++;G.good=0;G.why='room to spare';}}else G.good=0;
  return G.tier;}
/* what the machine offers. Synchronous part first; WebGPU's adapter arrives later (HQ.caps.webgpu fills in). */
function hqProbe(gl){const ex=n=>!!gl.getExtension(n),P=n=>gl.getParameter(gl[n]),an=gl.getExtension('EXT_texture_filter_anisotropic')||gl.getExtension('WEBKIT_EXT_texture_filter_anisotropic');
  const C={renderer:R3.info&&R3.info.renderer||'?',class:hqClass(R3.info&&R3.info.renderer,R3.soft),webgl:1,webgl2:false,webgpu:typeof navigator==='object'&&navigator.gpu?'api present':'no',
    maxTexture:P('MAX_TEXTURE_SIZE'),textureUnits:P('MAX_TEXTURE_IMAGE_UNITS'),maxRenderbuffer:P('MAX_RENDERBUFFER_SIZE'),anisotropy:an?gl.getParameter(an.MAX_TEXTURE_MAX_ANISOTROPY_EXT):1,depthBits:P('DEPTH_BITS'),
    depthTexture:ex('WEBGL_depth_texture'),floatTexture:ex('OES_texture_float'),halfFloatTarget:ex('EXT_color_buffer_half_float'),drawBuffers:ex('WEBGL_draw_buffers'),instancing:ex('ANGLE_instanced_arrays'),index32:ex('OES_element_index_uint'),timerQuery:ex('EXT_disjoint_timer_query'),
    compressed:[['s3tc','WEBGL_compressed_texture_s3tc'],['bptc','EXT_texture_compression_bptc'],['etc2','WEBGL_compressed_texture_etc'],['astc','WEBGL_compressed_texture_astc']].filter(e=>ex(e[1])).map(e=>e[0]),
    dpr:typeof devicePixelRatio==='number'?devicePixelRatio:1,cores:typeof navigator==='object'&&navigator.hardwareConcurrency||0,memoryGB:typeof navigator==='object'&&navigator.deviceMemory||0,platform:typeof navigator==='object'&&(navigator.userAgentData&&navigator.userAgentData.platform||navigator.platform)||'',agent:typeof navigator==='object'?String(navigator.userAgent).replace(/^Mozilla\/5\.0 /,'').slice(0,140):''};
  try{const c2=document.createElement('canvas').getContext('webgl2');C.webgl2=!!c2;if(c2){const l=c2.getExtension('WEBGL_lose_context');if(l)l.loseContext();}}catch(e){}
  if(typeof navigator==='object'&&navigator.gpu)navigator.gpu.requestAdapter().then(a=>{C.webgpu=a?('adapter'+(a.isFallbackAdapter?' (software)':'')+(a.info&&(a.info.vendor||a.info.architecture)?': '+[a.info.vendor,a.info.architecture].filter(Boolean).join(' '):'')):'api present, no adapter';hqPanelFill();},()=>{C.webgpu='api present, no adapter';hqPanelFill();});
  return C;}
function hqReport(){const f=HQ.ft;return JSON.stringify({build:'EC135 Flight Dynamics HQ %%VERSION%%',level:{chosen:HQ.want,drawn:HQ_TIERS[HQ.tier].id,why:HQ.gov?HQ.gov.why:''},frame:{ms:+f.ms.toFixed(1),worstMs:+f.worst.toFixed(0),fps:f.ms?Math.round(1000/f.ms):0},view:{w:R3.w,h:R3.h,pixelScale:typeof DRS==='object'?DRS.s:1,gfx:cfg.gfx||'auto'},contents:HQ.man?{size:HQ.man.size}:HQ.state,machine:HQ.caps},null,1);}
/* a level is drawn: each feature takes its settings from it, once the contents those need are there (until then what is drawn stays) */
function hqApply(ix){ix=clamp(ix,0,HQ_TIERS.length-1);if(HQ.state!=='ok')ix=0;HQ.aim=ix;const T=HQ_TIERS[ix];
  if(!(hqGroundReady(T.ground)&&hqVegReady(T.veg)&&hqBldReady(T.build))){HQ.fetching=true;hqChip();
    Promise.all([hqGroundPrepare(T.ground),hqVegPrepare(T.veg),hqBldPrepare(T.build)]).then(()=>{HQ.fetching=false;if(HQ.aim===ix)hqApply(ix);},e=>{HQ.fetching=false;HQ.state='error';HQ.err=HQ.msg=String(e&&e.message||e);console.warn('EC135 HQ:',HQ.err);hqApply(0);});return;}
  HQ.fetching=false;HQ.tier=ix;hqGroundApply(T.ground||null);hqShadowApply(T.shadow||null);hqBldApply(T.build||null);hqBldSelect();hqVegApply(T.veg||null);
  if(typeof DRS==='object'){DRS.win.length=0;DRS.good=0;}hqChip();hqPanelFill();}
function hqChoose(want){HQ.want=want;try{localStorage.setItem('ec135fd.hq',want);}catch(e){}
  if(want==='auto'){HQ.gov=hqGovInit(HQ.gov?HQ.tier:hqStartTier(HQ.caps?HQ.caps.class:'unknown'),HQ_TIERS.length-1);hqApply(HQ.gov.tier);}else{HQ.gov=null;hqApply(hqTierIx(want));}}
/* The contents (2.50.0): assets/ beside the page, in the repository, one file a texture, each a script that hands
   its picture to HQ_ASSETS. A page opened from the disk may not read a file beside it, but it may load a script
   from there; so the page fetches its contents itself wherever it was opened from: no server to start, no folder
   to pick (2.48.0 had both), nothing to build after cloning. assets/manifest.js names the files. A level's
   contents are fetched when the level is first wanted: the page starts at once with the classic graphics and
   gets better as they arrive, and a level never drawn costs no download. */
const HQ_ASSETS={dir:'assets/',man:null,data:{},wait:{},manifest(m){this.man=m;},file(p,d){this.data[p]=d;}};
function hqScript(src){return new Promise((ok,no)=>{const s=document.createElement('script');s.src=src;s.async=true;s.onload=()=>{s.remove();ok();};s.onerror=()=>{s.remove();no(new Error('cannot load '+src));};document.head.appendChild(s);});}
function hqImage(url){return new Promise((ok,no)=>{const im=new Image();im.onload=()=>ok(im);im.onerror=()=>no(new Error('not a picture: '+url.slice(0,40)));im.src=url;});}
function hqAsset(p){const A=HQ_ASSETS;if(!A.wait[p])A.wait[p]=hqScript(A.dir+p+'.js').then(()=>{const d=A.data[p];if(!d)throw new Error('assets/'+p+'.js did not bring its picture');delete A.data[p];return hqImage(d);});return A.wait[p];}   // a picture of the contents, fetched once
async function hqLoad(){const gl=HQ.gl;HQ.state='loading';HQ.msg='';hqChip();
  try{await hqScript(HQ_ASSETS.dir+'manifest.js');const man=HQ_ASSETS.man;if(!man||!man.ground)throw new Error('assets/manifest.js did not bring the list of contents');
    HQ.man=man;HQ.units=gl.getParameter(gl.MAX_TEXTURE_IMAGE_UNITS);HQ.state='ok';
    let want=(/[?&]hq=(auto|classic|low|medium|high|ultra)/.exec(location.search)||[])[1];if(!want)try{want=localStorage.getItem('ec135fd.hq');}catch(e){}
    hqChoose(want==='auto'||hqTierIx(want)>=0?want:'auto');
    console.log('EC135 HQ: contents',JSON.stringify({size:man.size,units:HQ.units,chosen:HQ.want,class:HQ.caps&&HQ.caps.class}));}
  catch(e){HQ.state='error';HQ.err=String(e&&e.message||e);HQ.msg=HQ.err;console.warn('EC135 HQ:',HQ.err);hqChip();hqPanelFill();}}
/* the chip at the upper left: the level drawn and the frame time over the last second; a click opens the panel */
function hqChip(){const c=HQ.chip;if(!c)return;const f=HQ.ft,t=f.ms?` · ${f.ms.toFixed(1)} ms · ${Math.round(1000/f.ms)} fps`:'',lv=HQ_TIERS[HQ.tier].id;
  c.textContent=HQ.state==='ok'?`HQ ${HQ.want==='auto'?'auto: ':''}${lv}${HQ.fetching?' (fetching '+HQ_TIERS[HQ.aim].id+')':''}${t}`:HQ.state==='loading'?'HQ: loading…':HQ.state==='error'?'HQ off: no contents':'HQ';
  c.title=HQ.state==='ok'?'High-quality build: the level drawn and the frame time over the last second. Click for the levels and what this machine offers.':HQ.state==='error'?'Classic graphics: the folder assets/ must lie beside this page ('+HQ.msg+')':'';
  c.style.borderColor=HQ.state==='ok'?'rgba(63,208,232,0.55)':'rgba(255,176,32,0.8)';}
/* the panel: the levels to choose from, what the machine offers, the report to copy */
function hqPanelFill(){const p=HQ.panel;if(!p||p.style.display==='none')return;const C=HQ.caps||{},esc=s=>String(s).replace(/[&<>"']/g,ch=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[ch]));
  const row=(k,v)=>`<div style="display:flex;gap:8px"><span style="color:#8b98a5;flex:0 0 104px">${esc(k)}</span><span>${esc(v)}</span></div>`,yn=v=>v?'yes':'no';
  const btn=(id,lab,sub)=>`<button data-hq="${id}" title="${esc(sub)}" style="font:inherit;color:#e6edf3;background:${HQ.want===id?'rgba(63,208,232,0.28)':'rgba(255,255,255,0.07)'};border:1px solid ${HQ.want===id?'rgba(63,208,232,0.8)':'rgba(255,255,255,0.16)'};border-radius:6px;padding:3px 8px;cursor:pointer">${esc(lab)}</button>`;
  p.innerHTML=`<div style="font-weight:bold;margin-bottom:6px">Quality level</div><div style="display:flex;flex-wrap:wrap;gap:5px;margin-bottom:6px">${btn('auto','auto','by the frame time: one level down when late, one up when there is room')}${HQ_TIERS.map(t=>btn(t.id,t.id,t.what)).join('')}</div>`+
    `<div style="color:#8b98a5;margin-bottom:8px">${HQ.state==='ok'?`drawn now: <b style="color:#e6edf3">${HQ_TIERS[HQ.tier].id}</b>${HQ.want==='auto'&&HQ.gov&&HQ.gov.why?' ('+esc(HQ.gov.why)+')':''} — ${esc(HQ_TIERS[HQ.tier].what)}`:'no contents: classic graphics (the folder assets/ must lie beside this page)'}</div>`+
    `<div style="font-weight:bold;margin-bottom:4px">This machine</div>`+row('graphics',C.renderer||'?')+row('kind',C.class||'?')+row('WebGL 2',yn(C.webgl2))+row('WebGPU',C.webgpu||'no')+row('largest texture',C.maxTexture+' px, '+C.textureUnits+' units')+row('anisotropy',C.anisotropy+'x')+
    row('for shadows',`depth texture ${yn(C.depthTexture)}, half-float target ${yn(C.halfFloatTarget)}`)+row('compressed',(C.compressed||[]).join(', ')||'none')+row('screen',`${R3.w} x ${R3.h} at ${C.dpr}x, pixel scale ${typeof DRS==='object'?Math.round(DRS.s*100):100} %`)+
    `<div style="margin-top:8px;display:flex;gap:6px"><button data-hq="copy" style="font:inherit;color:#e6edf3;background:rgba(255,255,255,0.07);border:1px solid rgba(255,255,255,0.16);border-radius:6px;padding:3px 8px;cursor:pointer">Copy report</button><span data-hq-note style="color:#8b98a5;align-self:center"></span></div>`;}
function hqPanelToggle(){let p=HQ.panel;if(!p){p=document.createElement('div');p.id='hqPanel';
    p.style.cssText='position:fixed;left:10px;top:90px;z-index:31;width:330px;max-width:80vw;padding:10px 12px;border-radius:9px;border:1px solid rgba(63,208,232,0.45);background:rgba(8,14,22,0.93);color:#e6edf3;font:11px/1.5 B612,"Arial Narrow",sans-serif;display:none';
    p.addEventListener('click',e=>{const b=e.target.closest('[data-hq]');if(!b)return;const id=b.getAttribute('data-hq');
      if(id==='copy'){const txt=hqReport(),note=p.querySelector('[data-hq-note]'),done=ok=>{if(note)note.textContent=ok?'copied':'select and copy:';if(!ok){const ta=document.createElement('textarea');ta.value=txt;ta.style.cssText='width:100%;height:120px;margin-top:6px;font:10px monospace';p.appendChild(ta);ta.select();}};
        if(navigator.clipboard&&navigator.clipboard.writeText)navigator.clipboard.writeText(txt).then(()=>done(true),()=>done(false));else done(false);}
      else if(HQ.state==='ok')hqChoose(id);});document.body.appendChild(p);HQ.panel=p;}
  p.style.display=p.style.display==='none'?'block':'none';hqPanelFill();}
/* every frame's interval: the chip's second, the governor's windows */
function hqTick(t){const f=HQ.ft;if(f.last){const d=t-f.last;if(d<250){f.acc+=d;f.n++;f.w=Math.max(f.w,d);f.win.push(d);
      if(f.win.length>=HQ_GOV.win){const mean=f.win.reduce((a,b)=>a+b,0)/f.win.length;f.win.length=0;
        if(HQ.gov&&HQ.state==='ok'&&!HQ.fetching&&!(typeof UI==='object'&&UI.paused)&&!(typeof PERF==='object'&&PERF.on)){const was=HQ.tier,ix=hqGovStep(HQ.gov,mean,cfg.gfx==='full'||typeof DRS!=='object'||DRS.s>=0.999);if(ix!==was)hqApply(ix);}}}
    if(f.acc>=1000){f.ms=f.acc/f.n;f.worst=f.w;f.acc=0;f.n=0;f.w=0;hqChip();}}
  f.last=t;requestAnimationFrame(hqTick);}
function hqInit(gl){HQ.gl=gl;HQ.caps=hqProbe(gl);hqWrapDraws();
  if(typeof document==='object'&&document.body&&!HQ.chip){const c=document.createElement('div');c.id='hqChip';
    c.style.cssText='position:fixed;left:10px;top:62px;z-index:30;padding:4px 9px;border-radius:7px;border:1px solid;background:rgba(8,14,22,0.72);color:#e6edf3;font:11px B612,"Arial Narrow",sans-serif;cursor:pointer;user-select:none;max-width:46vw';
    c.onclick=()=>hqPanelToggle();document.body.appendChild(c);HQ.chip=c;requestAnimationFrame(hqTick);}
  hqLoad();}
