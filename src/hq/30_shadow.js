/* SHADOWS THAT FALL ON THINGS (the high-quality build's step 3).
   Classic: a building's and a tree's shadow is its outline laid on the ground (2.11). It falls on nothing
   else: a house beside a taller one, a wall behind a tree, the trees inside a forest's edge, the aircraft
   passing through a hangar's shade are all lit as if they stood alone. Here:
   - before each frame the buildings and the trees are drawn once more from the sun, depth only, into a
     texture (hqPre, the classic renderer's hook before the aircraft): a square of 2 x range metres laid
     ahead of the eye, moved in whole texels so that the shadows' edges do not crawl;
   - the shaders for objects, buildings and trees (hqShadowSrc patches their text at the line that takes the
     sun's light) ask that texture whether the sun reaches a point: four samples, a bias that grows as the
     surface turns from the sun, fading out at the square's edge.
   The ground keeps its drawn shadows: they are exact outlines and reach further. The aircraft receives and
   does not cast into the texture (its own shadow on the ground is the classic one, the cue for the height).
   Needs depth textures (WEBGL_depth_texture; the panel lists it) and one more pass over the near scenery:
   the levels high and ultra only, and the first thing auto gives up when frames are late. */
const HQ_SH_UNIT=14,HQ_SH_DEPTH=900;   // the shadow texture's unit; m of depth along the sun the square holds
const HQ_SH_ANCH='float d=max(dot(n,uSun),0.0)*cloudShadow(vW.xy,-vW.z);';
const HQ_SH_GLSL=`uniform sampler2D uHqSM;uniform mat4 uHqSV;uniform vec4 uHqSK;
float hqShadow(vec3 w,float ndl){vec4 q=uHqSV*vec4(w,1.0);vec3 s=q.xyz*0.5+0.5;float e=max(abs(q.x),abs(q.y));if(uHqSK.y<=0.0||e>=1.0||s.z>=1.0||s.z<=0.0)return 1.0;
  float t=uHqSK.x*0.6,z=s.z-uHqSK.w*(1.0+2.5*(1.0-ndl));
  float lit=step(z,texture2D(uHqSM,s.xy+vec2(-t,-t)).r)+step(z,texture2D(uHqSM,s.xy+vec2(t,-t)).r)+step(z,texture2D(uHqSM,s.xy+vec2(-t,t)).r)+step(z,texture2D(uHqSM,s.xy+vec2(t,t)).r);
  return mix(1.0,lit*0.25,uHqSK.y*(1.0-smoothstep(0.82,1.0,e)));}
`;
function hqShadowSrc(fs){const m='void main(){';if(fs.split(HQ_SH_ANCH).length!==2||fs.split(m).length!==2)return {ok:false,src:fs};
  return {ok:true,src:fs.replace(m,HQ_SH_GLSL+m).replace(HQ_SH_ANCH,HQ_SH_ANCH+'float hqS=hqShadow(vW,max(dot(n,uSun),0.0));d*=hqS;')};}
const HQ_SH={on:false,can:null,size:0,range:0,fbo:null,tex:null,rb:null,pStat:null,pInst:null,lit:null,classic:null,vp:null,pass:false,bias:0.35,strength:0.9};
function hqShadowCan(){const S=HQ_SH;if(S.can===null){const gl=HQ.gl;S.can=!!(gl&&gl.getExtension('WEBGL_depth_texture')&&HQ.units>HQ_SH_UNIT&&R3.ext);}return S.can;}
/* the square the texture covers: its middle ahead of the eye, snapped to whole texels across the light; returns the sun's view-projection */
function hqShadowBox(eye,fwd,sun,range,size){const f=[-sun[0],-sun[1],-sun[2]],fh=vnorm([fwd[0],fwd[1],1e-4]),c=[eye[0]+fh[0]*range*0.55,eye[1]+fh[1]*range*0.55,eye[2]];
  const up=Math.abs(f[2])>0.99?[1,0,0]:[0,0,-1],r=vnorm(vcross(f,up)),u=vcross(r,f),ts=2*range/size,dx=Math.floor(vdot(c,r)/ts)*ts-vdot(c,r),dy=Math.floor(vdot(c,u)/ts)*ts-vdot(c,u),D=HQ_SH_DEPTH;
  const C=[c[0]+r[0]*dx+u[0]*dy-f[0]*D/2,c[1]+r[1]*dx+u[1]*dy-f[1]*D/2,c[2]+r[2]*dx+u[2]*dy-f[2]*D/2];
  return m4mul(new Float32Array([1/range,0,0,0, 0,1/range,0,0, 0,0,-2/D,0, 0,0,-1,1]),m4view(C,f,up));}
