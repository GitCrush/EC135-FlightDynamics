/* THE GROUND'S MATERIALS (the high-quality build's step 1; see 05_core.js for what it does and why). */
const HQ_GROUND=['grass','forest','rock','paved'],HQ_UNIT0=4;   // the ground's materials, in the order of their texture units: colour maps from unit 4, normal maps after them (the classic renderer uses 0 to 2)
/* The classic ground shader with the materials worked in: text in, text out, so the tests can see that every
   place this needs is still there (the classic shader changes; a missing anchor must fail a test, not a frame).
   relief: the normal maps too. */
const HQ_ANCHORS={
  uniforms:'uniform sampler2D uShore;',
  detail:'  col*=1.0+(nX.b-0.5)*0.20+(nX.g-0.5)*0.08+(nX.a-0.5)*0.16*(1.0-paved);',
  light:'  float d=max(dot(n,uSun),0.0)*cloudShadow(p,alt);'};
function hqGroundSrc(fs,relief,scales){const three=scales===undefined||scales>=3,miss=Object.keys(HQ_ANCHORS).filter(k=>fs.split(HQ_ANCHORS[k]).length!==2);if(miss.length)return {ok:false,miss,src:fs};
  const U='uniform sampler2D uHqC0,uHqC1,uHqC2,uHqC3'+(relief?',uHqN0,uHqN1,uHqN2,uHqN3':'')+';uniform vec3 uHqM0,uHqM1,uHqM2,uHqM3,uHqS,uHqK;uniform vec4 uHqD;uniform vec2 uHqE;uniform float uHqR;';
  const D=`  vec2 hqN=vec2(0.0);
  {float wR=clamp(smoothstep(mix(0.10,0.045,hiA),mix(0.20,0.09,hiA),slope)+smoothstep(560.0,720.0,alt+(nB.b-0.5)*90.0)*0.7,0.0,1.0),wF=smoothstep(0.5,0.65,fd)*(1.0-wR),wG=max(1.0-wR-wF,0.0);
   vec2 u1=p/uHqS.x,u2=mat2(0.8,-0.6,0.6,0.8)*p/uHqS.y+vec2(0.37,0.11),u3=mat2(0.28,0.96,-0.96,0.28)*p/uHqS.z+vec2(0.71,0.43);
   vec3 d1=texture2D(uHqC0,u1).rgb/uHqM0*wG+texture2D(uHqC1,u1).rgb/uHqM1*wF+texture2D(uHqC2,u1).rgb/uHqM2*wR;d1=mix(d1,texture2D(uHqC3,u1).rgb/uHqM3,paved);
   vec3 d2=texture2D(uHqC0,u2).rgb/uHqM0*(wG+wF)+texture2D(uHqC2,u2).rgb/uHqM2*wR;d2=mix(d2,texture2D(uHqC3,u2).rgb/uHqM3,paved);
${three?`   vec3 d3=mix(texture2D(uHqC0,u3).rgb/uHqM0*(wG+wF)+texture2D(uHqC2,u3).rgb/uHqM2*wR,vec3(1.0),paved);`:`   vec3 d3=vec3(1.0);`}
   float k1=1.0-smoothstep(uHqD.x,uHqD.y,dist),k2=1.0-smoothstep(uHqD.z,uHqD.w,dist),k3=1.0-smoothstep(uHqE.x,uHqE.y,dist);
   col*=mix(vec3(1.0),d1,k1*uHqK.x)*mix(vec3(1.0),d2,k2*uHqK.y)*mix(vec3(1.0),d3,k3*uHqK.z);
${relief?`   vec3 nm=(texture2D(uHqN0,u1).xyz*2.0-1.0)*wG+(texture2D(uHqN1,u1).xyz*2.0-1.0)*wF+(texture2D(uHqN2,u1).xyz*2.0-1.0)*wR;nm=mix(nm,texture2D(uHqN3,u1).xyz*2.0-1.0,paved);
   hqN=nm.xy*k1*uHqR;`:''}}
`;
  const L='  n=normalize(n+vec3(hqN,0.0));\n';   // the material's relief: the map's x along north, its y along east, on ground that is near enough level
  let s=fs.replace(HQ_ANCHORS.uniforms,HQ_ANCHORS.uniforms+U).replace(HQ_ANCHORS.detail,D+HQ_ANCHORS.detail).replace(HQ_ANCHORS.light,L+HQ_ANCHORS.light);
  return {ok:true,miss:[],src:s};}
