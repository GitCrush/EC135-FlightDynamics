/* THE TREES (the high-quality build's step 2).
   Classic: a broadleaf is a rippled ellipsoid and a smaller one, a conifer three cones, each one green shaded
   by the vertex. From the hover and over a forest that is what the landscape is made of, and it reads as
   shapes, not as trees. Here:
   - foliage in the fragment shader (hqVegSrc patches the classic instanced program's text, as the ground's):
     a foliage map (assets/veg: leaves, needled twigs; drawn by the asset tool, laid from the inside of the
     crown outwards) read along the three axes of the tree's own frame, so it stays on the crown when the
     wind moves it. Its red channel is how bright a leaf is (deep ones dark), so a crown has depth; its green
     channel how far out the topmost leaf lies, by which the crown is thinned where the surface turns away
     from the eye: the outline is leaves and gaps, not an arc (through the multisample coverage, as the
     classic fades: no blending, no sorting). The sun wraps round the crown a little and shines through its
     rim when it stands behind. At two scales (a clump, a leaf), the leaf's only near by.
   - shapes (hqVegTemplates): near by (to 160 m) a broadleaf is a crown with six lobes, a conifer six tiers
     of drooping, lobed skirts, a bush three clumps: four to eight times the classic triangles, where they
     show. Same trunks, same extent, same sway: the classic instances, kinds, places, ranks and fades stay.
   The classic renderer asks for each shape through its one hook in drawForest (hqVegTpl), which also tells
   the shader the kind. In the light mode the trees stay classic. */
const HQ_VEG_UNIT=12;   // the two foliage maps: texture units 12 (leaf) and 13 (needle), after the ground's eight
const HQ_VEG_ANCH={
  vsVar:'varying vec3 vN;varying vec3 vC;varying vec3 vW;varying float vA;',
  vsPos:'p.xy+=off*step(0.001,s);vW=p;',
  fsVar:'varying vec3 vN;varying float vA;',
  fsMain:'void main(){vec3 n=normalize(vN);',
  fsLight:'  vec3 c=vC*(amb*uAmbC+0.62*d*uSunC);',
  fsOut:'gl_FragColor=vec4(c,uAlpha*vA);'};