function hqShadowTarget(size){const S=HQ_SH,gl=HQ.gl;if(S.fbo&&S.size===size)return;if(S.tex)gl.deleteTexture(S.tex);if(S.fbo)gl.deleteFramebuffer(S.fbo);if(S.rb){gl.deleteRenderbuffer(S.rb);S.rb=null;}
  S.tex=gl.createTexture();gl.activeTexture(gl.TEXTURE0+HQ_SH_UNIT);gl.bindTexture(gl.TEXTURE_2D,S.tex);gl.texImage2D(gl.TEXTURE_2D,0,gl.DEPTH_COMPONENT,size,size,0,gl.DEPTH_COMPONENT,gl.UNSIGNED_SHORT,null);
  for(const [k,v] of [[gl.TEXTURE_MIN_FILTER,gl.NEAREST],[gl.TEXTURE_MAG_FILTER,gl.NEAREST],[gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE],[gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE]])gl.texParameteri(gl.TEXTURE_2D,k,v);gl.activeTexture(gl.TEXTURE0);
  S.fbo=gl.createFramebuffer();gl.bindFramebuffer(gl.FRAMEBUFFER,S.fbo);gl.framebufferTexture2D(gl.FRAMEBUFFER,gl.DEPTH_ATTACHMENT,gl.TEXTURE_2D,S.tex,0);
  if(gl.checkFramebufferStatus(gl.FRAMEBUFFER)!==gl.FRAMEBUFFER_COMPLETE){S.rb=gl.createRenderbuffer();gl.bindRenderbuffer(gl.RENDERBUFFER,S.rb);gl.renderbufferStorage(gl.RENDERBUFFER,gl.RGBA4,size,size);gl.framebufferRenderbuffer(gl.FRAMEBUFFER,gl.COLOR_ATTACHMENT0,gl.RENDERBUFFER,S.rb);}   // (some drivers want a colour target beside the depth)
  const ok=gl.checkFramebufferStatus(gl.FRAMEBUFFER)===gl.FRAMEBUFFER_COMPLETE;gl.bindFramebuffer(gl.FRAMEBUFFER,null);if(!ok)throw new Error('the shadow texture cannot be drawn into');S.size=size;}
function hqShadowApply(o){const S=HQ_SH,gl=HQ.gl;if(!S.classic)S.classic={lit:R3.pr.lit};
  const off=()=>{S.on=false;R3.pr.lit=S.classic.lit;};   /* (the building program: hqBldSelect, 40_build.js, which puts the shadows and the materials together) */ if(!o||!hqShadowCan()){off();return;}
  try{if(!S.pStat){const prec=GLSL_PREC;S.pStat=glProg(gl,'attribute vec3 aP;uniform mat4 uMVP;void main(){gl_Position=uMVP*vec4(aP,1.0);}',prec+'void main(){gl_FragColor=vec4(1.0);}');
      S.pInst=glProg(gl,VS_INST,prec+'varying vec3 vN;varying vec3 vC;varying vec3 vW;varying float vA;void main(){gl_FragColor=vec4(vN+vC+vW,vA);}');   // (the varyings read, so that the attributes behind them stay and the classic drawing finds them)
      const mk=(vs,fs,cl)=>{const g=hqShadowSrc(fs);if(!g.ok)throw new Error('a shader the shadows are worked into has changed');const pr=glProg(gl,vs,g.src);for(const k in cl)if(!(k in pr))pr[k]=cl[k];for(const n of ['uHqSM','uHqSV','uHqSK'])pr.u[n]=gl.getUniformLocation(pr.p,n);return pr;};
      S.lit=mk(VS_LIT,FS_LIT,S.classic.lit);}
    hqShadowTarget(Math.min(o.size,gl.getParameter(gl.MAX_TEXTURE_SIZE),gl.getParameter(gl.MAX_RENDERBUFFER_SIZE)));S.range=o.range;S.on=true;R3.pr.lit=S.lit;}
  catch(e){console.warn('EC135 HQ: shadows',e);HQ.err=String(e.message||e);S.can=false;off();}}
/* the classic renderer's hook before the aircraft is drawn: the texture for this frame, and where it lies, told to the shaders that ask it */
function hqPre(lite){const S=HQ_SH,gl=HQ.gl;if(!gl||!S.classic)return;const act=S.on&&!lite&&HQ.state==='ok';
  if(act){const c=R3.cam;S.vp=hqShadowBox(c.pos,c.f,R3.shSun||R3.sun,S.range,S.size);
    const vpKeep=R3.vp,instKeep=R3.pr.inst,view=gl.getParameter(gl.VIEWPORT),sc=gl.isEnabled(gl.SCISSOR_TEST);
    gl.bindFramebuffer(gl.FRAMEBUFFER,S.fbo);gl.viewport(0,0,S.size,S.size);gl.disable(gl.SCISSOR_TEST);gl.colorMask(false,false,false,false);gl.depthMask(true);gl.clear(gl.DEPTH_BUFFER_BIT);
    gl.enable(gl.POLYGON_OFFSET_FILL);gl.polygonOffset(1.5,3);R3.vp=S.vp;const P=frustumPlanes(S.vp);
    try{for(const m of sceneVisible(P))drawMesh(S.pStat,m,M4I);R3.pr.inst=S.pInst;S.pass=true;drawForest(P,c.pos,false,S.range*2.2);}
    finally{S.pass=false;R3.pr.inst=instKeep;R3.vp=vpKeep;gl.disable(gl.POLYGON_OFFSET_FILL);gl.bindFramebuffer(gl.FRAMEBUFFER,null);gl.viewport(view[0],view[1],view[2],view[3]);if(sc)gl.enable(gl.SCISSOR_TEST);gl.colorMask(true,true,true,true);}}
  const V=HQ.veg,B=typeof HQ_BLD==='object'?HQ_BLD.cur:null;for(const pr of [S.lit,B&&B.u.uHqSV?B:null,V&&V.cur&&V.cur.u.uHqSV?V.cur:null]){if(!pr)continue;gl.useProgram(pr.p);gl.uniform4f(pr.u.uHqSK,1/Math.max(S.size,1),act?S.strength:0,0,S.bias/HQ_SH_DEPTH);gl.uniform1i(pr.u.uHqSM,HQ_SH_UNIT);if(act)gl.uniformMatrix4fv(pr.u.uHqSV,false,S.vp);}}