/* what the shader is given: the three tiles' sizes (m), their strengths, the distances the near and the middle one fade over (m), the wide one's, the relief's strength */
const HQ_SET={S:[2.6,11,47],K:[1.0,0.7,0.45],D:[25,140,90,500],E:[350,1400],R:0.9};
function hqTexture(gl,img,unit){const t=gl.createTexture();gl.activeTexture(gl.TEXTURE0+unit);gl.bindTexture(gl.TEXTURE_2D,t);gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL,false);
  gl.texImage2D(gl.TEXTURE_2D,0,gl.RGB,gl.RGB,gl.UNSIGNED_BYTE,img);gl.generateMipmap(gl.TEXTURE_2D);
  gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_S,gl.REPEAT);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_T,gl.REPEAT);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR_MIPMAP_LINEAR);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAG_FILTER,gl.LINEAR);
  const an=gl.getExtension('EXT_texture_filter_anisotropic')||gl.getExtension('WEBKIT_EXT_texture_filter_anisotropic');if(an&&R3.aniso>1)gl.texParameterf(gl.TEXTURE_2D,an.TEXTURE_MAX_ANISOTROPY_EXT,R3.aniso);
  gl.activeTexture(gl.TEXTURE0);return t;}
function hqProgram(gl,relief,scales){const g=hqGroundSrc(FS_GND,relief,scales);if(!g.ok)throw new Error('the ground shader has changed: '+g.miss.join(', '));
  const pr=glProg(gl,VS_LIT,g.src);if(!gl.getProgramParameter(pr.p,gl.LINK_STATUS))throw new Error('ground program: '+gl.getProgramInfoLog(pr.p));
  gl.useProgram(pr.p);const u=n=>gl.getUniformLocation(pr.p,n);
  HQ_GROUND.forEach((m,i)=>{gl.uniform1i(u('uHqC'+i),HQ_UNIT0+i);if(relief)gl.uniform1i(u('uHqN'+i),HQ_UNIT0+4+i);gl.uniform3fv(u('uHqM'+i),HQ.man.ground[m].mean.map(v=>Math.max(v,0.02)));});
  gl.uniform3fv(u('uHqS'),HQ_SET.S);gl.uniform3fv(u('uHqK'),HQ_SET.K);gl.uniform4fv(u('uHqD'),HQ_SET.D);gl.uniform2fv(u('uHqE'),HQ_SET.E);gl.uniform1f(u('uHqR'),HQ_SET.R);return pr;}
/* the ground's contents (the colour maps for any level with the ground, the normal maps for the relief), and a level's settings (o; null for classic) */
const HQ_GND={c:null,n:null,classic:null};
function hqGroundRelief(o){return !!(o&&o.relief&&HQ.units>=HQ_UNIT0+8);}
function hqGroundReady(o){return !o||(HQ_GND.c===true&&(!hqGroundRelief(o)||HQ_GND.n===true));}
function hqGroundPrepare(o){if(!o)return Promise.resolve();const gl=HQ.gl,man=HQ.man,G=HQ_GND,ps=[];for(const m of HQ_GROUND)if(!man.ground[m])return Promise.reject(new Error('the manifest lacks the ground material '+m));
  const grp=(key,f,u0)=>{if(G[key]===null)G[key]=Promise.all(HQ_GROUND.map(m=>hqAsset(man.ground[m][f]))).then(imgs=>{imgs.forEach((im,i)=>HQ.tex.push({t:hqTexture(gl,im,u0+i),unit:u0+i}));G[key]=true;});if(G[key]!==true)ps.push(G[key]);};
  grp('c','c',HQ_UNIT0);if(hqGroundRelief(o))grp('n','n',HQ_UNIT0+4);return Promise.all(ps);}
function hqGroundApply(o){const gl=HQ.gl;if(!HQ_GND.classic)HQ_GND.classic=R3.pr.gndFull;if(!o){R3.pr.gndFull=HQ_GND.classic;return;}
  const relief=hqGroundRelief(o),key=(relief?'r':'c')+o.scales;
  try{if(!HQ.prog[key])HQ.prog[key]=hqProgram(gl,relief,o.scales);R3.pr.gndFull=HQ.prog[key];}catch(e){console.warn('EC135 HQ: ground',e);HQ.err=String(e.message||e);R3.pr.gndFull=HQ_GND.classic;return;}
  const an=gl.getExtension('EXT_texture_filter_anisotropic')||gl.getExtension('WEBKIT_EXT_texture_filter_anisotropic');   // the filter's limit for this level, within what the adapter has (not in software: it costs most there)
  if(an&&!R3.soft){const a=Math.min(o.aniso||8,gl.getParameter(an.MAX_TEXTURE_MAX_ANISOTROPY_EXT));for(const x of HQ.tex){gl.activeTexture(gl.TEXTURE0+x.unit);gl.bindTexture(gl.TEXTURE_2D,x.t);gl.texParameterf(gl.TEXTURE_2D,an.TEXTURE_MAX_ANISOTROPY_EXT,a);}gl.activeTexture(gl.TEXTURE0);}}