function hqVegBase(){return FS_LIT.replace('varying vec3 vN;','varying vec3 vN;varying float vA;').replace('gl_FragColor=vec4(c,uAlpha);','gl_FragColor=vec4(c,uAlpha*vA);');}   // the classic instanced program's fragment shader, as glInit derives it (a test holds the two together)
function hqVegSrc(vs,fs,o){const A=HQ_VEG_ANCH,one=(s,a)=>s.split(a).length===2,miss=Object.keys(A).filter(k=>!one(k.startsWith('vs')?vs:fs,A[k]));if(miss.length)return {ok:false,miss,vs,fs};
  const two=o&&o.scales>=2,fl=o&&o.flutter;
  const v2=vs.replace(A.vsVar,A.vsVar+'varying vec3 vO;varying vec3 vNo;varying float vTk;')
    .replace(A.vsPos,A.vsPos+'vO=vec3(aP.xy,aP.z*kz)*aI0.w+vec3(ph01*37.0,ph01*11.0,ph01*23.0);vNo=aN;vTk=aT.y;');   // the tree's own frame, in metres, each tree its own place in the map
  const f2=fs.replace(A.fsVar,A.fsVar+'varying vec3 vO;varying vec3 vNo;varying float vTk;uniform sampler2D uHqFol;uniform float uHqVeg;uniform vec4 uHqVS;uniform vec3 uHqVK;')
    .replace(A.fsMain,`vec3 hqFol(vec3 o,vec3 w,float s,float b){return texture2D(uHqFol,o.yz/s,b).rgb*w.x+texture2D(uHqFol,o.zx/s+vec2(0.37,0.11),b).rgb*w.y+texture2D(uHqFol,o.xy/s+vec2(0.71,0.53),b).rgb*w.z;}
`+A.fsMain)
    .replace(A.fsLight,`  vec3 c;float hqCov=1.0;
  if(uHqVeg>0.5&&vTk<0.5){vec3 w=abs(vNo);w*=w;w/=(w.x+w.y+w.z+0.0001);vec3 v=normalize(uCam-vW);float fz=abs(dot(n,v)),dd=length(vW-uCam);
    vec3 o=vO${fl?'+vec3(sin(uT*3.1+vO.z*5.0),cos(uT*2.6+vO.x*5.0),0.0)*(0.004*length(uWind))':''};
    vec3 tB=hqFol(o,w,uHqVS.y,1.2);   // the clump scale read one level softer: masses of leaves, not grains
    ${two?'float nr=1.0-smoothstep(uHqVS.z,uHqVS.w,dd);vec3 tA=mix(vec3(uHqVK.z,tB.g,0.5),hqFol(o,w,uHqVS.x,0.0),nr);':'vec3 tA=vec3(uHqVK.z,tB.g,tB.b);'}
    float sh=mix(1.0,tB.r/uHqVK.z,0.55)*mix(1.0,tA.r/uHqVK.z,0.92),g=mix(tB.g,tA.g,0.65);   // near by the leaves themselves, bright ones over the dark between them; further off the masses
    float th=uHqVK.x*(1.0-smoothstep(0.0,0.62,fz))*(1.0-smoothstep(150.0,500.0,dd))-0.14;hqCov=smoothstep(th-0.09,th+0.09,g);   // thinned where the surface turns away; not far off, where the map is its mean
    float cs=cloudShadow(vW.xy,-vW.z),dw=max((dot(n,uSun)+0.28)/1.28,0.0)*cs;   // the sun wraps round a crown
    vec3 col=vC*(1.0+(tA.b-0.5)*vec3(0.30,0.06,-0.22))*clamp(sh,0.20,1.9);
    float tr=pow(max(dot(-v,uSun),0.0),3.0)*(1.0-fz)*cs*uHqVK.y;   // and shines through its rim from behind
    c=col*(amb*uAmbC+0.62*dw*uSunC)+vC*vec3(1.5,1.7,0.5)*tr*uSunC;}
  else c=vC*(amb*uAmbC+0.62*d*uSunC);`)
    .replace(A.fsOut,'gl_FragColor=vec4(c,uAlpha*vA*hqCov);');
  if(o&&o.shadow){const g=hqShadowSrc(f2.replace('float cs=cloudShadow(vW.xy,-vW.z),','float cs=cloudShadow(vW.xy,-vW.z)*mix(0.30,1.0,hqS),'));if(!g.ok)return {ok:false,miss:['shadow'],vs,fs};return {ok:true,miss:[],vs:v2,fs:g.src};}   // (2.54.0) in another tree's or a building's shade: the sun's part gone, the leaves still lit a little by what comes through
  return {ok:true,miss:[],vs:v2,fs:f2};}
const HQ_VEG_SET={S:[3.0,7.5],near:[35,110],rim:0.80,tr:0.55};   // m a tile (leaf, clump); m the leaf scale fades over; how much of the map's depth the outline is thinned by; the light through the rim
/* The near shapes. A crown of lobes: each lobe a classic rippled ellipsoid (darker underneath, by gCrown), set
   on the main one's surface; a conifer's tier: a skirt whose rim goes out and in and droops, concave to the top. */
function hqTier(b,zb,r,h,seg,lobes,ph,col,Wf){const P=[],N=[],C=[],I=[],rings=[[1,0],[0.44,0.52],[0.03,1]];
  for(let j=0;j<rings.length;j++)for(let i=0;i<=seg;i++){const a=(i%seg)/seg*2*Math.PI,lb=0.5+0.5*Math.cos(lobes*a+ph),k=j===0?0.80+0.30*lb:j===1?0.92+0.10*lb:1,rr=r*rings[j][0]*k,z=-(zb+h*rings[j][1])+(j===0?0.22*r*lb:0);
      P.push(rr*Math.cos(a),rr*Math.sin(a),z);const nn=vnorm([Math.cos(a)*h,Math.sin(a)*h,-r*0.9]);N.push(nn[0],nn[1],nn[2]);
      const sh=j===0?0.66+0.50*lb:j===1?0.82+0.12*lb:1.02;C.push([col[0]*sh,col[1]*sh,col[2]*sh]);}
  for(let j=0;j<rings.length-1;j++)for(let i=0;i<seg;i++){const q=j*(seg+1)+i;I.push(q,q+1,q+seg+1,q+1,q+seg+2,q+seg+1);}
  b.add(P,N,C,I,null,Wf);}
function hqVegTemplates(gl){const rng=makeRng(171),T={},sway=H=>q=>[Math.pow(clamp(-q[2]/H,0,1),1.5),0],up=b=>b.upload(gl,true)[0];
  const pc=[0.10,0.27,0.12],bc=[0.215,0.405,0.135],tris={};
  const trunk=(b,h,r0,r1,seg)=>{const t=gCone(0,r0,h,r1,seg,false);b.add(t.P,t.N,[0.30,0.22,0.14],t.I,{R:UPX},()=>[0,1]);};
  const lobes=(b,c0,R0,n,rl,out,col,H)=>{const m=gCrown(R0,12,7,0.13,rng,col);b.add(m.P,m.N,m.C,m.I,{T:c0},sway(H));
    for(let i=0;i<n;i++){const az=(i+rng()*0.7)/n*6.283,el=(0.12+0.85*rng())*(i%2?0.55:1),k=0.8+0.35*rng(),l=gCrown([rl*k,rl*k*0.94,rl*k*0.82],8,5,0.20,rng,col);
      b.add(l.P,l.N,l.C,l.I,{R:rotZ(rng()*6.283),T:[c0[0]+Math.cos(az)*Math.cos(el)*out*R0[0],c0[1]+Math.sin(az)*Math.cos(el)*out*R0[1],c0[2]-Math.sin(el)*out*R0[2]*0.9]},sway(H));}};
  {const b=new MB();trunk(b,2.2,0.22,0.15,6);for(let i=0;i<6;i++)hqTier(b,1.3+i*1.1,2.3*(1-i/6.6)*(0.92+0.16*rng()),2.6-0.14*i,12,5+Math.floor(rng()*3),rng()*6.283,pc,sway(9));T.pine0=up(b);tris.pine0=T.pine0.n/3;}
  {const b=new MB();trunk(b,4.0,0.32,0.18,7);lobes(b,[0,0,-4.7],[2.25,2.2,2.05],6,1.45,0.62,bc,7);T.broad0=up(b);tris.broad0=T.broad0.n/3;}
  {const b=new MB();lobes(b,[0,0,-0.95],[1.55,1.4,1.15],3,0.85,0.60,[0.23,0.38,0.13],2.4);T.bush0=up(b);tris.bush0=T.bush0.n/3;}
  T.tris=tris;return T;}
/* the trees' contents (the manifest's veg part; a pack without it, or too few texture units, leaves the trees classic), and a level's settings */
const HQ_VEGS={p:null};
function hqVegCan(){const man=HQ.man;return !!(man&&man.veg&&man.veg.leaf&&man.veg.needle&&HQ.units>=HQ_VEG_UNIT+2&&R3.pr.inst);}
function hqVegReady(o){return !o||!hqVegCan()||!!HQ.veg;}
function hqVegPrepare(o){if(!o||!hqVegCan()||HQ.veg)return Promise.resolve();const gl=HQ.gl,man=HQ.man;
  if(!HQ_VEGS.p)HQ_VEGS.p=Promise.all([hqAsset(man.veg.leaf.c),hqAsset(man.veg.needle.c)]).then(imgs=>{
    HQ.veg={on:false,classic:R3.pr.inst,cur:null,prog:{},tpl:null,shape:0,mean:[man.veg.leaf.mean[0],man.veg.needle.mean[0]],tex:[{t:hqTexture(gl,imgs[0],HQ_VEG_UNIT),unit:HQ_VEG_UNIT},{t:hqTexture(gl,imgs[1],HQ_VEG_UNIT+1),unit:HQ_VEG_UNIT+1}]};});
  return HQ_VEGS.p;}
function hqVegApply(o){const V=HQ.veg,gl=HQ.gl;if(!V)return;if(!o){V.on=false;V.cur=null;R3.pr.inst=V.classic;return;}
  const sh=typeof HQ_SH==='object'&&HQ_SH.on,key=(o.scales>=2?'2':'1')+(o.flutter?'f':'')+(sh?'s':'');
  try{if(!V.prog[key]){const g=hqVegSrc(VS_INST,hqVegBase(),Object.assign({},o,{shadow:sh}));if(!g.ok)throw new Error('the tree shader has changed: '+g.miss.join(', '));
      const pr=glProg(gl,g.vs,g.fs);if(!gl.getProgramParameter(pr.p,gl.LINK_STATUS))throw new Error('tree program: '+gl.getProgramInfoLog(pr.p));
      for(const n of ['uHqFol','uHqVeg','uHqVS','uHqVK','uHqSM','uHqSV','uHqSK'])pr.u[n]=gl.getUniformLocation(pr.p,n);V.prog[key]=pr;}
    if(o.shape&&!V.tpl)V.tpl=hqVegTemplates(gl);}
  catch(e){console.warn('EC135 HQ: trees',e);HQ.err=String(e.message||e);V.on=false;V.cur=null;R3.pr.inst=V.classic;return;}
  const pr=V.prog[key],S=HQ_VEG_SET;gl.useProgram(pr.p);gl.uniform4f(pr.u.uHqVS,S.S[0],S.S[1],S.near[0],S.near[1]);gl.uniform1f(pr.u.uHqVeg,0);gl.uniform1i(pr.u.uHqFol,HQ_VEG_UNIT);
  const an=gl.getExtension('EXT_texture_filter_anisotropic')||gl.getExtension('WEBKIT_EXT_texture_filter_anisotropic');
  if(an&&!R3.soft){const a=Math.min(o.aniso||4,gl.getParameter(an.MAX_TEXTURE_MAX_ANISOTROPY_EXT));for(const x of V.tex){gl.activeTexture(gl.TEXTURE0+x.unit);gl.bindTexture(gl.TEXTURE_2D,x.t);gl.texParameterf(gl.TEXTURE_2D,an.TEXTURE_MAX_ANISOTROPY_EXT,a);}gl.activeTexture(gl.TEXTURE0);}
  V.on=true;V.cur=pr;V.shape=o.shape?1:0;R3.pr.inst=pr;}
/* the classic renderer's hook in drawForest: the shape to draw for k ('broad0', 'pine1', 'rock0' ...), and the kind told to the shader */
function hqVegKind(k){return /^(broad|bush)/.test(k)?1:/^pine/.test(k)?2:0;}
function hqVegTpl(k,m,pr,lite){const V=HQ.veg;if(typeof HQ_SH==='object'&&HQ_SH.pass)return V&&V.on&&V.shape&&V.tpl&&hqVegKind(k)&&V.tpl[k]||m;   // (2.54.0) drawn from the sun: the shape that is drawn from the eye, or a crown would shade its own lobes
  if(!V||!V.on||pr!==V.cur)return m;const gl=HQ.gl,kind=lite?0:hqVegKind(k);
  gl.uniform1f(pr.u.uHqVeg,kind?1:0);if(kind){gl.uniform1i(pr.u.uHqFol,HQ_VEG_UNIT+kind-1);gl.uniform3f(pr.u.uHqVK,HQ_VEG_SET.rim,HQ_VEG_SET.tr,V.mean[kind-1]);}
  return kind&&V.shape&&V.tpl&&V.tpl[k]||m;}
