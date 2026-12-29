/* ═══════════════ RENDERER (WebGL 1, no dependencies) ═══════════════
   Everything is drawn in NED world coordinates; the camera basis is
   built from forward/up vectors, so no axis conversion happens outside
   this file. The ground is one mesh with a procedural shader in world
   coordinates: fields with crop rows and hedges, the airfield (runway,
   taxiway, apron, pad markings), roads, the lake, forest floor and rock
   on the slopes. A hovering pilot looks at ground texture drifting under
   the nose, and only a per-fragment texture is fine enough for that. The
   sky is a dome with a cloud layer projected on a plane at 1500 m, so
   clouds give an altitude and drift cue. The rotor is drawn from the
   live blade states (azimuth, flap angle, coning) and the shadow on the
   ground is the height cue it is in the real aircraft. */
const R3={gl:null,pr:{},m:{},w:1,h:1,vp:null,cam:{pos:[0,0,-3],f:[1,0,0],u:[0,0,-1],chaseYaw:0,chaseEl:0.32,lastView:null},time:0,turb:0};
/* World coordinates in metres reach 4000: the fragment shaders need
   highp (mediump is a 16-bit float on Apple and mobile GPUs, useless
   beyond a few hundred metres), and the hash must not feed sin() with
   huge arguments. */
const GLSL_PREC=`#ifdef GL_FRAGMENT_PRECISION_HIGH
precision highp float;
#else
precision mediump float;
#endif
`;
const GLSL_COMMON=`
float h(vec2 p){p=mod(p,4096.0);vec3 q=fract(vec3(p.xyx)*vec3(0.1031,0.1030,0.0973));q+=dot(q,q.yzx+33.33);return fract((q.x+q.y)*q.z);}
float vn(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.0-2.0*f);return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x),f.y);}
float fbm(vec2 p){return 0.5*vn(p)+0.25*vn(p*2.03+1.7)+0.125*vn(p*4.1+3.1)+0.0625*vn(p*8.3+5.2);}
float seg(vec2 p,vec2 a,vec2 b){vec2 pa=p-a,ba=b-a;float t=clamp(dot(pa,ba)/dot(ba,ba),0.0,1.0);return length(pa-ba*t);}
`;
/* (2.53.0) HAZE WITH DEPTH. The haze was one density everywhere: a hill 3 km off was as veiled from 3000 ft as
   from the ground, and a valley no hazier than the ridge above it. Haze lies low: its density falls with height
   as exp(-h / HAZE_H). hazeG is that density's mean along the line from the eye (height hc) to what is seen (hf):
   1 along the ground, so the visibility set in the weather is still the visibility there; 0.78 level at 1000 ft;
   0.63 looking down from 4000 ft, so the land below is clearer than the distance, and peaks stand out of it.
   In all four shaders that veil with distance (objects, buildings, ground, water); the sky is as it was. */
/* (2.56.0) the measures of a flat-roofed block's wall (materials 9 and 10 in FS_BLD): the ground floor's height, a floor, a bay. The shader draws
   the windows by them in world coordinates, and what is built on such a wall (balconies, an entrance) is placed by the same numbers. */
const FAC={g0:3.8,fh:3.0,bw:3.2,g0r:4.2,fhr:3.6,bwr:1.5};
const HAZE_H=1200;   // m: the height over which the haze thins to 37 %
function hazeG(hc,hf){hc=Math.max(hc,0)/HAZE_H;const d=Math.max(hf,0)/HAZE_H-hc,k=Math.abs(d)<0.5?1-d*(0.5-d*(0.1667-d*0.0417)):(1-Math.exp(-d))/d;return Math.exp(-hc)*k;}   // as the shaders compute it (the series near d = 0: a difference of two exponentials has no digits left there)
const GLSL_HAZE=`float hazeG(float hc,float hf){hc=max(hc,0.0)/${HAZE_H}.0;float d=max(hf,0.0)/${HAZE_H}.0-hc,k=abs(d)<0.5?1.0-d*(0.5-d*(0.1667-d*0.0417)):(1.0-exp(-d))/d;return exp(-hc)*k;}
`;
const VS_LIT=`attribute vec3 aP;attribute vec3 aN;attribute vec3 aC;uniform mat4 uMVP;uniform mat4 uM;varying vec3 vN;varying vec3 vC;varying vec3 vW;
void main(){vec4 w=uM*vec4(aP,1.0);vW=w.xyz;vN=normalize(mat3(uM)*aN);vC=aC;gl_Position=uMVP*vec4(aP,1.0);}`;
const FS_LIT=`${GLSL_PREC}${GLSL_HAZE}varying vec3 vN;varying vec3 vC;varying vec3 vW;uniform vec3 uSun;uniform vec3 uCam;uniform float uAlpha;uniform vec3 uFog;uniform float uSpec;uniform float uFogK;
uniform vec3 uSunC;uniform vec3 uAmbC;uniform float uCloud;uniform vec2 uWind;uniform float uT;uniform sampler2D uNoise;
float cloudShadow(vec2 p,float alt){vec2 uv=p+uSun.xy/max(-uSun.z,0.12)*(1500.0-alt)-uWind*uT;float k=dot(texture2D(uNoise,uv/13600.0),vec4(0.5,0.25,0.125,0.0625));return 1.0-0.6*smoothstep(0.55-uCloud*0.25,0.75-uCloud*0.2,k)*step(0.01,uCloud);}   // the sky's own cloud field, met along the sun's ray at the cloud base (1500 m), drifting with the wind
void main(){vec3 n=normalize(vN);float d=max(dot(n,uSun),0.0)*cloudShadow(vW.xy,-vW.z);float amb=mix(0.30,0.52,clamp(-n.z*0.5+0.5,0.0,1.0));
  vec3 c=vC*(amb*uAmbC+0.62*d*uSunC);
  if(uSpec>0.0){vec3 v=normalize(uCam-vW);float sp=pow(max(dot(reflect(-uSun,n),v),0.0),28.0);c+=uSunC*sp*uSpec*step(0.0,dot(n,uSun));}   // painted metal and glass catch the sun
  float dist=length(vW-uCam);float f=1.0-exp(-dist*uFogK*hazeG(-uCam.z,-vW.z));c=mix(c,uFog,f);gl_FragColor=vec4(c,uAlpha);}`;
/* (2.33.0) The buildings' own shader: the scenery's static meshes carry in aT the ground's z under each vertex and a
   material (0: no shadow, 1: plain, 2: a wall with windows, 3: a glass facade, 4: a house, windows on the ground floor only; (2.51.0) 5 roof tiles, 6 boards, 7 plaster and stone, 8 window glass; (2.56.0) 9 a block's wall with its windows, 10 a wall of glass bands). A wall's windows are drawn in the
   shader, by the height over the ground (floors of 3.2 m) and the distance along the wall (bays of 2.9 m): the
   panes dark with a little of the sky in them, each its own shade, a glint of the sun on the glass; filtered by
   the pixel's footprint, so from afar a wall is its mean. Until 2.32 every floor's band of windows was a box of its
   own (a third of the town's triangles) and one flat colour. At dusk (uNight) four windows in ten are lit. */
const VS_BLD=`attribute vec3 aP;attribute vec3 aN;attribute vec3 aC;attribute vec2 aT;uniform mat4 uMVP;varying vec3 vN;varying vec3 vC;varying vec3 vW;varying vec2 vT;
void main(){vW=aP;vN=aN;vC=aC;vT=aT;gl_Position=uMVP*vec4(aP,1.0);}`;
const FS_BLD=`#extension GL_OES_standard_derivatives : enable
${GLSL_PREC}${GLSL_HAZE}varying vec3 vN;varying vec3 vC;varying vec3 vW;varying vec2 vT;uniform vec3 uSun;uniform vec3 uCam;uniform float uAlpha;uniform vec3 uFog;uniform float uFogK;
uniform vec3 uSunC;uniform vec3 uAmbC;uniform float uCloud;uniform vec2 uWind;uniform float uT;uniform sampler2D uNoise;uniform float uNight;
float h(vec2 p){p=mod(p,4096.0);vec3 q=fract(vec3(p.xyx)*vec3(0.1031,0.1030,0.0973));q+=dot(q,q.yzx+33.33);return fract((q.x+q.y)*q.z);}
float cloudShadow(vec2 p,float alt){vec2 uv=p+uSun.xy/max(-uSun.z,0.12)*(1500.0-alt)-uWind*uT;float k=dot(texture2D(uNoise,uv/13600.0),vec4(0.5,0.25,0.125,0.0625));return 1.0-0.6*smoothstep(0.55-uCloud*0.25,0.75-uCloud*0.2,k)*step(0.01,uCloud);}
void main(){vec3 n=normalize(vN),c=vC;float dist=length(vW-uCam),em=0.0,sp=0.0;
  vec2 q=vec2(dot(vW.xy,vec2(-n.y,n.x))/2.9,(vT.x-vW.z)/3.2);
#ifdef GL_OES_standard_derivatives
  vec2 fq=max(fwidth(q),vec2(1e-4));
#else
  vec2 fq=vec2(max(dist*0.0007,1e-4));
#endif
  if(vT.y>1.5&&vT.y<4.5&&abs(n.z)<0.3){float gl=step(2.5,vT.y)*step(vT.y,3.5);vec2 f=fract(q),hw=mix(vec2(0.30,0.25),vec2(0.46,0.33),gl);
    float fade=1.0-smoothstep(0.35,0.9,max(fq.x,fq.y)),cov=4.0*hw.x*hw.y;
    float w=clamp((hw.x-abs(f.x-0.5))/fq.x+0.5,0.0,1.0)*clamp((hw.y-abs(f.y-0.53))/fq.y+0.5,0.0,1.0)*step(0.0,q.y)*(vT.y>3.5?step(q.y,1.0):1.0),r=mix(0.5,h(floor(q)+vec2(3.7,9.1)),fade);
    w=mix(cov,w,fade);vec3 v=(uCam-vW)/dist;
    c=mix(c,mix(mix(vec3(0.07,0.09,0.12),vec3(0.10,0.17,0.25),gl),uFog,0.14+0.30*r+0.25*gl),w);
    sp=pow(max(dot(reflect(-uSun,n),v),0.0),24.0)*w*(0.35+0.45*gl)*step(0.0,dot(n,uSun));
    em=uNight*mix(cov*0.38,w*step(0.62,r),fade)*(0.75+0.5*fract(r*7.3));}
  if(vT.y>4.5){vec2 hn=n.xy/max(length(n.xy),1e-3);float u=dot(vW.xy,vec2(-hn.y,hn.x)),hg=vT.x-vW.z;   // (2.51.0) what a house is made of: 5 roof tiles, 6 boards, 7 plaster and stone, 8 window glass
    if(vT.y<5.5){vec2 t=vec2(u/0.26,vW.z/max(sqrt(1.0-n.z*n.z),0.3)/0.34);t.x+=0.5*mod(floor(t.y),2.0);vec2 f=fract(t);float fd=1.0-smoothstep(0.30,0.85,dist*0.0045);   // courses down the slope, each tile under the one above it, every other course shifted; their mean from some 190 m
      c*=mix(1.0,(0.80+0.30*f.y)*(1.0-0.28*step(f.x,0.08))*(0.86+0.28*h(floor(t))),fd)*(0.92+0.16*h(floor(t*0.11)+vec2(5.0,2.0)));}
    else if(vT.y<6.5){float bq=u/0.17,fd=1.0-smoothstep(0.30,0.85,dist*0.008);c*=mix(1.0,(0.84+0.30*h(vec2(floor(bq),3.0)))*(1.0-0.40*step(fract(bq),0.07)),fd)*(0.88+0.12*smoothstep(0.0,2.5,hg));}   // upright boards, each its own brown, a dark joint; greyer toward the ground
    else if(vT.y<7.5){float g=dot(texture2D(uNoise,vec2(u,vW.z)/7.0).rg,vec2(0.6,0.4));c*=(0.93+0.12*g)*(0.88+0.12*smoothstep(0.0,1.2,hg));}   // plaster: mottled, weathered at the foot
    else if(vT.y<8.5){vec3 v=(uCam-vW)/dist;float r=h(floor(vec2(u*0.9,vW.z*0.7))+vec2(1.7,4.1));c=mix(vec3(0.07,0.09,0.12),uFog,0.16+0.30*r);
      sp=pow(max(dot(reflect(-uSun,n),v),0.0),24.0)*0.5*step(0.0,dot(n,uSun));em=uNight*step(0.6,r)*(0.75+0.5*fract(r*7.3));}
    else if(abs(n.z)<0.3){   // (2.56.0) the walls of flat-roofed blocks: 9 flats and offices, window by window; 10 bands of glass between white panels (the hospital). FAC holds their measures for the shader and for what is built on them
      float rb=step(9.5,vT.y),g0=mix(${FAC.g0.toFixed(2)},${FAC.g0r.toFixed(2)},rb),fh=mix(${FAC.fh.toFixed(2)},${FAC.fhr.toFixed(2)},rb),bw=mix(${FAC.bw.toFixed(2)},${FAC.bwr.toFixed(2)},rb);
      float up=step(g0,hg),fl=floor((hg-g0)/fh),y=fract((hg-g0)/fh),bi=floor(u/bw),x=fract(u/bw),r=h(vec2(bi,fl)+vec2(11.3,4.7)),fd=1.0-smoothstep(0.25,0.8,dist*0.0022);   // a floor, a bay, the window's own number; fd: the fine lines to some 350 m
      float y0=mix(0.30,0.27,rb),y1=mix(0.80,0.70,rb),wx=mix(step(0.20,x)*step(x,0.80),1.0,rb),win=wx*step(y0,y)*step(y,y1)*up;   // the opening: a window in its bay, or the band right along
      float gx=fract(u/3.6),shop=(1.0-up)*step(0.5,hg)*step(hg,g0-0.9)*step(0.08,gx)*step(gx,0.92);   // the ground floor: wide panes between piers
      float sill=wx*step(y0-0.045,y)*step(y,y0)*up;
      c*=mix(1.0,(1.0-0.20*step(y,0.035)*up)*(1.0-0.30*sill),fd)*mix(0.74,1.0,up)*(1.0+0.10*(1.0-up)*step(g0-0.9,hg))*(0.95+0.10*h(vec2(bi,3.0)));   // the wall: a line a floor, the sill's shadow, the ground floor darker under a lighter band, bay by bay a shade
      if(max(win,shop)>0.5){vec3 v=(uCam-vW)/dist;float ym=0.5*(y0+y1),fx=mix(abs(x-0.5)/0.30,0.0,rb),fy=abs(y-ym)/(0.5*(y1-y0));
        float frame=win*step(0.88,max(fx,fy))*fd,mull=rb*win*step(x,0.09)*fd+shop*step(0.93,abs(gx-0.5)/0.42)*fd,blind=win*step(0.35,r)*step(1.0-0.75*r*r,(y-y0)/(y1-y0))*(1.0-0.5*rb);   // frames; a blind drawn part of the way down in two windows of three
        vec3 gc=mix(vec3(0.07,0.09,0.12),uFog,0.16+0.30*r);gc=mix(gc,vC*1.05+0.05,blind*0.85);gc=mix(gc,vec3(0.88,0.88,0.86),max(frame,mull));c=gc;
        sp=pow(max(dot(reflect(-uSun,n),v),0.0),24.0)*0.45*step(0.0,dot(n,uSun))*(1.0-blind)*(1.0-max(frame,mull));
        em=uNight*step(mix(0.55,0.35,rb),h(vec2(bi,fl)+vec2(2.2,8.8)))*(0.7+0.5*fract(r*7.3))*(1.0-0.6*blind)*(1.0-max(frame,mull));}}}
  float d=max(dot(n,uSun),0.0)*cloudShadow(vW.xy,-vW.z);float amb=mix(0.30,0.52,clamp(-n.z*0.5+0.5,0.0,1.0));
  c=c*(amb*uAmbC+0.62*d*uSunC)+uSunC*sp+vec3(1.0,0.78,0.46)*em;
  float f=1.0-exp(-dist*uFogK*hazeG(-uCam.z,-vW.z));gl_FragColor=vec4(mix(c,uFog,f),uAlpha);}`;
/* Shadows of the scenery (2.11): the static meshes (buildings, the village, the farms, pylons) carry the ground's z
   under each vertex in aT.x (the mesh builder's wDefault; aT.y = 0 marks pieces without a shadow, the wires);
   each vertex goes down the sun's ray to that plane, then a little toward the eye (at most 2.5 m, along the line
   of sight, so nothing moves on the screen) so the coarse ground mesh does not swallow it. A mesh without the
   attribute (the turbines' rotors, the cars) gets the plane as a constant (pr.aTconst). The trees: the instanced
   shapes projected on the tangent plane at the foot (the ground's gradient, packed into aI2.w per 30 m cell),
   fading out between uBand.x and .y. All of it on the stencil with the aircraft's shadow: a pixel darkened once. */
const VS_SHD=`attribute vec3 aP;attribute vec2 aT;uniform mat4 uMVP;uniform mat4 uM;uniform vec3 uSun;uniform vec3 uCam;varying float vA;
void main(){vec4 w=uM*vec4(aP,1.0);vec3 p=w.xyz;if(aT.y<0.5){gl_Position=vec4(2.0,2.0,2.0,1.0);vA=0.0;return;}
  p-=uSun*((p.z-aT.x)/uSun.z);vec3 d=uCam-p;float l=length(d);p+=d*min(0.004,2.5/max(l,1.0));vA=1.0;gl_Position=uMVP*vec4(p,1.0);}`;
const VS_INST_SHD=`attribute vec3 aP;attribute vec4 aI0;attribute vec4 aI1;attribute vec4 aI2;uniform mat4 uMVP;uniform vec3 uSun;uniform vec3 uCam;uniform vec3 uEye;uniform vec2 uBand;uniform float uK;varying float vA;
float zk(float z,float k){float hgt=-z;return k>1.6?-(hgt<2.9?hgt*0.45:1.3+(hgt-2.9)*(7.0*k-1.3)/4.1):z*k;}
void main(){vec2 cs=aI1.xy;float kz=abs(aI2.x),s=aI0.w*uK;vec3 F=aI0.xyz;float dd=length(F-uEye);
  float a=(1.0-smoothstep(uBand.x,uBand.y,dd))*step(0.0,aI2.x);if(a<0.01){gl_Position=vec4(2.0,2.0,2.0,1.0);vA=0.0;return;}
  vec3 p=vec3(cs.x*aP.x-cs.y*aP.y,cs.y*aP.x+cs.x*aP.y,zk(aP.z,kz))*s+F;
  float w=aI2.w,ga=floor(w/4096.0),gb=w-ga*4096.0,gn=ga/4095.0*4.0-2.0,ge=gb/4095.0*4.0-2.0;   // the ground's gradient at the foot
  vec3 dv=p-F;float t=(F.z-p.z-gn*dv.x-ge*dv.y)/max(-uSun.z-gn*uSun.x-ge*uSun.y,0.15);
  p-=uSun*t;vec3 d=uCam-p;float l=length(d);p+=d*min(0.004,2.5/max(l,1.0));vA=a;gl_Position=uMVP*vec4(p,1.0);}`;
const FS_SHD=`${GLSL_PREC}varying float vA;uniform float uAlpha;void main(){gl_FragColor=vec4(0.02,0.03,0.02,uAlpha*vA);}`;
/* Shadow: the aircraft's own meshes flattened onto the ground along the sun (planar projection) */
const FS_SHADOW=`${GLSL_PREC}uniform float uAlpha;void main(){gl_FragColor=vec4(0.02,0.03,0.02,uAlpha);}`;
// (2.39.0) the contact shadow: aC.x is the distance from the middle (0 .. 1), darkest in the middle, soft to nothing at the rim
const FS_CONTACT=`${GLSL_PREC}varying vec3 vC;uniform float uAlpha;void main(){float r=clamp(vC.x,0.0,1.0);float k=1.0-smoothstep(0.15,1.0,r);gl_FragColor=vec4(0.02,0.03,0.02,uAlpha*k*k);}`;
/* The ground. Noise comes from one mipmapped, anisotropically filtered
   texture (R, G and B: smooth value noise with 16, 32 and 64 cells across
   the tile, A: one value per texel) fetched at four scales, so the GPU's
   filtering averages whatever is finer than a pixel; 2.2 computed some
   fifty hash values per pixel and point-sampled them at every distance,
   which was both the most expensive part of a frame and the shimmer.
   Stripes, lines and markings are drawn analytically and filtered by the
   pixel's footprint on the ground (screen-space derivatives,
   OES_standard_derivatives): thinner than a pixel, they fade to their
   average. The airfield and the roads are only evaluated inside their own
   bounds. */
const FS_GND=`#extension GL_OES_standard_derivatives : enable
${GLSL_PREC}${GLSL_HAZE}varying vec3 vN;varying vec3 vC;varying vec3 vW;uniform vec3 uSun;uniform vec3 uCam;uniform float uAlpha;uniform vec3 uFog;uniform float uT;uniform vec4 uWash;uniform sampler2D uNoise;uniform float uFogK;
uniform vec3 uSunC;uniform vec3 uAmbC;uniform float uCloud;uniform vec2 uWind;uniform sampler2D uShore;
${GLSL_COMMON}
float cloudShadow(vec2 p,float alt){vec2 uv=p+uSun.xy/max(-uSun.z,0.12)*(1500.0-alt)-uWind*uT;float k=dot(texture2D(uNoise,uv/13600.0),vec4(0.5,0.25,0.125,0.0625));return 1.0-0.6*smoothstep(0.55-uCloud*0.25,0.75-uCloud*0.2,k)*step(0.01,uCloud);}   // the sky's own cloud field, met along the sun's ray at the cloud base (1500 m), drifting with the wind

float line(float d,float hw,float fw){return min(clamp((hw-d)/fw+0.5,0.0,1.0),2.0*hw/fw);}   // a line of half-width hw, d from its centre: coverage of the pixel
float fill(float d,float w){return clamp(0.5-d/w,0.0,1.0);}                               // inside a shape, d signed (negative inside)
float sq(float x,float fx){x=fract(x);fx=max(fx,1e-4);vec2 a=vec2(x-0.5*fx,x+0.5*fx);vec2 i=floor(a)*0.5+max(fract(a)-0.5,0.0);return (i.y-i.x)/fx;}   // step(0.5,fract(x)) averaged over the pixel
float tri(float x,float fx){return mix(0.5,1.0-2.0*abs(fract(x)-0.5),1.0-smoothstep(0.25,0.5,fx));}   // triangle wave, fading to its mean
#define ONCE for(int once_=0;once_<1;once_++)   // a one-pass loop around a block in a branch: software renderers (SwiftShader) then skip it where no pixel takes the branch; GPUs unroll it
void main(){
  vec2 p=vW.xy; float alt=-vW.z; vec3 n=normalize(vN);
  float dist=length(vW-uCam);
#ifdef GL_OES_standard_derivatives
  vec2 fwv=max(fwidth(p),vec2(1e-4));float fwa=max(fwidth(alt),1e-4);
#else
  vec2 fwv=vec2(max(dist*0.002,1e-4));float fwa=0.05;
#endif
  float fw=max(fwv.x,fwv.y);
  vec4 nB=texture2D(uNoise,p/4160.0+vec2(0.31,0.17));   // R 260 m, G 130 m, B 65 m cells
  vec4 nM=texture2D(uNoise,p/144.0+vec2(0.53,0.29));    // R 9 m, G 4.5 m, B 2.3 m, A 0.56 m
  vec4 nF=texture2D(uNoise,p/25.6+vec2(0.07,0.61));     // R 1.6 m, G 0.8 m, B 0.4 m, A 0.1 m
#ifndef LITE
  vec4 nX=texture2D(uNoise,p/9.86+vec2(0.83,0.41));     // R 0.62 m, G 0.31 m, B 0.15 m, A 3.9 cm
#endif
  /* fields (2.10): 90 m cells, each left whole, halved or quartered by its hash, every piece with a crop of its
     own (meadow, green crop, ripe grain, stubble, maize, ploughed, fallow) and its row direction; hedgerows and
     farm tracks along some of the pieces' edges (decided per 45 m of edge, so both sides agree) */
  vec2 cell=floor(p/90.0), fc=fract(p/90.0);
  float sp=h(cell+1.9);vec2 ks=vec2(sp<0.3?1.0:sp<0.5?2.0:sp<0.7?1.0:2.0, sp<0.5?1.0:2.0);   // pieces across and along
  vec2 piece=cell*4.0+floor(fc*ks);
  float r1=h(piece+0.3), r2=h(piece+3.7), r3=h(piece+11.1);
  vec3 fld;
  if(r1<0.40){   // meadow
    vec3 grass=mix(vec3(0.33,0.46,0.20),vec3(0.47,0.55,0.25),nB.b);
    grass=mix(grass,vec3(0.30,0.40,0.17),0.4*(nM.r*0.6+nM.b*0.4));
#ifndef LITE
    // clumps (smooth: square cells looked like tiles from a low hover); a threshold of the noise, so it fades to its mean cover by hand
    float c1=mix(0.193,smoothstep(0.60,0.82,nF.g),1.0-smoothstep(0.2,0.48,fw)),c2=mix(0.106,smoothstep(0.68,0.90,nF.b),1.0-smoothstep(0.09,0.21,fw));
    grass=mix(grass,vec3(0.24,0.33,0.14),c1*0.40);
    grass=mix(grass,vec3(0.40,0.45,0.22),c2*0.32);
#endif
    fld=grass;
  }else{
    float rowc=(r2<0.5)?p.x:p.y,rowf=(r2<0.5)?fwv.x:fwv.y;
    if(r1<0.55)fld=mix(vec3(0.42,0.50,0.18),vec3(0.55,0.56,0.24),r3)*(0.86+0.14*tri(rowc/0.9,rowf/0.9))*(0.94+0.12*nM.g);   // a green crop, 0.9 m rows
    else if(r1<0.67)fld=mix(vec3(0.72,0.62,0.30),vec3(0.80,0.70,0.36),r3)*(0.90+0.10*tri(rowc/0.9,rowf/0.9))*(0.92+0.16*nM.g);   // ripe grain
    else if(r1<0.75)fld=vec3(0.70,0.64,0.44)*(0.92+0.08*tri(rowc/0.35,rowf/0.35))*(0.90+0.20*nM.b);   // stubble
    else if(r1<0.83)fld=mix(vec3(0.27,0.40,0.15),vec3(0.33,0.45,0.17),r3)*(0.78+0.22*tri(rowc/0.75,rowf/0.75))*(0.94+0.12*nM.g);   // maize, 0.75 m rows
    else if(r1<0.92)fld=vec3(0.36,0.28,0.18)*(0.80+0.20*tri(rowc/0.6,rowf/0.6))*(0.93+0.14*nF.r);   // ploughed, 0.6 m furrows
    else fld=mix(vec3(0.40,0.42,0.22),vec3(0.50,0.47,0.26),nM.r)*(0.90+0.2*nF.g);   // fallow, weedy
  }
  {vec2 q=p/45.0,li=floor(q+0.5),e=abs(fract(q+0.5)-0.5)*45.0;   // the 45 m lattice: a line is a piece's edge at a cell's boundary, or inside a cell split along it
   vec2 isEdge=max(1.0-step(0.25,fract(li*0.5)),step(1.5,ks));   // a cell's boundary (li even) or a split inside it
   float ex=h(vec2(li.x*2.0+0.5,floor(q.y))+5.5)*isEdge.x,ey=h(vec2(floor(q.x),li.y*2.0+0.5)+8.1)*isEdge.y;   // one hash per edge: a hedgerow (~1.1 m wide) above 0.6, a farm track (2.6 m) below 0.12
   float hx=step(0.6,ex),hy=step(0.6,ey),tx=step(0.001,ex)*(1.0-step(0.12,ex)),ty=step(0.001,ey)*(1.0-step(0.12,ey));
   float hg=max(hx*line(e.x,0.56,max(fwv.x,0.5)),hy*line(e.y,0.56,max(fwv.y,0.5))),tk=max(tx*line(e.x,1.3,max(fwv.x,0.5)),ty*line(e.y,1.3,max(fwv.y,0.5)));
   fld=mix(fld,vec3(0.58,0.50,0.36)*(0.9+0.2*nF.r),tk*0.8);
   fld=mix(fld,vec3(0.16,0.25,0.10)*(0.8+0.4*nM.a),hg*0.85);}
  /* no fields on the high or steep ground (2.9): pasture */
  float slope=1.0-(-n.z),wild=max(smoothstep(60.0,190.0,alt),smoothstep(0.03,0.07,slope));
  if(wild>0.0)fld=mix(fld,mix(vec3(0.33,0.45,0.21),vec3(0.46,0.53,0.27),nB.b*0.6+nM.g*0.4),wild);
  /* the land by height (2.9): dry grass on the hills, alpine meadows above 150 m, forest (the same noise the
     trees were planted by; up the mountains to the tree line at 480 m; none in the clearing), rock on the steep
     flanks and the high ridges, snow above some 700 m where it can lie */
  float fd=vC.x;   // the forests' density at the mesh's vertices (10_atmo.js forestD, none where no tree stands): the floor under the trees
  fld=mix(fld,vec3(0.55,0.47,0.33),clamp((alt-16.0)/12.0,0.0,1.0)*0.5*(1.0-smoothstep(150.0,320.0,alt)));
  if(alt>150.0)fld=mix(fld,mix(vec3(0.40,0.49,0.25),vec3(0.55,0.56,0.35),nB.g*0.7+nM.r*0.3),smoothstep(150.0,320.0,alt));
#ifndef LITE
  /* flowers (2.9): on the pasture and the meadows, in drifts; white and yellow, pink, and on the alpine meadows
     blue-violet; a dot of 12 to 18 cm in some 45 cm cells, fading into the tint they give the meadow from afar */
  {float fm=(r1<0.40?1.0:wild)*(1.0-smoothstep(0.10,0.18,slope))*smoothstep(0.40,0.66,nB.g*0.55+nM.r*0.45);
   vec3 mt=mix(vec3(0.96,0.90,0.58),vec3(0.82,0.74,0.86),smoothstep(150.0,320.0,alt)*0.5);   // their tint from afar (a pixel over 10 cm: no dots to draw)
   if(fm>0.01&&fw>=0.10)fld=mix(fld,mt,fm*0.055);
   else if(fm>0.01)ONCE{vec2 q=p/0.45,ci=floor(q);vec2 o=vec2(h(ci+vec2(2.3,9.7)),h(ci+vec2(7.9,1.3)))*0.5+0.25;
     float d=length(fract(q)-o)*0.45,rad=0.06+0.03*h(ci+vec2(5.5,3.3)),hc=h(ci+vec2(11.7,8.8)),al=smoothstep(150.0,320.0,alt);
     vec3 fc=hc<0.45?vec3(0.95,0.94,0.88):hc<0.78?vec3(0.98,0.82,0.18):mix(vec3(0.90,0.52,0.68),vec3(0.52,0.46,0.92),al);
     float cov=step(1.0-fm*0.65,h(ci+vec2(17.3,4.1)))*fill(d-rad,max(fw,0.004)),fz=smoothstep(0.03,0.10,fw);
     fld=mix(fld,mix(fc,mix(vec3(0.96,0.90,0.58),vec3(0.82,0.74,0.86),al*0.5),fz),mix(cov,fm*0.055,fz));}}
#endif
  float fr=smoothstep(1300.0,2300.0,dist);   // beyond the trees drawn (~2 km) the forest as one: darker, mottled
  fld=mix(fld,mix(vec3(0.20,0.27,0.13),mix(vec3(0.11,0.19,0.09),vec3(0.21,0.30,0.14),nM.r),fr),smoothstep(0.5,0.65,fd)*mix(0.7,0.95,fr));
  vec3 rock=mix(vec3(0.40,0.36,0.32),vec3(0.57,0.52,0.45),nM.g)*(0.88+0.24*tri(alt/6.0+nB.g*5.0,fwa/6.0));   // (2.33.0) in beds of some 6 m, warped
  float hiA=smoothstep(250.0,600.0,alt);   // grass holds on steeper ground low down (rock from 26° below 250 m, from 17° above 600 m)
  fld=mix(fld,rock,clamp(smoothstep(mix(0.10,0.045,hiA),mix(0.20,0.09,hiA),slope)+smoothstep(560.0,720.0,alt+(nB.b-0.5)*90.0)*0.7,0.0,1.0));
  if(alt>600.0)fld=mix(fld,vec3(0.90,0.93,0.97)*(0.92+0.1*nM.b),smoothstep(700.0,760.0,alt+(nB.r-0.5)*140.0)*(1.0-smoothstep(0.22,0.40,slope)));
  vec3 col=fld;float paved=0.0;
  /* roads, 7 m wide, with dashed centre lines */
  if(min(abs(p.y+300.0),abs(p.x-280.0))<4.5+fw)ONCE{
    float road=min(seg(p,vec2(-1500.0,-300.0),vec2(1500.0,-300.0)),seg(p,vec2(280.0,-1500.0),vec2(280.0,1500.0)));
    float k=fill(road-3.55,max(fw,0.5));
    col=mix(col,vec3(0.28,0.28,0.29)*(0.9+0.2*nF.r),k);
    float dash=sq(p.x/12.0,fwv.x/12.0)*line(abs(p.y+300.0),0.12,fwv.y)+sq(p.y/12.0,fwv.y/12.0)*line(abs(p.x-280.0),0.12,fwv.x);
    col=mix(col,vec3(0.9,0.9,0.85),min(dash,1.0)*fill(road-3.25,max(fw,0.5)));
    paved=k;}
  /* the road to the town, and the town: streets on a 64 m grid, pavements, yards (2.9) */
  {float tr=seg(p,vec2(-1500.0,-300.0),vec2(-2000.0,-1180.0));if(tr<4.5+fw)ONCE{float k=fill(tr-3.55,max(fw,0.5));col=mix(col,vec3(0.28,0.28,0.29)*(0.9+0.2*nF.r),k);paved=max(paved,k);}}
  if(p.x>-2640.0&&p.x<-1960.0&&p.y>-1840.0&&p.y<-1160.0)ONCE{
    vec2 sd=abs(mod(p-vec2(-2620.0,-1820.0)+32.0,64.0)-32.0);float st=min(sd.x,sd.y);
    vec3 tc=mix(vec3(0.50,0.50,0.47),vec3(0.35,0.44,0.24),smoothstep(0.45,0.62,nM.r))*(0.92+0.12*nF.r);
    tc=mix(tc,vec3(0.63,0.62,0.59)*(0.94+0.1*nM.b),fill(st-7.0,max(fw,0.4)));
    tc=mix(tc,vec3(0.27,0.27,0.28)*(0.9+0.2*nF.r),fill(st-5.0,max(fw,0.4)));
    float inT=fill(max(max(-2620.0-p.x,p.x+1980.0),max(-1820.0-p.y,p.y+1180.0)),max(fw,2.0));
    col=mix(col,tc,inT);paved=max(paved,inT);}
  /* the hospital's car park (2.11): asphalt with bays, east of the building */
  {vec2 q=p-vec2(-258.0,-378.0);if(abs(q.x)<24.0&&abs(q.y)<9.0)ONCE{float k=fill(max(abs(q.x)-22.0,abs(q.y)-7.5),max(fw,0.4));col=mix(col,vec3(0.30,0.30,0.31)*(0.9+0.2*nF.r),k);
    float bays=line(abs(fract((q.x+1.5)/3.0)-0.5)*3.0,0.06,fwv.x)*step(abs(q.y),6.0)*step(2.0,abs(q.y));col=mix(col,vec3(0.9,0.9,0.85),bays*k);paved=max(paved,k);}}
  /* (2.33.0) the sports field south of the village: a mown pitch of 100 x 64 m in stripes, its lines, the centre circle, the penalty areas */
  {vec2 q=p-vec2(190.0,484.0);if(abs(q.x)<36.0&&abs(q.y)<54.0)ONCE{float k=fill(max(abs(q.x)-34.0,abs(q.y)-52.0),max(fw,0.4));
    vec3 turf=mix(vec3(0.24,0.46,0.17),vec3(0.30,0.53,0.20),sq(q.y/10.0,fwv.y/10.0))*(0.94+0.12*nM.g);
    float ax=abs(q.x),ay=abs(q.y),l=max(line(abs(max(ax-32.0,ay-50.0)),0.07,fw),line(ay,0.07,fwv.y)*step(ax,32.0));
    l=max(l,line(abs(length(q)-9.15),0.07,fw));l=max(l,line(abs(max(ax-20.16,abs(ay-41.75)-8.25)),0.07,fw)*step(ay,50.0));l=max(l,line(abs(max(ax-9.16,abs(ay-47.25)-2.75)),0.07,fw)*step(ay,50.0));
    col=mix(col,mix(turf,vec3(0.93,0.93,0.90),min(l,1.0)*0.9),k);}}
  /* the pad on the summit (2.9) */
  {float dk=length(p-vec2(2350.0,700.0));if(dk<11.0)ONCE{
    col=mix(col,vec3(0.56,0.55,0.52)*(0.92+0.12*nM.b),fill(dk-9.0,max(fw,0.3)));col=mix(col,vec3(0.95,0.95,0.92),line(abs(dk-8.2),0.3,fw));
    vec2 q=p-vec2(2350.0,700.0);float Hm=line(abs(q.y),2.2,fwv.y)*line(abs(q.x),0.35,fwv.x)+line(abs(abs(q.y)-1.85),0.35,fwv.y)*line(abs(q.x),2.0,fwv.x);
    col=mix(col,vec3(0.95,0.95,0.92),min(Hm,1.0)*step(dk,7.5));paved=max(paved,fill(dk-9.0,max(fw,0.3)));}}
  /* airfield: runway 18/36, taxiway, apron and pad, all in world metres */
  if(p.x>-915.0-fw&&p.x<45.0+fw&&p.y>-166.0-fw&&p.y<65.0+fw)ONCE{
    float rw=seg(p,vec2(-900.0,-150.0),vec2(-100.0,-150.0));
    float tw=min(seg(p,vec2(-100.0,-150.0),vec2(-40.0,-150.0)),seg(p,vec2(-40.0,-150.0),vec2(-40.0,-50.0)));
    float apron=max(abs(p.x)-40.0,abs(p.y)-60.0);
    vec3 asphalt=vec3(0.30,0.30,0.31)*(0.9+0.2*nF.r);
    vec3 concrete=vec3(0.58,0.57,0.54)*(0.92+0.12*nM.b);
#ifndef LITE
    float jt=max(line(abs(fract(p.x/5.0)-0.5)*5.0,0.025,max(fwv.x,0.05)),line(abs(fract(p.y/5.0)-0.5)*5.0,0.025,max(fwv.y,0.05)));
    concrete=mix(concrete,vec3(0.45,0.44,0.42),jt*0.5);   // slab joints
#endif
    float krw=fill(rw-10.1,max(fw,0.6));
    col=mix(col,asphalt,krw);
    float cl=line(abs(p.y+150.0),0.25,fwv.y)*sq(p.x/30.0,fwv.x/30.0)*step(-880.0,p.x)*step(p.x,-120.0);
    float thr=line(abs(p.y+150.0),8.0,fwv.y)*sq((p.y+150.0)/2.0,fwv.y/2.0)*(line(abs(p.x+890.0),6.0,fwv.x)+line(abs(p.x+110.0),6.0,fwv.x));
    float edge=line(abs(rw-9.6),0.2,fw);
    col=mix(col,vec3(0.92,0.92,0.88),min(cl+thr+edge,1.0)*krw);
    float ktw=fill(tw-5.05,max(fw,0.5));
    col=mix(col,concrete,ktw);
    float ty=line(seg(p,vec2(-100.0,-150.0),vec2(-40.0,-150.0)),0.12,fw)*sq(p.x/4.0,fwv.x/4.0)+line(abs(p.x+40.0),0.12,fwv.x)*step(-150.0,p.y)*step(p.y,-50.0)*sq(p.y/4.0,fwv.y/4.0);
    col=mix(col,vec3(0.95,0.80,0.15),min(ty,1.0));
    float kap=fill(apron,max(fw,0.6));
    col=mix(col,concrete,kap);
    float rp=length(p);
    col=mix(col,vec3(0.24,0.24,0.26),fill(rp-7.6,max(fw,0.4)));                         // pad
    col=mix(col,vec3(0.95,0.95,0.92),line(abs(rp-6.9),0.4,fw));                          // ring
    float Hm=line(abs(p.y),2.2,fwv.y)*line(abs(p.x),0.35,fwv.x)+line(abs(abs(p.y)-1.85),0.35,fwv.y)*line(abs(p.x),2.0,fwv.x);
    col=mix(col,vec3(0.95,0.95,0.92),min(Hm,1.0)*step(rp,7.0));
    float tl=line(abs(max(abs(p.x)-14.0,abs(p.y)-14.0)),0.2,fw)*sq((p.x+p.y)/3.0,(fwv.x+fwv.y)/3.0);
    col=mix(col,vec3(0.95,0.80,0.15),tl);
    paved=max(paved,max(max(krw,ktw),kap));}
  /* lake: the shore follows the terrain's height, antialiased like an edge (2.10: inside the lake's own bounds only; the river's plain near the inflow lies as low) */
  float dl=length(p-vec2(-450.0,550.0));
  float wet=0.0;if(dl<235.0)ONCE{float th=atan(p.y-550.0,p.x+450.0)/6.2832+0.5;float rl=texture2D(uShore,vec2(th,0.5)).r*255.0;   // (2.10) the shore the terrain follows (10_atmo.js groundH, the radius by bearing in a 1-D texture): outside it the low ground is the river's plain, not the lake
    wet=fill(alt+1.1,fwa)*(1.0-smoothstep(8.0,22.0,dl-rl));}
  if(wet>0.0)ONCE{vec3 v=normalize(uCam-vW);
#ifdef LITE
    vec3 water=mix(vec3(0.16,0.30,0.38),vec3(0.28,0.42,0.48),nM.r);vec3 nn=vec3(0.0,0.0,-1.0);
#else
    vec4 nW=texture2D(uNoise,(p+uT*(vec2(0.30,-0.22)+uWind*0.08))/144.0+vec2(0.19,0.77));   // the lake's surface, drifting (with the wind); (2.33.0) fetched here, where the lake is, not for every pixel of the land
    vec3 water=mix(vec3(0.14,0.28,0.37),vec3(0.26,0.41,0.48),nW.r);
    vec3 nn=normalize(vec3((nW.g-0.5)*0.07,(nW.b-0.5)*0.07,-1.0));
#endif
    water=mix(vec3(0.42,0.50,0.40),water,0.35+0.65*clamp((-1.1-alt)*3.2,0.0,1.0));   // (2.33.0) the shallows over the sand, to the lake's own colour where it is 30 cm deep
    water=mix(water,uFog*0.9,pow(1.0-max(-v.z,0.0),3.0)*0.5);   // the sky in it at a grazing look
    float spec=pow(max(dot(reflect(-uSun,nn),v),0.0),60.0)*(0.5+1.5*nF.a);col=mix(col,water+spec*0.7*uSunC,wet);}   // (2.33.0) the sun's path glitters from ripple to ripple
  /* close to the eye: texture down to a few centimetres, the hover pilot's optic flow (the mip chain
     fades it where a pixel covers more) */
#ifdef LITE
  col*=1.0+(nF.a-0.5)*0.24;
#else
  col*=1.0+(nX.b-0.5)*0.20+(nX.g-0.5)*0.08+(nX.a-0.5)*0.16*(1.0-paved);
#endif
  /* rotor downwash: grass and crops flattened in rings travelling outward (lighter, the blades' undersides),
     ripples on water */
  float wd=length(p-uWash.xy);
  if(uWash.z>0.001&&wd<uWash.w*3.0)ONCE{float wk=uWash.z*exp(-wd/uWash.w)*smoothstep(0.5,2.5,wd);
    float rip=0.5+0.5*sin(wd*2.3-uT*13.0+vn(p*0.8+uT*0.4)*4.0);
    float veg=(1.0-paved)*(r1<0.83||r1>0.92?1.0:0.35)*(1.0-wet);
    col=mix(col,col*1.30+vec3(0.05,0.06,0.02),wk*veg*0.6);col*=1.0+wk*veg*(rip-0.5)*0.55;   // flattened blades show their lighter undersides, in moving bands
    col+=vec3(0.30,0.33,0.34)*wk*pow(rip,3.0)*wet;}
  float d=max(dot(n,uSun),0.0)*cloudShadow(p,alt);float amb=mix(0.34,0.54,clamp(-n.z*0.5+0.5,0.0,1.0));
  col=col*(amb*uAmbC+0.62*d*uSunC)*vC.y;   // (2.33.0) vC.y: the relief's baked shade
  float f=1.0-exp(-dist*uFogK*hazeG(-uCam.z,-vW.z));col=mix(col,uFog,f);
  gl_FragColor=vec4(col,1.0);}`;
/* Rivers (2.9): a ribbon over the flood plain, drawn after the ground. Its vertices are moved 0.4 % of the
   way toward the eye (along the line of sight, so nothing moves on the screen), so the coarse ground mesh far
   away cannot cover it. aC carries the flow coordinates: metres along / 10 and the side (-1 .. 1). The surface
   drifts downstream, darkens to gravel at the banks, mirrors the sky at a grazing look. */
const VS_WATER=`attribute vec3 aP;attribute vec3 aN;attribute vec3 aC;uniform mat4 uMVP;uniform vec3 uCam;varying vec3 vC;varying vec3 vW;
void main(){vW=aP;vC=aC;vec3 d=uCam-aP;float l=length(d);gl_Position=uMVP*vec4(aP+d*min(0.004,2.0/max(l,1.0)),1.0);}`;   // (2.10: at most 2 m, so from high up the ribbon stays on the plain)
const FS_WATER=`${GLSL_PREC}${GLSL_HAZE}varying vec3 vC;varying vec3 vW;uniform vec3 uSun;uniform vec3 uCam;uniform vec3 uFog;uniform float uT;uniform float uFogK;uniform sampler2D uNoise;uniform vec3 uSunC;uniform vec3 uAmbC;
void main(){vec3 v=normalize(uCam-vW);float dist=length(vW-uCam);
  vec2 fl=vec2(vC.x-uT*0.16,vC.y*0.6);
  vec4 q=texture2D(uNoise,fl*vec2(0.06,0.5)+vec2(0.21,0.63)),q2=texture2D(uNoise,fl*vec2(0.35,1.6)+vec2(0.71,0.13));
  vec3 water=mix(vec3(0.13,0.25,0.30),vec3(0.27,0.40,0.43),q.r*0.6+q2.g*0.4);
  vec3 nn=normalize(vec3((q2.b-0.5)*0.12,(q2.g-0.5)*0.12,-1.0));
  float fres=pow(1.0-max(-v.z,0.0),3.0);water=mix(water,uFog*0.92,fres*0.55);
  water=mix(water,vec3(0.47,0.44,0.37),smoothstep(0.78,1.0,abs(vC.y))*0.7);
  water*=mix(uAmbC,uSunC,0.45);water+=pow(max(dot(reflect(-uSun,nn),v),0.0),60.0)*0.6*uSunC;
  float f=1.0-exp(-dist*uFogK*hazeG(-uCam.z,-vW.z));gl_FragColor=vec4(mix(water,uFog,f),1.0);}`;
/* The vegetation's vertex shader (2.9.2): one shape (a template at unit size) drawn many times, each instance
   with its place and size (aI0: north, east, down, scale) and its turn, horizontal stretch, brightness, rank
   and phase (aI1: cos and sin of the turn times the stretch, brightness, rank x 1000 + phase 0..1). Each
   vertex carries how much it may move (aT.x: 0 at the foot, 1 at the top): the crowns lean downwind and sway
   in gusts, and under a hovering rotor they are pushed away from the wake and shake.
   2.9.3, no popping: each instance decides for itself, by its own distance, whether this draw's shape (the
   band uBand of distances) is its own, and whether it is kept at all: a share keep(d) of the instances is
   kept (all near, fewer with distance: uKD the distances, uKV the shares between them and an overall
   factor), those of a rank below it; one about to be dropped shrinks away over 5 % of rank, the kept ones
   grow a little to fill the gaps (uCE). So nothing appears or changes at once, and never a whole tile. */
const VS_INST=`attribute vec3 aP;attribute vec3 aN;attribute vec3 aC;attribute vec2 aT;attribute vec4 aI0;attribute vec4 aI1;attribute vec4 aI2;
uniform mat4 uMVP;uniform float uT;uniform vec2 uWind;uniform vec4 uWash;uniform float uK;uniform vec3 uEye;uniform vec2 uBand;uniform vec4 uKD;uniform vec3 uKV;uniform float uCE;uniform float uBW;
varying vec3 vN;varying vec3 vC;varying vec3 vW;varying float vA;
float zk(float z,float k){float hgt=-z;return k>1.6?-(hgt<2.9?hgt*0.45:1.3+(hgt-2.9)*(7.0*k-1.3)/4.1):z*k;}   // (2.51.0) a tree's height to width: a slender one (a poplar, k over 1.6) is leaf from 1.3 m up, its trunk not drawn out with the crown
float keep(float d){float k=d<uKD.y?mix(1.0,uKV.x,smoothstep(uKD.x,uKD.y,d)):d<uKD.z?mix(uKV.x,uKV.y,smoothstep(uKD.y,uKD.z,d)):mix(uKV.y,0.0,smoothstep(uKD.z,uKD.w,d));return k*uKV.z;}
void main(){vec2 cs=aI1.xy;float k2=dot(cs,cs),rank=floor(aI1.w)*0.001,ph01=fract(aI1.w);
  float d=length(aI0.xyz-uEye),kp=keep(d);
  float bf=(uBand.x<=0.0?1.0:smoothstep(uBand.x-uBW,uBand.x+uBW,d))*(1.0-smoothstep(uBand.y-uBW,uBand.y+uBW,d));   // (2.12) this shape's share: cross-faded with the next over 2 uBW
  vA=clamp((kp-rank)/0.08,0.0,1.0)*bf;   // and whether the tree is kept at this distance: faded, not shrunk (alpha to coverage; 2.9.3 to 2.11 grew the trees out of the ground)
  float s=aI0.w*uK*pow(max(kp,0.05),-uCE)*step(0.001,vA),kz=abs(aI2.x);   // (2.10) each its own height to width (2.11: negative = no shadow)
  vec3 p=vec3(cs.x*aP.x-cs.y*aP.y,cs.y*aP.x+cs.x*aP.y,zk(aP.z,kz))*s+aI0.xyz;
  float w=aT.x,ph=ph01*6.2832,ws=length(uWind);vec2 wd=ws>0.2?uWind/ws:vec2(0.0);
  float g=sin(uT*1.3+ph)*0.6+sin(uT*2.7+ph*1.7)*0.4;
  vec2 off=wd*w*(0.035*ws)*(0.75+0.45*g);
  vec2 dv=p.xy-uWash.xy;float dd=length(dv);float k=uWash.z*exp(-dd/max(uWash.w,1.0))*smoothstep(1.0,4.0,dd);
  off+=dv/max(dd,0.1)*k*w*(0.9+0.5*sin(uT*7.0+ph+dd*0.5));
  p.xy+=off*step(0.001,s);vW=p;vN=normalize(vec3(cs.x*aN.x-cs.y*aN.y,cs.y*aN.x+cs.x*aN.y,aN.z*k2/kz));
  float hue=aI2.y;vec3 c=aC*aI1.z*vec3(1.0+0.26*hue,1.0+0.04*abs(hue),1.0-0.22*hue);   // (2.10) each its own green, yellow to blue
  vC=mix(c,mix(vec3(0.84,0.82,0.76),vec3(0.42,0.33,0.22),fract(ph01*5.17)*0.5)*aI1.z,aT.y*aI2.z);   // a birch's white trunk (aT.y marks the trunk)
  gl_Position=uMVP*vec4(p,1.0);}`;
const VS_SKY=`attribute vec3 aP;uniform mat4 uMVP;varying vec3 vD;void main(){vD=aP;vec4 c=uMVP*vec4(aP,1.0);gl_Position=vec4(c.xy,c.w*0.9999,c.w);}`;   // just inside the far plane
/* Sky and clouds, drawn last, so only the pixels nothing else covers are
   shaded. The cloud field is the noise texture at two scales (four
   octaves in one fetch); its mip chain keeps the deck near the horizon,
   where a pixel spans kilometres of it, from crawling. */
const FS_SKY=`${GLSL_PREC}varying vec3 vD;uniform vec3 uSun;uniform vec3 uCam;uniform float uT;uniform vec3 uFog;uniform float uCloud;uniform vec2 uWind;uniform sampler2D uNoise;uniform vec3 uSunC;uniform vec3 uZen;
void main(){vec3 d=normalize(vD);float up=clamp(-d.z,-0.05,1.0);
  vec3 zen=uZen,hor=uFog;
  vec3 c=mix(hor,zen,pow(max(up,0.0),0.45));
  float s=max(dot(d,uSun),0.0);c+=uSunC*(pow(s,600.0)*1.5+pow(s,12.0)*0.12+pow(s,4.0)*0.10*(1.0-up));   // the sun, its glow, warmer low down
  float hc=1500.0+uCam.z;vec2 uv=uCam.xy+d.xy/max(up,0.01)*hc-uWind*uT;   // cloud base 1500 m above sea level
  vec4 q=texture2D(uNoise,uv/13600.0);   // 850, 425, 212 and 53 m cells
  float k=dot(q,vec4(0.5,0.25,0.125,0.0625));float cov=smoothstep(0.55-uCloud*0.25,0.75-uCloud*0.2,k);
#ifdef LITE
  float shade=mix(0.70,1.0,smoothstep(0.55,0.85,k));   // light mode: shading from the same field
#else
  /* (2.33.0) lit from where the sun stands: the same field once more, 300 m toward the sun; where the cloud thins that way its
     flank is in the light, where it thickens it lies in its own shade (until 2.32 a second, finer field unrelated to the sun);
     the thick middles a little greyer, and the thin rims light up when looked at against the sun */
  float k2=dot(texture2D(uNoise,(uv+uSun.xy*300.0)/13600.0),vec4(0.5,0.25,0.125,0.0625));
  float shade=clamp(0.62+(k-k2)*3.2,0.0,1.0)*(1.0-0.22*smoothstep(0.62,0.95,k))+pow(s,6.0)*(1.0-cov)*0.6;
#endif
  vec3 cc=mix(vec3(0.56,0.61,0.69)*mix(vec3(1.0),uSunC,0.35),uSunC*1.06,shade);cc=mix(cc,uFog,0.25*(1.0-dot(uSunC,vec3(0.333))));   // lit by the hour's sun
  float fade=smoothstep(0.0,0.12,up);
#ifndef LITE
  {vec2 uv2=(uCam.xy+d.xy/max(up,0.01)*(7000.0+uCam.z)-uWind*uT*2.5);float ci=dot(texture2D(uNoise,vec2(uv2.x/70000.0,uv2.y/22000.0)+vec2(0.61,0.29)).rgb,vec3(0.25,0.45,0.30));   // (2.33.0: three scales of the one fetch; the middle one alone showed its lattice overhead)   // (2.10) cirrus, high and thin, streaked along the wind
   c=mix(c,mix(uSunC,vec3(1.0),0.4)*0.98,smoothstep(0.52,0.78,ci)*0.45*(0.35+0.65*uCloud)*fade);}
#endif
  c=mix(c,cc,cov*fade*0.95);
  gl_FragColor=vec4(c,1.0);}`;
/* Textured, unlit (the instrument displays light themselves) */
const VS_TEX=`attribute vec3 aP;attribute vec2 aT;uniform mat4 uMVP;varying vec2 vT;void main(){vT=aT;gl_Position=uMVP*vec4(aP,1.0);}`;
const FS_TEX=`${GLSL_PREC}varying vec2 vT;uniform sampler2D uTex;uniform float uAlpha;uniform vec3 uTint;void main(){vec4 c=texture2D(uTex,vT);gl_FragColor=vec4(c.rgb*uTint,c.a*uAlpha);}`;   // (2.18.1) uTint: the panel a little darker at dusk, its screens still lit
/* (2.18.1) The 3D cockpit's own light: the sky through the windows above and the windscreen ahead (by the
   normal in the airframe), the sun at a little under half its outdoor strength, the footwell darker towards
   the floor but lighter again at the chin windows, a soft sheen. No fog: it is all within a metre and a half. */
const VS_CPT=`attribute vec3 aP;attribute vec3 aN;attribute vec3 aC;uniform mat4 uMVP;uniform mat4 uM;varying vec3 vN;varying vec3 vNB;varying vec3 vB;varying vec3 vC;varying vec3 vW;
void main(){vec4 w=uM*vec4(aP,1.0);vW=w.xyz;vN=normalize(mat3(uM)*aN);vNB=aN;vB=aP;vC=aC;gl_Position=uMVP*vec4(aP,1.0);}`;
const FS_CPT=`${GLSL_PREC}varying vec3 vN;varying vec3 vNB;varying vec3 vB;varying vec3 vC;varying vec3 vW;uniform vec3 uSun;uniform vec3 uCam;uniform vec3 uSunC;uniform vec3 uAmbC;
void main(){vec3 n=normalize(vN),nb=normalize(vNB);
  float amb=0.27+0.33*clamp(-nb.z,0.0,1.0)+0.10*clamp(nb.x,0.0,1.0)+0.12*abs(nb.y);
  float ao=1.0-0.40*smoothstep(0.10,0.58,vB.z)*(1.0-0.55*smoothstep(1.95,2.35,vB.x));
  float d=max(dot(n,uSun),0.0)*0.45;vec3 v=normalize(uCam-vW);float sp=pow(max(dot(reflect(-uSun,n),v),0.0),18.0)*0.10*step(0.0,dot(n,uSun));
  gl_FragColor=vec4(vC*(amb*uAmbC+d*uSunC)*ao+uSunC*sp,1.0);}`;
function glProg(gl,vs,fs){const p=gl.createProgram();for(const [t,s] of [[gl.VERTEX_SHADER,vs],[gl.FRAGMENT_SHADER,fs]]){const sh=gl.createShader(t);gl.shaderSource(sh,s);gl.compileShader(sh);if(!gl.getShaderParameter(sh,gl.COMPILE_STATUS))throw new Error(gl.getShaderInfoLog(sh));gl.attachShader(p,sh);}
  gl.linkProgram(p);const o={p,a:{},u:{}};for(const n of ['aP','aN','aC','aT','aI0','aI1','aI2'])o.a[n]=gl.getAttribLocation(p,n);for(const n of ['uMVP','uM','uSun','uCam','uAlpha','uFog','uT','uCloud','uWind','uTex','uSpec','uWash','uScale','uNoise','uTint','uFogK','uSunC','uAmbC','uZen','uK','uEye','uBand','uKD','uKV','uCE','uShore','uBW','uNight'])o.u[n]=gl.getUniformLocation(p,n);return o;}
/* ---- mesh builder: primitives appended with a transform, chunked at 60k vertices ---- */
function MB(){this.chunks=[];this.cur=null;this.fresh();}
MB.prototype.fresh=function(){this.cur={P:[],N:[],C:[],I:[],W:[]};this.chunks.push(this.cur);};
// (2.11) wDefault: a per-vertex attribute for every piece added, e.g. the ground's z under it, for the shadows
MB.prototype.add=function(pos,nrm,col,idx,M,Wf){Wf=Wf||this.wDefault;if(Wf)this.hasW=true;if(this.cur.P.length/3+pos.length/3>60000)this.fresh();const c=this.cur,b=c.P.length/3;const R=M&&M.R?M.R:null,T=M&&M.T?M.T:[0,0,0],S=M&&M.S?M.S:null;
  for(let i=0;i<pos.length;i+=3){let p=[pos[i],pos[i+1],pos[i+2]],n=[nrm[i],nrm[i+1],nrm[i+2]];if(S){p=[p[0]*S[0],p[1]*S[1],p[2]*S[2]];n=vnorm([n[0]/S[0],n[1]/S[1],n[2]/S[2]]);}if(R){p=mrot(R,p);n=mrot(R,n);}c.P.push(p[0]+T[0],p[1]+T[1],p[2]+T[2]);c.N.push(n[0],n[1],n[2]);const cc=Array.isArray(col[0])?col[(i/3)|0]||col[0]:col;c.C.push(cc[0],cc[1],cc[2]);const ww=Wf?Wf(c.P.slice(-3)):null;c.W.push(ww?ww[0]:0,ww?ww[1]:0);}
  for(const i of idx)c.I.push(i+b);return this;};
/* pack (2.9.1, the trees): normals and colours as bytes (4 a vertex, one unused), the sway weight and phase as
   two bytes: 22 bytes a vertex instead of 44, half the forest's memory (colours must stay within 0..1) */
MB.prototype.upload=function(gl,pack){return this.chunks.filter(c=>c.I.length).map(c=>{const m={n:c.I.length},nv=c.P.length/3;
  {let lo=[1e9,1e9,1e9],hi=[-1e9,-1e9,-1e9];for(let i=0;i<nv;i++)for(let k=0;k<3;k++){const v=c.P[i*3+k];if(v<lo[k])lo[k]=v;if(v>hi[k])hi[k]=v;}m.c=[0,1,2].map(k=>(lo[k]+hi[k])/2);m.r=Math.hypot(hi[0]-lo[0],hi[1]-lo[1],hi[2]-lo[2])/2;}   // (2.12) a bounding sphere per chunk: the scene's pieces are chunked by place (MB.fresh) and culled
  const buf=a=>{const b=gl.createBuffer();gl.bindBuffer(gl.ARRAY_BUFFER,b);gl.bufferData(gl.ARRAY_BUFFER,a,gl.STATIC_DRAW);return b;};
  m.vp=buf(new Float32Array(c.P));
  if(pack){const N=new Int8Array(nv*4),C=new Uint8Array(nv*4);for(let i=0;i<nv;i++)for(let k=0;k<3;k++){N[i*4+k]=Math.round(clamp(c.N[i*3+k],-1,1)*127);C[i*4+k]=Math.round(clamp(c.C[i*3+k],0,1)*255);}
    m.vn=buf(N);m.vc=buf(C);m.packed=true;
    if(this.hasW){const W=new Uint8Array(nv*2);for(let i=0;i<nv;i++){W[i*2]=Math.round(clamp(c.W[i*2],0,1)*255);W[i*2+1]=Math.round(clamp(c.W[i*2+1],0,1)*255);}m.vt=buf(W);}}   // (2.10: the second a flag, the trunk)
  else{m.vn=buf(new Float32Array(c.N));m.vc=buf(new Float32Array(c.C));
    if(this.hasW)m.vt=buf(new Float32Array(c.W));}   // (2.9) the trees' sway weights
  m.ib=gl.createBuffer();gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,m.ib);gl.bufferData(gl.ELEMENT_ARRAY_BUFFER,new Uint16Array(c.I),gl.STATIC_DRAW);return m;});};
// box centred at c with half sizes s (flat-shaded)
function gBox(c,s){const P=[],N=[],I=[];const f=[[1,0,0],[-1,0,0],[0,1,0],[0,-1,0],[0,0,1],[0,0,-1]];
  for(const n of f){const u=n[0]?[0,1,0]:[1,0,0],v=vcross(n,u);const b=P.length/3;for(const [a,bb] of [[-1,-1],[1,-1],[1,1],[-1,1]]){P.push(c[0]+s[0]*(n[0]+a*u[0]+bb*v[0]),c[1]+s[1]*(n[1]+a*u[1]+bb*v[1]),c[2]+s[2]*(n[2]+a*u[2]+bb*v[2]));N.push(n[0],n[1],n[2]);}I.push(b,b+1,b+2,b,b+2,b+3);}
  return {P,N,I};}
// cone/cylinder along +x from x0 (radius r0) to x1 (radius r1)
function gCone(x0,r0,x1,r1,seg=12,cap=true){const P=[],N=[],I=[];const L=x1-x0,dr=r0-r1,nl=Math.hypot(L,dr)||1;
  for(let i=0;i<=seg;i++){const a=i/seg*2*Math.PI,cy=Math.cos(a),cz=Math.sin(a);P.push(x0,r0*cy,r0*cz,x1,r1*cy,r1*cz);const nx=dr/nl,nr=L/nl;N.push(nx,nr*cy,nr*cz,nx,nr*cy,nr*cz);}
  for(let i=0;i<seg;i++){const b=i*2;I.push(b,b+2,b+1,b+1,b+2,b+3);}
  if(cap){for(const [x,r,d] of [[x0,r0,-1],[x1,r1,1]]){if(r<=0)continue;const b=P.length/3;P.push(x,0,0);N.push(d,0,0);for(let i=0;i<=seg;i++){const a=i/seg*2*Math.PI;P.push(x,r*Math.cos(a),r*Math.sin(a));N.push(d,0,0);}for(let i=0;i<seg;i++){if(d>0)I.push(b,b+1+i,b+2+i);else I.push(b,b+2+i,b+1+i);}}}
  return {P,N,I};}
// tube between two points
function basisX(d){const x=vnorm(d);let up=Math.abs(x[2])<0.9?[0,0,1]:[1,0,0];const y=vnorm(vcross(up,x)),z=vcross(x,y);return [x[0],y[0],z[0],x[1],y[1],z[1],x[2],y[2],z[2]];}
function tube(b,a,c,r0,r1,col,seg=6){const d=vsub(c,a),L=vlen(d);const g=gCone(0,r0,L,r1===undefined?r0:r1,seg);b.add(g.P,g.N,col,g.I,{R:basisX(d),T:a});}
// ellipsoid, disc/ring, gable roof, lofted body
function gEll(r,sa=16,sb=10){const P=[],N=[],I=[];for(let j=0;j<=sb;j++){const t=j/sb*Math.PI,st=Math.sin(t),ct=Math.cos(t);for(let i=0;i<=sa;i++){const a=i/sa*2*Math.PI;const n=[ct,st*Math.cos(a),st*Math.sin(a)];P.push(n[0]*r[0],n[1]*r[1],n[2]*r[2]);const nn=vnorm([n[0]/r[0],n[1]/r[1],n[2]/r[2]]);N.push(nn[0],nn[1],nn[2]);}}
  for(let j=0;j<sb;j++)for(let i=0;i<sa;i++){const b=j*(sa+1)+i;I.push(b,b+sa+1,b+1,b+1,b+sa+1,b+sa+2);}return {P,N,I};}
function gDisc(r0,r1,seg=32){const P=[],N=[],I=[];for(let i=0;i<=seg;i++){const a=i/seg*2*Math.PI,c=Math.cos(a),s=Math.sin(a);P.push(r0*c,r0*s,0,r1*c,r1*s,0);N.push(0,0,-1,0,0,-1);}
  for(let i=0;i<seg;i++){const b=i*2;I.push(b,b+2,b+1,b+1,b+2,b+3);}return {P,N,I};}   // front face seen from above (-z)
function gRoof(hx,hy,zb,zt){const P=[hx,-hy,zb, hx,hy,zb, hx,0,zt, -hx,-hy,zb, -hx,hy,zb, -hx,0,zt, hx,-hy,zb,-hx,-hy,zb,hx,0,zt,-hx,0,zt, hx,hy,zb,-hx,hy,zb,hx,0,zt,-hx,0,zt];
  const nl=vnorm([0,-(zt-zb),-hy]),nr=vnorm([0,(zt-zb),-hy]);const N=[1,0,0,1,0,0,1,0,0,-1,0,0,-1,0,0,-1,0,0,...nl,...nl,...nl,...nl,...nr,...nr,...nr,...nr];
  const I=[0,1,2,3,5,4,6,8,7,7,8,9,10,11,12,11,13,12];return {P,N,I};}
/* Lofted fuselage: sections [x, half-width, half-height, z-centre]; glass tint on the canopy and the side windows. */
function gLoft(secs,seg=14){const P=[],N=[],cols=[],I=[];const nS=secs.length;
  for(let j=0;j<nS;j++){const [x,w,hh,zc]=secs[j];for(let i=0;i<=seg;i++){const a=i/seg*2*Math.PI,cy=Math.cos(a),cz=Math.sin(a);P.push(x,w*cy,zc+hh*cz);
      const dx=j<nS-1?(secs[j+1][1]-w)/(secs[j+1][0]-x):(w-secs[j-1][1])/(x-secs[j-1][0]);const nn=vnorm([-dx*0.6,cy/Math.max(w,0.01),cz/Math.max(hh,0.01)]);N.push(nn[0],nn[1],nn[2]);
      const glass=(x>0.6&&x<3.3&&cz<-0.15)||(x>-0.5&&x<0.6&&cz<-0.25&&cz>-0.85&&Math.abs(cy)>0.6);cols.push(glass?[0.22,0.28,0.36]:[0.83,0.82,0.78]);}}
  for(let j=0;j<nS-1;j++)for(let i=0;i<seg;i++){const b=j*(seg+1)+i;I.push(b,b+seg+1,b+1,b+1,b+seg+1,b+seg+2);}
  return {P,N,I,cols};}
function rotZ(a){const c=Math.cos(a),s=Math.sin(a);return [c,-s,0,s,c,0,0,0,1];}
function rotY(a){const c=Math.cos(a),s=Math.sin(a);return [c,0,s,0,1,0,-s,0,c];}
function rotX(a){const c=Math.cos(a),s=Math.sin(a);return [1,0,0,0,c,-s,0,s,c];}
function mmul(A,B){const C=new Array(9).fill(0);for(let i=0;i<3;i++)for(let j=0;j<3;j++)for(let k=0;k<3;k++)C[i*3+j]+=A[i*3+k]*B[k*3+j];return C;}
const UPX=[0,0,1, 0,1,0, -1,0,0];                       // maps +x of a gCone to straight up (-z)
/* ---- scene ---- */
/* Graphics. The 3D view is drawn at the screen's own pixel density (sharp
   on high-density screens) within a pixel budget, always multisampled;
   the ground and sky shaders filter their patterns by the pixel's
   footprint, so what multisampling has left to do is edges.
   auto (default): full shaders; while frames come late the drawing
     resolution steps down (to 60 % at most) and climbs back when there is
     room again. Nothing else changes and nothing is remembered.
   full: full shaders at full resolution, whatever the frame rate.
   light, for weak GPUs: ground and sky with fewer noise octaves, a little
     over half of the forest trees, fewer downwash particles, the
     instrument panel redrawn at 15 Hz instead of 30, a third of the pixel
     budget, and the same dynamic resolution as auto.
   The physics, the shadow, the cockpit and every cue the trainer relies
   on are the same in all three. (2.1 and 2.2 dropped auto to light after
   a slow start and remembered it: no multisampling and 0.75 of the page's
   pixels, on a high-density screen under 40 % of the screen's resolution;
   that and the shimmer were the "aliasing everywhere".) */
const GFX={mode:'full',why:''};
const DRS={s:1,win:[],good:0,floor:0.6,cap:1,capT:0,check:null,t:0};
const PERF={on:false,noChin:false,chinFull:false,scale:1};   // (2.12.3) the performance test's switches (95_ui.js perfStart)
function gfxEffective(){return cfg.gfx==='light'||(cfg.gfx!=='full'&&R3.soft)?'light':'full';}
function gfxSet(choice){cfg.gfx=choice;try{localStorage.setItem('ec135fd.gfx',choice);localStorage.removeItem('ec135fd.gfxAuto');}catch(e){}
  GFX.mode=gfxEffective();drsReset();}
function drsReset(){Object.assign(DRS,{s:1,win:[],good:0,floor:0.6,cap:1,capT:0,check:null});GFX.why='';}
function gfxPixelRatio(W,H){   // drawing-buffer pixels per page pixel: the screen's density (at most 2) within the budget, times the dynamic scale
  const dpr=Math.min(2,typeof devicePixelRatio==='number'&&devicePixelRatio>0?devicePixelRatio:1);
  const r=Math.min(dpr,Math.sqrt((R3.soft&&cfg.gfx!=='full'?0.5e6:GFX.mode==='light'?1.2e6:2.6e6)/Math.max(1,W*H)));
  return (cfg.gfx==='full'?r:r*DRS.s)*(PERF.scale||1);}
/* Dynamic resolution: frame intervals in windows of 45 frames against 60 per second. A late window steps
   the scale down by 0.1; if the next window is not faster the pixels were not the bottleneck (the CPU or
   the screen is), so the step is undone and taken as the floor. Four windows with room step it back up; a
   step up that has to be taken back caps the scale there for a minute. */
function drsStep(dt){
  DRS.t+=dt;if(cfg.gfx==='full'||PERF.on||!(dt>0)||dt>0.25||DRS.t<2)return;
  const w=DRS.win;w.push(dt);if(w.length<45)return;
  const mean=w.reduce((a,b)=>a+b,0)/w.length;w.length=0;const T=VIEW.side&&VIEW.q==='light'?1/30:1/60;   // (2.20.0) an extra window draws at 30
  if(DRS.capT>0&&(DRS.capT-=45*mean)<=0)DRS.cap=1;
  if(DRS.check){const c=DRS.check;DRS.check=null;
    if(c.down&&mean>c.mean*0.94){DRS.floor=c.s;DRS.s=c.s;GFX.why=`resolution held at ${Math.round(DRS.s*100)} % (more pixels are not what it waits for)`;return;}
    if(!c.down&&mean>T*1.2){DRS.cap=DRS.s=c.s;DRS.capT=60;GFX.why=`resolution ${Math.round(DRS.s*100)} %`;return;}}
  if(mean>T*1.2&&DRS.s>DRS.floor+1e-6){DRS.check={down:true,s:DRS.s,mean};DRS.s=Math.max(DRS.floor,Math.round(DRS.s*10-1)/10);DRS.good=0;
    GFX.why=`resolution ${Math.round(DRS.s*100)} % (${(1/mean).toFixed(0)} fps)`;return;}
  if(mean<T*1.06){if(++DRS.good>=4&&DRS.s<DRS.cap-1e-6){DRS.check={down:false,s:DRS.s,mean};DRS.s=Math.min(DRS.cap,Math.round(DRS.s*10+1)/10);DRS.good=0;GFX.why=`resolution ${Math.round(DRS.s*100)} %`;}}
  else DRS.good=0;}
/* The noise texture: 256 x 256, tiling. R, G, B: smooth value noise (a
   smoothstep-interpolated random lattice, like vn() in the shaders) with
   16, 32 and 64 cells across; A: one random value per texel. Mipmapped,
   trilinear, and anisotropic where the GPU offers it (up to 8x), so
   ground seen at a grazing angle stays sharp without shimmering. */
function makeNoiseTex(gl){
  const N=256,data=new Uint8Array(N*N*4),rng=makeRng(20231),cells=[16,32,64];
  const lat=cells.map(c=>{const a=new Float32Array(c*c);for(let i=0;i<a.length;i++)a[i]=rng();return a;});
  for(let y=0;y<N;y++)for(let x=0;x<N;x++){const o=(y*N+x)*4;
    for(let k=0;k<3;k++){const c=cells[k],L=lat[k],fx=x*c/N,fy=y*c/N,i=Math.floor(fx),j=Math.floor(fy);let u=fx-i,v=fy-j;u=u*u*(3-2*u);v=v*v*(3-2*v);
      const g=(a,b)=>L[(b%c)*c+(a%c)];data[o+k]=Math.round(((g(i,j)*(1-u)+g(i+1,j)*u)*(1-v)+(g(i,j+1)*(1-u)+g(i+1,j+1)*u)*v)*255);}
    data[o+3]=Math.floor(rng()*256);}
  const t=gl.createTexture();gl.bindTexture(gl.TEXTURE_2D,t);gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL,false);
  gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,N,N,0,gl.RGBA,gl.UNSIGNED_BYTE,data);gl.generateMipmap(gl.TEXTURE_2D);
  gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_S,gl.REPEAT);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_T,gl.REPEAT);
  gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR_MIPMAP_LINEAR);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAG_FILTER,gl.LINEAR);
  const an=gl.getExtension('EXT_texture_filter_anisotropic')||gl.getExtension('WEBKIT_EXT_texture_filter_anisotropic');
  R3.aniso=an&&!R3.soft?Math.min(8,gl.getParameter(an.MAX_TEXTURE_MAX_ANISOTROPY_EXT)):1;if(an)gl.texParameterf(gl.TEXTURE_2D,an.TEXTURE_MAX_ANISOTROPY_EXT,R3.aniso);
  return t;}
/* (2.50.0) THE GROUND AS IT IS DRAWN, and what stands on it.
   Reported: crowns hang in the air, houses hover. Found: the ground was drawn on a grid whose cells grew with the
   distance from the pad (30 m at 500 m, 65 m at 2.4 km), straight between its corners, while every tree and
   building stood at the exact height of the terrain function. Where the land curves the two part: at 1.5 to
   2.2 km one tree in eight stood more than half a metre above the drawn ground, the worst 3.4 m; in the hills
   beyond, 10 m. Two things, so that it cannot come back with another grid:
   - the grid: cells of at most TG.LF = 14 m wherever anything stands (to TG.RF = 3.2 km from the pad; finer round
     the pad as before, growing beyond to the far hills). The drawn ground is then within 0.2 m of the terrain
     function under 95 % of the trees, where it was within 0.9 m;
   - drawnH(n, e): the height of the drawn ground itself, the same triangles the grid is drawn with. Trees,
     bushes, rocks, buildings, poles, cars and their shadows stand on that, so they meet the ground they are seen
     on whatever the grid is. The aircraft and its physics stay on the terrain function (groundH).
   The heights at the grid's lines are taken once each (on demand: the tests need a few, the renderer all). */
const TG={X:null,H:null,n:0,RF:3200,LF:14,step:1};
function tgLines(){const sp=a=>{const w=112*Math.sqrt(Math.max(a,1)/7000);return a<TG.RF?clamp(w,4,TG.LF):Math.max(TG.LF,Math.min(w,TG.LF*Math.exp((a-TG.RF)/450)));};
  const h=[0];while(h[h.length-1]<7000){const x=h[h.length-1];h.push(x+sp(x));}h[h.length-1]=7000;if(h[h.length-1]-h[h.length-2]<20)h.splice(h.length-2,1);
  return h.slice(1).reverse().map(x=>-x).concat(h);}
function tgInit(step){let X=tgLines();if(step>1){const m=(X.length-1)/2;X=X.filter((x,i)=>(i-m)%step===0||i===0||i===X.length-1);}TG.step=step||1;TG.X=Float64Array.from(X);TG.n=X.length;TG.H=new Float32Array(TG.n*TG.n).fill(NaN);}
function tgIx(x){const X=TG.X;let lo=0,hi=TG.n-2;while(lo<hi){const m=(lo+hi+1)>>1;if(X[m]<=x)lo=m;else hi=m-1;}return lo;}
function tgNode(j,i){const k=j*TG.n+i;let h=TG.H[k];if(h!==h){h=groundH(TG.X[j],TG.X[i]);TG.H[k]=h;}return h;}
function drawnH(n,e){if(!TG.X)tgInit(1);const X=TG.X,j=tgIx(n),i=tgIx(e),s=clamp((n-X[j])/(X[j+1]-X[j]),0,1),t=clamp((e-X[i])/(X[i+1]-X[i]),0,1);
  const h00=tgNode(j,i),h10=tgNode(j+1,i),h01=tgNode(j,i+1),h11=tgNode(j+1,i+1);return s+t<=1?h00+s*(h10-h00)+t*(h01-h00):h11+(1-s)*(h01-h11)+(1-t)*(h10-h11);}   // the two triangles of a cell, split as the mesh splits them
function drawnLow(n,e,r){return Math.min(drawnH(n,e),drawnH(n+r,e),drawnH(n-r,e),drawnH(n,e+r),drawnH(n,e-r));}   // the lowest drawn ground under a footprint of half-width r: what a flat base is set on, so that on a slope it is let into the ground on the uphill side and stands in the air nowhere
function glInit(canvas){
  GFX.mode=gfxEffective();
  const gl=canvas.getContext('webgl',{antialias:true,alpha:false,stencil:true});
  if(!gl)throw new Error('WebGL not available');
  R3.deriv=!!gl.getExtension('OES_standard_derivatives');   // footprint filtering in the ground and sky shaders (enabled before they compile)
  R3.gl=gl;R3.canvas=canvas;R3.pr.lit=glProg(gl,VS_LIT,FS_LIT);R3.pr.gndFull=glProg(gl,VS_LIT,FS_GND);R3.pr.gndLite=glProg(gl,VS_LIT,'#define LITE\n'+FS_GND);
  R3.pr.skyFull=glProg(gl,VS_SKY,FS_SKY);R3.pr.skyLite=glProg(gl,VS_SKY,'#define LITE\n'+FS_SKY);R3.pr.tex=glProg(gl,VS_TEX,FS_TEX);R3.pr.cpt=glProg(gl,VS_CPT,FS_CPT);R3.pr.shadow=glProg(gl,VS_LIT,FS_SHADOW);R3.pr.contact=glProg(gl,VS_LIT,FS_CONTACT);R3.pr.water=glProg(gl,VS_WATER,FS_WATER);R3.ext=gl.getExtension('ANGLE_instanced_arrays');R3.pr.inst=glProg(gl,VS_INST,FS_LIT.replace('varying vec3 vN;','varying vec3 vN;varying float vA;').replace('gl_FragColor=vec4(c,uAlpha);','gl_FragColor=vec4(c,uAlpha*vA);'));   // (2.9.2) the vegetation, instanced; (2.12) its alpha from the vertex shader, to the coverage
  R3.pr.bld=glProg(gl,VS_BLD,FS_BLD);R3.pr.bld.sway=true;   // (2.33.0) the scenery: aT carries the material
  R3.pr.shd=glProg(gl,VS_SHD,FS_SHD);R3.pr.shd.sway=true;R3.pr.instShd=glProg(gl,VS_INST_SHD,FS_SHD);   // (2.11) the scenery's shadows
  // what this GPU gives us; the far plane follows the depth buffer
  const hp=gl.getShaderPrecisionFormat(gl.FRAGMENT_SHADER,gl.HIGH_FLOAT);
  R3.info={deriv:R3.deriv,depthBits:gl.getParameter(gl.DEPTH_BITS),stencil:gl.getParameter(gl.STENCIL_BITS)>0,fragHighp:hp&&hp.precision>0,renderer:(gl.getExtension('WEBGL_debug_renderer_info')?gl.getParameter(gl.getExtension('WEBGL_debug_renderer_info').UNMASKED_RENDERER_WEBGL):'?')};
  R3.far=R3.info.depthBits>=24?9000:4500;
  // a software renderer (the browser's GPU switched off or blocklisted): auto picks light and a small pixel budget, no anisotropic filtering, and the side panel says so
  R3.soft=/swiftshader|llvmpipe|softpipe|software|microsoft basic render/i.test(String(R3.info.renderer));GFX.mode=gfxEffective();
  R3.noiseTex=makeNoiseTex(gl);R3.info.aniso=R3.aniso;
  {const L=TERRAIN.lake,N=256,d=new Uint8Array(N*4);for(let i=0;i<N;i++){const th=(i/N-0.5)*2*Math.PI,rl=L.r*(0.8+0.4*vnoise(2.2+Math.cos(th)*1.4,3.7+Math.sin(th)*1.4));d[i*4]=Math.round(clamp(rl,0,255));d[i*4+3]=255;}   // (2.10) the lake's shore radius by bearing, for the ground shader
   const t=gl.createTexture();gl.bindTexture(gl.TEXTURE_2D,t);gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,N,1,0,gl.RGBA,gl.UNSIGNED_BYTE,d);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAG_FILTER,gl.LINEAR);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_S,gl.REPEAT);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE);R3.shoreTex=t;}
  console.log('EC135 Flight Dynamics GL:',JSON.stringify(R3.info));
  gl.enable(gl.DEPTH_TEST);gl.depthFunc(gl.LEQUAL);gl.enable(gl.CULL_FACE);gl.cullFace(gl.BACK);
  // sky dome
  {const b=new MB();const d=gEll([5000,5000,5000],12,6);b.add(d.P,d.N.map(v=>-v),[1,1,1],d.I.slice().reverse());R3.m.sky=b.upload(gl)[0];}   // (2.33.0: 144 triangles instead of 576; the shader takes the direction per pixel, so the dome's facets do not show)
  // terrain ((2.50.0) the grid of TG: cells of 14 m at most to 3.2 km, see drawnH; until then a warped grid of 250 x 250, 30 m at 500 m and 75 m at 3 km)
  {const i32=!!gl.getExtension('OES_element_index_uint');tgInit(1);if(!i32)tgInit(Math.ceil((TG.n-1)/240));   // without 32-bit indices: every other line or third, and drawnH with it
    const X=TG.X,N=TG.n,H=TG.H,P=new Float32Array(N*N*3),Nn=new Float32Array(N*N*3),C=new Float32Array(N*N*3);
    for(let j=0;j<N;j++)for(let i=0;i<N;i++)tgNode(j,i);
    for(let j=0;j<N;j++){const j0=Math.max(j-1,0),j1=Math.min(j+1,N-1);for(let i=0;i<N;i++){const k=j*N+i,n=X[j],e=X[i],hgt=H[k],i0=Math.max(i-1,0),i1=Math.min(i+1,N-1);
      const nn=vnorm([-(H[j1*N+i]-H[j0*N+i])/(X[j1]-X[j0]),-(H[j*N+i1]-H[j*N+i0])/(X[i1]-X[i0]),-1]);   // the drawn surface's own slope (until 2.49 the terrain function's over 1 m, which a cell of 30 m and more did not have)
      P[k*3]=n;P[k*3+1]=e;P[k*3+2]=-hgt;Nn[k*3]=nn[0];Nn[k*3+1]=nn[1];Nn[k*3+2]=nn[2];
      let ao=1;if(hgt>45){let m=0;for(let q=0;q<6;q++)m+=drawnH(n+220*Math.cos(q*1.0472),e+220*Math.sin(q*1.0472));ao=lerp(1,clamp(1-(m/6-hgt)/110,0.74,1.10),sm(45,90,hgt));}   // (2.33.0) the relief's own shade, baked: a hollow among higher ground darker, a ridge lighter (the land within 220 m against the place)
      let fd=forestD(n,e);if(fd>0.4&&treeBlocked(n,e))fd=0;C[k*3]=fd*(1-sm(420,500,hgt));C[k*3+1]=ao;}}   // (2.9.2) the forest's density for the floor under the trees (the shader's own noise was not the trees')
    /* In blocks of 36 x 36 cells with a bounding sphere each: those out of view are not drawn, the far ones get the light
       shader. Each block three times: every line, every other, every fourth (TG_LOD: by its distance from the eye), so the
       fine grid costs triangles only near by: fewer in all than the old grid's 125 000. Where a block meets a coarser one
       their edges differ by what the coarser one leaves out; a skirt hanging 6 m down from every block's edge closes that. */
    const bs=36,K=Math.ceil((N-1)/bs),NC=N-1,sk=new Map(),xP=[],xN=[],xC=[];let nv=N*N;
    const low=a=>{let b=sk.get(a);if(b===undefined){b=nv++;sk.set(a,b);xP.push(P[a*3],P[a*3+1],P[a*3+2]+6);xN.push(Nn[a*3],Nn[a*3+1],Nn[a*3+2]);xC.push(C[a*3],C[a*3+1],C[a*3+2]);}return b;};
    const I=[],blocks=[];for(let bj=0;bj<K;bj++)for(let bi=0;bi<K;bi++){const j0=bj*bs,j1=Math.min(j0+bs,NC),i0=bi*bs,i1=Math.min(i0+bs,NC);if(j1<=j0||i1<=i0)continue;
      let lo=[1e9,1e9,1e9],hi=[-1e9,-1e9,-1e9];for(let j=j0;j<=j1;j++)for(let i=i0;i<=i1;i++){const v=j*N+i;for(let k=0;k<3;k++){lo[k]=Math.min(lo[k],P[v*3+k]);hi[k]=Math.max(hi[k],P[v*3+k]);}}
      blocks.push({j0,j1,i0,i1,lod:[],c:[0,1,2].map(k=>(lo[k]+hi[k])/2),r:Math.hypot(hi[0]-lo[0],hi[1]-lo[1],hi[2]-lo[2])/2});}
    const bpi=i32?4:2;
    for(let L=0;L<3;L++){const st=1<<L;for(const b of blocks){const I0=I.length,{j0,j1,i0,i1}=b;
        for(let j=j0;j<j1;j+=st){const jn=Math.min(j+st,j1);for(let i=i0;i<i1;i+=st){const inx=Math.min(i+st,i1),a=j*N+i,a1=j*N+inx,a2=jn*N+i,a3=jn*N+inx;I.push(a,a1,a2,a1,a3,a2);}}
        const edge=(u,v,flip)=>{const lu=low(u),lv=low(v);if(flip)I.push(v,u,lu,lv,v,lu);else I.push(u,v,lu,v,lv,lu);};   // facing outwards: a gap is seen from the lower side, into the higher block's edge
        for(let i=i0;i<i1;i+=st){const inx=Math.min(i+st,i1);edge(j0*N+i,j0*N+inx,true);edge(j1*N+i,j1*N+inx,false);}
        for(let j=j0;j<j1;j+=st){const jn=Math.min(j+st,j1);edge(j*N+i0,jn*N+i0,false);edge(j*N+i1,jn*N+i1,true);}
        b.lod.push({o:I0*bpi,n:I.length-I0});}}
    const cat=(A,x)=>{const o=new Float32Array(A.length+x.length);o.set(A);o.set(x,A.length);return o;};
    if(!i32&&nv>65536)throw new Error('terrain: too many vertices without 32-bit indices');
    const m={n:I.length,blocks,i32,bpi,lines:N,tris:[0,1,2].map(L=>blocks.reduce((a,b)=>a+b.lod[L].n/3,0))};
    m.vp=gl.createBuffer();gl.bindBuffer(gl.ARRAY_BUFFER,m.vp);gl.bufferData(gl.ARRAY_BUFFER,cat(P,xP),gl.STATIC_DRAW);
    m.vn=gl.createBuffer();gl.bindBuffer(gl.ARRAY_BUFFER,m.vn);gl.bufferData(gl.ARRAY_BUFFER,cat(Nn,xN),gl.STATIC_DRAW);
    m.vc=gl.createBuffer();gl.bindBuffer(gl.ARRAY_BUFFER,m.vc);gl.bufferData(gl.ARRAY_BUFFER,cat(C,xC),gl.STATIC_DRAW);
    m.ib=gl.createBuffer();gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,m.ib);gl.bufferData(gl.ELEMENT_ARRAY_BUFFER,i32?new Uint32Array(I):new Uint16Array(I),gl.STATIC_DRAW);
    R3.m.ground=m;}
  buildScenery(gl);buildAircraft(gl);buildCockpit(gl);ngInit(gl);
  if(typeof hqInit==='function')hqInit(gl);   // (2.48.0) the high-quality build's one hook (src/hq/, in index-hq.html only): it adds to this renderer what its contents allow
}
function gfxLite(){return (GFX.mode=gfxEffective())==='light';}   // from the setting itself, so a change of cfg.gfx takes effect on the next frame
function buildScenery(gl){
  const b=new MB(),rng=makeRng(3);const hAt=(n,e)=>-(terrainH(n,e)-groundH(n,e)+drawnLow(n,e,5));   // (2.50.0) on the drawn ground (and whatever terrainH adds to the ground there), the lowest within 5 m
  const wGround=p=>[-drawnH(p[0],p[1]),b.mat||1];b.wDefault=wGround;   // (2.33.0) b.mat: the material of what is added (FS_BLD)
  R3.parked=[];R3.houses=[];   // (2.11) every piece carries the ground's z under its vertices, for its shadow; the parked cars and the houses are listed for 86_life.js
  R3.veg=vegList();let nT=0;for(const v of R3.veg)if(v.kind==='pine'||v.kind==='broad')nT++;   // (2.9.2) the vegetation, drawn instanced (drawForest)
  // control tower (the tower camera sits in its cab)
  {const c=gCone(0,2.2,11,1.8,10);b.add(c.P,c.N,[0.75,0.74,0.70],c.I,{R:UPX,T:[-70,55,hAt(-70,55)]});
    const cab=gBox([0,0,-12.5],[3.2,3.2,1.6]);b.add(cab.P,cab.N,[0.22,0.30,0.38],cab.I,{T:[-70,55,hAt(-70,55)]});
    const rf=gBox([0,0,-14.3],[3.6,3.6,0.25]);b.add(rf.P,rf.N,[0.85,0.85,0.82],rf.I,{T:[-70,55,hAt(-70,55)]});}
  // hangars with doors, fuel station, fence posts round the apron
  for(let i=0;i<4;i++){const n=-130,e=150+i*44;gBuilding(b,[n,e,hAt(n,e)-0.05],null,hangarSpec());}   // (2.52.0) hangars: panelled walls on a base, a low sheet roof over them, the gate to the apron, a band of windows
  {const z=hAt(-70,-80);const fb=gBox([0,0,-1.6],[3,2,1.6]);b.add(fb.P,fb.N,[0.85,0.30,0.15],fb.I,{T:[-70,-80,z]});const fr=gBox([0,0,-4.5],[7,5,0.2]);b.add(fr.P,fr.N,[0.85,0.85,0.82],fr.I,{T:[-70,-80,z]});
    for(const [dn,de] of [[6,4],[6,-4],[-6,4],[-6,-4]])tube(b,[-70+dn,-80+de,z],[-70+dn,-80+de,z-4.4],0.12,0.12,[0.6,0.6,0.6],5);}
  for(let e=-62;e<=62;e+=8)for(const n of [-42,42]){tube(b,[n,e,hAt(n,e)],[n,e,hAt(n,e)-1.5],0.05,0.05,[0.55,0.55,0.55],4);}
  // pad perimeter lights, runway edge and threshold lights, windsock pole, approach cones
  b.wDefault=null;   // (no shadows: the lights, the wires)
  for(let i=0;i<12;i++){const a=i/12*2*Math.PI,n=9*Math.cos(a),e=9*Math.sin(a);const l=gBox([n,e,hAt(n,e)-0.08],[0.1,0.1,0.08]);b.add(l.P,l.N,[1.0,0.85,0.2],l.I);}
  for(let n=-900;n<=-100;n+=50)for(const e of [-161,-139]){const l=gBox([n,e,hAt(n,e)-0.2],[0.15,0.15,0.2]);b.add(l.P,l.N,n===-900||n===-100?[0.2,1.0,0.3]:[1.0,1.0,0.9],l.I);}
  b.wDefault=wGround;
  R3.socks=[[35,-45,7],[2366,700,6],[212,-872,6],[1563,-976,6],[-2258,-1458,5]];   // the field, the summit, the clearing, the hill, the high-rise (2.9)
  for(const [n,e,hp] of R3.socks)tube(b,[n,e,hAt(n,e)],[n,e,hAt(n,e)-hp],0.06,0.05,[0.8,0.8,0.8],6);
  {const [n,e]=HAPI.pos,z=hAt(n,e);const hb=gBox([n,e,z-0.25],[0.45,0.3,0.25]);b.add(hb.P,hb.N,[0.18,0.18,0.2],hb.I);const lg=gBox([n,e,z-0.04],[0.5,0.35,0.04]);b.add(lg.P,lg.N,[0.5,0.5,0.5],lg.I);}   // (2.15) the HAPI's housing west of the pad
  for(const [n,e] of [[25,25],[25,-25],[-25,25],[-25,-25]]){const c=gCone(0,0.35,1.0,0.0,8);b.add(c.P,c.N,[0.95,0.45,0.1],c.I,{R:UPX,T:[n,e,hAt(n,e)]});}
  // power line along the north-south road: the hazard low flying is about
  for(let n=-1400;n<=1400;n+=70){const e=-322,z=hAt(n,e);tube(b,[n,e,z],[n,e,z-11],0.18,0.14,[0.45,0.40,0.35],5);const cb=gBox([0,0,-10.6],[0.12,1.6,0.08]);b.add(cb.P,cb.N,[0.45,0.40,0.35],cb.I,{T:[n,e,z]});}
  // every wire the rotor can hit (10_atmo.js WIRES: this line, the one across the river valley), as the physics sees it
  b.fresh();b.wDefault=null;for(const w of WIRES)if(w[6]!=='j')tube(b,[w[0],w[1],-w[2]],[w[3],w[4],-w[5]],0.03,0.03,[0.15,0.15,0.15],3);b.wDefault=wGround;
  b.fresh();
  // village east of the road
  R3.chimneys=[];
  for(let i=0;i<16;i++){const n=300+rng()*140,e=480+rng()*220;if(Math.abs(n-280)<14)continue;const z=hAt(n,e),w=5+rng()*3,l=6+rng()*4,hh=3+rng()*1.5;const R=rotZ(rng()<0.5?0:Math.PI/2);
    rng();rng();   // (the two draws the old box's colours took)
    {const o=houseSpec(makeRng(800+i)),B=gBuilding(b,[n,e,-drawnHigh(n,e,Math.max(o.l,o.w))-0.15],R,o);if(R3.chimneys.length<3&&B.chimney)R3.chimneys.push(B.chimney);   // (2.9) three that smoke; (2.51.0) houses built as houses
     house(b,n,e,R,o.l,o.w,i%3===0,i%2===0);}}   // (2.11) a garden with a fence behind, every third a car beside it
  {const z=hAt(400,600);gChurch(b,400,600,z-0.05,8,5,7.5,9.5,2,18,9);   // (2.52.0) nave with tall windows and a door, the tower plastered, belfry openings, the spire square on it
    // (2.11) the churchyard: a wall of 1.2 m round it with a gap at the gate, rows of gravestones
    for(const [cn,ce,sn,se] of [[0,-16,22,0.15],[0,16,22,0.15],[22,0,0.15,16],[-22,-7,0.15,9],[-22,9,0.15,7]]){const wl=gBox([cn,ce,-0.6],[sn,se,0.6]);b.add(wl.P,wl.N,[0.70,0.66,0.60],wl.I,{T:[400,600,hAt(400+cn,600+ce)]});}
    for(let i=0;i<5;i++)for(let j=0;j<7;j++){if(j===3)continue;const gn=400-19+i*3.2,ge=600-12+j*4,gs=gBox([0,0,-0.4],[0.1,0.35,0.4]);b.add(gs.P,gs.N,[0.58,0.57,0.55],gs.I,{T:[gn,ge,hAt(gn,ge)]});}}
  buildHamlet(b,hAt);   // (2.11) the second settlement, on the north-south road
  b.fresh();
  // hospital with the rooftop pad (the plateau the physics sees is in BUILDINGS)
  for(const bd of BUILDINGS){const z=-groundH(bd.n,bd.e);b.mat=10;const bx=gBox([0,0,-bd.h/2],[bd.w,bd.l,bd.h/2]);b.add(bx.P,bx.N,[0.90,0.90,0.87],bx.I,{T:[bd.n,bd.e,z]});   // (2.56.0) white panels and bands of glass, floor by floor
    const wing=gBox([bd.w+12,0,-5],[12,bd.l,5]);b.add(wing.P,wing.N,[0.90,0.90,0.87],wing.I,{T:[bd.n,bd.e,z]});b.mat=1;
    for(const [cc,hh,col] of [[[bd.w+12,bd.l+3.0,-3.9],[6,3.0,0.14],[0.86,0.86,0.84]],[[bd.w+7,bd.l+5.6,-1.9],[0.14,0.14,1.9],[0.60,0.61,0.63]],[[bd.w+17,bd.l+5.6,-1.9],[0.14,0.14,1.9],[0.60,0.61,0.63]],[[bd.w+12,bd.l+0.06,-4.6],[5,0.05,0.38],[0.80,0.14,0.12]],[[bd.w+12,bd.l+0.05,-1.3],[2.2,0.04,1.3],[0.14,0.16,0.19]]]){const g=gBox(cc,hh);b.add(g.P,g.N,col,g.I,{T:[bd.n,bd.e,z]});}   // the emergency entrance to the car park's side: a canopy on two posts, the red band over the doors
    if(bd.pad){const pd=gDisc(0,11,32);b.add(pd.P,pd.N,[0.22,0.22,0.24],pd.I,{T:[bd.n,bd.e,z-bd.h-0.12]});const rg=gDisc(9.5,10.5,32);b.add(rg.P,rg.N,[0.95,0.95,0.92],rg.I,{T:[bd.n,bd.e,z-bd.h-0.20]});
      const hb=gBox([0,0,-bd.h-0.20],[2.2,0.35,0.02]);b.add(hb.P,hb.N,[0.95,0.95,0.92],hb.I,{T:[bd.n,bd.e,z]});for(const y of [-1.8,1.8]){const bb=gBox([0,y,-bd.h-0.20],[0.35,2.0,0.02]);b.add(bb.P,bb.N,[0.95,0.95,0.92],bb.I,{T:[bd.n,bd.e,z]});}
      for(let i=0;i<8;i++){const a=i/8*2*Math.PI;const l=gBox([13*Math.cos(a),13*Math.sin(a),-bd.h-0.6],[0.1,0.1,0.6]);b.add(l.P,l.N,[1.0,0.85,0.2],l.I,{T:[bd.n,bd.e,z]});}
      const rail=gBox([0,0,-bd.h-0.6],[bd.w,bd.l,0.05]);}
    const cross=gBox([bd.w+0.05,0,-bd.h*0.6],[0.05,2.5,0.6]);b.add(cross.P,cross.N,[0.85,0.15,0.15],cross.I,{T:[bd.n,bd.e,z]});const cross2=gBox([bd.w+0.05,0,-bd.h*0.6],[0.05,0.6,2.5]);b.add(cross2.P,cross2.N,[0.85,0.15,0.15],cross2.I,{T:[bd.n,bd.e,z]});}
  b.fresh();
  // wind turbine towers (the rotors are drawn live)
  R3.turbines=[[900,-700],[1010,-560],[1120,-420]];
  for(const [n,e] of R3.turbines){const z=hAt(n,e);tube(b,[n,e,z],[n,e,z-60],2.2,1.3,[0.90,0.90,0.90],10);}
  // (the jetty: buildExtras, 2.33.0; until 2.32 a beam lay on the lake's bed, 40 m from the shore the 2.10 lake has)
  buildWorld29(b,hAt);buildFarms(b,hAt);buildExtras(b,hAt);
  R3.m.scene=b.upload(gl);R3.nTrees=nT;R3.m.river=buildRivers(gl);
  const wb=new MB();const ws=gCone(0,0.35,2.6,0.12,8,false);wb.add(ws.P,ws.N,[1.0,0.45,0.05],ws.I);R3.sockT=lifeTpl(wb);   // (2.33.0) the windsock's and the turbine rotor's shapes, drawn with all that moves (86_life.js)
  const tb=new MB();const nac=gBox([0,0,0],[3.6,1.4,1.4]);tb.add(nac.P,nac.N,[0.9,0.9,0.9],nac.I,{T:[-1.5,0,0]});for(let k=0;k<3;k++){const bl=gBox([0,0,-14.5],[0.25,0.7,14.5]);tb.add(bl.P,bl.N,[0.92,0.92,0.92],bl.I,{R:rotX(k*2*Math.PI/3),T:[2.4,0,0]});}R3.turbT=lifeTpl(tb);
}
/* (2.33.0) More to see, all of it low and drawn only (not in the physics, as the village and the farms):
   - at the field: two high-wing aircraft and a glider parked in front of the hangars, a tanker at the fuel station;
   - on the lake: a jetty from the shore with a boathouse and four moored boats, three racing marks; the camp site
     on a meadow at the north-west shore (tents, caravans, cars);
   - on the farmland: round bales on every stubble field (where the ground shader paints stubble: fieldAt), a herd
     at each farm, greenhouses at two of them; a field of solar panels north-east of the town;
   - south of the village the sports field's goals and its club house (the pitch is the ground shader's);
   - in the town: eight wall colours instead of five. */
function buildExtras(b,hAt){const rng=makeRng(83),box=(c,h,col,M)=>{const g=gBox(c,h);b.add(g.P,g.N,col,g.I,M);};
  // the parked aircraft: fuselage, high wing, tail, gear (8 m long, 10.8 m span); the glider (15 m span)
  const plane=(n,e,psi,trim)=>{const R=rotZ(psi),T=[n,e,hAt(n,e)],W=[0.93,0.93,0.90],M={R,T};
    box([0.35,0,-1.30],[1.35,0.56,0.58],W,M);{const c=gCone(1.7,0.60,2.75,0.24,8);b.add(c.P,c.N,W,c.I,{R,T:[n,e,T[2]-1.25]});const t=gCone(0,0.55,3.9,0.10,8);b.add(t.P,t.N,W,t.I,{R:mmul(R,rotZ(Math.PI)),T:[n+mrot(R,[-1.0,0,0])[0],e+mrot(R,[-1.0,0,0])[1],T[2]-1.32]});}
    box([0.55,0,-1.98],[0.78,5.4,0.07],W,M);for(const y of [-5.0,5.0])box([0.55,y,-1.985],[0.80,0.42,0.075],trim,M);box([0.9,0,-1.62],[0.62,0.50,0.26],[0.16,0.20,0.26],M);   // the wing, its tips, the windscreen
    box([-4.45,0,-1.38],[0.42,1.75,0.04],W,M);box([-4.5,0,-2.0],[0.50,0.04,0.66],trim,M);box([0.2,0,-1.02],[1.6,0.575,0.06],trim,M);
    box([2.80,0,-1.25],[0.03,0.95,0.07],[0.12,0.12,0.12],M);for(const [x,y] of [[1.9,0],[-0.15,-1.15],[-0.15,1.15]]){box([x,y,-0.22],[0.22,0.07,0.22],[0.08,0.08,0.08],M);box([x,y*0.8,-0.60],[0.04,0.04,0.30],[0.7,0.7,0.7],M);}};
  const glider=(n,e,psi)=>{const R=rotZ(psi),T=[n,e,hAt(n,e)],W=[0.96,0.96,0.95],M={R,T};const c=gCone(0.6,0.36,1.9,0.10,8);b.add(c.P,c.N,W,c.I,{R,T:[n,e,T[2]-0.62]});box([-0.1,0,-0.62],[0.75,0.33,0.34],W,M);
    const t=gCone(0,0.30,4.6,0.07,6);b.add(t.P,t.N,W,t.I,{R:mmul(R,rotZ(Math.PI)),T:[n+mrot(R,[-0.8,0,0])[0],e+mrot(R,[-0.8,0,0])[1],T[2]-0.66]});
    box([0.05,0,-0.98],[0.42,7.5,0.045],W,{R:mmul(R,rotX(0.06)),T});box([-5.2,0,-1.75],[0.26,1.3,0.03],W,M);box([-5.1,0,-1.25],[0.40,0.03,0.55],W,M);box([0.5,0,-0.9],[0.42,0.24,0.10],[0.25,0.35,0.45],M);};
  b.fresh();plane(-96,112,0.08,[0.75,0.12,0.10]);plane(-97,129,-0.05,[0.10,0.25,0.60]);glider(-99,146,0.3);
  {const n=-62,e=-88,z=hAt(n,e),M={R:rotZ(1.2),T:[n,e,z]};box([0,0,-1.55],[2.6,1.15,1.05],[0.80,0.80,0.78],M);box([3.3,0,-1.25],[0.75,1.1,0.85],[0.85,0.55,0.10],M);for(const [x,y] of [[2.9,1.0],[2.9,-1.0],[-1.6,1.0],[-1.6,-1.0]])box([x,y,-0.4],[0.42,0.14,0.4],[0.08,0.08,0.08],M);}   // the tanker
  // the lake: the jetty from the shore, the boathouse, the moored boats, the racing marks
  b.fresh();{const L=TERRAIN.lake,th=-11*DEG,c=Math.cos(th),sn=Math.sin(th);const r=L.r*(0.8+0.4*vnoise(2.2+c*1.4,3.7+sn*1.4))+13;   // the water's edge on this bearing, as the ground shader draws it (FS_GND: the shore's radius and some 13 m)
    const at=d=>[L.n+(r+d)*c,L.e+(r+d)*sn],zw=-(L.h+0.4),wood=[0.50,0.40,0.28],[n0,e0]=at(3),[n1,e1]=at(-27),psi=Math.atan2(sn,c),Rj=rotZ(psi);
    box([0,0,0],[15.2,0.9,0.07],wood,{R:Rj,T:[(n0+n1)/2,(e0+e1)/2,zw-0.55]});for(let d=2;d>=-27;d-=4.8)for(const sd of [-0.85,0.85]){const [pn,pe]=at(d);tube(b,[pn-sn*sd,pe+c*sd,zw+0.6],[pn-sn*sd,pe+c*sd,zw-0.8],0.09,0.09,wood,5);}
    {const [hn,he]=at(11),z=hAt(hn,he),M={R:Rj,T:[hn,he,z]};box([0,0,-1.5],[3.6,2.6,1.5],[0.55,0.36,0.26],M);const rf=gRoof(4.0,3.0,-3.0,-4.5);b.add(rf.P,rf.N,[0.30,0.31,0.33],rf.I,M);box([-3.62,0,-1.1],[0.03,1.6,1.1],[0.35,0.24,0.18],M);}
    const hulls=[[0.92,0.92,0.90],[0.15,0.30,0.55],[0.70,0.15,0.12],[0.90,0.80,0.30]];
    for(let i=0;i<4;i++){const d=-6-i*5.5,sd=i%2?2.4:-2.4,[pn,pe]=at(d),T=[pn-sn*sd,pe+c*sd,zw],R=mmul(Rj,rotZ(i%2?0.12:-0.10)),h=gBox([0,0,-0.30],[2.1,0.80,0.30]);b.add(h.P,h.N,hulls[i],h.I,{R,T});
      const bow=gCone(2.1,0.80,3.2,0.05,4);b.add(bow.P,bow.N,hulls[i],bow.I,{R:mmul(R,rotX(Math.PI/4)),T:[T[0],T[1],T[2]-0.30]});box([0,0,-0.62],[1.9,0.66,0.03],[0.62,0.52,0.38],{R,T});if(i<2)box([0.5,0,-3.0],[0.05,0.05,2.6],[0.75,0.72,0.66],{R,T});}
    for(const a of [0.6,2.7,4.6]){const g=gEll([0.55,0.55,0.55],8,6);b.add(g.P,g.N,[0.95,0.42,0.08],g.I,{T:[L.n+95*Math.cos(a),L.e+70*Math.sin(a),zw-0.25]});}}
  // the camp site: tents, caravans, a flag
  b.fresh();{const C=CAMP,cols=[[0.85,0.30,0.15],[0.20,0.45,0.70],[0.92,0.78,0.20],[0.30,0.60,0.35],[0.85,0.50,0.15],[0.55,0.25,0.55],[0.20,0.55,0.60],[0.90,0.90,0.85]];
    const mea=(n,e)=>{const f=fieldAt(n,e);return f.kind==='meadow'&&f.safe&&!inWater(n,e);};   // on the meadow only (the ground shader's fields)
    for(let i=0;i<14;i++){const a=i/14*2*Math.PI+0.3*rng(),r=7+13*rng(),n=C.n+r*Math.cos(a),e=C.e+r*Math.sin(a),s=0.8+0.5*rng(),t=gRoof(1.7*s,1.2*s,0,-1.5*s);if(!mea(n,e))continue;b.add(t.P,t.N,cols[i%8],t.I,{R:rotZ(rng()*3.14),T:[n,e,hAt(n,e)]});}
    for(const [dn,de,ps] of [[14,-12,0.4],[17,-3,0.5],[-16,8,2.0]]){const n=C.n+dn,e=C.e+de;if(!mea(n,e))continue;const M={R:rotZ(ps),T:[n,e,hAt(n,e)]};box([0,0,-1.45],[2.7,1.1,1.0],[0.93,0.93,0.90],M);box([0,1.11,-1.6],[1.0,0.02,0.35],[0.20,0.25,0.30],M);box([0,0,-0.3],[0.35,1.0,0.3],[0.1,0.1,0.1],M);R3.parked.push([n+5.5*Math.cos(ps+0.3),e+5.5*Math.sin(ps+0.3),ps,groundH(n,e)]);}
    tube(b,[C.n,C.e,hAt(C.n,C.e)],[C.n,C.e,hAt(C.n,C.e)-6],0.05,0.04,[0.85,0.85,0.85],5);box([0,0.75,-5.5],[0.02,0.7,0.45],[0.85,0.15,0.12],{T:[C.n,C.e,hAt(C.n,C.e)]});}
  // the sports field: goals, the club house
  b.fresh();{const F=SPORT,z=hAt(F.n,F.e),wh=[0.94,0.94,0.92];for(const sg of [-1,1]){const e=F.e+sg*F.l/2;for(const dn of [-3.66,3.66])tube(b,[F.n+dn,e,hAt(F.n+dn,e)],[F.n+dn,e,hAt(F.n+dn,e)-2.44],0.06,0.06,wh,5);box([F.n,e,hAt(F.n,e)-2.44],[3.72,0.06,0.06],wh);}
    const M={T:[F.n+F.w/2+13,F.e,hAt(F.n+F.w/2+13,F.e)]};b.mat=4;box([0,0,-1.6],[4,9,1.6],[0.84,0.80,0.70],M);b.mat=1;const rf=gRoof(9.4,4.4,-3.2,-4.9);b.add(rf.P,rf.N,[0.50,0.27,0.22],rf.I,{R:rotZ(Math.PI/2),T:M.T});
    for(let i=0;i<4;i++)R3.parked.push([F.n+F.w/2+13,F.e+16+i*3,0,groundH(F.n+F.w/2+13,F.e+16+i*3)]);}
  // the solar field: rows of panels facing south, each on the ground under it
  b.fresh();{const n0=-1850,e0=-650;for(let i=0;i<9;i++)for(let j=0;j<7;j++){const n=n0-32+i*8,e=e0-30+j*10,z=hAt(n,e);box([0,0,-1.1],[1.25,4.6,0.04],[0.10,0.14,0.30],{R:rotY(-0.45),T:[n,e,z]});}}
  // the farmland: bales on the stubble, by 750 m tiles (each a chunk, culled by itself)
  {const seen=new Set(),tiles=new Map(),str=[0.80,0.70,0.42];
   for(let n=-1500;n<=1500;n+=22.5)for(let e=-1500;e<=1500;e+=22.5){const f=fieldAt(n,e),k=f.n0+','+f.e0;if(seen.has(k))continue;seen.add(k);if(f.kind!=='stubble'||!f.safe||!fieldOpen(f.n0+f.sn/2,f.e0+f.se/2))continue;
     const tk=Math.floor(n/750)+','+Math.floor(e/750);if(!tiles.has(tk))tiles.set(tk,[]);for(let i=0;i<Math.round(f.sn*f.se/420);i++){const bn=f.n0+6+rng()*(f.sn-12),be=f.e0+6+rng()*(f.se-12);if(fieldOpen(bn,be))tiles.get(tk).push([bn,be,f.rowsE?Math.PI/2:0]);}}
   for(const L of tiles.values()){b.fresh();for(const [n,e,a] of L){const c=gCone(-0.62,0.66,0.62,0.66,6),C=[];for(let v=0;v<c.P.length/3;v++){const k=0.86+0.2*rng();C.push([str[0]*k,str[1]*k,str[2]*k]);}b.add(c.P,c.N,C,c.I,{R:rotZ(a+(rng()-0.5)*0.3),T:[n,e,hAt(n,e)-0.64]});}}}
  // the farms: a herd on the nearest meadow, greenhouses at two
  {let gi=0;for(const f of farmSites().concat([{n:390,e:-90,a:0,herd:true},{n:-540,e:-560,a:0,herd:true}])){b.fresh();let hn=null;   // (and two herds out on the pasture near the field)
    for(let t=0;t<300&&!hn;t++){const a=rng()*6.28,r=42+rng()*(40+t*0.4),n=f.n+r*Math.cos(a),e=f.e+r*Math.sin(a);const fa=fieldAt(n,e);if(fieldOpen(n,e)&&fa.kind==='meadow'&&fa.safe&&n>fa.n0+10&&n<fa.n0+fa.sn-10&&e>fa.e0+10&&e<fa.e0+fa.se-10)hn=[n,e];}
     if(hn)for(let i=0;i<9;i++){const n=hn[0]+(rng()-0.5)*24,e=hn[1]+(rng()-0.5)*24;if(!fieldOpen(n,e)||fieldAt(n,e).kind!=='meadow')continue;const M={R:rotZ(rng()*6.28),T:[n,e,hAt(n,e)]},k=rng(),hide=k<0.4?[0.42,0.26,0.15]:k<0.75?[0.88,0.86,0.80]:[0.14,0.13,0.12];
       box([0,0,-1.0],[0.95,0.30,0.34],hide,M);box([1.05,0,-1.12],[0.26,0.16,0.18],k<0.75&&k>=0.4?[0.14,0.13,0.12]:hide,M);for(const x of [0.65,-0.65])box([x,0,-0.33],[0.10,0.24,0.33],[hide[0]*0.7,hide[1]*0.7,hide[2]*0.7],M);}
     if(!f.herd&&gi++%4===1){const R=rotZ(f.a);for(let i=0;i<3;i++){const q=mrot(R,[-14+i*9,42,0]),n=f.n+q[0],e=f.e+q[1];if(forestD(n,e)>0.45||inWater(n,e)||ngSurface(n,e)==='paved')continue;const M={R,T:[n,e,hAt(n,e)]};box([0,0,-1.1],[3.6,11,1.1],[0.70,0.82,0.84],M);const rf=gRoof(11.2,3.8,-2.2,-3.5);b.add(rf.P,rf.N,[0.78,0.88,0.90],rf.I,{R:mmul(R,rotZ(Math.PI/2)),T:M.T});}}}}
  b.fresh();}
/* 2.9: the bridge, the town (blocks, glass towers, the high-rise pad, the crane), the second power line's
   pylons with marker balls, the cones of the slope site */
function roofPad(b,n,e,z){const pd=gDisc(0,11,32);b.add(pd.P,pd.N,[0.22,0.22,0.24],pd.I,{T:[n,e,z-0.12]});const rg=gDisc(9.5,10.5,32);b.add(rg.P,rg.N,[0.95,0.95,0.92],rg.I,{T:[n,e,z-0.20]});
  const hb=gBox([0,0,-0.20],[2.2,0.35,0.02]);b.add(hb.P,hb.N,[0.95,0.95,0.92],hb.I,{T:[n,e,z]});for(const y of [-1.8,1.8]){const bb=gBox([0,y,-0.20],[0.35,2.0,0.02]);b.add(bb.P,bb.N,[0.95,0.95,0.92],bb.I,{T:[n,e,z]});}
  for(let i=0;i<8;i++){const a=i/8*2*Math.PI;const l=gBox([12*Math.cos(a),12*Math.sin(a),-0.6],[0.1,0.1,0.6]);b.add(l.P,l.N,[1.0,0.85,0.2],l.I,{T:[n,e,z]});}}
function buildWorld29(b,hAt){
  b.fresh();
  // the bridge where the road crosses the inflow (n 280, e 380): deck, railings, piers
  {const dk=gBox([280,380,-0.25],[5.6,75,0.3]);b.add(dk.P,dk.N,[0.40,0.40,0.41],dk.I);for(const dn of [-5.5,5.5]){const r=gBox([280+dn,380,-1.0],[0.08,75,0.45]);b.add(r.P,r.N,[0.75,0.75,0.73],r.I);}
   for(const de of [-26,-8,8,26]){const z=hAt(280,380+de);const pr=gBox([280,380+de,(z-0.6)/2],[4.2,0.7,Math.abs(z-0.6)/2+0.3]);b.add(pr.P,pr.N,[0.62,0.61,0.58],pr.I);}}
  b.fresh();
  // the town
  {const z=-TERRAIN.town.h,walls=[[0.82,0.78,0.70],[0.78,0.74,0.66],[0.86,0.83,0.76],[0.74,0.70,0.64],[0.80,0.62,0.52],[0.62,0.36,0.28],[0.66,0.70,0.74],[0.88,0.80,0.60]];   // (2.33.0) eight: brick, blue-grey and ochre too
   for(const bd of TOWN_B){const T=[bd.n,bd.e,z],c=bd.c===undefined?0.5:bd.c;
     if(bd.kind==='mast'){const Y=[0.95,0.74,0.10];const m=gBox([0,0,-bd.h/2],[0.9,0.9,bd.h/2]);b.add(m.P,m.N,Y,m.I,{T});
       const jb=gBox([0,19,-bd.h-0.6],[0.6,19,0.6]);b.add(jb.P,jb.N,Y,jb.I,{T});const cj=gBox([0,-6,-bd.h-0.6],[0.6,6,0.6]);b.add(cj.P,cj.N,Y,cj.I,{T});
       const cw=gBox([0,-10,-bd.h-0.2],[1.4,2,1.6]);b.add(cw.P,cw.N,[0.55,0.55,0.55],cw.I,{T});const cab=gBox([1.3,0.8,-bd.h+1.2],[0.9,0.9,1.0]);b.add(cab.P,cab.N,[0.85,0.85,0.82],cab.I,{T});
       const tp=gCone(0,1.2,5,0.1,4);b.add(tp.P,tp.N,Y,tp.I,{R:UPX,T:[bd.n,bd.e,z-bd.h-1.2]});
       tube(b,[bd.n,bd.e+30,z-bd.h],[bd.n,bd.e+30,z-24],0.04,0.04,[0.15,0.15,0.15],3);const hk=gBox([0,30,-23.6],[0.4,0.4,0.4]);b.add(hk.P,hk.N,[0.85,0.2,0.1],hk.I,{T});continue;}
     const tower=bd.kind==='tower',wall=tower?[0.60+0.12*c,0.63+0.1*c,0.66+0.08*c]:walls[Math.min(7,Math.floor(c*8))];
     b.mat=tower?3:9;const bx=gBox([0,0,-bd.h/2],[bd.w,bd.l,bd.h/2]);b.add(bx.P,bx.N,wall,bx.I,{T});b.mat=1;if(!tower)for(const q of blockParts(bd,c)){const g=gBox(q[0],q[1]);b.add(g.P,g.N,q[2],g.I,{T});}   // (2.33.0) the windows in the shader (FS_BLD), no longer a box per floor
     const rc=[wall[0]*0.78,wall[1]*0.78,wall[2]*0.78];   // the roof, flat at h as the physics sees it, and a low parapet round its edge (none round a pad)
     const rf=gBox([0,0,-bd.h-0.02],[bd.w,bd.l,0.03]);b.add(rf.P,rf.N,[0.46,0.46,0.47],rf.I,{T});
     if(!bd.pad)for(const [cn,ce,sn,se] of [[bd.w,0,0.15,bd.l],[-bd.w,0,0.15,bd.l],[0,bd.l,bd.w,0.15],[0,-bd.l,bd.w,0.15]]){const pw=gBox([cn,ce,-bd.h-0.45],[sn,se,0.45]);b.add(pw.P,pw.N,rc,pw.I,{T});}
     if(bd.pad)roofPad(b,bd.n,bd.e,z-bd.h);
     else if(bd.w>6&&bd.l>6){const mc=gBox([bd.w*0.3*(c-0.5),bd.l*0.2,-bd.h-1.1],[Math.min(3,bd.w*0.3),Math.min(2.5,bd.l*0.25),1.1]);b.add(mc.P,mc.N,[0.55,0.56,0.57],mc.I,{T});}}
   /* (2.33.0) the town's trees, in its mesh (no draw call of their own; the triangles the floors' bands were): eight in every park
      (a block without a building), a row along both sides of two streets */
   {const T=TERRAIN.town,tr=makeRng(89),tree=(n,e,sc)=>{const k=0.85+0.3*tr(),hu=tr(),col=[0.20*k*(1+0.3*hu),0.39*k,0.13*k*(1-0.25*hu)],t=gCone(0,0.2*sc,2.6*sc,0.13*sc,3,false);b.add(t.P,t.N,[0.30,0.22,0.14],t.I,{R:UPX,T:[n,e,z]});
       const cr=gCrown([2.7*sc,2.6*sc,2.5*sc*(0.9+0.4*tr())],6,3,0.14,tr,col);b.add(cr.P,cr.N,cr.C,cr.I,{T:[n,e,z-4.6*sc]});};
    for(let n=T.n0+5;n<T.n1-40;n+=64)for(let e=T.e0+5;e<T.e1-40;e+=64){const bn=n+27,be=e+27;if(TOWN_B.some(q=>Math.abs(q.n-bn)<30&&Math.abs(q.e-be)<30))continue;for(let i=0;i<8;i++)tree(bn+(tr()-0.5)*42,be+(tr()-0.5)*42,0.9+0.7*tr());}
    for(let m=10;m<T.n1-T.n0;m+=21){if(m%64<10||m%64>54)continue;for(const d of [-6.6,6.6]){tree(T.n0+64*2+d,T.e0+m,0.62+0.12*tr());tree(T.n0+m,T.e0+64*8+d,0.62+0.12*tr());}}}}
  b.fresh();
  // the line across the river valley: lattice pylons (square frustums), cross-arms, orange marker balls mid-span on the middle wire
  {const V=[[1180,-260],[1160,-20],[1140,220],[1120,460],[1100,700]];
   for(const [n,e] of V){const z=hAt(n,e),c=gCone(0,1.7,24,0.45,4,false);b.add(c.P,c.N,[0.62,0.63,0.64],c.I,{R:mmul(rotZ(Math.PI/4),UPX),T:[n,e,z]});const ca=gBox([0,0,-23.7],[2.9,0.25,0.25]);b.add(ca.P,ca.N,[0.62,0.63,0.64],ca.I,{T:[n,e,z]});}
   for(let i=0;i<V.length-1;i++){const m=[(V[i][0]+V[i+1][0])/2,(V[i][1]+V[i+1][1])/2],z=-((drawnH(V[i][0],V[i][1])+drawnH(V[i+1][0],V[i+1][1]))/2+24-4.5);
     for(const off of [-40,0,40]){const k=off/((Math.hypot(V[i+1][0]-V[i][0],V[i+1][1]-V[i][1]))/2),zz=z-4.5*(Math.abs(k));const ball=gEll([0.45,0.45,0.45],8,6);b.add(ball.P,ball.N,i%2?[0.95,0.95,0.95]:[0.95,0.42,0.08],ball.I,{T:[m[0]+(V[i+1][0]-V[i][0])*off/((Math.hypot(V[i+1][0]-V[i][0],V[i+1][1]-V[i][1]))),m[1]+(V[i+1][1]-V[i][1])*off/((Math.hypot(V[i+1][0]-V[i][0],V[i+1][1]-V[i][1]))),zz+0.45]});}}}
  b.fresh();
  // the factory by the town: a hall and its stack (it smokes: 86_life.js)
  {const n=-2100,e=-1150,z=hAt(n,e);tube(b,[n,e,z],[n,e,z-40],1.7,1.1,[0.55,0.30,0.22],10);for(const hz of [-12,-24,-36]){const r=gBox([0,0,hz],[1.6-0.012*Math.abs(hz),1.6-0.012*Math.abs(hz),0.25]);b.add(r.P,r.N,[0.85,0.85,0.85],r.I,{T:[n,e,z]});}
   const hall=gBox([-30,0,-6],[22,14,6]);b.add(hall.P,hall.N,[0.66,0.64,0.60],hall.I,{T:[n,e,z]});const sr=gRoof(22.4,14.4,-12,-15);b.add(sr.P,sr.N,[0.42,0.44,0.46],sr.I,{T:[n-30,e,z]});}
  b.fresh();
  // the slope site on the hill: four orange cones round a 14 m square
  for(const [dn,de] of [[7,7],[7,-7],[-7,7],[-7,-7]]){const n=1550+dn,e=-988+de,c=gCone(0,0.35,1.0,0.0,8);b.add(c.P,c.N,[0.95,0.45,0.1],c.I,{R:UPX,T:[n,e,hAt(n,e)]});}
}
function buildRivers(gl){const b=new MB();
  for(const rv of RIVERS){const P=rv.P,L=rv.L,w=rv.w;let i0=0,i1=P.length-1;
    if(rv.lake==='end'){while(i1>0&&inLake(P[i1][0],P[i1][1]))i1--;}else{while(i0<P.length-1&&inLake(P[i0][0],P[i0][1]))i0++;}   // the lake has its own water
    const pos=[],nrm=[],col=[],idx=[];
    for(let i=i0;i<=i1;i++){const a=P[Math.max(0,i-1)],c=P[Math.min(P.length-1,i+1)],dx=c[0]-a[0],dy=c[1]-a[1],l=Math.hypot(dx,dy)||1,un=-dy/l,ue=dx/l,z=-(L[i]+0.06);
      for(const sd of [-1,-0.5,0,0.5,1]){pos.push(P[i][0]+un*w*sd,P[i][1]+ue*w*sd,z);nrm.push(0,0,-1);col.push([rv.S[i]/10,sd,0]);}   // (2.10) five across: the 0.4 % lift toward the eye is per vertex, a wide ribbon's middle would otherwise sink into the plain seen from above
      if(i<i1){const k=(i-i0)*5;for(let j=0;j<4;j++)idx.push(k+j,k+5+j,k+j+1,k+j+1,k+5+j,k+6+j);}}
    b.add(pos,nrm,col,idx);}
  return b.upload(gl);}
/* the crowns' shape: */
function gCrown(r,sa,sb,amp,rng,col){   // ellipsoid with its poles up and down, the radius rippled by a few random-phase harmonics, flatter underneath
  const ph=[0,0,0,0,0].map(()=>rng()*6.283),G=[];
  for(let j=0;j<=sb;j++){const t=j/sb*Math.PI,st=Math.sin(t),ct=Math.cos(t),row=[];
    for(let i=0;i<=sa;i++){const a=(i%sa)/sa*2*Math.PI;const k=1+amp*st*(0.55*Math.sin(3*a+ph[0])*Math.sin(2*t+ph[1])+0.35*Math.sin(5*a+ph[2])*Math.sin(3*t+ph[3])+0.3*Math.sin(2*a+ph[4]));
      row.push([st*Math.cos(a)*r[0]*k,st*Math.sin(a)*r[1]*k,-ct*r[2]*k*(ct<0?0.7:1)]);}G.push(row);}
  const P=[],N=[],C=[],I=[];
  for(let j=0;j<=sb;j++)for(let i=0;i<=sa;i++){const p=G[j][i];let n;
    if(j===0)n=[0,0,-1];else if(j===sb)n=[0,0,1];
    else{n=vnorm(vcross(vsub(G[j+1][i],G[j-1][i]),vsub(G[j][(i+1)%sa],G[j][(i+sa-1)%sa])));if(vdot(n,p)<0)n=vscl(n,-1);}
    P.push(p[0],p[1],p[2]);N.push(n[0],n[1],n[2]);
    const sh=(0.60+0.24*(0.5-0.5*n[2])+0.18*clamp(-p[2]/r[2],-1,1))*(amp>0?0.93+0.14*rng():1);C.push([col[0]*sh,col[1]*sh,col[2]*sh]);}   // (2.33.0) lighter above, darker under the crown, and from clump to clump
  for(let j=0;j<sb;j++)for(let i=0;i<sa;i++){const b=j*(sa+1)+i;I.push(b,b+1,b+sa+1,b+1,b+sa+2,b+sa+1);}
  return {P,N,C,I};}
/* Rocks and reeds (2.9), meshed with the trees in their tiles: boulders in groups of one to four on the
   steep flanks and the high ground, a few on the hill pastures, none in the forest; stones along the
   rivers' banks and in their shallows; reeds in patches round the lake's shore, where the water is
   shallow, and along the rivers' lowland reaches. Their own random streams: the trees stand where they did. */
function natureList(T){
  const rr=makeRng(47);
  for(let n=-2700;n<=2700;n+=22)for(let e=-2700;e<=2700;e+=22){const jn=n+(rr()-0.5)*18,je=e+(rr()-0.5)*18,u=rr(),k=1+Math.floor(rr()*4),seed=rr();
    if(u>0.7||Math.hypot(jn,je)<450||forestD(jn,je)>0.55)continue;const g=groundH(jn,je);if(g<18)continue;
    const gn=(groundH(jn+2,je)-g)/2,ge=(groundH(jn,je+2)-g)/2,sl=Math.hypot(gn,ge);
    if(u>0.7*(0.9*sm(0.26,0.5,sl)+0.45*sm(280,520,g)+0.06*sm(40,90,g))||treeBlocked(jn,je))continue;
    const cr=makeRng(Math.floor(seed*1e6));for(let i=0;i<k;i++){const a=cr()*6.28,dd=i?2+cr()*4:0,sz=cr();
      T.push({n:jn+dd*Math.cos(a),e:je+dd*Math.sin(a),s:i?0.35+0.9*sz*sz:0.6+1.7*sz*sz,kind:'rock',sl,dark:0.8+0.4*cr()});}}
  const rq=makeRng(53);
  for(const rv of RIVERS)for(let i=0;i<rv.P.length-1;i++){const a=rv.P[i],b=rv.P[i+1];if(Math.abs(a[0])>2700||Math.abs(a[1])>2700)continue;
    const len=Math.hypot(b[0]-a[0],b[1]-a[1]),un=-(b[1]-a[1])/len,ue=(b[0]-a[0])/len,low=rv.L[i]<12&&vnoise(a[0]/60+3.3,a[1]/60+1.7)>0.5;
    for(let k=0;k<4;k++){const f=rq(),sd=rq()<0.5?-1:1,off=rv.w*(0.7+0.7*rq()),sz=rq(),dk=rq();if(rq()>0.6)continue;   // stones
      const n=a[0]+(b[0]-a[0])*f+un*off*sd,e=a[1]+(b[1]-a[1])*f+ue*off*sd;if(inLake(n,e)||Math.hypot(n-280,e-380)<20)continue;
      T.push({n,e,s:0.3+0.8*sz*sz,kind:'rock',river:true,sl:0,dark:0.8+0.4*dk});}
    if(low)for(let k=0;k<6;k++){const f=rq(),sd=rq()<0.5?-1:1,off=rv.w+(rq()-0.3)*3,s=rq();   // reeds on the lowland banks
      const n=a[0]+(b[0]-a[0])*f+un*off*sd,e=a[1]+(b[1]-a[1])*f+ue*off*sd;if(inLake(n,e)||Math.hypot(n-280,e-380)<20)continue;T.push({n,e,s:0.7+0.4*s,kind:'reed'});}}
  const L=TERRAIN.lake;
  for(let n=L.n-320;n<=L.n+320;n+=3)for(let e=L.e-320;e<=L.e+320;e+=3){const jn=n+(rq()-0.5)*2.6,je=e+(rq()-0.5)*2.6,u=rq(),s=rq();
    const dl=Math.hypot(jn-L.n,je-L.e),th=Math.atan2(je-L.e,jn-L.n),rl=L.r*(0.8+0.4*vnoise(2.2+Math.cos(th)*1.4,3.7+Math.sin(th)*1.4));if(dl<rl||dl>rl+45)continue;   // the shore (10_atmo.js groundH)
    const g=groundH(jn,je);if(g<L.h+0.05||g>L.h+0.75||u>0.85*sm(0.35,0.6,vnoise(jn/35+2.1,je/35+6.3))||Math.hypot(jn+315,je-525)<14)continue;   // shallow water and the wet bank, in patches; not at the jetty
    T.push({n:jn,e:je,s:0.8+0.5*s,kind:'reed'});}}
function gRock(r,sa,sb,amp,rng,col){   // a lumpy ellipsoid, flat-shaded (each face its own normal and shade), flatter underneath
  const G=[];for(let j=0;j<=sb;j++){const t=j/sb*Math.PI,st=Math.sin(t),ct=Math.cos(t),row=[],k0=1+amp*(2*rng()-1),ao=rng()*0.6;
    for(let i=0;i<sa;i++){const a=(i+ao)/sa*2*Math.PI,k=j===0||j===sb?k0:1+amp*(2*rng()-1);row.push([st*Math.cos(a)*r[0]*k,st*Math.sin(a)*r[1]*k,-ct*r[2]*k*(ct<0?0.6:1)]);}G.push(row);}
  const P=[],N=[],C=[],I=[];
  const tri=(A,B,D)=>{let n=vcross(vsub(B,A),vsub(D,A));const l=vlen(n);if(l<1e-6)return;n=vscl(n,1/l);const m=vscl(vadd(vadd(A,B),D),1/3);if(vdot(n,m)<0){n=vscl(n,-1);[B,D]=[D,B];}
    const sh=(0.70+0.25*(-n[2])+0.10*(rng()-0.5))*(1+0.12*(rng()-0.5)),q=P.length/3;for(const v of [A,B,D]){P.push(v[0],v[1],v[2]);N.push(n[0],n[1],n[2]);C.push([col[0]*sh,col[1]*sh*(1+0.04*(rng()-0.5)),col[2]*sh]);}I.push(q,q+1,q+2);};
  for(let j=0;j<sb;j++)for(let i=0;i<sa;i++){const a=G[j][i],b=G[j][(i+1)%sa],c=G[j+1][i],d=G[j+1][(i+1)%sa];if(j>0)tri(a,b,c);if(j<sb-1)tri(b,d,c);}
  return {P,N,C,I};}
function gReeds(s,rng,lite){   // a clump of reed blades, both faces, green at the foot to straw at the tip; a few with a seed head
  const P=[],N=[],C=[],I=[],nb=lite?9:14;
  for(let i=0;i<nb;i++){const a=rng()*6.28,rb=0.55*s*Math.sqrt(rng()),x=rb*Math.cos(a),y=rb*Math.sin(a),hb=(1.0+1.0*rng())*s,la=Math.atan2(y,x)+(rng()-0.5)*1.6,lean=(0.06+0.22*rng())*hb,w=0.075*s,fa=rng()*6.28;
    const tip=[x+lean*Math.cos(la),y+lean*Math.sin(la),-hb],l=[x-w*Math.sin(fa),y+w*Math.cos(fa),0],r=[x+w*Math.sin(fa),y-w*Math.cos(fa),0],nv=vnorm([0.35*Math.cos(fa),0.35*Math.sin(fa),-1]);
    const g=rng(),foot=[0.17+0.04*g,0.30+0.05*g,0.11],top=[0.42+0.16*g,0.50+0.06*g,0.24+0.04*g],q=P.length/3;
    for(const [v,c] of [[l,foot],[r,foot],[tip,top]]){P.push(v[0],v[1],v[2]);N.push(nv[0],nv[1],nv[2]);C.push(c);}I.push(q,q+1,q+2,q,q+2,q+1);
    if(i%6===0){const hd=gBox([tip[0],tip[1],tip[2]+0.12*s],[0.035*s,0.035*s,0.13*s]);for(let k=0;k<hd.P.length;k+=3){P.push(hd.P[k],hd.P[k+1],hd.P[k+2]);N.push(hd.N[k],hd.N[k+1],hd.N[k+2]);C.push([0.36,0.24,0.15]);}const b0=q+3;for(const k of hd.I)I.push(k+b0);}}
  return {P,N,C,I};}
/* The vegetation (2.9.2): every tree, bush, rock and clump of reeds is an instance of one of a few shapes, drawn
   with ANGLE_instanced_arrays, so a real forest costs a few megabytes and draws in a few calls. The forests from
   the density function (10_atmo.js forestD): a jittered grid 9 m apart within 1.5 km of the field, 12 m further
   out to 2.7 km, the trees as tall as the crowns the physics sees (canopyH: 11 to 17 m, lower towards the tree
   line at 480 m), conifers or broadleaves by the stand and the height; at the edge (density 0.53 to 0.57) bushes
   and smaller trees; none where no tree may stand (treeBlocked), in the lake or on the steepest rock. Then the
   single trees, the confined area's ring, the clearing's two rows, the boulders, the river's stones and the
   reeds (natureList). 2.9 and 2.9.1 drew the forests' inside as a canopy mesh with trees round it: from the
   cockpit a strange green mass. */
/* Houses' surroundings (2.11): a garden behind a house, fenced (rails on corner posts), a shed in it; a car parked
   beside every third house (86_life.js draws them). The hamlet: eleven houses along the north-south road from
   640 to 790 N (east of it, and west beyond the power line), a chapel at its north end, a barn at the south. */
const HAMLET={n0:635,n1:810,e:-300};
function nearHamlet(n,e,r){return n>HAMLET.n0-r&&n<HAMLET.n1+r&&Math.abs(e-HAMLET.e)<75+r;}
/* (2.51.0) HOUSES, BUILT AS HOUSES. They were a box with a
   wedge on it: 11 to 16 m long, 9 to 13 m wide and one storey of 3 to 4.3 m high, so wider than tall; the
   roof flush with the walls, its ends closed in the roof's colour; windows a pattern the shader painted in a
   row round the ground floor; no door, no base, one flat colour a surface. gBuilding makes one of its parts:
   - a stone base, 0.4 m above the floor line and 2.5 m down: on a slope it shows on the low side, as a
     house's does, and nothing hangs in the air (the floor line is the highest ground under the footprint);
   - walls of one or two storeys (2.75 m each), 9 to 13 m by 7.5 to 9 m: plaster, or boards for barns;
   - gables in the wall's material or boarded, under a roof that is a slab of its own: 38 to 46 degrees,
     0.5 m over the eaves and 0.35 m over the gables, dark underneath, a ridge; tiles in courses (FS_BLD);
   - windows where a house has them: in bays along the sides, on every storey, one in the gable; each a white
     frame, dark glass that catches the sun and is lit at night, a sill, on many houses shutters; a front
     door with its frame, two steps and a canopy; a chimney through the roof.
   Barns: boards on a stone base, a wide door, a low roof far over the walls. Some 250 to 400 triangles a house
   (flat pieces for frames and shutters: their few centimetres are not seen from the air). */
const HOUSE_WALLS=[[0.93,0.91,0.86],[0.90,0.86,0.76],[0.86,0.80,0.66],[0.92,0.88,0.80],[0.82,0.82,0.80],[0.90,0.84,0.72],[0.88,0.78,0.68]],HOUSE_ROOFS=[[0.60,0.27,0.20],[0.52,0.24,0.19],[0.45,0.22,0.19],[0.56,0.31,0.22],[0.34,0.30,0.29]],HOUSE_SHUT=[[0.20,0.36,0.24],[0.42,0.26,0.16],[0.30,0.36,0.46],[0.50,0.16,0.14]];
function houseSpec(r){const st=r()<0.65?2:1,l=4.6+r()*1.8,w=3.7+r()*0.9;   // r: the house's own random stream
  return {l,w,storeys:st,hh:st*2.75+0.25,tp:0.80+r()*0.24,ov:0.5,vg:0.35,wall:HOUSE_WALLS[Math.floor(r()*HOUSE_WALLS.length)],roof:HOUSE_ROOFS[Math.floor(r()*HOUSE_ROOFS.length)],
    shut:r()<0.55?HOUSE_SHUT[Math.floor(r()*HOUSE_SHUT.length)]:null,gable:r()<0.25?[0.44,0.33,0.23]:null,door:[[0.36,0.24,0.15],[0.20,0.33,0.24],[0.42,0.14,0.12]][Math.floor(r()*3)],chim:true,front:1};}
function barnSpec(l,w,hh){return {l,w,storeys:0,hh,tp:0.60,ov:0.8,vg:0.6,wall:[0.47,0.37,0.27],mat:6,roof:[0.36,0.31,0.29],gable:[0.44,0.34,0.24],barn:true,front:1};}
function gBuilding(b,T,R,o){const G=new Map(),bk=(mat,col)=>{const k=mat+'|'+col.join();let g=G.get(k);if(!g){g={P:[],N:[],I:[],col,mat};G.set(k,g);}return g;};
  const poly=(g,pts,n)=>{const k=g.P.length/3,cr=vcross(vsub(pts[1],pts[0]),vsub(pts[2],pts[0])),q=vdot(cr,n)>0?pts:[pts[0]].concat(pts.slice(1).reverse());   // wound so that its face is the side n points to
    for(const p of q){g.P.push(p[0],p[1],p[2]);g.N.push(n[0],n[1],n[2]);}for(let i=1;i<q.length-1;i++)g.I.push(k,k+i,k+i+1);};
  const box=(g,c,s)=>{const x=gBox(c,s),k=g.P.length/3;for(const v of x.P)g.P.push(v);for(const v of x.N)g.N.push(v);for(const i of x.I)g.I.push(i+k);};
  const {l,w,hh,tp,ov,vg}=o,z0=-0.4,zE=z0-hh,zR=zE-w*tp,wm=o.mat||7,stone=[0.52,0.51,0.49],frame=[0.93,0.93,0.91],glass=[0.08,0.10,0.13],under=[0.30,0.24,0.19],F=o.front||1;
  box(bk(7,stone),[0,0,(2.5+z0)/2],[l+0.05,w+0.05,(2.5-z0)/2]);box(bk(wm,o.wall),[0,0,(z0+zE)/2],[l,w,hh/2]);
  for(const s of [-1,1])poly(bk(o.gable?6:wm,o.gable||o.wall),[[s*l,-w,zE],[s*l,w,zE],[s*l,0,zR]],[s,0,0]);
  const cp=1/Math.hypot(1,tp),sp=tp*cp,L=l+vg,t=0.16;
  for(const s of [-1,1]){const n=[0,s*sp,-cp],e0=[-L,s*(w+ov),zE+ov*tp],e1=[L,s*(w+ov),zE+ov*tp],r1=[L,0,zR],r0=[-L,0,zR],dn=v=>[v[0]-n[0]*t,v[1]-n[1]*t,v[2]-n[2]*t];
    poly(bk(o.roofMat||5,o.roof),[e0,e1,r1,r0],n);poly(bk(1,under),[dn(e0),dn(e1),dn(r1),dn(r0)],[0,-s*sp,cp]);poly(bk(1,under),[e0,e1,dn(e1),dn(e0)],[0,s*cp,sp]);
    for(const sx of [-1,1]){const a=sx<0?e0:e1,r=sx<0?r0:r1;poly(bk(1,under),[a,r,dn(r),dn(a)],[sx,0,0]);}}
  box(bk(1,o.roof.map(v=>v*0.8)),[0,0,zR-0.04],[L,0.14,0.07]);
  // a flat piece on a wall: side 'y' (the long walls, at y = s w) or 'x' (the gables, at x = s l), c along the wall, zc its middle
  const wq=(g,side,s,c,zc,a,h2,off)=>side==='y'?poly(g,[[c-a,s*(w+off),zc+h2],[c+a,s*(w+off),zc+h2],[c+a,s*(w+off),zc-h2],[c-a,s*(w+off),zc-h2]],[0,s,0]):poly(g,[[s*(l+off),c-a,zc+h2],[s*(l+off),c+a,zc+h2],[s*(l+off),c+a,zc-h2],[s*(l+off),c-a,zc-h2]],[s,0,0]);
  const win=(side,s,c,zc,ww,wh)=>{wq(bk(1,frame),side,s,c,zc,ww/2+0.09,wh/2+0.09,0.02);wq(bk(8,glass),side,s,c,zc,ww/2,wh/2,0.035);wq(bk(1,[0.74,0.73,0.70]),side,s,c,zc+wh/2+0.12,ww/2+0.14,0.04,0.06);
    if(o.shut&&ww>0.8)for(const d of [-1,1])wq(bk(1,o.shut),side,s,c+d*(ww/2+0.33),zc,0.23,wh/2+0.05,0.03);};
  let nw=0;
  if(o.barn){wq(bk(1,[0.24,0.18,0.13]),'y',F,0,z0-Math.min(1.6,hh*0.42),1.7,Math.min(1.6,hh*0.42),0.03);for(const s of [-1,1])for(const c of [-0.6*l,0.6*l]){if(s===F&&Math.abs(c)<2.4)continue;win('y',s,c,zE+0.75,0.7,0.5);nw++;}}
  else if(!o.plain){const nb=Math.max(2,Math.round(2*l/2.6)),door=Math.floor(nb/2),xd=-l+(door+0.5)*2*l/nb;
    for(let k=0;k<o.storeys;k++){const zc=z0-(k*2.75+1.55);
      for(const s of [-1,1])for(let i=0;i<nb;i++){if(k===0&&s===F&&i===door)continue;win('y',s,-l+(i+0.5)*2*l/nb,zc,1.0,1.3);nw++;}
      for(const s of [-1,1])for(const c of w>=3.9?[-0.45*w,0.45*w]:[0]){win('x',s,c,zc,0.95,1.3);nw++;}}
    if(w*tp>2.5)for(const s of [-1,1]){win('x',s,0,zE-0.95,0.7,0.85);nw++;}
    wq(bk(1,frame),'y',F,xd,z0-1.08,0.62,1.14,0.02);wq(bk(1,o.door),'y',F,xd,z0-1.05,0.50,1.05,0.035);
    box(bk(7,stone),[xd,F*(w+0.32),-0.2],[0.75,0.32,0.2]);box(bk(7,stone),[xd,F*(w+0.82),-0.1],[0.75,0.2,0.1]);box(bk(1,o.roof.map(v=>v*0.85)),[xd,F*(w+0.40),z0-2.32],[0.85,0.42,0.04]);}
  if(o.gate)wq(bk(1,o.gate.col),o.gate.side,o.gate.s,o.gate.c||0,z0-o.gate.h/2,o.gate.half,o.gate.h/2,0.04);if(o.wins)for(const v of o.wins){win(v[0],v[1],v[2],v[3],v[4],v[5]);nw++;}   // (2.52.0) a gate, and windows given one by one: hangars, churches
  let top=null;if(o.chim){const cx=l*0.4,cy=-F*w*0.3,zr=zR+0.3*w*tp+0.2,zt=zR-0.85;box(bk(7,[0.56,0.33,0.26]),[cx,cy,(zr+zt)/2],[0.24,0.24,(zr-zt)/2]);box(bk(1,[0.25,0.24,0.24]),[cx,cy,zt-0.04],[0.30,0.30,0.04]);const q=R?mrot(R,[cx,cy,0]):[cx,cy,0];top=[T[0]+q[0],T[1]+q[1],T[2]+zt-0.1];}
  let tris=0;for(const g of G.values()){b.mat=g.mat;b.add(g.P,g.N,g.col,g.I,{R,T});tris+=g.I.length/3;}b.mat=1;return {chimney:top,windows:nw,tris,ridge:-zR,eave:-zE};}
/* (2.52.0) The airfield's hangars and the two churches with the same builder: they were boxes with a wedge. */
function hangarSpec(){const wins=[];for(const s of [-1,1])for(const c of [-14,-7,0,7,14])wins.push(['y',s,c,-7.7,3.0,0.9]);   // a band of windows under the eaves
  return {l:20,w:16,storeys:0,hh:8.5,tp:0.28,ov:0.4,vg:0.3,wall:[0.76,0.77,0.78],mat:7,roof:[0.47,0.50,0.53],roofMat:1,plain:true,gate:{side:'x',s:1,half:12,h:7.5,col:[0.33,0.35,0.40]},wins};}
function gChurch(b,n,e,z,l,w,hh,tx,tw,th,sh){const wall=[0.90,0.89,0.84],wins=[];for(const s of [-1,1])for(let i=0;i<3;i++)wins.push(['y',s,(i-1)*l*0.62,-(0.4+hh*0.52),0.8,hh*0.5]);   // tall windows along the nave
  gBuilding(b,[n,e,z],null,{l,w,storeys:0,hh,tp:1.05,ov:0.35,vg:0.25,wall,roof:[0.36,0.33,0.32],plain:true,wins,gate:{side:'x',s:tx>0?-1:1,half:0.85,h:2.5,col:[0.34,0.23,0.15]}});
  b.mat=7;const t=gBox([tx,0,-th/2+1],[tw,tw,th/2+1]);b.add(t.P,t.N,wall,t.I,{T:[n,e,z]});b.mat=1;
  for(const [dx,dy] of [[1,0],[-1,0],[0,1],[0,-1]]){const q=gBox([tx+dx*(tw+0.03),dy*(tw+0.03),-th+2.2],[dx?0.03:0.5,dy?0.03:0.5,1.0]);b.add(q.P,q.N,[0.13,0.13,0.15],q.I,{T:[n,e,z]});}   // the belfry's openings
  const sp=gCone(0,tw*1.5,sh,0.0,4);b.add(sp.P,sp.N,[0.33,0.34,0.37],sp.I,{R:mmul(rotZ(Math.PI/4),UPX),T:[n+tx,e,z-th]});}
/* (2.56.0) FLAT-ROOFED BLOCKS. The town's blocks and the hospital were boxes with one row of dark rectangles a floor painted round them, the same
   from the ground to the roof. Their size is the physics' (roofs can be landed on), so they stay boxes; what changes is the wall and what
   stands on it: floors of 3 m over a ground floor of 3.8 m with shop windows between piers, a window a bay with frame, sill and a blind
   part-way down (the shader, materials 9 and 10), balconies in stacks on the long sides of the housing blocks and an entrance with a canopy
   (built, placed on the shader's bays). blockParts gives those pieces in the block's own frame: [centre, half-sizes, colour]. */
function blockParts(bd,c){const P=[],fl=Math.floor((bd.h-FAC.g0-0.3)/FAC.fh),long=bd.w>=bd.l,half=long?bd.w:bd.l,o0=long?bd.n:bd.e,face=long?bd.l:bd.w,at=(a,s,off,z)=>long?[a-o0,s*(face+off),z]:[s*(face+off),a-o0,z],hs=(a,d,z)=>long?[a,d,z]:[d,a,z];
  const k0=Math.ceil((o0-half+0.4)/FAC.bw),k1=Math.floor((o0+half-0.4)/FAC.bw)-1,rail=[0.80,0.80,0.78].map(v=>v*(0.8+0.3*c)),slab=[0.70,0.70,0.69];   // the bays that lie whole on the long walls: the shader's, lines every FAC.bw metres of the world
  if(fl>=2&&c<0.55&&!bd.pad)for(const s of [-1,1])for(let k=k0;k<=k1;k++){if(((k*7+(s>0?3:1))%5+5)%5>1)continue;const a=(k+0.5)*FAC.bw;   // two bays in five carry a stack of balconies
      for(let f=0;f<fl;f++){const z=-(FAC.g0+f*FAC.fh);P.push([at(a,s,0.60,z-0.06),hs(1.30,0.60,0.06),slab],[at(a,s,1.17,z-0.56),hs(1.30,0.03,0.50),rail]);}}
  const km=Math.round(((k0+k1)/2)),a=(km+0.5)*FAC.bw;P.push([at(a,1,0.04,-1.25),hs(0.95,0.04,1.25),[0.16,0.17,0.19]],[at(a,1,0.95,-2.80),hs(1.70,0.95,0.08),[0.42,0.43,0.45]]);   // the entrance: a door and a canopy over it, in the middle bay of one long side
  return P;}
function drawnHigh(n,e,r){return Math.max(drawnH(n,e),drawnH(n+r,e),drawnH(n-r,e),drawnH(n,e+r),drawnH(n,e-r));}   // the highest drawn ground under a footprint: a house's floor line, its base goes down from there
function house(b,n,e,R,l,w,car,shed){const z=-drawnLow(n,e,Math.max(l,w)),T=[n,e,z],fl=10,fw=w+1.5,bk=-l-fl;   // the garden behind the house (its -x side)
  const rail=[0.55,0.45,0.32];for(const [cx,cy,sx,sy] of [[bk,0,0.04,fw],[(bk-l)/2,fw,(fl)/2,0.04],[(bk-l)/2,-fw,(fl)/2,0.04]])for(const zz of [-0.45,-0.9]){const r=gBox([cx,cy,zz],[sx,sy,0.03]);b.add(r.P,r.N,rail,r.I,{R,T});}
  for(const [cx,cy] of [[bk,fw],[bk,-fw],[-l,fw],[-l,-fw],[bk,0],[(bk-l)/2,fw],[(bk-l)/2,-fw]]){const p=gBox([cx,cy,-0.5],[0.06,0.06,0.5]);b.add(p.P,p.N,rail,p.I,{R,T});}
  if(shed){const sb=gBox([bk+2.2,fw-2.2,-1.1],[1.6,1.4,1.1]);b.add(sb.P,sb.N,[0.45,0.38,0.30],sb.I,{R,T});const sr=gRoof(1.8,1.6,-2.2,-3.0);b.add(sr.P,sr.N,[0.35,0.33,0.32],sr.I,{R,T:[n+mrot(R,[bk+2.2,fw-2.2,0])[0],e+mrot(R,[bk+2.2,fw-2.2,0])[1],z]});}
  R3.houses.push([n,e]);if(car){const q=mrot(R,[0,w+2.6,0]),psi=Math.atan2(R[3],R[0]);R3.parked.push([n+q[0],e+q[1],psi,drawnH(n+q[0],e+q[1])]);}}
function buildHamlet(b,hAt){const rng=makeRng(37),H=HAMLET;b.fresh();
  const put=(n,e,facing,i)=>{for(let k=0;k<6;k++)rng();   // (the six draws the old box took, so that what follows them stands where it did)
    const o=houseSpec(makeRng(700+i)),R=rotZ(facing),T=[n,e,-drawnHigh(n,e,Math.max(o.l,o.w))-0.15];gBuilding(b,T,R,o);   // (2.51.0) the ridge along the road, the front door to it (the house's +y side)
    house(b,n,e,R,o.l,o.w,i%3===1,i%2===1);};
  let i=0;for(let n=650;n<=775;n+=25,i++)put(n,-255,Math.PI,i);   // east of the road, facing it (their gardens eastward)
  for(let n=660;n<=780;n+=30,i++)put(n,-352,0,i);                // west, beyond the power line
  {const n=H.n1-8,e=-255;gChurch(b,n,e,hAt(n,e)-0.05,5,3.2,5.5,-3.5,1.2,16,6);}   // the chapel ((2.52.0) built as the church is)
  {const n=H.n0+8,e=-262;gBuilding(b,[n,e,-drawnHigh(n,e,8)-0.1],null,barnSpec(8,4.6,4.2));}   // the barn
  R3.parked.push([H.n1-14,-262,Math.PI/2,groundH(H.n1-14,-262)]);}
/* Farms (2.10): eight farmsteads in the fields, placed by their own random stream where the land is flat, open
   and away from the field, the village, the town and the water: a house with a tiled roof, a barn with a grey
   roof, some a silo, each with four trees round it. Drawn only, not in the physics (as the village). */
let FARMS=null;
function farmSites(){if(FARMS)return FARMS;const F=[],rng=makeRng(23);
  for(let t=0;t<4000&&F.length<8;t++){const n=(rng()*2-1)*1500,e=(rng()*2-1)*1500,a=rng()<0.5?0:Math.PI/2,silo=rng()<0.5;
    if(Math.hypot(n,e)<380||Math.hypot(n-380,e-590)<260||forestD(n,e)>0.22||treeBlocked(n,e,45)||inLake(n,e)||nearHamlet(n,e,120))continue;
    const g=groundH(n,e);if(g>70||Math.hypot(groundH(n+6,e)-groundH(n-6,e),groundH(n,e+6)-groundH(n,e-6))/12>0.05)continue;
    if(F.some(f=>Math.hypot(f.n-n,f.e-e)<320))continue;F.push({n,e,a,silo,g});}
  return FARMS=F;}
function nearFarm(n,e,r){for(const f of farmSites())if(Math.hypot(f.n-n,f.e-e)<r)return true;return false;}
function buildFarms(b,hAt){const rng=makeRng(31);let fk=0;
  for(const f of farmSites()){b.fresh();const R=rotZ(f.a),z=hAt(f.n,f.e),T=[f.n,f.e,z];
    for(let k=0;k<5;k++)rng();const bl=8+2*rng(),bw=4.8,o=houseSpec(makeRng(900+(fk++))),hl=o.l,hw=o.w,zf=-drawnHigh(f.n,f.e,14)-0.15;   // (2.51.0) the house, the barn and the shed built as buildings (gBuilding); the draws the old boxes took are taken
    gBuilding(b,[f.n,f.e,zf],R,o);{const q=mrot(R,[-hl-bl-6,0,0]);gBuilding(b,[f.n+q[0],f.e+q[1],zf],R,barnSpec(bl,bw,4.4));}
    {const q=mrot(R,[0,hw+9,0]);gBuilding(b,[f.n+q[0],f.e+q[1],zf],R,Object.assign(barnSpec(5.5,2.8,2.6),{tp:0.45,ov:0.4,vg:0.3}));}   // a shed
    {const q=mrot(R,[hl+4,-hw-1,0]);R3.parked.push([f.n+q[0],f.e+q[1],f.a+Math.PI/2,drawnH(f.n+q[0],f.e+q[1])]);}   // (2.11) a car in the yard
    if(f.silo){const sp=mrot(R,[-hl-bl-6,-bw-4,0]);tube(b,[f.n+sp[0],f.e+sp[1],z],[f.n+sp[0],f.e+sp[1],z-7.5],1.5,1.5,[0.72,0.74,0.76],10);const cap=gCone(0,1.6,1.2,0.1,10);b.add(cap.P,cap.N,[0.55,0.56,0.58],cap.I,{R:UPX,T:[f.n+sp[0],f.e+sp[1],z-7.5]});}}}
function vegList(){const V=[],L=TERRAIN.lake,rr=makeRng(5),CS=30,G=new Map(),B=new Map();
  const cell=(M,n,e,f)=>{const i=Math.floor((n+3000)/CS),j=Math.floor((e+3000)/CS),k=i*1000+j;let v=M.get(k);if(v===undefined){v=f(i*CS-3000+CS/2,j*CS-3000+CS/2);M.set(k,v);}return v;};
  const GR=new Map(),grad=(n,e)=>cell(GR,n,e,(a,b)=>{const g0=groundH(a,b);return [(groundH(a+8,b)-g0)/8,(groundH(a,b+8)-g0)/8];});   // (2.11) the ground's gradient per 30 m cell, for the shadows' plane
  const add=(n,e,g,s,kind,o)=>{const gr=grad(n,e),pk=Math.floor(clamp((gr[0]+2)/4,0,1)*4095)*4096+Math.floor(clamp((gr[1]+2)/4,0,1)*4095);V.push(Object.assign({n,e,z:-g,s,kind,rot:rr()*6.2832,kxy:0.88+0.24*rr(),bright:0.80+0.40*rr(),ph:rr(),rank:o&&o.single?0:ngHash(n*0.37+1.3,e*0.61+2.9),gr:pk},o||{}));};   // rank: which are dropped first with distance (a hash of the place, so the random stream is as it was)
  for(const [lo,hi,SP,inner] of [[-1500,1500,9,0],[-2700,2700,12,1500]])
    for(let n=lo;n<=hi;n+=SP)for(let e=lo;e<=hi;e+=SP){if(inner&&Math.abs(n)<inner&&Math.abs(e)<inner)continue;
      const jn=n+(rr()-0.5)*SP*0.8,je=e+(rr()-0.5)*SP*0.8,u=rr(),v=rr(),w=rr();
      if(!cell(G,jn,je,(a,b)=>forestD(a,b)>0.40))continue;const d=forestD(jn,je);if(d<0.53||nearFarm(jn,je,32)||nearHamlet(jn,je,20))continue;   // (the density changes by less than 0.1 within a 30 m cell)
      if(cell(B,jn,je,(a,b)=>treeBlocked(a,b,22))&&treeBlocked(jn,je))continue;
      if(Math.abs(jn-L.n)<L.r*1.4&&Math.abs(je-L.e)<L.r*1.4&&inLake(jn,je))continue;
      const g=groundH(jn,je);if(g>480)continue;
      if(g>150&&Math.hypot(groundH(jn+2,je)-g,groundH(jn,je+2)-g)/2>0.7)continue;   // bare rock
      const edge=d<0.57;if(edge&&u>0.8)continue;
      if(edge&&u<0.45){add(jn,je,g,0.8+0.6*w,'bush');continue;}
      const con=clamp(0.35+0.8*(g-150)/300+(vnoise(jn/240+3.7,je/240+9.1)-0.5)*0.9,0,1),pine=v<con;
      const H=(11+6*vnoise(jn/90+4.4,je/90+1.1))*(1-0.3*sm(380,470,g))*(0.88+0.24*w)*(edge?0.8:1)*(inner?1.08:1);
      const st=vnoise(jn/170+7.7,je/170+2.3),birch=!pine&&g<160&&st>0.62&&rr()<0.5;   // (2.10) stands of birches on the low ground
      add(jn,je,g,pine?H/8.7:H/7.0,pine?'pine':'broad',{kz:pine?0.85+0.4*rr():0.8+0.5*rr(),hue:birch?0.6+0.4*rr():!pine&&ngHash(jn*0.91+3.1,je*0.73+7.7)<0.05?1.7+0.9*ngHash(je*0.57,jn*0.43):(st-0.5)*1.6+(rr()-0.5)*0.5,trunk:birch?1:0});}   // (2.33.0) one broadleaf in twenty a yellow-green of its own (by its place, the random stream as it was)
  for(const f of farmSites())for(let i=0;i<4;i++){const a=f.a+i*1.5708+0.6,r=17+6*rr(),n=f.n+r*Math.cos(a),e=f.e+r*Math.sin(a);add(n,e,groundH(n,e),1.2+0.5*rr(),'broad',{single:true,kz:0.9+0.3*rr(),hue:(rr()-0.5)*0.6});}   // (2.10) the trees round the farms
  const sr=makeRng(3);
  for(let i=0;i<220;i++){const n=(sr()*2-1)*1400,e=(sr()*2-1)*1400,s=0.9+sr()*0.8;if(Math.hypot(n,e)<260||inLake(n,e)||treeBlocked(n,e)||forestD(n,e)>0.5||nearFarm(n,e,30)||nearHamlet(n,e,25))continue;add(n,e,groundH(n,e),s,'broad',{single:true,kz:0.85+0.4*sr(),hue:(sr()-0.5)*0.8});}   // single trees in the fields
  for(let i=0;i<8;i++)R3.parked.push([-258-21+i*3+(i>3?3:0),-378+(i%2?3.8:-3.8),Math.PI/2,groundH(-258,-378)]);   // (2.11) the hospital's car park
  for(const [n,e,s] of [[380,588,1.2],[380,612,1.1],[420,586,1.0],[662,-232,1.1],[712,-232,1.3],[762,-232,1.0],[690,-378,1.2],[750,-378,1.1],[804,-238,0.9]])add(n,e,groundH(n,e),s,'broad',{single:true,kz:0.9+0.3*sr(),hue:(sr()-0.5)*0.6});   // (2.11) the churchyard's and the hamlet's trees
  for(let i=0;i<14;i++){const a=i/14*2*Math.PI,n=260+28*Math.cos(a),e=-220+28*Math.sin(a);add(n,e,groundH(n,e),1.3,'broad',{single:true});}   // the confined area
  {const C=TERRAIN.clearing,cr=makeRng(59);   // the clearing: a row of tall trees from 28.6 m, smaller trees and bushes before it from 25 m
   for(let a=0;a<2*Math.PI-0.05;a+=0.142){const r=28.6+2.4*cr(),b=a+0.05*(cr()-0.5),n=C.n+r*Math.cos(b),e=C.e+r*Math.sin(b),s=1.35+0.35*cr(),pine=cr()<0.6;add(n,e,groundH(n,e),pine?s*1.15:s*1.3,pine?'pine':'broad',{single:true});}
   for(let a=0.07;a<2*Math.PI-0.05;a+=0.23){const r=25.4+2.0*cr(),b=a+0.06*(cr()-0.5),u=cr(),n=C.n+r*Math.cos(b),e=C.e+r*Math.sin(b);add(n,e,groundH(n,e),u<0.55?0.8+0.4*cr():0.95+0.3*cr(),u<0.55?'bush':cr()<0.5?'pine':'broad',{single:true});}}
  const N=[];natureList(N);   // boulders, stones, reeds
  for(const t of N){const g=groundH(t.n,t.e);
    if(t.kind==='rock')add(t.n,t.e,g+0.62*0.45*t.s-t.sl*0.5*t.s,t.s,'rock',{kxy:t.river?1.3:0.9+0.2*rr(),bright:t.dark*(t.river?1.13:1),rank:clamp(1-(t.s-0.3)/1.8,0,0.99)});   // sunk into the slope; the large ones kept furthest
    else add(t.n,t.e,g,t.s,'reed');}
  vegExtras(add,makeRng(61));   // (2.33.0) after all the rest, with a random stream of their own: what stood before stands where it did
  return V;}
/* (2.33.0) More kinds of trees from the two shapes there are, by each instance's own proportions and colour (no new
   shape, so no new draw call): poplars (a broadleaf 2.4 times as tall as wide) in an avenue along the east-west road
   and in a row at every farm; an orchard of small round trees in rows beside each farm; a ring of trees round the
   sports field and the camp site by the lake. Drawn only, as the single trees in the fields (the physics knows the
   forests' crowns, 10_atmo.js canopyH). The town's trees are part of its mesh (buildWorld29). */
function vegExtras(add,rr){const ok=(n,e)=>!inWater(n,e)&&ngSurface(n,e)!=='paved'&&forestD(n,e)<0.50;
  const poplar=(n,e)=>add(n,e,groundH(n,e),1.05+0.25*rr(),'broad',{single:true,kz:2.2+0.5*rr(),kxy:0.50+0.10*rr(),hue:0.5+0.5*rr(),bright:0.95+0.2*rr()});
  for(let e=-1380;e<=-430;e+=21)for(const dn of [-9.5,9.5]){const n=280+dn,ee=e+(rr()-0.5)*2;if(ok(n,ee)&&forestD(n,ee)<0.45)poplar(n,ee);}   // the avenue west of the crossroads
  for(let e=760;e<=1380;e+=21)for(const dn of [-9.5,9.5]){const n=280+dn,ee=e+(rr()-0.5)*2;if(ok(n,ee)&&forestD(n,ee)<0.45)poplar(n,ee);}   // and east of the village
  for(const f of farmSites()){const c=Math.cos(f.a),sn=Math.sin(f.a),at=(x,y)=>[f.n+c*x-sn*y,f.e+sn*x+c*y];
    for(let i=0;i<5;i++){const [n,e]=at(-34+i*0.4,-22+i*8.5);if(ok(n,e))poplar(n,e);}   // a windbreak behind the barn
    for(let i=0;i<4;i++)for(let j=0;j<4;j++){const [n,e]=at(24+i*7.5+(rr()-0.5),-34+j*7.5+(rr()-0.5));if(ok(n,e)&&!treeBlocked(n,e))add(n,e,groundH(n,e),0.50+0.14*rr(),'broad',{single:true,kz:0.78+0.2*rr(),hue:0.9+0.8*rr(),bright:1.0+0.2*rr()});}}   // the orchard
  for(const [cn,ce,hn,he] of [[SPORT.n,SPORT.e,SPORT.w/2+9,SPORT.l/2+9]]){for(let u=-he;u<=he;u+=13)for(const sg of [-1,1]){const n=cn+sg*hn,e=ce+u+(rr()-0.5)*3;if(ok(n,e)&&!treeBlocked(n,e)&&!(sg>0&&Math.abs(u)<14))add(n,e,groundH(n,e),1.0+0.5*rr(),'broad',{single:true,kz:0.9+0.4*rr(),hue:(rr()-0.4)*1.4});}}
  for(let i=0;i<16;i++){const a=i/16*2*Math.PI+0.2*rr(),r=30+6*rr(),n=CAMP.n+r*Math.cos(a),e=CAMP.e+r*Math.sin(a);if(Math.abs(a-CAMP.gate)<0.5)continue;if(ok(n,e))add(n,e,groundH(n,e),0.9+0.6*rr(),rr()<0.3?'pine':'broad',{single:true,kz:0.9+0.4*rr(),hue:(rr()-0.4)*1.4});}}
const SPORT={n:190,e:484,w:64,l:100},CAMP={n:-296,e:386,gate:0.9};   // the sports field south of the village (FS_GND paints it), the camp site on a meadow at the lake's north-west shore

/* The shapes, at unit size: a conifer of three tiers (8.7 m), a broadleaf with a lumpy crown and a smaller one
   beside it (7 m), each in three levels of detail (near, to ~900 m, beyond); a bush, a boulder, a clump of reeds. */
function vegTemplates(gl,lite){const rng=makeRng(17),T={},sway=H=>q=>[Math.pow(clamp(-q[2]/H,0,1),1.5),0];
  const up=(b)=>b.upload(gl,true)[0];
  const cone=(b,z,r,h,seg,col)=>{const c=gCone(0,r,h,0.04,seg,false),C=[];for(let v=0;v<c.P.length/3;v++){const k=v%2===0?0.72:1.08;C.push([col[0]*k,col[1]*k,col[2]*k]);}b.add(c.P,c.N,C,c.I,{R:mmul(rotZ(rng()*6.28),UPX),T:[0,0,z]},sway(9));};
  const pc=[0.10,0.27,0.12],bc=[0.215,0.405,0.135];
  const trunk=(b,h,r0,r1,seg)=>{const t=gCone(0,r0,h,r1,seg,false);b.add(t.P,t.N,[0.30,0.22,0.14],t.I,{R:UPX},()=>[0,1]);};   // (aT.y = 1: the trunk, for a birch's white) (2.51.0) UPWARDS: until 2.50 every trunk was built with its length negative and stood 2.6 m down into the ground, inside out, under a crown that began 2.9 m above it: the crowns hung in the air
  {const b=new MB();trunk(b,2.2,0.22,0.15,lite?4:5);
   for(const [zz,r,hh] of lite?[[1.5,2.1,5.2],[4.0,1.4,3.8]]:[[1.4,2.2,4.4],[3.4,1.75,3.8],[5.5,1.2,3.2]])cone(b,-zz,r*(0.9+0.2*rng()),hh,lite||zz>5?6:8,pc);T.pine0=up(b);}   // (2.33.0) the top tier in six facets: with the small crown below, the triangles the new single trees cost
  {const b=new MB();trunk(b,2.0,0.24,0.17,3);cone(b,-1.4,2.1,8.0,6,pc);T.pine1=up(b);}
  {const b=new MB();trunk(b,2.0,0.26,0.18,3);cone(b,-1.4,2.1,8.0,4,pc);T.pine2=up(b);}   // (2.51.0) the far shapes with a trunk too: three sides
  {const b=new MB();trunk(b,3.6,0.30,0.19,lite?4:6);
   const cr=gCrown([2.7,2.6,2.4],lite?8:9,5,0.16,rng,bc);b.add(cr.P,cr.N,cr.C,cr.I,{T:[0,0,-4.6]},sway(7));
   if(!lite){const l=gCrown([2.1,2.0,1.8],5,4,0.18,rng,bc);b.add(l.P,l.N,l.C,l.I,{T:[1.3,0,-3.6]},sway(7));}T.broad0=up(b);}
  {const b=new MB();trunk(b,3.6,0.30,0.19,3);   // (the trunk as near, so a tree changing its shape at 160 m keeps it)
   const cr=gCrown([2.8,2.8,2.6],6,3,0,rng,bc);b.add(cr.P,cr.N,cr.C,cr.I,{T:[0,0,-4.8]},sway(7));T.broad1=up(b);}
  {const b=new MB();trunk(b,3.6,0.34,0.22,3);const cr=gCrown([2.9,2.9,2.7],4,2,0,rng,bc);b.add(cr.P,cr.N,cr.C,cr.I,{T:[0,0,-4.9]},sway(7));T.broad2=up(b);}
  {const b=new MB();const cr=gCrown([1.9,1.7,1.3],lite?7:8,4,0.22,rng,[0.23,0.38,0.13]);b.add(cr.P,cr.N,cr.C,cr.I,{T:[0,0,-1.0]},sway(2.4));T.bush0=up(b);}
  {const b=new MB();const rk=gRock([1,0.78,0.62],lite?5:7,lite?3:4,0.2,rng,[0.53,0.50,0.45]);b.add(rk.P,rk.N,rk.C,rk.I);T.rock0=up(b);}
  {const b=new MB();const rd=gReeds(1,rng,lite);b.add(rd.P,rd.N,rd.C,rd.I,{},q=>[0.8*Math.pow(clamp(-q[2]/2,0,1),1.5),0]);T.reed0=up(b);}
  return T;}
/* Instances in 120 m tiles (each type's in its own buffer, by rank: the single trees first, then a hash of the
   place, the boulders the largest first; so the first part of a buffer is an even thinning of it), the tiles
   grouped by 6 x 6 into 720 m ones that hold the trees once more for the far shapes. */
function buildForest(gl,lite){const V=R3.veg,FT=120,CG=6,fine=new Map(),rng=makeRng(11);
  const pack=arr=>{const f=new Float32Array(arr.length*12),R=new Float32Array(arr.length);for(let i=0;i<arr.length;i++){const v=arr[i],c=Math.cos(v.rot)*v.kxy,s=Math.sin(v.rot)*v.kxy,rk=Math.floor(v.rank*1000),o=i*12;R[i]=rk/1000;f[o]=v.n;f[o+1]=v.e;f[o+2]=-drawnH(v.n,v.e);f[o+3]=v.s;f[o+4]=c;f[o+5]=s;f[o+6]=v.bright;f[o+7]=rk+Math.min(v.ph,0.999);f[o+8]=(v.kz===undefined?1:v.kz)*(v.kind==='reed'?-1:1);f[o+9]=v.hue||0;f[o+10]=v.trunk||0;f[o+11]=v.gr||0;}   // (2.11: aI2.w the ground's gradient; no shadow for the reeds)
    const b=gl.createBuffer();gl.bindBuffer(gl.ARRAY_BUFFER,b);gl.bufferData(gl.ARRAY_BUFFER,f,gl.STATIC_DRAW);return {b,n:arr.length,ranks:R};};
  const order=(arr)=>arr.slice().sort((x,y)=>x.rank-y.rank);   // by rank: the first part of a buffer is what is kept further off
  const zbox=zs=>{let lo=1e9,hi=-1e9;for(const z of zs){lo=Math.min(lo,z);hi=Math.max(hi,z);}return [(lo+hi)/2,(hi-lo)/2];};
  for(const v of V){const fi=Math.floor((v.n+3000)/FT),fj=Math.floor((v.e+3000)/FT),k=fi*100+fj;let t=fine.get(k);if(!t){t={fi,fj,items:{},zs:[]};fine.set(k,t);}(t.items[v.kind]=t.items[v.kind]||[]).push(v);t.zs.push(v.z);}
  const coarse=new Map();
  for(const t of fine.values()){const n0=t.fi*FT-3000,e0=t.fj*FT-3000,[zm,zr]=zbox(t.zs),o={n0,e0,zlo:zm-zr,zhi:zm+zr,c:[n0+FT/2,e0+FT/2,zm-8],r:Math.hypot(FT/2,FT/2)+zr+25,bufs:{}};
    for(const k in t.items)o.bufs[k]=pack(order(t.items[k]));
    const ci=Math.floor(t.fi/CG),cj=Math.floor(t.fj/CG),ck=ci*100+cj;let c=coarse.get(ck);if(!c){c={n0:ci*CG*FT-3000,e0:cj*CG*FT-3000,fine:[],items:{pine:[],broad:[]},zs:[]};coarse.set(ck,c);}
    c.fine.push(o);for(const k of ['pine','broad'])if(t.items[k])for(const v of t.items[k])c.items[k].push(v);for(const z of t.zs)c.zs.push(z);}
  const C=[],h=FT*CG/2;for(const c of coarse.values()){const [zm,zr]=zbox(c.zs);c.zlo=zm-zr;c.zhi=zm+zr;c.c=[c.n0+h,c.e0+h,zm-8];c.r=Math.hypot(h,h)+zr+25;c.bufs={};for(const k of ['pine','broad'])if(c.items[k].length)c.bufs[k]=pack(order(c.items[k]));delete c.items;delete c.zs;C.push(c);}
  return {tpl:vegTemplates(gl,lite),coarse:C,FT,CS:FT*CG};}
/* Per frame (2.9.3): the 120 m tiles of the 720 m ones within ~750 m, the 720 m ones beyond (their trees once
   more, for the far shapes), to ~2.2 km. For each tile in view, each shape whose band of distances (trees: near
   to 160 m, middle to 750 m, far beyond) overlaps the tile's, with as many of its instances (in rank order) as
   can be kept at the tile's nearest point; the vertex shader sorts out the rest instance by instance. Trees:
   all kept to 350 m, 55 % at 600 m, 20 % at 1.2 km, none at 2.2 km, the kept ones up to 60 % larger; bushes
   to 350 m, boulders the largest first to 400 m, reeds to 180 m. The light mode: 55 % of the trees, 15 %
   larger, the distances three quarters. Near to far, so the depth test turns away what the nearer hide. */
const VEG_LOD={tree:{kd:[350,600,1200,2200],kv:[0.55,0.2],ce:0.3,bands:[['0',0,160],['1',160,750],['2',750,1e9]]},
  bush:{kd:[260,300,330,350],kv:[0.6,0.3],ce:0,bands:[['0',0,1e9]]},rock:{kd:[110,180,280,400],kv:[0.6,0.25],ce:0,bands:[['0',0,1e9]]},reed:{kd:[110,140,160,180],kv:[0.6,0.3],ce:0,bands:[['0',0,1e9]]}};
function vegKeep(L,d,sc,f){const D=L.kd.map(x=>x*sc),ss=(a,b,x)=>{const t=clamp((x-a)/(b-a),0,1);return t*t*(3-2*t);};
  const k=d<D[1]?1+(L.kv[0]-1)*ss(D[0],D[1],d):d<D[2]?L.kv[0]+(L.kv[1]-L.kv[0])*ss(D[1],D[2],d):L.kv[1]*(1-ss(D[2],D[3],d));return k*f;}
function drawForest(P,eye,lite,rmax){const gl=R3.gl,ext=R3.ext,pr=R3.pr.inst;if(!ext||!pr)return;   // rmax: nothing beyond (the chin windows, 2.12.2)
  const key=lite?'forestLite':'forest';if(!R3.m[key])R3.m[key]=buildForest(gl,lite);const F=R3.m[key];
  const sc=lite?0.75:1,kf=lite?1.15:1,R1=750*sc,ez=eye[2],BW=15*sc;   // BW: half the width of a cross-fade between two shapes
  const range=(n0,e0,sz,zlo,zhi)=>{const dx=Math.max(n0-eye[0],0,eye[0]-n0-sz),dy=Math.max(e0-eye[1],0,eye[1]-e0-sz),fx=Math.max(Math.abs(eye[0]-n0),Math.abs(eye[0]-n0-sz)),fy=Math.max(Math.abs(eye[1]-e0),Math.abs(eye[1]-e0-sz));
    const zn=ez<zlo?zlo-ez:ez>zhi?ez-zhi:0,zf=Math.max(Math.abs(ez-zlo),Math.abs(ez-zhi));return [Math.hypot(dx,dy,zn),Math.hypot(fx,fy,zf)];};
  const upto=(r,k)=>{let lo=0,hi=r.length;while(lo<hi){const m=(lo+hi)>>1;if(r[m]<k)lo=m+1;else hi=m;}return lo;};   // instances of a rank below k
  const L={};let nd=0;
  const tile=(B,types,d0,d1)=>{for(const t of types){const b=B[t];if(!b)continue;const lod=VEG_LOD[t==='pine'||t==='broad'?'tree':t],f=t==='pine'||t==='broad'?(lite?0.55:1):1,dsc=t==='pine'||t==='broad'?sc:1;
      for(const [lv,lo,hi] of lod.bands){const blo=lo*dsc,bhi=hi*dsc;if(d1<blo-BW||d0>=bhi+BW)continue;const dm=Math.max(d0,blo-BW);if(dm>lod.kd[3]*dsc)continue;   // (the bands overlap by the cross-fade)
        const n=upto(b.ranks,vegKeep(lod,dm,dsc,f)+0.08);if(n>0)(L[t+lv]=L[t+lv]||[]).push([b.b,n,[blo,bhi],lod,dsc,f,dm]);}}};
  const RM=Math.min(2200*sc,rmax||1e9);
  for(const c of F.coarse){if(!sphereVisible(P,c.c,c.r))continue;const [c0,c1]=range(c.n0,c.e0,F.CS,c.zlo,c.zhi);if(c0>RM)continue;
    if(c0>R1+BW){tile(c.bufs,['pine','broad'],c0,c1);nd++;continue;}
    for(const o of c.fine){if(!sphereVisible(P,o.c,o.r)||!boxVisible(P,[o.n0,o.e0,o.zlo-22],[o.n0+F.FT,o.e0+F.FT,o.zhi+2]))continue;const [d0,d1]=range(o.n0,o.e0,F.FT,o.zlo,o.zhi);if(d0>RM)continue;nd++;tile(o.bufs,['pine','broad','bush','rock','reed'],d0,d1);}}   // (2.12.2) the box too: a sphere round a flat tile reaches far under the ground, where a view looking down goes on
  R3.tilesDrawn=nd;
  gl.useProgram(pr.p);gl.uniformMatrix4fv(pr.u.uMVP,false,R3.vp);gl.uniform3fv(pr.u.uSun,R3.sun);gl.uniform3fv(pr.u.uCam,R3.cam.pos);gl.uniform1f(pr.u.uAlpha,1);gl.uniform1f(pr.u.uSpec,0);
  gl.uniform3fv(pr.u.uFog,R3.fog);gl.uniform4fv(pr.u.uWash,R3.wash||[0,0,0,1]);gl.uniform1f(pr.u.uT,R3.time);gl.uniform1f(pr.u.uCloud,cfg.cloud);gl.uniform2fv(pr.u.uWind,R3.windXY||[0,0]);
  gl.uniform1f(pr.u.uFogK,R3.fogK||0.00026);gl.uniform3fv(pr.u.uSunC,R3.sunC||[1,1,1]);gl.uniform3fv(pr.u.uAmbC,R3.ambC||[1,1,1]);gl.uniform3fv(pr.u.uEye,eye);
  if(pr.u.uNoise){gl.activeTexture(gl.TEXTURE1);gl.bindTexture(gl.TEXTURE_2D,R3.noiseTex);gl.uniform1i(pr.u.uNoise,1);gl.activeTexture(gl.TEXTURE0);}
  const a=pr.a;gl.enable(gl.SAMPLE_ALPHA_TO_COVERAGE);   // (2.12) the fades through the multisample coverage: no blending, no sorting, the depth test as for anything opaque
  for(const k of ['broad0','pine0','bush0','rock0','reed0','broad1','pine1','broad2','pine2']){if(!L[k])continue;const m=typeof hqVegTpl==='function'?hqVegTpl(k,F.tpl[k],pr,lite):F.tpl[k];L[k].sort((x,y)=>x[6]-y[6]);   // near first ((2.50.0) the high-quality build's hook: its shape for this one, and the kind told to its shader)
    gl.bindBuffer(gl.ARRAY_BUFFER,m.vp);gl.enableVertexAttribArray(a.aP);gl.vertexAttribPointer(a.aP,3,gl.FLOAT,false,0,0);
    gl.bindBuffer(gl.ARRAY_BUFFER,m.vn);gl.enableVertexAttribArray(a.aN);gl.vertexAttribPointer(a.aN,3,gl.BYTE,true,4,0);
    gl.bindBuffer(gl.ARRAY_BUFFER,m.vc);gl.enableVertexAttribArray(a.aC);gl.vertexAttribPointer(a.aC,3,gl.UNSIGNED_BYTE,true,4,0);
    if(a.aT>=0){if(m.vt){gl.bindBuffer(gl.ARRAY_BUFFER,m.vt);gl.enableVertexAttribArray(a.aT);gl.vertexAttribPointer(a.aT,2,gl.UNSIGNED_BYTE,true,2,0);}else{gl.disableVertexAttribArray(a.aT);gl.vertexAttrib2f(a.aT,0,0);}}
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,m.ib);
    for(const [b,n,band,lod,dsc,f] of L[k]){gl.bindBuffer(gl.ARRAY_BUFFER,b);
      gl.enableVertexAttribArray(a.aI0);gl.vertexAttribPointer(a.aI0,4,gl.FLOAT,false,48,0);ext.vertexAttribDivisorANGLE(a.aI0,1);
      gl.enableVertexAttribArray(a.aI1);gl.vertexAttribPointer(a.aI1,4,gl.FLOAT,false,48,16);ext.vertexAttribDivisorANGLE(a.aI1,1);
      gl.enableVertexAttribArray(a.aI2);gl.vertexAttribPointer(a.aI2,4,gl.FLOAT,false,48,32);ext.vertexAttribDivisorANGLE(a.aI2,1);
      gl.uniform1f(pr.u.uK,k.startsWith('pine')||k.startsWith('broad')?kf:1);gl.uniform2f(pr.u.uBand,band[0],band[1]);gl.uniform1f(pr.u.uBW,BW);gl.uniform4f(pr.u.uKD,lod.kd[0]*dsc,lod.kd[1]*dsc,lod.kd[2]*dsc,lod.kd[3]*dsc);gl.uniform3f(pr.u.uKV,lod.kv[0],lod.kv[1],f);gl.uniform1f(pr.u.uCE,lod.ce);
      ext.drawElementsInstancedANGLE(gl.TRIANGLES,m.n,gl.UNSIGNED_SHORT,0,n);}}
  gl.disable(gl.SAMPLE_ALPHA_TO_COVERAGE);for(const i of [a.aI0,a.aI1,a.aI2]){ext.vertexAttribDivisorANGLE(i,0);gl.disableVertexAttribArray(i);}if(a.aT>=0)gl.disableVertexAttribArray(a.aT);}
/* The trees' shadows (2.11): within R of the eye (fading over the last 60 m), the middle shapes, on the tangent
   plane at each foot; bushes and boulders too. Called inside the shadow pass (stencil, blending set up). */
function drawForestShadows(P,eye,lite,mg){const gl=R3.gl,ext=R3.ext,pr=R3.pr.instShd,F=R3.m[lite?'forestLite':'forest'];if(!ext||!pr||!F)return;   // mg: how far outside the view a tree may stand and still throw its shadow into it (default R; the chin windows 50 m: 17 m trees, the sun at 20° or higher)
  const R=lite?130:220,a=pr.a,dist=(n0,e0,sz)=>Math.hypot(Math.max(n0-eye[0],0,eye[0]-n0-sz),Math.max(e0-eye[1],0,eye[1]-e0-sz));
  gl.useProgram(pr.p);gl.uniformMatrix4fv(pr.u.uMVP,false,R3.vp);gl.uniform3fv(pr.u.uSun,R3.shSun);gl.uniform3fv(pr.u.uCam,R3.cam.pos);gl.uniform3fv(pr.u.uEye,eye);gl.uniform2f(pr.u.uBand,R-60,R);gl.uniform1f(pr.u.uAlpha,0.40);gl.uniform1f(pr.u.uK,lite?1.15:1);
  const L={};
  for(const c of F.coarse){if(dist(c.n0,c.e0,F.CS)>R)continue;for(const o of c.fine){if(dist(o.n0,o.e0,F.FT)>R)continue;const m=mg===undefined?R:mg,sx=R3.shSun[0],sy=R3.shSun[1],sl=Math.hypot(sx,sy)||1,mx=m*sx/sl,my=m*sy/sl;   // a tree throws its shadow away from the sun: the box reaches that way
    if(!sphereVisible(P,o.c,o.r+m)||!boxVisible(P,[o.n0-Math.max(0,mx),o.e0-Math.max(0,my),o.zlo-22],[o.n0+F.FT-Math.min(0,mx),o.e0+F.FT-Math.min(0,my),o.zhi+2]))continue;
    for(const [t,k] of [['pine','pine1'],['broad','broad1'],['bush','bush0'],['rock','rock0']])if(o.bufs[t])(L[k]=L[k]||[]).push(o.bufs[t]);}}
  for(const k in L){const m=F.tpl[k];gl.bindBuffer(gl.ARRAY_BUFFER,m.vp);gl.enableVertexAttribArray(a.aP);gl.vertexAttribPointer(a.aP,3,gl.FLOAT,false,0,0);gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,m.ib);
    for(const bf of L[k]){gl.bindBuffer(gl.ARRAY_BUFFER,bf.b);
      gl.enableVertexAttribArray(a.aI0);gl.vertexAttribPointer(a.aI0,4,gl.FLOAT,false,48,0);ext.vertexAttribDivisorANGLE(a.aI0,1);
      gl.enableVertexAttribArray(a.aI1);gl.vertexAttribPointer(a.aI1,4,gl.FLOAT,false,48,16);ext.vertexAttribDivisorANGLE(a.aI1,1);
      gl.enableVertexAttribArray(a.aI2);gl.vertexAttribPointer(a.aI2,4,gl.FLOAT,false,48,32);ext.vertexAttribDivisorANGLE(a.aI2,1);
      ext.drawElementsInstancedANGLE(gl.TRIANGLES,m.n,gl.UNSIGNED_SHORT,0,bf.n);}}
  for(const i of [a.aI0,a.aI1,a.aI2]){ext.vertexAttribDivisorANGLE(i,0);gl.disableVertexAttribArray(i);}}
/* frustum test against the view-projection matrix (planes from its rows) */
function frustumPlanes(m){const r=i=>[m[i],m[4+i],m[8+i],m[12+i]],P=[];const w=r(3);
  for(const i of [0,1,2])for(const sg of [1,-1]){const a=r(i),p=[w[0]+sg*a[0],w[1]+sg*a[1],w[2]+sg*a[2],w[3]+sg*a[3]];const l=Math.hypot(p[0],p[1],p[2]);P.push(p.map(v=>v/l));}return P;}
function sphereVisible(P,c,r){for(const p of P)if(p[0]*c[0]+p[1]*c[1]+p[2]*c[2]+p[3]<-r)return false;return true;}
function boxVisible(P,lo,hi){for(const p of P)if(p[0]*(p[0]>0?hi[0]:lo[0])+p[1]*(p[1]>0?hi[1]:lo[1])+p[2]*(p[2]>0?hi[2]:lo[2])+p[3]<0)return false;return true;}   // (2.12.2) an axis-aligned box: its corner furthest along each plane's normal
/* Lofted body with superelliptic sections: [x, half-width, half-height,
   z-centre, exponent] (2 = ellipse, larger = boxier), normals from the
   surface itself, colour per vertex from colFn(x, angle, section). */
function gLoftS(secs,seg,colFn,sub){
  /* sections interpolated with a Catmull-Rom spline (sub steps between key sections), then each quad
     gets its own four vertices and one colour from its centre, so window edges stay crisp */
  sub=sub||1;const S=[];for(let j=0;j<secs.length-1;j++)for(let k=0;k<sub;k++){const t=k/sub,p0=secs[Math.max(0,j-1)],p1=secs[j],p2=secs[j+1],p3=secs[Math.min(secs.length-1,j+2)];
    S.push(p1.map((_,q)=>{const a=p0[q],b=p1[q],c=p2[q],d=p3[q];return 0.5*(2*b+(-a+c)*t+(2*a-5*b+4*c-d)*t*t+(-a+3*b-3*c+d)*t*t*t);}));}
  S.push(secs[secs.length-1]);
  const pt=(sx,a)=>{const [x,w,h,zc,e]=sx;const c=Math.cos(a),s=Math.sin(a),k=2/(e||2);return [x,Math.max(w,0.001)*Math.sign(c)*Math.pow(Math.abs(c),k),zc+Math.max(h,0.001)*Math.sign(s)*Math.pow(Math.abs(s),k)];};
  const nS=S.length,G=[],GN=[];
  for(let j=0;j<nS;j++){G.push([]);GN.push([]);for(let i=0;i<=seg;i++){const a=i/seg*2*Math.PI;const p=pt(S[j],a);G[j].push(p);
    const pa=pt(S[j],a+0.01),pb=pt(S[j],a-0.01),qa=pt(S[Math.min(nS-1,j+1)],a),qb=pt(S[Math.max(0,j-1)],a);
    let n=vnorm(vcross(vsub(qa,qb),vsub(pa,pb)));if(vdot(n,[0,p[1],p[2]-S[j][3]])<0)n=vscl(n,-1);GN[j].push(n);}}
  const P=[],N=[],cols=[],I=[];
  for(let j=0;j<nS-1;j++)for(let i=0;i<seg;i++){const am=(i+0.5)/seg*2*Math.PI,cm=pt([(S[j][0]+S[j+1][0])/2,(S[j][1]+S[j+1][1])/2,(S[j][2]+S[j+1][2])/2,(S[j][3]+S[j+1][3])/2,(S[j][4]+S[j+1][4])/2],am);
    const col=colFn?colFn(cm[0],am,j,cm):[0.9,0.9,0.9];const b=P.length/3;
    for(const [jj,ii] of [[j,i],[j+1,i],[j,i+1],[j+1,i+1]]){const p=G[jj][ii],n=GN[jj][ii];P.push(p[0],p[1],p[2]);N.push(n[0],n[1],n[2]);cols.push(col);}
    I.push(b,b+1,b+2,b+2,b+1,b+3);}
  return {P,N,I,cols};}
function buildAircraft(gl){
  /* EC135 exterior: rounded cabin with the big windshield and chin windows,
     the engine cowling on the roof, a tail boom rising to the Fenestron's
     shroud with the swept fin above it, the T-shaped horizontal stabiliser
     with end plates, bearingless rotor with swept blade tips. A generic
     white and blue scheme (no operator's livery). Dimensions from the
     published three-view: length 10.2 m, cabin width 1.56 m. */
  const white=[0.90,0.90,0.88],blue=[0.10,0.20,0.42],glass=[0.10,0.15,0.20],dark=[0.16,0.16,0.18],metal=[0.55,0.55,0.57],red=[0.75,0.10,0.08];
  const b=new MB();
  // cabin and boom as one loft: nose, windshield, cabin, rear clamshell doors, boom
  const secs=[[3.62,0.05,0.05,0.30,2],[3.50,0.34,0.30,0.28,2.2],[3.25,0.56,0.55,0.18,2.5],[2.85,0.72,0.82,0.02,2.8],[2.30,0.78,0.98,-0.12,3.2],[1.60,0.80,1.03,-0.18,3.4],
    [0.60,0.80,1.03,-0.18,3.4],[-0.40,0.79,1.00,-0.20,3.4],[-1.10,0.74,0.92,-0.24,3.2],[-1.70,0.58,0.72,-0.36,2.8],[-2.20,0.40,0.46,-0.52,2.4],[-2.80,0.33,0.36,-0.60,2.2],
    [-4.20,0.27,0.30,-0.68,2.2],[-5.50,0.22,0.26,-0.76,2.2],[-5.95,0.20,0.25,-0.80,2.2]];
  const colFn=(x,a,j,p)=>{const c=Math.cos(a),s=Math.sin(a);   // s < 0: upper half (z up is negative)
    // windshield: front, upper part; chin windows: front, lower part beside the centre
    if(x>2.25&&x<3.30&&s<0.05&&s>-0.92)return Math.abs(p[1])<0.035?white:glass;   // windshield with its centre post
    if(x>2.55&&x<3.35&&s>0.25&&s<0.75&&Math.abs(c)>0.25)return glass;
    // front door windows and the rear sliding-door windows
    if(x>0.85&&x<2.20&&s<0.15&&s>-0.80&&Math.abs(c)>0.55)return glass;
    if(x>0.70&&x<0.85&&s<0.5&&s>-0.9&&Math.abs(c)>0.5)return [0.60,0.60,0.60];   // door seam
    if(x>-0.95&&x<0.70&&s<0.05&&s>-0.70&&Math.abs(c)>0.62)return glass;
    // livery: blue belly band along cabin and boom
    if(s>0.55&&x>-2.2)return blue;if(x<=-2.2&&s>0.2)return blue;
    return white;};
  const lf=gLoftS(secs,40,colFn,4);b.add(lf.P,lf.N,lf.cols,lf.I);
  // engine cowling on the roof, with intakes and the two exhausts
  {const cw=gLoftS([[1.05,0.05,0.02,-1.16,2],[0.85,0.42,0.18,-1.24,2.6],[0.30,0.55,0.30,-1.32,3],[-1.00,0.55,0.32,-1.30,3],[-1.90,0.42,0.24,-1.18,2.6],[-2.45,0.20,0.10,-1.00,2.2],[-2.70,0.05,0.04,-0.92,2]],18,()=>white);
   b.add(cw.P,cw.N,cw.cols,cw.I);
   for(const y of [-0.50,0.50]){const it=gBox([0.55,y,-1.36],[0.28,0.06,0.10]);b.add(it.P,it.N,dark,it.I);
     const ex=gCone(-1.55,0.13,-2.05,0.12,10);b.add(ex.P,ex.N,[0.20,0.18,0.17],ex.I,{T:[0,y*0.95,-1.30]});}
   const mast=gCone(0,0.16,0.30,0.12,10);b.add(mast.P,mast.N,dark,mast.I,{R:UPX,T:[0,0,-1.55]});}
  // Fenestron shroud: a thick ring round the fan, flush with the fin
  {const cx=-6.10,cz=-0.85,ri=0.52,ro=0.80,ty=0.15,n=28,P=[],Nn=[],I=[];
   const ring=(r0,r1,y0,y1,nrm)=>{const base=P.length/3;for(let i=0;i<=n;i++){const a=i/n*2*Math.PI,c=Math.cos(a),s=Math.sin(a);P.push(cx+r0*c,y0,cz+r0*s,cx+r1*c,y1,cz+r1*s);const nn=nrm(c,s);Nn.push(...nn,...nn);}
     for(let i=0;i<n;i++){const k=base+i*2;I.push(k,k+2,k+1,k+1,k+2,k+3);}};
   ring(ri,ri,-ty,ty,(c,s)=>[-c,0,-s]);ring(ro,ro,ty,-ty,(c,s)=>[c,0,s]);ring(ro,ri,ty,ty,()=>[0,1,0]);ring(ri,ro,-ty,-ty,()=>[0,-1,0]);
   b.add(P,Nn,white,I);
   const stator=gBox([cx,0,cz],[0.03,0.02,0.50]);for(const a of [0,1.05,2.1]){b.add(stator.P,stator.N,dark,stator.I,{R:[Math.cos(a),0,Math.sin(a),0,1,0,-Math.sin(a),0,Math.cos(a)],T:[0,0,0]});}}
  // fin above the shroud, swept back, and the small ventral fin with the tail bumper
  {const fin=(pts,th,col)=>{const [a,bq,c,d]=pts;const P=[],Nn=[],I=[];for(const y of [th,-th]){const base=P.length/3;for(const q of [a,bq,c,d]){P.push(q[0],y,q[1]);Nn.push(0,Math.sign(y),0);}if(y>0)I.push(base,base+1,base+2,base,base+2,base+3);else I.push(base,base+2,base+1,base,base+3,base+2);}
     const quads=[[0,1],[1,2],[2,3],[3,0]];for(const [i,j] of quads){const base=P.length/3,p0=pts[i],p1=pts[j];const e=vnorm([p1[0]-p0[0],0,p1[1]-p0[1]]),n=[e[2],0,-e[0]];
       P.push(p0[0],th,p0[1],p1[0],th,p1[1],p1[0],-th,p1[1],p0[0],-th,p0[1]);for(let k=0;k<4;k++)Nn.push(n[0],0,n[2]);I.push(base,base+2,base+1,base,base+3,base+2);}
     b.add(P,Nn,col,I);};
   fin([[-5.55,-1.30],[-6.75,-1.30],[-7.05,-2.40],[-6.45,-2.40]],0.07,white);
   fin([[-6.05,-2.15],[-7.00,-2.15],[-7.05,-2.40],[-6.45,-2.40]],0.075,blue);
   fin([[-5.60,-0.45],[-6.40,-0.45],[-6.65,0.05],[-6.25,0.05]],0.06,white);}
  // horizontal stabiliser under the boom with its two end plates
  {const st=gBox([-4.90,0,-0.42],[0.27,1.30,0.03]);b.add(st.P,st.N,white,st.I);
   for(const y of [-1.31,1.31]){const ep=gBox([-4.92,y,-0.40],[0.32,0.03,0.30]);b.add(ep.P,ep.N,blue,ep.I);}}
  // skids: tubes with upturned front ends on two arched cross tubes
  for(const y of [-1.02,1.02]){tube(b,[-1.55,y,1.30],[1.45,y,1.30],0.045,0.045,metal,8);tube(b,[1.45,y,1.30],[1.95,y,1.05],0.045,0.04,metal,8);tube(b,[1.95,y,1.05],[2.05,y,0.90],0.04,0.035,metal,8);
    tube(b,[-1.55,y,1.30],[-1.70,y,1.24],0.045,0.04,metal,8);
    for(const x of [0.95,-0.95]){tube(b,[x,0.0,0.80],[x,y*0.80,0.92],0.042,0.042,metal,6);tube(b,[x,y*0.80,0.92],[x,y,1.30],0.042,0.042,metal,6);}
    const step=gBox([0.4,y*0.97,1.08],[0.20,0.05,0.012]);b.add(step.P,step.N,dark,step.I);}
  // lights: landing light under the nose, beacon on the cowling, position lights on the stabiliser
  {const ll=gBox([2.95,0.0,0.62],[0.10,0.10,0.04]);b.add(ll.P,ll.N,[1,1,0.9],ll.I);
   const bc=gEll([0.06,0.06,0.04],8,4);b.add(bc.P,bc.N,red,bc.I,{T:[-1.6,0,-1.38]});
   const pl=gEll([0.04,0.04,0.04],6,4);b.add(pl.P,pl.N,[0.9,0.1,0.1],pl.I,{T:[-4.9,-1.35,-0.42]});b.add(pl.P,pl.N,[0.1,0.9,0.2],pl.I,{T:[-4.9,1.35,-0.42]});}
  R3.m.body=b.upload(gl)[0];
  // Fenestron fan: hub and blade blur inside the shroud
  const fb=new MB();const hubc=gCone(-0.12,0.13,0.12,0.13,10);fb.add(hubc.P,hubc.N,dark,hubc.I,{R:[0,1,0,-1,0,0,0,0,1],T:[-6.10,0,-0.85]});R3.m.fen=fb.upload(gl)[0];
  const fz=new MB();const fzd=gDisc(0.14,0.51,28);fz.add(fzd.P,fzd.N,[0.3,0.3,0.32],fzd.I,{R:rotX(-Math.PI/2),T:[-6.10,0.0,-0.85]});fz.add(fzd.P,fzd.N,[0.3,0.3,0.32],fzd.I,{R:rotX(Math.PI/2),T:[-6.10,0.0,-0.85]});R3.m.fenBlur=fz.upload(gl)[0];
  // main rotor blade: root cuff, constant chord, swept and tapered tip; the hub with its cap
  const bl=new MB();
  {const P=[],Nn=[],I=[];const prof=[[0.62,0.10,0.20],[0.95,0.145,0.145],[4.70,0.145,0.145],[4.95,0.10,0.18],[5.10,0.04,0.20]];   // [r, chord/2, aft offset of the chord centre]
   const th=0.018;for(let k=0;k<prof.length-1;k++){const [r0,c0,o0]=prof[k],[r1,c1,o1]=prof[k+1];
     for(const z of [-th,th]){const base=P.length/3;P.push(r0,o0-c0,z, r1,o1-c1,z, r1,o1+c1,z, r0,o0+c0,z);for(let q=0;q<4;q++)Nn.push(0,0,Math.sign(z));I.push(base,base+1,base+2,base,base+2,base+3,base,base+2,base+1,base,base+3,base+2);}}   // both windings: thin plates seen from either side
   bl.add(P,Nn,[0.20,0.20,0.22],I);
   const tipm=gBox([5.0,0.12,0],[0.09,0.08,0.021]);bl.add(tipm.P,tipm.N,[0.92,0.86,0.25],tipm.I);
   const cuff=gBox([0.55,0,0],[0.32,0.10,0.06]);bl.add(cuff.P,cuff.N,dark,cuff.I);}
  R3.m.blade=bl.upload(gl)[0];
  const hb=new MB();const hub=gCone(-0.10,0.32,0.10,0.30,12);hb.add(hub.P,hub.N,dark,hub.I,{R:UPX});const cap=gEll([0.20,0.20,0.16],10,6);hb.add(cap.P,cap.N,[0.30,0.30,0.32],cap.I,{T:[0,0,-0.18]});R3.m.hub=hb.upload(gl)[0];
  const db=new MB();const dd=gDisc(0.4,4.5,40);db.add(dd.P,dd.N,[0.6,0.6,0.62],dd.I);R3.m.disc=db.upload(gl)[0];const rmb=new MB(),rd=gDisc(4.5,5.1,40);rmb.add(rd.P,rd.N,[0.6,0.6,0.62],rd.I);R3.m.discRim=rmb.upload(gl)[0];   // (2.9) the tips' part fainter: the blur has no hard edge
  const sb=new MB();const sd=gDisc(0,5.2,32);sb.add(sd.P,sd.N,[0.05,0.05,0.05],sd.I);R3.m.shadow=sb.upload(gl)[0];
  {const P=[],N=[],C=[],I=[],seg=40,rings=[0,0.3,0.55,0.75,0.9,1];   // (2.39.0) a unit disc in rings, aC.x the radius, for the contact shadow
   for(const r of rings)for(let i=0;i<=seg;i++){const a=i/seg*2*Math.PI;P.push(r*Math.cos(a),r*Math.sin(a),0);N.push(0,0,-1);C.push(r,0,0);}
   for(let j=0;j<rings.length-1;j++)for(let i=0;i<seg;i++){const k=j*(seg+1)+i,k2=k+seg+1;I.push(k,k2,k+1,k+1,k2,k2+1);}
   const cb=new MB();cb.add(P,N,C,I);R3.m.contact=cb.upload(gl)[0];}
  const cb=new MB();const cc=gCone(0,2.2,9,2.2,16,false);cb.add(cc.P,cc.N,[1.0,0.72,0.1],cc.I);R3.m.column=cb.upload(gl)[0];   // tutor target
  {const gb=new MB(),P=[],N=[],I=[],n=40,m=8,rt=1.1;for(let i=0;i<=n;i++){const a=i/n*2*Math.PI,ca=Math.cos(a),sa=Math.sin(a);   // (2.34.0) the circuit's ring: a tube 2.2 m thick, 50 m across, its face across the way; lit like a body, so it shows from every side
     for(let j=0;j<=m;j++){const b=j/m*2*Math.PI,cb=Math.cos(b),sb=Math.sin(b),u=[sb,cb*ca,cb*sa];P.push(rt*u[0],GATE_R*ca+rt*u[1],GATE_R*sa+rt*u[2]);N.push(u[0],u[1],u[2]);}}
   for(let i=0;i<n;i++)for(let j=0;j<m;j++){const k=i*(m+1)+j,k2=k+m+1;I.push(k,k2,k+1,k+1,k2,k2+1);}gb.add(P,N,[1.0,0.74,0.12],I);R3.m.gate=gb.upload(gl)[0];}
  {const rb=new MB();const rc=gCone(-0.4,4.5,0.4,4.5,32,false);rb.add(rc.P,rc.N,[1.0,0.72,0.1],rc.I);R3.m.ring=rb.upload(gl)[0];}   // click to fly: the ring at a target's height in the air (92_coach.js)
  const rb=new MB();const rg=gDisc(4.2,8.5,40);rb.add(rg.P,rg.N,[0.72,0.68,0.5],rg.I);R3.m.wash=rb.upload(gl)[0];         // downwash ring
  const ph=new MB();const pl=gLoft([[3.4,0.06,0.06,0.2],[2.4,0.7,0.8,0.0],[0.8,0.8,0.9,-0.15],[-1.2,0.6,0.65,-0.25],[-2,0.4,0.4,-0.3],[-6.3,0.15,0.2,-0.4]],10);ph.add(pl.P,pl.N,[0.4,0.7,0.9],pl.I);R3.m.phantom=ph.upload(gl)[0];
}
/* ---- cockpit (drawn only in the cockpit view, in its own pass) ----
   The EC135's cockpit in body axes (x forward, y right, z down, metres from the CG; the eye sits at
   H.pilot.eye in the right seat). The frame is what a pilot judges attitude against: the glareshield's
   lip, the windshield's centre post and the door posts. Below the panel the chin windows show the ground
   right at the skids, the hover pilot's most used view. The instruments are live textures. */
/* ═══ THE 3D COCKPIT (2.29.0): ALL OF IT ═══
   Until 2.28 the 3D cockpit was a strip of instruments under a glareshield, a few posts and a seat. Now the
   whole cabin is there, from photographs of EC135 P2/T2 cockpits (Christoph 2 and 23, OK-NIK, a door view):
   - the instrument panel as a T at real size (89_panel.js: the pilot's and the copilot's flight
     instruments on the wings, the CPDS, the standby horizon and the engines' switches in the centre
     column) under a deep hood with a rounded lip and side cheeks; two eyeball vents;
   - the centre pedestal running from the column back between the seats down to the floor: two GPS/COM/NAV
     units, the audio panels, the autopilot's mode panel (its lamps lit with the modes), the COM and VOR/ILS
     control heads, ADF and DME, the transponder, the intercom and the ELT (2.43.0: denser, and its knobs
     and switches stand proud, as the overhead's breakers and switches do);
   - the overhead console between the roof windows with its circuit breakers and switch rows and the
     rotor brake's handle at its front (pulled down when the brake is on), the green
     roof windows in their frames, the standby compass at the top of the windshield's centre post;
   - the A-pillars, the windshield's top bow, the roof rails, the B-pillars; the doors with their
     windows (the sliding window's frame), the sill and armrest, the lower panel with a pocket and handle;
   - both seats on their rails (base, cushion, back with side wings, harness), the cyclics between the
     knees and the collectives beside the seats, moving with the controls; the pedals (2.43.0) as upright levers on a
     carrier across the footwell, the floor plates screwed down;
   - the cabin behind: the floor, the walls with the sliding doors' windows, the clamshell doors' windows,
     the bench; a fire extinguisher by the pilot's door post.
   The roof sits 0.45 m above the eye (the EC135's cabin is 1.26-1.4 m high), the panel 0.75-0.8 m ahead.
   Rounded boxes (gRBox), lofted and extruded shapes and swept tubes (gSweep), lit by the cockpit's
   own shader (FS_CPT). */
const P3_K=0.75,P3_SIX=1573;   // mm a nominal pixel of the panel's textures; P3_SIX: the flight instruments' centre in panelLayout's old p3 strip (kept for it)
const PT3={top:[2.25,-0.04],tilt:15*DEG};   // the T's top edge (body x, z) and its lean back from the vertical
const HOOD_LIP={x:2.085,z:-0.119,r:0.016};   // the hood's lip: its round section's centre (body x, z) and radius; its top (z - r = -0.135) is the pilot's reference line over the nose
const P3={key:'',k:0,ks:0,tw:0,th:0,aw:0,ah:0,T:-1,To:-1,cv:{},ped:'',L:null};
/* a point of the panel's plane: px nominal pixels across, py down from the top edge, off metres towards the pilot */
function ptP(px,py,off){const s=py*PNT.K/1000,c=Math.cos(PT3.tilt),sn=Math.sin(PT3.tilt),o=off||0;return [PT3.top[0]-s*sn-o*c,PNT.Y0+px*PNT.K/1000,PT3.top[1]+s*c-o*sn];}
// rounded box centred at c with half sizes h and edge radius r (smooth normals; faces as gBox)
function gRBox(c,h,r){r=Math.max(1e-4,Math.min(r,h[0],h[1],h[2]));const a=h.map(v=>Math.max(0,v-r)),T=[1,0.577,0.268,0],P=[],N=[],I=[];
  const S=a.map(ai=>T.map(t=>-ai-r*t).concat(T.slice().reverse().map(t=>ai+r*t)));
  for(let k=0;k<3;k++)for(const s of [-1,1]){const u=(k+1)%3,v=(k+2)%3,Su=S[u],Sv=S[v],nv=Sv.length,b=P.length/3;
    for(const pu of Su)for(const pv of Sv){const p=[0,0,0];p[k]=s*h[k];p[u]=pu;p[v]=pv;const q=[0,1,2].map(i=>clamp(p[i],-a[i],a[i])),d=vnorm(vsub(p,q));
      P.push(c[0]+q[0]+r*d[0],c[1]+q[1]+r*d[1],c[2]+q[2]+r*d[2]);N.push(d[0],d[1],d[2]);}
    for(let i=0;i<Su.length-1;i++)for(let j=0;j<nv-1;j++){const q0=b+i*nv+j,q1=q0+nv,q2=q1+1,q3=q0+1;if(s>0)I.push(q0,q1,q2,q0,q2,q3);else I.push(q0,q2,q1,q0,q3,q2);}}
  return {P,N,I};}
// a quad a-b-c-d, turned to face the way its vertices' normals point
function cpQuad(I,P,N,a,b,c,d){const p=i=>[P[i*3],P[i*3+1],P[i*3+2]],n=vcross(vsub(p(c),p(a)),vsub(p(d),p(b))),m=[N[a*3]+N[c*3],N[a*3+1]+N[c*3+1],N[a*3+2]+N[c*3+2]];
  if(vdot(n,m)>=0)I.push(a,b,c,a,c,d);else I.push(a,c,b,a,d,c);}
// (2.43.0) a frustum from a (radius ra) to b (radius rb) with n sides, capped at b: knobs, circuit breakers, switch levers, screws
function gCyl(a,b,ra,rb,n){const ax=vnorm(vsub(b,a)),u=vnorm(vcross(Math.abs(ax[2])<0.9?[0,0,1]:[1,0,0],ax)),v=vcross(ax,u),P=[],N=[],I=[],sl=(ra-rb)/Math.max(1e-6,vlen(vsub(b,a))),D=[];
  const tri=(i,j,k,nr)=>{const p=q=>[P[q*3],P[q*3+1],P[q*3+2]];if(vdot(vcross(vsub(p(j),p(i)),vsub(p(k),p(i))),nr)>=0)I.push(i,j,k);else I.push(i,k,j);};
  for(let i=0;i<n;i++){const t=i/n*2*Math.PI;D.push(vadd(vscl(u,Math.cos(t)),vscl(v,Math.sin(t))));}
  for(let i=0;i<n;i++){const nn=vnorm(vadd(D[i],vscl(ax,sl)));P.push(...vadd(a,vscl(D[i],ra)),...vadd(b,vscl(D[i],rb)));N.push(...nn,...nn);}
  for(let i=0;i<n;i++){const j=(i+1)%n,nr=vadd(D[i],D[j]);tri(2*i,2*j,2*j+1,nr);tri(2*i,2*j+1,2*i+1,nr);}
  const o=P.length/3;P.push(...b);N.push(...ax);for(let i=0;i<n;i++){P.push(...vadd(b,vscl(D[i],rb)));N.push(...ax);}
  for(let i=0;i<n;i++)tri(o,o+1+i,o+1+(i+1)%n,ax);
  return {P,N,I};}
/* (2.45.0) a bezel on the instrument panel: a closed outline (nominal px, each point with its outward direction in the panel's plane)
   swept with a profile [mm in from the outline, mm proud of the plate]; flat across each of the profile's faces, smooth along the
   outline. nP: the plate's normal towards the pilot, dn: down the plate, pxmm: px a mm. cap: a lid over the profile's last point. */
function gBezel(out,prof,nP,dn,pxmm,cap){const P=[],N=[],I=[],n=out.length;
  for(let j=0;j<prof.length-1;j++){const [d0,h0]=prof[j],[d1,h1]=prof[j+1],dd=d1-d0,dh=h1-h0,l=Math.hypot(dd,dh),b0=P.length/3;
    for(const [X,Y,ox,oy] of out){const o3=vadd(vscl([0,1,0],ox),vscl(dn,oy)),nn=vnorm(vadd(vscl(o3,dh/l),vscl(nP,dd/l)));
      for(const [d,h] of [[d0,h0],[d1,h1]]){const p=ptP(X-ox*d*pxmm,Y-oy*d*pxmm,h/1000);P.push(p[0],p[1],p[2]);N.push(nn[0],nn[1],nn[2]);}}
    for(let i=0;i<n;i++){const a=b0+2*i,c=b0+2*((i+1)%n);cpQuad(I,P,N,a,c,c+1,a+1);}}
  const g=[{P,N,I}];if(cap){const [d,h]=prof[prof.length-1];g.push(cpPoly(out.map(([X,Y,ox,oy])=>ptP(X-ox*d*pxmm,Y-oy*d*pxmm,h/1000)),nP));}
  return g;}
/* a 2D context that draws nothing: the pedestal's and the overhead's drawing functions run on it once to say where their knobs,
   switches and breakers are (one layout for the picture and for the parts that stand proud of it) */
function cpNullCtx(){return new Proxy({},{get:(t,p)=>p==='measureText'?()=>({width:0}):p==='createLinearGradient'||p==='createRadialGradient'?()=>({addColorStop(){}}):()=>{},set:()=>true});}
// a tube swept along a polyline (parallel-transported rings, smooth joints), closed or with flat ends
function gSweep(pts,r,seg,closed){const P=[],N=[],I=[],n=pts.length;let nr=null;
  const tan=i=>{const a=pts[closed?(i-1+n)%n:Math.max(0,i-1)],b=pts[closed?(i+1)%n:Math.min(n-1,i+1)];return vnorm(vsub(b,a));};
  for(let i=0;i<n;i++){const t=tan(i);if(!nr){const up=Math.abs(t[2])<0.9?[0,0,1]:[1,0,0];nr=vnorm(vcross(t,up));}else nr=vnorm(vsub(nr,vscl(t,vdot(nr,t))));
    const bn=vcross(t,nr);for(let k=0;k<seg;k++){const an=k/seg*2*Math.PI,d=vadd(vscl(nr,Math.cos(an)),vscl(bn,Math.sin(an)));P.push(pts[i][0]+r*d[0],pts[i][1]+r*d[1],pts[i][2]+r*d[2]);N.push(d[0],d[1],d[2]);}}
  for(let i=0;i<(closed?n:n-1);i++){const i2=(i+1)%n;for(let k=0;k<seg;k++){const k2=(k+1)%seg;cpQuad(I,P,N,i*seg+k,i2*seg+k,i2*seg+k2,i*seg+k2);}}
  if(!closed)for(const [i,s] of [[0,-1],[n-1,1]]){const t=vscl(tan(i),s),b=P.length/3;P.push(pts[i][0],pts[i][1],pts[i][2]);N.push(t[0],t[1],t[2]);
    for(let k=0;k<seg;k++){const j=(i*seg+k)*3;P.push(P[j],P[j+1],P[j+2]);N.push(t[0],t[1],t[2]);}
    for(let k=0;k<seg;k++){const a=b+1+k,c=b+1+(k+1)%seg,pa=[P[a*3],P[a*3+1],P[a*3+2]],pc=[P[c*3],P[c*3+1],P[c*3+2]];if(vdot(vcross(vsub(pa,pts[i]),vsub(pc,pts[i])),t)>=0)I.push(b,a,c);else I.push(b,c,a);}}
  return {P,N,I};}
// a polyline's inner corners rounded off (radius r, n points each)
function cpRound(pts,r,n){const o=[pts[0]];for(let i=1;i<pts.length-1;i++){const p=pts[i],d1=vnorm(vsub(pts[i-1],p)),d2=vnorm(vsub(pts[i+1],p)),a=vadd(p,vscl(d1,r)),b=vadd(p,vscl(d2,r));
    for(let k=0;k<=n;k++){const t=k/n,u=1-t;o.push([u*u*a[0]+2*u*t*p[0]+t*t*b[0],u*u*a[1]+2*u*t*p[1]+t*t*b[1],u*u*a[2]+2*u*t*p[2]+t*t*b[2]]);}}
  o.push(pts[pts.length-1]);return o;}
// a convex polygon with one normal
function cpPoly(pts,nrm){const P=[],N=[],I=[];for(const p of pts){P.push(p[0],p[1],p[2]);N.push(nrm[0],nrm[1],nrm[2]);}
  for(let i=1;i<pts.length-1;i++){if(vdot(vcross(vsub(pts[i],pts[0]),vsub(pts[i+1],pts[0])),nrm)>=0)I.push(0,i,i+1);else I.push(0,i+1,i);}return {P,N,I};}
// a textured quad (corners top-left, top-right, bottom-right, bottom-left), its texture coordinates replaceable
function texQuad(gl,P,T){const m={n:6},buf=(t,a,u)=>{const b=gl.createBuffer();gl.bindBuffer(t,b);gl.bufferData(t,a,u);return b;};
  m.vp=buf(gl.ARRAY_BUFFER,new Float32Array(P),gl.STATIC_DRAW);m.vt=buf(gl.ARRAY_BUFFER,new Float32Array(T),gl.DYNAMIC_DRAW);m.ib=buf(gl.ELEMENT_ARRAY_BUFFER,new Uint16Array([0,1,2,0,2,3]),gl.STATIC_DRAW);return m;}
// a textured convex polygon (a fan from its first corner), its texture coordinates replaceable (setUVs)
function texPoly(gl,P,n){const m=texQuad(gl,P,new Array(n*2).fill(0)),I=[];for(let i=1;i<n-1;i++)I.push(0,i,i+1);m.n=I.length;gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,m.ib);gl.bufferData(gl.ELEMENT_ARRAY_BUFFER,new Uint16Array(I),gl.STATIC_DRAW);return m;}
function cpTexture(gl,mip){const t=gl.createTexture();gl.bindTexture(gl.TEXTURE_2D,t);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,mip?gl.LINEAR_MIPMAP_LINEAR:gl.LINEAR);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAG_FILTER,gl.LINEAR);
  gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE);
  const an=gl.getExtension('EXT_texture_filter_anisotropic')||gl.getExtension('WEBKIT_EXT_texture_filter_anisotropic');if(an&&mip)gl.texParameterf(gl.TEXTURE_2D,an.TEXTURE_MAX_ANISOTROPY_EXT,Math.min(4,gl.getParameter(an.MAX_TEXTURE_MAX_ANISOTROPY_EXT)||1));
  return t;}
function buildCockpit(gl){
  const C={frame:[0.40,0.43,0.48],trim:[0.45,0.49,0.55],trimD:[0.30,0.33,0.37],hood:[0.052,0.055,0.06],panel:[0.050,0.052,0.058],rim:[0.115,0.12,0.13],bezel:[0.37,0.38,0.41],ring:[0.31,0.32,0.345],guard:[1.5,0.26,0.20],
    cons:[0.15,0.155,0.17],floor:[0.11,0.115,0.12],chinRim:[0.40,0.41,0.43],seat:[0.52,0.58,0.64],seatD:[0.43,0.48,0.54],base:[0.26,0.27,0.29],
    rail:[0.60,0.62,0.65],strap:[0.07,0.075,0.08],metal:[0.62,0.63,0.65],black:[0.035,0.035,0.04],ceil:[0.60,0.62,0.65],wall:[0.50,0.53,0.58],red:[0.70,0.10,0.08],
    pedalC:[0.21,0.22,0.235],pad:[0.05,0.05,0.055],grip:[0.06,0.062,0.066],plate:[0.40,0.42,0.44],screw:[0.66,0.67,0.69]};
  const b=new MB(),add=(g,col,M)=>b.add(g.P,g.N,col,g.I,M);
  const post=(pts,r,col,seg)=>add(gSweep(cpRound(pts,Math.min(0.08,r*4),4),r,seg||10,false),col||C.frame);
  const box=(c,h,r,col,M)=>add(gRBox(c,h,r),col,M);
  const face=(pts,n,col)=>add(cpPoly(pts,n),col);
  const loop=(pts,r,col)=>add(gSweep(pts,r,6,true),col||C.frame);
  // a convex polygon in (x, z) extruded across y from y0 to y1, its faces turned outwards
  const prismXZ=(poly,y0,y1,col)=>{const n=poly.length,cx=poly.reduce((a,p)=>a+p[0],0)/n,cz=poly.reduce((a,p)=>a+p[1],0)/n;
    face(poly.map(p=>[p[0],y0,p[1]]),[0,-1,0],col);face(poly.map(p=>[p[0],y1,p[1]]),[0,1,0],col);
    for(let i=0;i<n;i++){const a=poly[i],c=poly[(i+1)%n];let nx=c[1]-a[1],nz=-(c[0]-a[0]);const l=Math.hypot(nx,nz)||1;nx/=l;nz/=l;if(nx*((a[0]+c[0])/2-cx)+nz*((a[1]+c[1])/2-cz)<0){nx=-nx;nz=-nz;}
      face([[a[0],y0,a[1]],[c[0],y0,c[1]],[c[0],y1,c[1]],[a[0],y1,a[1]]],[nx,0,nz],col);}};
  const wallY=(y,x0,x1,z0,z1,sy,col)=>face([[x0,y,z0],[x1,y,z0],[x1,y,z1],[x0,y,z1]],[0,-sy,0],col||C.wall);   // a wall at y facing the centre
  const wallX=(x,y0,y1,z0,z1,col)=>face([[x,y0,z0],[x,y1,z0],[x,y1,z1],[x,y0,z1]],[1,0,0],col||C.wall);          // a wall at x facing forward
  const ceil=(x0,x1,y0,y1,z,col)=>face([[x0,y0,z],[x1,y0,z],[x1,y1,z],[x0,y1,z]],[0,0,1],col||C.ceil);
  const rect=(x0,x1,z0,z1,y,r,col)=>loop([[x0,y,z0],[x1,y,z0],[x1,y,z1],[x0,y,z1]],r,col);
  const circ=(c,u,v,r,n)=>{const o=[];for(let i=0;i<n;i++){const a=i/n*2*Math.PI;o.push(vadd(c,vadd(vscl(u,r*Math.cos(a)),vscl(v,r*Math.sin(a)))));}return o;};

  /* the frame: the A-pillars along the windshield's sides (the doors hang on them), its top bow, the roof rails, the B-pillars */
  for(const sy of [-1,1]){
    post([[2.57,0.79*sy,0.52],[2.53,0.80*sy,0.10],[2.41,0.81*sy,-0.30],[2.19,0.80*sy,-0.60],[1.96,0.78*sy,-0.77]],0.028);
    post([[1.96,0.78*sy,-0.77],[1.985,0.46*sy,-0.735],[1.995,0.16*sy,-0.675]],0.02);
    post([[1.96,0.78*sy,-0.77],[1.40,0.79*sy,-0.80],[0.84,0.80*sy,-0.80]],0.03);
    post([[0.84,0.80*sy,-0.80],[0.84,0.815*sy,-0.20],[0.84,0.825*sy,0.62]],0.042);
    /* the door: the window's sill and the armrest on it, the bar of the sliding window and its frame, the lower panel with a map pocket and the handle */
    post([[0.86,0.826*sy,0.30],[2.54,0.806*sy,0.30]],0.016,C.trim,8);
    post([[0.86,0.822*sy,-0.14],[2.45,0.807*sy,-0.14]],0.011,C.frame,8);
    post([[1.62,0.82*sy,-0.14],[1.62,0.80*sy,-0.79]],0.010,C.frame,8);
    face([[0.86,0.834*sy,0.30],[2.54,0.814*sy,0.30],[2.565,0.814*sy,0.52],[0.86,0.834*sy,0.62]],[0,-sy,0],C.trim);
    box([1.42,0.80*sy,0.312],[0.34,0.032,0.022],0.018,C.trimD);
    box([1.30,0.822*sy,0.46],[0.22,0.012,0.075],0.008,C.trimD);
    box([2.12,0.80*sy,0.40],[0.055,0.014,0.012],0.009,C.metal);post([[2.07,0.82*sy,0.40],[2.07,0.80*sy,0.40]],0.008,C.metal,6);
  }
  /* the windshield's centre post up to the overhead console, the standby compass hanging under its top */
  post([[2.52,0,-0.045],[2.47,0,-0.28],[2.33,0,-0.50],[2.15,0,-0.62],[1.995,0,-0.655]],0.017);
  box([2.06,0,-0.585],[0.035,0.042,0.03],0.01,C.black);
  face([[2.0245,-0.028,-0.60],[2.0245,0.028,-0.60],[2.0245,0.028,-0.572],[2.0245,-0.028,-0.572]],[-1,0,0],[0.82,0.80,0.72]);
  face([[2.0235,-0.002,-0.603],[2.0235,0.002,-0.603],[2.0235,0.002,-0.569],[2.0235,-0.002,-0.569]],[-1,0,0],[0.8,0.15,0.1]);

  /* the roof: the overhead console's surroundings, the roof windows' frames (their green glass: drawCockpitGlass), the cabin's roof */
  ceil(1.20,1.99,-0.20,0.20,-0.80);
  for(const sy of [-1,1]){const [ya,yb]=sy>0?[0.72,0.80]:[-0.80,-0.72],[y0,y1]=sy>0?[0.20,0.72]:[-0.72,-0.20];
    ceil(1.20,1.97,ya,yb,-0.80);ceil(1.20,1.97,sy>0?0.19:-0.21,sy>0?0.21:-0.19,-0.80);
    loop([[1.21,y0,-0.803],[1.93,y0,-0.803],[1.93,y1,-0.803],[1.21,y1,-0.803]],0.012,C.frame);}
  ceil(-1.45,1.21,-0.80,0.80,-0.80);
  /* the overhead console: a box from the windshield's top back over the seats, its underside sloping, carrying the breakers (its texture) */
  prismXZ([[1.20,-0.80],[1.995,-0.70],[1.995,-0.605],[1.20,-0.74]],-0.155,0.155,C.cons);
  for(const sy of [-1,1])post([[1.20,0.155*sy,-0.742],[1.995,0.155*sy,-0.607]],0.006,C.rim,6);

  /* the hood over the panel: one profile (x, z) lofted across, a rounded lip, its corners rounded back in plan.
     (2.46.0) the lip 3.2 cm thick, its top where it was: at 6 cm its underside hid the panel's top 3.7 cm from the pilot's eye, and with
     them the upper 38 % of the PFD; the hood's underside now rises from the panel's top edge to the lip, clear of that line of sight */
  {const prof=[],arc=(cx,cz,r,a0,a1,n)=>{for(let i=0;i<=n;i++){const a=(a0+(a1-a0)*i/n)*DEG;prof.push([cx+r*Math.cos(a),cz+r*Math.sin(a)]);}};
   prof.push([2.53,-0.050],[2.40,-0.072],[2.27,-0.097],[2.15,-0.127]);arc(HOOD_LIP.x,HOOD_LIP.z,HOOD_LIP.r,270,90,12);prof.push([2.14,-0.085],[2.21,-0.062],[2.255,-0.047],[2.32,-0.036],[2.53,-0.030]);
   const hw=-PNT.Y0,yR=hw+0.075,yL=-yR,rc=0.10,ys=[];/* (2.46.0) 7.5 cm past the plate on each side: ±0.48 m (±0.64 for the wide plate until 2.45) */for(const d of [0,0.004,0.012,0.025,0.042,0.065,0.10])ys.push(yL+d);for(let y=yL+0.16;y<yR-0.12;y+=0.08)ys.push(y);for(const d of [0.10,0.065,0.042,0.025,0.012,0.004,0])ys.push(yR-d);
   const np=prof.length,P=[],N=[],I=[],G=[];
   for(const y of ys){const d=Math.min(y-yL,yR-y),dx=d<rc?rc-Math.sqrt(Math.max(0,rc*rc-(rc-d)*(rc-d))):0;G.push(prof.map(([px,pz])=>[px+dx*clamp((2.53-px)/0.45,0,1),y,pz]));}
   const ns=ys.length,lipI=4+6,nrm=(j,i)=>vnorm(vcross(vsub(G[j][(i+1)%np],G[j][(i-1+np)%np]),vsub(G[Math.min(ns-1,j+1)][i],G[Math.max(0,j-1)][i]))),sg=nrm(ns>>1,lipI)[0]<0?1:-1;   // one sign for all: the lip's front faces the pilot
   for(let j=0;j<ns;j++)for(let i=0;i<np;i++){const p=G[j][i],n=vscl(nrm(j,i),sg);P.push(p[0],p[1],p[2]);N.push(n[0],n[1],n[2]);}
   for(let j=0;j<ns-1;j++)for(let i=0;i<np;i++){const i2=(i+1)%np;cpQuad(I,P,N,j*np+i,j*np+i2,(j+1)*np+i2,(j+1)*np+i);}
   add({P,N,I},C.hood);
   for(const [j,sy] of [[0,-1],[ns-1,1]]){const s=G[j],c=s.reduce((a,p)=>vadd(a,vscl(p,1/np)),[0,0,0]),P2=[c[0],c[1],c[2]],N2=[0,sy,0],I2=[];
     for(const p of s){P2.push(p[0],p[1],p[2]);N2.push(0,sy,0);}
     for(let i=0;i<np;i++){const a=1+i,q=1+(i+1)%np;if(vdot(vcross(vsub(s[i],c),vsub(s[(i+1)%np],c)),[0,sy,0])>=0)I2.push(0,a,q);else I2.push(0,q,a);}
     add({P:P2,N:N2,I:I2},C.hood);}
   add(gSweep([[2.135,yL+0.10,-0.1305],[2.135,yR-0.10,-0.1305]],0.0016,4,false),[0.17,0.17,0.19]);   // a seam stitched along its top
   /* the cheeks: the hood's sides down past the wings, inside and out, their front edge rounded */
   for(const sy of [-1,1]){const yi=(hw+0.053)*sy,yo=(hw+0.073)*sy,pp=[[2.10,-0.100],[2.165,0.215],[2.34,0.245],[2.52,0.205],[2.53,-0.035]];
     face(pp.map(p=>[p[0],yi,p[1]]),[0,-sy,0],C.hood);face(pp.map(p=>[p[0],yo,p[1]]),[0,sy,0],C.hood);
     post([[2.10,(hw+0.063)*sy,-0.100],[2.165,(hw+0.063)*sy,0.215],[2.34,(hw+0.063)*sy,0.245]],0.011,C.hood,8);}}

  /* the panel: the plate's body behind its textured face (its edges, the fillers out to the cheeks), a rounded rim round it.
     (2.46.0) its outline is panelOutlineT's: the wings deeper beside the column, where the vents sit, their lower edge sloping up outwards */
  {const T=panelOutlineT(),dn=[-Math.sin(PT3.tilt),0,Math.cos(PT3.tilt)];
   for(let i=0;i<T.length;i++){const a=T[i],c=T[(i+1)%T.length],dx=c[0]-a[0],dy=c[1]-a[1],l=Math.hypot(dx,dy),n=vadd(vscl([0,1,0],dy/l),vscl(dn,-dx/l));
     face([ptP(a[0],a[1],-0.001),ptP(c[0],c[1],-0.001),ptP(c[0],c[1],-0.05),ptP(a[0],a[1],-0.05)],n,C.panel);}
   const nf=[-Math.cos(PT3.tilt),0,-Math.sin(PT3.tilt)],fill=(x0,x1)=>face([ptP(x0,0,0),ptP(x1,0,0),ptP(x1,PNT.WH,0),ptP(x0,PNT.WH,0)],nf,C.panel);fill(-71,0);fill(PNT.W,PNT.W+71);
   add(gSweep(cpRound(T.concat([T[0]]).map(([a,c])=>ptP(a,c,0.002)),0.012,4),0.0045,6,false),C.rim);
   /* the eyeball vents: a ring, the ball, its nozzle */
   for(const [X,Y] of PNT_VENT){const c0=ptP(X,Y,0),u=[0,1,0];add(gSweep(circ(ptP(X,Y,0.005),u,dn,0.024,20),0.006,8,true),[0.10,0.10,0.11]);
     box(ptP(X,Y,0.010),[0.019,0.019,0.019],0.019,[0.16,0.165,0.18]);
     const h=circ(ptP(X+2,Y-1,0.0296),u,dn,0.009,14);face(h,nf,[0.01,0.01,0.012]);}}

  /* the centre pedestal: from the column's foot back between the seats to the floor, its top in two slopes (their textures: pedTexDraw) */
  prismXZ([[2.159,0.30],[1.98,0.39],[1.98,0.62],[2.159,0.565]],-0.15,0.15,C.cons);
  prismXZ([[1.98,0.39],[1.34,0.43],[1.34,0.62],[1.98,0.62]],-0.15,0.15,C.cons);
  for(const sy of [-1,1])post([[2.159,0.15*sy,0.30],[1.98,0.15*sy,0.39],[1.34,0.15*sy,0.43]],0.006,C.rim,6);

  /* the floor (black rubber) from the clamshell doors to the nose, sloping up there to the windshield's foot with the chin windows in it */
  {face([[-1.45,-0.80,0.62],[1.98,-0.84,0.62],[1.98,0.84,0.62],[-1.45,0.80,0.62]],[0,0,-1],C.floor);
   const SL=0.6957,ts=[0.9487,0,-0.3162],ns=[-0.3162,0,-0.9487],at=(s,y,lift)=>[1.98+ts[0]*s+ns[0]*(lift||0),y,0.62+ts[2]*s+ns[2]*(lift||0)];
   const strip=(y0,y1)=>face([at(0,y0),at(SL,y0),at(SL,y1),at(0,y1)],ns,C.floor);
   strip(-0.84,-0.80);strip(-0.18,0.18);strip(0.80,0.84);
   const sdRR=(px,py,hx,hy,r)=>{const qx=Math.abs(px)-(hx-r),qy=Math.abs(py)-(hy-r);return Math.hypot(Math.max(qx,0),Math.max(qy,0))+Math.min(Math.max(qx,qy),0)-r;};
   for(const sy of [-1,1]){const sc=0.34,yc=0.49*sy,hs=0.30,hy=0.27,rr=0.09,s0=0,s1=SL,y0=sy>0?0.18:-0.80,y1=sy>0?0.80:-0.18;
     const angs=[];for(let i=0;i<72;i++)angs.push(i/72*2*Math.PI);for(const [cs,cy] of [[s0,y0],[s1,y0],[s1,y1],[s0,y1]]){let a=Math.atan2(cy-yc,cs-sc);if(a<0)a+=2*Math.PI;angs.push(a);}angs.sort((p,q)=>p-q);
     const inner=[],outer=[];for(const a of angs){const dx=Math.cos(a),dy=Math.sin(a);let lo=0,hi=1;for(let k=0;k<40;k++){const m=(lo+hi)/2;if(sdRR(m*dx,m*dy,hs,hy,rr)<0)lo=m;else hi=m;}inner.push([sc+lo*dx,yc+lo*dy]);
       const tx=Math.abs(dx)<1e-9?1e9:dx>0?(s1-sc)/dx:(s0-sc)/dx,ty=Math.abs(dy)<1e-9?1e9:dy>0?(y1-yc)/dy:(y0-yc)/dy,t=Math.min(tx,ty);outer.push([sc+t*dx,yc+t*dy]);}
     const P=[],N=[],I=[],n=angs.length;for(const [s,y] of inner.concat(outer)){P.push(...at(s,y));N.push(...ns);}
     for(let i=0;i<n;i++){const i2=(i+1)%n;cpQuad(I,P,N,i,i2,n+i2,n+i);}add({P,N,I},C.floor);
     add(gSweep(inner.filter((p,i)=>i%2===0).map(([s,y])=>at(s,y,0.006)),0.011,6,true),C.chinRim);}}

  /* the seats on their rails: the base, the cushion with its bolsters, the back leaning 14° with its side wings, the harness. The
     pilot's own: its back 0.17 m behind the eye, the cushion under it (the pilot has no body) */
  for(const yc of [0.42,-0.42]){
    for(const dy of [-0.14,0.14])box([1.46,yc+dy,0.613],[0.52,0.013,0.006],0.004,C.rail);
    box([1.62,yc,0.535],[0.21,0.16,0.075],0.02,C.base);
    const Rc=rotY(-0.08),Tc=[1.62,yc,0.40];box([0,0,0],[0.25,0.20,0.05],0.045,C.seat,{R:Rc,T:Tc});
    for(const s of [-1,1])box([0,s*0.19,-0.035],[0.24,0.03,0.05],0.028,C.seatD,{R:Rc,T:Tc});
    const Rb=rotY(0.24),Tb=[1.40,yc,0.36];box([0,0,-0.43],[0.05,0.21,0.43],0.045,C.seat,{R:Rb,T:Tb});
    for(const s of [-1,1]){box([0.025,s*0.205,-0.33],[0.055,0.03,0.30],0.028,C.seatD,{R:Rb,T:Tb});
      box([0.057,s*0.085,-0.52],[0.004,0.022,0.28],0.003,C.strap,{R:Rb,T:Tb});box([0,s*0.13,-0.045],[0.20,0.022,0.004],0.003,C.strap,{R:Rc,T:vadd(Tc,[0,0,-0.012])});}
    box([0.06,0,0.0],[0.03,0.03,0.006],0.005,C.metal,{R:Rc,T:vadd(Tc,[0,0,-0.05])});
    /* the cyclic's boot on the floor, the collective's housing beside the seat */
    box([1.95,yc,0.60],[0.05,0.05,0.022],0.022,C.black);
    const yk=yc>0?0.19:-0.69;box([1.22,yk,0.40],[0.07,0.032,0.05],0.02,C.black);}
  box([0.97,0.69,0.48],[0.05,0.05,0.13],0.045,C.red);box([0.97,0.69,0.33],[0.02,0.02,0.025],0.01,C.black);   // the fire extinguisher by the pilot's door post

  /* the cabin behind: the walls with the sliding doors' windows, the clamshell doors' windows at the back, the bench */
  for(const sy of [-1,1]){const y=0.80*sy;
    wallY(y,-1.45,0.84,0.05,0.62,sy);wallY(y,-1.45,0.84,-0.80,-0.55,sy);wallY(y,0.62,0.84,-0.55,0.05,sy);wallY(y,-1.45,-0.70,-0.55,0.05,sy);
    rect(-0.70,0.62,-0.55,0.05,y*0.99,0.014,C.frame);post([[-0.04,y*0.99,-0.55],[-0.04,y*0.99,0.05]],0.012,C.frame,6);}
  wallX(-1.45,-0.80,0.80,-0.10,0.62);wallX(-1.45,-0.80,0.80,-0.80,-0.55);wallX(-1.45,-0.80,-0.60,-0.55,-0.10);wallX(-1.45,0.60,0.80,-0.55,-0.10);wallX(-1.45,-0.10,0.10,-0.55,-0.10);
  for(const [y0,y1] of [[-0.60,-0.10],[0.10,0.60]])loop([[-1.44,y0,-0.55],[-1.44,y1,-0.55],[-1.44,y1,-0.10],[-1.44,y0,-0.10]],0.013,C.frame);
  box([-1.17,0,0.40],[0.22,0.72,0.06],0.04,C.seat);box([-1.38,0,-0.02],[0.05,0.72,0.37],0.04,C.seat);for(const y of [-0.24,0.24])box([-1.20,y,0.33],[0.20,0.012,0.02],0.006,C.seatD);
  box([-1.17,0,0.52],[0.20,0.70,0.08],0.02,C.base);
  /* (2.43.0) the pedals' carrier: a beam across each footwell from the pedestal to the door's sill, on two feet (the levers: below) */
  {const PV=[2.17,0,0.535];R3.pedPivot=PV;
   for(const sy of [1,-1]){box([PV[0],0.475*sy,PV[2]+0.004],[0.016,0.330,0.013],0.006,C.pedalC);   // the carrier, 5 mm over the chin window's pane
     for(const y of [0.185,0.79]){box([PV[0],y*sy,PV[2]+0.012],[0.032,0.022,0.012],0.005,C.base);for(const dx of [-0.02,0.02])add(gCyl([PV[0]+dx,y*sy,PV[2]],[PV[0]+dx,y*sy,PV[2]-0.0015],0.0045,0.0045,6),C.screw);}}
  }
  /* (2.43.0) the cockpit's floor plates (grey, screwed down) ahead of and beside the seats, as in the aircraft; the cabin behind keeps its rubber */
  for(const sy of [1,-1]){const pl=(x0,x1,y0,y1)=>{box([(x0+x1)/2,sy*(y0+y1)/2,0.6185],[(x1-x0)/2,(y1-y0)/2,0.0015],0.001,C.plate);
      const nx=Math.max(1,Math.round((x1-x0)/0.16)),ny=Math.max(1,Math.round((y1-y0)/0.16));
      for(let i=0;i<=nx;i++)for(let j=0;j<=ny;j++){if(i>0&&i<nx&&j>0&&j<ny)continue;const px=x0+0.012+(x1-x0-0.024)*i/nx,py=sy*(y0+0.012+(y1-y0-0.024)*j/ny);add(gCyl([px,py,0.617],[px,py,0.6162],0.0042,0.0042,6),C.screw);}};
    pl(1.866,1.976,0.165,0.80);pl(1.00,1.86,0.165,0.80);}
  /* (2.43.0) what stands proud of the pedestal and the overhead: the knobs, the toggle switches and the circuit breakers, at the places
     their pictures give (pedTexDraw, ovTexDraw); until 2.42 they were painted flat. About 9000 vertices, static, in the cockpit's mesh. */
  {const nA=vnorm([-0.09,0,-0.179]),nB=vnorm([-0.04,0,-0.64]),nO=vnorm([-0.135,0,0.795]);
   const pdP=(X,Y,d)=>{const A=Y<200,t=A?Y/200:(Y-200)/640,p=A?[2.159-0.179*t,0,0.30+0.09*t]:[1.98-0.64*t,0,0.39+0.04*t];return vadd([p[0],-0.145+X/300*0.29,p[2]],vscl(A?nA:nB,d||0));};
   const ovP=(X,Y,d)=>{const t=Y/800;return vadd([1.205+0.785*t,-0.148+X/300*0.296,-0.739+0.133*t],vscl(nO,d||0));};
   const proud=(pt,P)=>{for(const [X,Y,r,h] of pt.kn){const q=r/1000,hh=h/1000;add(gCyl(P(X,Y,0),P(X,Y,0.0016),q*1.2,q*1.2,12),[0.05,0.05,0.055]);add(gCyl(P(X,Y,0.0016),P(X,Y,hh),q,q*0.86,12),[0.115,0.12,0.13]);add(gCyl(P(X,Y,hh),P(X,Y,hh+0.0006),q*0.66,q*0.62,10),[0.27,0.275,0.29]);}
     for(const [X,Y,s] of pt.tg){const a=P(X,Y,0.003),n=vnorm(vsub(P(X,Y,0.01),P(X,Y,0))),t=vnorm(vsub(P(X,Y+1,0),P(X,Y,0))),tip=vadd(a,vadd(vscl(n,0.013),vscl(t,0.0055*s)));
       add(gCyl(P(X,Y,0),a,0.0044,0.0036,8),[0.52,0.53,0.55]);add(gCyl(a,tip,0.0015,0.0023,8),[0.80,0.81,0.82]);}
     for(const [X,Y] of pt.cb)add(gCyl(P(X,Y,0),P(X,Y,0.0065),0.005,0.0046,8),[0.05,0.05,0.055]);};
   proud(pedTexDraw({kn:[],tg:[],cb:[]}),pdP);proud(ovTexDraw({kn:[],tg:[],cb:[]}),ovP);
   for(const sy of [-1,1])for(const [px,pz] of [[2.13,0.345],[2.0,0.41],[1.82,0.42],[1.60,0.434],[1.38,0.448],[1.38,0.60],[1.60,0.60],[1.82,0.60],[2.0,0.60],[2.13,0.555]])   // the pedestal's side panels: their screws
     add(gCyl([px,sy*0.15,pz],[px,sy*0.1508,pz],0.004,0.004,6),C.screw);}
  /* (2.45.0) what stands proud of the instrument panel (panelReliefT says where): the displays' bezels, the lower frames of the warning
     unit and the switch unit, the round instruments' rings, the red guards of the EMER OFF switches, the displays' brightness knobs.
     A bezel is its outline swept with a profile (mm in from the outline, mm proud): up the outer wall, across the top, down a chamfer
     to the face, so the light catches its upper edge and the screen sits in a frame. The centre column and the pilot's wing go into
     the cockpit's mesh; the other wing's parts are a mesh for each of its two fits (the copilot's displays, the trainer's screens). */
  {const nPil=[-Math.cos(PT3.tilt),0,-Math.sin(PT3.tilt)],dnP=[-Math.sin(PT3.tilt),0,Math.cos(PT3.tilt)],pxmm=1/PNT.K;
   const rrect=(X,Y,w,h,rc,n)=>{const o=[];for(const [cx,cy,a0] of [[X+w-rc,Y+rc,-90],[X+w-rc,Y+h-rc,0],[X+rc,Y+h-rc,90],[X+rc,Y+rc,180]])for(let i=0;i<=n;i++){const a=(a0+90*i/n)*DEG;o.push([cx+rc*Math.cos(a),cy+rc*Math.sin(a),Math.cos(a),Math.sin(a)]);}return o;};
   const rcirc=(cx,cy,R,n)=>{const o=[];for(let i=0;i<n;i++){const a=i/n*2*Math.PI;o.push([cx+R*Math.cos(a),cy+R*Math.sin(a),Math.cos(a),Math.sin(a)]);}return o;};
   const P_DISP=[[0,0],[0.5,5.0],[1.2,5.8],[3.0,5.8],[4.2,1.0]],P_LOW=[[0,0],[0.4,2.4],[0.9,2.9],[1.9,2.9],[2.7,0.9]],P_RING=[[0,0],[0.35,3.0],[0.9,3.6],[1.6,3.6],[2.4,1.0]],P_SLAB=[[0,0],[0.3,6.0],[1.0,7.0]];
   const relief=(put,o)=>{for(const [X,Y,w,h,rc] of o.disp)for(const g of gBezel(rrect(X,Y,w,h,rc,4),P_DISP,nPil,dnP,pxmm))put(g,C.bezel);
     for(const [X,Y,w,h,rc] of o.low)for(const g of gBezel(rrect(X,Y,w,h,rc,3),P_LOW,nPil,dnP,pxmm))put(g,C.bezel);
     for(const [cx,cy,R] of o.ring)for(const g of gBezel(rcirc(cx,cy,R,28),P_RING,nPil,dnP,pxmm))put(g,C.ring);
     for(const [X,Y,w,h,rc] of o.slab)for(const g of gBezel(rrect(X,Y,w,h,rc,2),P_SLAB,nPil,dnP,pxmm,true))put(g,C.guard);
     for(const [px,py] of o.knob){put(gCyl(ptP(px,py,0),ptP(px,py,0.0015),0.0062,0.0062,12),[0.05,0.05,0.055]);put(gCyl(ptP(px,py,0.0015),ptP(px,py,0.011),0.0052,0.0045,12),[0.115,0.12,0.13]);put(gCyl(ptP(px,py,0.011),ptP(px,py,0.0116),0.0034,0.0032,10),[0.27,0.275,0.29]);}};
   const Lr=panelLayoutT(true),Lt=panelLayoutT(false);relief(add,panelReliefT(Lr,'p'));R3.m.relO={};
   for(const [k,L] of [['real',Lr],['train',Lt]]){const m=new MB();relief((g,col)=>m.add(g.P,g.N,col,g.I),panelReliefT(L,'o'));R3.m.relO[k]=m.upload(gl)[0]||null;}}
  R3.m.cockpit=b.upload(gl);
  /* glass: the roof windows' green tint */
  {const g=new MB();for(const sy of [-1,1]){const d=gBox([1.57,0.46*sy,-0.806],[0.36,0.26,0.002]);g.add(d.P,d.N,[0.24,0.52,0.36],d.I);}R3.m.cockpitGlass=g.upload(gl)[0];}
  /* the pedals, the pilot's and the copilot's (linked): those of the left foot and those of the right foot each one mesh at rest, turned
     about their carrier with the pedal input. (2.43.0) As in the aircraft (photographs of P2+ cockpits): each an upright lever with a
     ball knob on top and a tread bar to the outboard side, on a carrier beam across the footwell from the pedestal to the door's
     sill. Until 2.42 a plate on a 10 cm stalk that ended in the air over the chin window. */
  {const PV=R3.pedPivot;
   const ped=list=>{const c=new MB(),ca=(g,col)=>c.add(g.P,g.N,col,g.I);for(const [y,d] of list){
       ca(gRBox([PV[0],y,PV[2]],[0.021,0.015,0.019],0.006),C.base);                                           // the clamp on the carrier
       ca(gSweep([[PV[0],y,PV[2]],[2.176,y,0.43],[2.186,y,0.318]],0.0085,8,false),C.pedalC);                   // the lever
       ca(gRBox([2.187,y,0.305],[0.0135,0.0135,0.0135],0.0135),C.black);                                       // its ball knob
       ca(gCyl([2.176,y+d*0.006,0.43],[2.176,y+d*0.118,0.43],0.0155,0.0155,12),C.pad);                          // the tread: a rubber bar to the outboard side
       for(const t of [0.03,0.06,0.09])ca(gCyl([2.176,y+d*t,0.43],[2.176,y+d*(t+0.004),0.43],0.0168,0.0168,12),C.black);
       ca(gCyl([2.176,y+d*0.118,0.43],[2.176,y+d*0.122,0.43],0.0175,0.0175,12),C.pedalC);}
     return c.upload(gl)[0];};
   R3.m.pedals=[[ped([[0.285,1],[-0.425,-1]]),-1],[ped([[0.425,1],[-0.285,-1]]),1]];}
  /* the cyclic (about its foot on the floor) and the collective (about its pivot behind the seat), each one mesh, drawn twice */
  {const c=new MB(),ca=(g,col,M)=>c.add(g.P,g.N,col,g.I,M);
   const g=gSweep(cpRound([[0,0,0],[0,0,-0.15],[-0.04,0,-0.28],[-0.10,0,-0.38]],0.05,4),0.012,10,false);ca(g,[0.10,0.10,0.11]);
   const Rg=rotY(0.17),Tg=[-0.10,0,-0.38];ca(gRBox([0,0,-0.065],[0.021,0.019,0.068],0.016),C.grip,{R:Rg,T:Tg});
   /* (2.43.0) the grip's head as in the aircraft: a wider block on top with the trim's four-way switch, the red AP/SAS cut-out, three
      black buttons and a guarded red one, the radio's trigger in front, ribs on the grip. Until 2.42 a block and two studs. */
   const M={R:Rg,T:Tg},cy=(a,b2,ra,rb,n,col)=>ca(gCyl(a,b2,ra,rb,n),col,M);
   ca(gRBox([0.004,0,-0.143],[0.027,0.031,0.015],0.011),C.grip,M);
   cy([0.004,-0.004,-0.157],[0.004,-0.004,-0.166],0.0075,0.006,10,[0.20,0.205,0.215]);ca(gRBox([0.004,-0.004,-0.169],[0.0045,0.0045,0.0045],0.0045),[0.30,0.31,0.33],M);   // the trim's switch
   cy([0.016,0.019,-0.157],[0.016,0.019,-0.164],0.0058,0.0052,10,[0.72,0.10,0.07]);                                                                                  // AP/SAS cut-out
   for(const [px,py] of [[-0.012,0.017],[-0.014,-0.019],[0.018,-0.02]])cy([px,py,-0.157],[px,py,-0.162],0.005,0.0045,8,[0.17,0.175,0.185]);
   ca(gRBox([-0.021,0,-0.15],[0.006,0.012,0.008],0.003),[0.70,0.12,0.09],M);                                                                                        // the guarded one at the back
   ca(gRBox([0.024,0,-0.105],[0.007,0.008,0.013],0.005),[0.22,0.225,0.24],M);                                                                                       // the trigger
   for(const z of [-0.03,-0.045,-0.06,-0.075,-0.09])ca(gRBox([0,0,z],[0.0222,0.0202,0.0022],0.002),[0.035,0.035,0.04],M);
   R3.m.cyc=c.upload(gl)[0];}
  {const c=new MB(),ca=(g,col,M)=>c.add(g.P,g.N,col,g.I,M);
   ca(gSweep([[0,0,0],[0.50,0,-0.11]],0.016,10,false),[0.12,0.12,0.13]);
   const Rh=rotY(-0.21),Th=[0.52,0,-0.115];ca(gRBox([0.02,0,0],[0.055,0.03,0.032],0.02),C.grip,{R:Rh,T:Th});
   ca(gRBox([0.04,0,-0.034],[0.008,0.008,0.004],0.003),[0.70,0.12,0.08],{R:Rh,T:Th});ca(gRBox([0.0,0,-0.034],[0.008,0.008,0.004],0.003),[0.85,0.65,0.10],{R:Rh,T:Th});
   ca(gRBox([0.077,0,0],[0.004,0.022,0.022],0.004),[0.30,0.31,0.33],{R:Rh,T:Th});
   /* (2.43.0) the two twist grips on the lever (engine 1 and 2) and the head's switches */
   for(const [t0,t1] of [[0.56,0.69],[0.72,0.85]]){const p=t=>[0.50*t,0,-0.11*t];ca(gCyl(p(t0),p(t1),0.0215,0.0215,14),[0.07,0.07,0.075]);for(let i=1;i<5;i++){const t=t0+(t1-t0)*i/5;ca(gCyl(p(t),p(t+0.006),0.0228,0.0228,14),[0.03,0.03,0.035]);}}
   {const M={R:Rh,T:Th};for(const [px,py,s] of [[-0.02,-0.014,1],[-0.02,0.014,-1],[0.058,-0.014,1]]){ca(gCyl([px,py,-0.032],[px,py,-0.036],0.0042,0.0036,8),[0.52,0.53,0.55],M);ca(gCyl([px,py,-0.036],[px+0.005*s,py,-0.049],0.0015,0.0023,8),[0.80,0.81,0.82],M);}
    ca(gCyl([0.058,0.014,-0.032],[0.058,0.014,-0.043],0.0065,0.0056,10),[0.115,0.12,0.13],M);ca(gCyl([0.02,0,-0.032],[0.02,0,-0.038],0.008,0.007,10),[0.20,0.205,0.215],M);}
   R3.m.coll=c.upload(gl)[0];}
  {const c=new MB(),ca=(g,col,M)=>c.add(g.P,g.N,col,g.I,M);   // the rotor brake's handle under the overhead console's front: along it when off, pulled down when on
   ca(gSweep([[0,0,0],[-0.11,0,-0.019]],0.008,8,false),[0.10,0.10,0.11]);ca(gRBox([-0.128,0,-0.021],[0.026,0.017,0.013],0.010),[0.86,0.68,0.10]);ca(gRBox([-0.128,0,-0.021],[0.006,0.0175,0.0135],0.004),[0.05,0.05,0.05]);
   R3.m.rbr=c.upload(gl)[0];}
  /* the textured faces: the T (three quads with the static texture, three with the moving parts over them), the pedestal's two slopes, the overhead's underside */
  const tq=(r,off)=>{const [x0,y0,w,h]=r;return [...ptP(x0,y0,off),...ptP(x0+w,y0,off),...ptP(x0+w,y0+h,off),...ptP(x0,y0+h,off)];};
  {const N=PNT;R3.m.ptS=[[[0,0],[N.C0,0],[N.C0,N.WL],[N.C0-N.LW,N.WL],[0,N.WH]],[[N.C0,0],[N.C1,0],[N.C1,N.H],[N.C0,N.H]],[[N.C1,0],[N.W,0],[N.W,N.WH],[N.C1+N.LW,N.WL],[N.C1,N.WL]]]   // (2.46.0) the wings are pentagons
     .map(pts=>({pts,m:texPoly(gl,[].concat(...pts.map(([a,c])=>ptP(a,c,0))),pts.length)}));}
  R3.m.ptD=['c','p','o'].map(id=>({id,m:texQuad(gl,tq([0,0,1,1],0.0008),[0,0,1,0,1,1,0,1])}));
  R3.tq=tq;
  {const lift=(p,n,d)=>vadd(p,vscl(n,d)),nA=vnorm([-0.09,0,-0.179]),nB=vnorm([-0.04,0,-0.64]),A0=2.159,A1=1.98,B1=1.34,w=0.145;
   const q=(x0,z0,x1,z1,n)=>[...lift([x0,-w,z0],n,0.001),...lift([x0,w,z0],n,0.001),...lift([x1,w,z1],n,0.001),...lift([x1,-w,z1],n,0.001)];
   R3.m.pedA=texQuad(gl,q(A0,0.30,A1,0.39,nA),[0,0,1,0,1,1,0,1]);R3.m.pedB=texQuad(gl,q(A1,0.39,B1,0.43,nB),[0,0,1,0,1,1,0,1]);
   const nO=vnorm([-0.135,0,0.795]),o=(x,y,z)=>lift([x,y,z],nO,0.001),ow=0.148;
   R3.m.ovh=texQuad(gl,[...o(1.205,-ow,-0.739),...o(1.205,ow,-0.739),...o(1.99,ow,-0.606),...o(1.99,-ow,-0.606)],[0,0,1,0,1,1,0,1]);}
  R3.ptTex=cpTexture(gl,true);R3.paTex=cpTexture(gl,true);R3.pedTex=cpTexture(gl,true);R3.ovTex=cpTexture(gl,true);
  if(typeof document!=='undefined'&&document.createElement){R3.panelCv=true;P3.key='';P3.ped='';
    const ov=cpTexUp(gl,R3.ovTex,ovTexDraw());setUV(R3.m.ovh,0,0,ov[0],ov[1]);}}
/* a power-of-two texture holding a canvas at its top left; returns the canvas's share of it (u, v) */
function cpTexUp(gl,tex,cv){let tw=1,th=1;while(tw<cv.width)tw*=2;while(th<cv.height)th*=2;gl.bindTexture(gl.TEXTURE_2D,tex);gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL,false);
  gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,tw,th,0,gl.RGBA,gl.UNSIGNED_BYTE,null);gl.texSubImage2D(gl.TEXTURE_2D,0,0,0,gl.RGBA,gl.UNSIGNED_BYTE,cv);gl.generateMipmap(gl.TEXTURE_2D);return [cv.width/tw,cv.height/th,tw,th];}
function setUV(m,u0,v0,u1,v1){const gl=R3.gl;gl.bindBuffer(gl.ARRAY_BUFFER,m.vt);gl.bufferData(gl.ARRAY_BUFFER,new Float32Array([u0,v0,u1,v0,u1,v1,u0,v1]),gl.DYNAMIC_DRAW);}
function setUVs(m,T){const gl=R3.gl;gl.bindBuffer(gl.ARRAY_BUFFER,m.vt);gl.bufferData(gl.ARRAY_BUFFER,new Float32Array(T),gl.DYNAMIC_DRAW);}
function setPos(m,P){const gl=R3.gl;gl.bindBuffer(gl.ARRAY_BUFFER,m.vp);gl.bufferData(gl.ARRAY_BUFFER,new Float32Array(P),gl.STATIC_DRAW);}
/* small drawing helpers for the pedestal and the overhead (canvas units: millimetres) */
function cpUnit(x,X,Y,w,h,lab){pnlRR(x,X,Y,w,h,4);x.fillStyle='#17181b';x.fill();x.strokeStyle='rgba(255,255,255,0.13)';x.lineWidth=0.8;x.stroke();
  for(const [sx,sy] of [[X+5,Y+5],[X+w-5,Y+5],[X+5,Y+h-5],[X+w-5,Y+h-5]])pnlScrew(x,sx,sy,1.6);if(lab)pnlLabel(x,lab,X+w/2,Y+7,4.2,'#9a9ea6');}
function cpKnob(x,X,Y,r){x.fillStyle='#0b0c0e';x.beginPath();x.arc(X,Y,r+1.5,0,7);x.fill();const g=x.createRadialGradient(X-r*0.35,Y-r*0.35,0.5,X,Y,r);g.addColorStop(0,'#7a7e85');g.addColorStop(1,'#1f2125');x.fillStyle=g;x.beginPath();x.arc(X,Y,r,0,7);x.fill();
  x.strokeStyle='rgba(0,0,0,0.5)';x.lineWidth=0.5;for(let i=0;i<14;i++){const a=i/14*2*Math.PI;x.beginPath();x.moveTo(X+Math.cos(a)*r*0.78,Y+Math.sin(a)*r*0.78);x.lineTo(X+Math.cos(a)*r,Y+Math.sin(a)*r);x.stroke();}}
function cpSeg(x,t,X,Y,size,col){x.font=`bold ${size}px "Courier New",monospace`;x.textAlign='center';x.textBaseline='middle';x.fillStyle=col||'#7ef08a';x.fillText(t,X,Y);}
function cpTog(x,X,Y){x.fillStyle='rgba(0,0,0,0.55)';x.beginPath();x.arc(X+0.6,Y+0.9,5.4,0,7);x.fill();x.fillStyle='#0c0d0f';x.beginPath();x.arc(X,Y,4.9,0,7);x.fill();x.fillStyle='#8d9096';x.beginPath();for(let i=0;i<6;i++){const a=i/6*2*Math.PI;x.lineTo(X+3.9*Math.cos(a),Y+3.9*Math.sin(a));}x.closePath();x.fill();x.fillStyle='#3a3c40';x.beginPath();x.arc(X,Y,2.3,0,7);x.fill();}
function cpLcd(x,X,Y,w,h){pnlRR(x,X-1.2,Y-1.2,w+2.4,h+2.4,2.5);x.fillStyle='#0a0b0d';x.fill();x.strokeStyle='rgba(255,255,255,0.10)';x.lineWidth=0.4;x.stroke();pnlRR(x,X,Y,w,h,1.4);x.fillStyle='#020403';x.fill();}
function cpKey(x,X,Y,w,h,t,s,c,tc){pnlRR(x,X,Y,w,h,1.2);x.fillStyle=c||'#2c2e33';x.fill();x.strokeStyle='rgba(0,0,0,0.75)';x.lineWidth=0.4;x.stroke();x.fillStyle='rgba(255,255,255,0.10)';x.fillRect(X+0.7,Y+0.5,w-1.4,0.7);if(t)pnlLabel(x,t,X+w/2,Y+h/2+0.2,s||3,tc||'#e6e8ec');}
function cpGrain(x,w,h,seed,n){let sd=seed;const rnd=()=>{sd=(sd*16807)%2147483647;return sd/2147483647;};for(let i=0;i<n;i++){const a=rnd();x.fillStyle=a<0.5?`rgba(255,255,255,${(a*0.05).toFixed(3)})`:`rgba(0,0,0,${((a-0.5)*0.12).toFixed(3)})`;x.fillRect(rnd()*w,rnd()*h,0.9,0.9);}}
/* the pedestal's top, 300 mm wide, 840 long from the panel back. (2.43.0) Drawn at 2.4 px a mm (1.2 until 2.42, and in light
   mode) and as densely as the aircraft's: on the steep part two GPS/COM/NAV units side by side and under them the two audio
   panels with their rows of small knobs; on the long part the autopilot's mode panel (lit with the modes), the COM and the
   VOR/ILS control heads, ADF and DME, the transponder, the intercom and the ELT, two blanking plates and the stowage with the
   checklist. A typical fit: every operator's pedestal differs. Its knobs and switches stand proud (buildCockpit takes their
   places from here: called with parts it draws nothing and fills them in, millimetres: kn [X,Y,r,h], tg [X,Y,lean]). */
function pedTexDraw(parts){const col=!!parts,k=col?1:gfxLite()?1.2:2.4;let x,cv=null;
  if(col)x=cpNullCtx();else{cv=P3.pedCv||(P3.pedCv=document.createElement('canvas'));cv.width=Math.round(300*k);cv.height=Math.round(840*k);x=cv.getContext('2d');x.setTransform(k,0,0,k,0,0);}
  const K=(X,Y,r,h)=>{cpKnob(x,X,Y,r);if(col)parts.kn.push([X,Y,r,h||r*1.4]);},T=(X,Y,s)=>{cpTog(x,X,Y);if(col)parts.tg.push([X,Y,s||1]);};
  const lab=(t,X,Y,s,c,al)=>pnlLabel(x,t,X,Y,s||3,c||'#c9ccd2',al),AMB='#ff9a3c',GRN='#8af08f';
  const g=x.createLinearGradient(0,0,0,840);g.addColorStop(0,'#26282c');g.addColorStop(1,'#202226');x.fillStyle=g;x.fillRect(0,0,300,840);cpGrain(x,300,840,17,3000);
  // the two GPS/COM/NAV units (the steep part): the frequencies, the map, the keys, the knobs
  [[6,['118.700','121.500','110.30','113.90']],[153,['122.800','119.100','114.70','108.90']]].forEach(([X0,f],u)=>{cpUnit(x,X0,6,141,90,null);
    cpLcd(x,X0+7,14,33,52);lab('COM',X0+9,18.5,2.6,'#7fd0ff','left');cpSeg(x,f[0],X0+23.5,25,5.6,'#eaf6ff');cpSeg(x,f[1],X0+23.5,32,5,'#62c8ff');lab('VLOC',X0+9,42.5,2.6,'#7fd0ff','left');cpSeg(x,f[2],X0+23.5,49,5.6,'#eaf6ff');cpSeg(x,f[3],X0+23.5,56,5,'#62c8ff');
    cpLcd(x,X0+44,14,72,52);x.save();pnlRR(x,X0+44,14,72,52,1.4);x.clip();x.fillStyle='#06131c';x.fillRect(X0+44,14,72,52);
    x.fillStyle='rgba(60,120,70,0.55)';x.beginPath();x.ellipse(X0+62+u*20,40,20,12,0.5,0,7);x.fill();x.fillStyle='rgba(40,90,150,0.6)';x.beginPath();x.ellipse(X0+100-u*30,56,16,7,-0.3,0,7);x.fill();
    x.strokeStyle='#e040c0';x.lineWidth=0.9;x.beginPath();x.moveTo(X0+50,62);x.lineTo(X0+80,42);x.lineTo(X0+110,20);x.stroke();x.strokeStyle='rgba(255,255,255,0.5)';x.lineWidth=0.4;x.beginPath();x.arc(X0+80,46,16,0,7);x.stroke();
    x.fillStyle='#ffffff';x.beginPath();x.moveTo(X0+80,42);x.lineTo(X0+77,49);x.lineTo(X0+83,49);x.closePath();x.fill();lab(u?'DTK 284':'TRK 360',X0+56,18,2.6,'#e8eef2');lab(u?'DIS 12.4':'GS 0 KT',X0+104,18,2.6,'#e8eef2');lab(u?'NAV':'MAP',X0+108,62,2.6,'#7ef08a');x.restore();
    ['RNG','DCT','MENU','CLR','ENT'].forEach((t,i)=>cpKey(x,X0+120,14+i*10.6,16,9,t,2.5));['CDI','OBS','MSG','FPL','PROC'].forEach((t,i)=>cpKey(x,X0+44+i*14.6,70,13,8,t,2.5));
    K(X0+19,81,6,9);K(X0+128,81,6.6,8);K(X0+128,81,4,14);});
  // the two audio panels: a row of six volume knobs, a row of four and the transmit selector, four keys
  [[6,'AUDIO · COPILOT'],[153,'AUDIO · PILOT']].forEach(([X0,t])=>{cpUnit(x,X0,100,141,94,null);lab(t,X0+70.5,106,3,'#9a9ea6');
    ['VHF 1','VHF 2','NAV 1','NAV 2','ADF','DME'].forEach((n,i)=>{K(X0+15+i*22.2,122,4.4,9);lab(n,X0+15+i*22.2,131.5,2.5);});
    ['ICS','VOX','MKR','PA'].forEach((n,i)=>{K(X0+15+i*22.2,150,4.4,9);lab(n,X0+15+i*22.2,159.5,2.5);});K(X0+114,150,8,10);lab('TX SEL',X0+114,163,2.5);
    ['HOT','EMER','SPKR','ISOL'].forEach((n,i)=>cpKey(x,X0+9+i*23,171,20,10,n,2.7,i===0?'#38463a':null,i===0?'#bfe8bf':null));cpKey(x,X0+104,171,28,10,'CALL',2.7);});
  // the autopilot's mode panel: SAS, ATT, HDG, ALT, IAS, HOV, VS, lit when on
  {cpUnit(x,8,202,284,66,null);lab('AFCS',22,208.5,3.2,'#9a9ea6');const m=[['SAS',cfg.sas!==false],['ATT',!!cfg.attHold],['HDG',!!(AFCS.hdg||cfg.hdgHold)],['ALT',!!AFCS.alt],['IAS',!!AFCS.ias],['HOV',!!AFCS.hov],['VS',!!AFCS.vs]];
   m.forEach(([t,on],i)=>{const X=15+i*33.4;pnlRR(x,X,214,29,34,2.5);x.fillStyle='#2a2c31';x.fill();x.strokeStyle='rgba(0,0,0,0.6)';x.lineWidth=0.5;x.stroke();pnlRR(x,X+3.5,218,22,8,1.5);x.fillStyle=on?'#7ef08a':'#1d2a1f';x.fill();pnlLabel(x,t,X+14.5,238,5.6,'#e8eaee');});
   K(268,232,8.5,11);lab('ALT A',268,246,2.6);lab('PUSH SYNC',268,251,2.2,'#8a8e96');cpKey(x,252,252,32,10,'TEST',2.7);}
  // the control heads: the active frequency large, the standby small, the transfer key, the double knob
  const head=(X0,Y,t,a,s)=>{lab(t,X0+8,Y+4.5,2.9,'#9a9ea6','left');cpLcd(x,X0+2,Y+10,84,31);cpSeg(x,a,X0+32,Y+26,11.5,AMB);lab('STBY',X0+70,Y+17,2.3,'#7a5a3a');cpSeg(x,s,X0+70,Y+30,5,AMB);
    cpKey(x,X0+90,Y+10,15,13,'\u21C4',4.6);cpKey(x,X0+90,Y+27,15,13,'CH',2.6);K(X0+119,Y+26,8,9);K(X0+119,Y+26,4.6,15);};
  cpUnit(x,8,272,284,58,null);head(12,275,'VHF COM 1','118.700','121.500');head(152,275,'VHF COM 2','122.800','119.100');
  cpUnit(x,8,334,284,58,null);head(12,337,'VOR / ILS 1','110.30','113.90');head(152,337,'VOR / ILS 2','114.70','108.90');
  cpUnit(x,8,396,284,58,null);head(12,399,'ADF','0350.0','0412.5');
  {lab('DME',160,403.5,2.9,'#9a9ea6','left');cpLcd(x,154,409,84,31);cpSeg(x,'12.4',180,425,11.5,AMB);lab('NM',204,430,2.6,'#b06a2c');cpSeg(x,'118',224,421,5.4,AMB);lab('KT',224,429,2.3,'#b06a2c');
   ['N1','HLD','N2'].forEach((t,i)=>cpKey(x,244,409+i*10.6,18,9,t,2.5));K(275,425,6,9);}
  // the transponder
  {cpUnit(x,8,458,284,62,null);lab('XPDR',20,464.5,2.9,'#9a9ea6','left');cpLcd(x,14,470,92,40);cpSeg(x,'7000',52,490,17,GRN);cpSeg(x,'ALT',90,481,4.6,GRN);cpSeg(x,'FL012',90,499,4,'#4fb85a');
   for(let i=0;i<8;i++)cpKey(x,114+(i%4)*19,470+Math.floor(i/4)*21,16,18,String(i),5);cpKey(x,192,470,24,18,'IDT',3.2,'#39424c');cpKey(x,192,491,24,18,'VFR',3.2);K(252,490,9,10);
   ['OFF','SBY','ON','ALT'].forEach((t,i)=>{const a=(-150+i*40)*Math.PI/180;lab(t,252+17*Math.sin(a),490-17*Math.cos(a),2.3);});}
  // the intercom and the ELT
  {cpUnit(x,8,524,284,60,null);lab('ICS',20,530.5,2.9,'#9a9ea6','left');['HOT MIC','VOX','CALL'].forEach((t,i)=>{T(32+i*30,558,i===1?-1:1);lab(t,32+i*30,543,2.4);});
   K(128,556,6,9);lab('ICS VOL',128,569,2.4);K(156,556,6,9);lab('SQL',156,569,2.4);
   pnlRR(x,186,538,48,40,2.5);x.fillStyle='#3a1210';x.fill();x.strokeStyle='#b3261e';x.lineWidth=0.8;x.stroke();lab('ELT',210,544,3,'#ffd0c8');T(210,560,-1);lab('ON · ARM · TEST',210,573,2.1,'#ffd0c8');
   x.fillStyle='#5a1712';x.beginPath();x.arc(252,558,4.5,0,7);x.fill();x.strokeStyle='#0a0a0a';x.lineWidth=0.8;x.stroke();lab('XMIT',252,569,2.4);}
  // two blanking plates, one with the 28 V socket
  {cpUnit(x,8,588,139,46,null);cpUnit(x,153,588,139,46,null);x.fillStyle='#07080a';x.beginPath();x.arc(222,611,10,0,7);x.fill();x.strokeStyle='#5d6066';x.lineWidth=1.4;x.stroke();x.fillStyle='#1c1d20';x.beginPath();x.arc(222,611,5,0,7);x.fill();lab('28 V DC  10 A',222,627,2.5);}
  // the stowage at the back: the checklist and a folded chart in it
  {cpUnit(x,8,638,284,194,null);pnlRR(x,20,650,260,172,5);x.fillStyle='#0b0c0e';x.fill();x.strokeStyle='rgba(255,255,255,0.10)';x.lineWidth=0.8;x.stroke();
   x.save();x.translate(96,738);x.rotate(-0.07);x.fillStyle='#d9d4bf';x.fillRect(-58,-72,116,144);x.fillStyle='#c8b23a';x.fillRect(-58,-72,116,20);pnlLabel(x,'EC135 P2+',0,-62,6,'#1a1a1a');pnlLabel(x,'NORMAL PROCEDURES',0,-44,4.2,'#333');
   x.fillStyle='rgba(40,40,40,0.55)';for(let i=0;i<13;i++)x.fillRect(-48,-34+i*7.6,60+((i*37)%34),1.1);x.restore();
   x.save();x.translate(212,742);x.rotate(0.10);x.fillStyle='#c9d6c2';x.fillRect(-44,-66,88,132);x.strokeStyle='rgba(70,110,150,0.6)';x.lineWidth=0.8;x.beginPath();x.moveTo(-40,-20);x.bezierCurveTo(-10,-40,10,10,40,-8);x.stroke();
   x.strokeStyle='rgba(150,60,60,0.5)';x.beginPath();x.arc(4,18,22,0,7);x.stroke();x.strokeStyle='rgba(0,0,0,0.18)';x.beginPath();x.moveTo(0,-66);x.lineTo(0,66);x.moveTo(-44,0);x.lineTo(44,0);x.stroke();x.restore();}
  return col?parts:cv;}
function pedKey(){return [cfg.sas!==false,!!cfg.attHold,!!(AFCS.hdg||cfg.hdgHold),!!AFCS.alt,!!AFCS.ias,!!AFCS.hov,!!AFCS.vs,gfxLite()].join('');}
/* the overhead console's underside, 300 mm wide and 800 long (its top edge the rear end, so it reads with the head back).
   (2.43.0) As in the aircraft (a photograph of the panel): the circuit breakers in long slots that run fore and aft, four slots a
   side, two banks, each slot outlined and its bus named, every breaker labelled; system I on the left, II on the right. Towards
   the windshield the switch panel: tests, fuel pumps, avionics masters and inverter, lights and pitot heating, the dimmers; beside
   it the rotor brake's slot. The breakers (cb [X,Y]), the switches and the knobs stand proud (see pedTexDraw). Until 2.42: seven
   rows of six breakers across. */
function ovTexDraw(parts){const col=!!parts,k=col?1:gfxLite()?1.2:2.4;let x,cv=null;
  if(col)x=cpNullCtx();else{cv=document.createElement('canvas');cv.width=Math.round(300*k);cv.height=Math.round(800*k);x=cv.getContext('2d');x.setTransform(k,0,0,k,0,0);}
  const K=(X,Y,r,h)=>{cpKnob(x,X,Y,r);if(col)parts.kn.push([X,Y,r,h||r*1.4]);},T=(X,Y,s)=>{cpTog(x,X,Y);if(col)parts.tg.push([X,Y,s||1]);};
  const LN='#cfe9d6',lab=(t,X,Y,s,c,al)=>pnlLabel(x,t,X,Y,s||2.6,c||LN,al);
  x.fillStyle='#1b1c1f';x.fillRect(0,0,300,800);cpGrain(x,300,800,23,2800);
  const BUS=[[['ESS BUS I',['FADEC','START','IGN','FUEL-V','HYD-P','WARN','CAD','VEMD','FIRE-E','N2']],['SHED BUS I',['PITOT','HTR-CP','LDG LT','POS LT','TRIM','P/R SAS','WIPER','VENT','CKPT LT','BLW']],
     ['AVIONIC ESS I',['AP 1','ADC 1','AHRS 1','FCDM 1','PFD 1','ND 1','ICS 1','COM 1','NAV 1','XPDR']],['AVIONIC SHED I',['GPS 1','MKR','ADF','RAD ALT','DME','MFD','DTS','AUX 1','AUX 2','SPARE']],
     ['BATT BUS',['STBY HOR','ELT','HOR BAT','FUZZ','EMER LT','CLOCK','FLOATS','FDR','CVR','UMS']],['AC BUS I',['INV 1','AC SPLY','26 V','115 V','XFER-F','PRIME 1','GEN 1','BUS TIE','SYNC','SPARE']]],
    [['ESS BUS II',['FADEC','START','IGN','FUEL-V','HYD-P','WARN','CAD','VEMD','FIRE-D','N2']],['SHED BUS II',['PITOT','HTR-PL','LDG LT','A-COLL','INSTR LT','YAW SAS','MAST MM','PAX BLW','CARGO','HTG']],
     ['AVIONIC ESS II',['AP 2','ADC 2','AHRS 2','FCDM 2','PFD 2','ND 2','ICS 2','COM 2','NAV 2','DME']],['AVIONIC SHED II',['GPS 2','VOR 2','ILS 2','XPDR 2','SAT COM','MOV MAP','EFB','USB','AUX','SPARE']],
     ['AC BUS II',['INV 2','AC SPLY','26 V','115 V','XFER-A','PRIME 2','GEN 2','BUS TIE','SYNC','SPARE']],['MISSION',['HOIST','HOOK','SRCH LT','FLIR','NVG','PA','SIREN','CABIN LT','CAMERA','SPARE']]]];
  for(let h=0;h<2;h++)for(let bk=0;bk<2;bk++){const X0=h?154:8,Y0=bk?286:30;pnlRR(x,X0,Y0-22,138,250,4);x.fillStyle='#17181b';x.fill();x.strokeStyle='rgba(255,255,255,0.10)';x.lineWidth=0.6;x.stroke();
    for(const [sx,sy] of [[X0+4,Y0-18],[X0+134,Y0-18],[X0+4,Y0+224],[X0+134,Y0+224]])pnlScrew(x,sx,sy,1.5);
    for(let j=0;j<3;j++){const [nm,list]=BUS[h][bk*3+j],Xc=X0+12+j*44;lab(nm,Xc+13,Y0-12,2.7);x.strokeStyle=LN;x.lineWidth=0.5;x.beginPath();x.moveTo(Xc-6,Y0-5);x.lineTo(Xc-6,Y0-7.5);x.lineTo(Xc+33,Y0-7.5);x.lineTo(Xc+33,Y0-5);x.stroke();
      pnlRR(x,Xc-7.5,Y0-1,15,222,7.5);x.fillStyle='#101113';x.fill();x.strokeStyle=LN;x.lineWidth=0.6;x.stroke();
      for(let i=0;i<10;i++){const Y=Y0+12+i*21.8;x.fillStyle='#06070a';x.beginPath();x.arc(Xc,Y,6.2,0,7);x.fill();x.strokeStyle='#e8e8e4';x.lineWidth=0.9;x.beginPath();x.arc(Xc,Y,5.4,0,7);x.stroke();
        if(col)parts.cb.push([Xc,Y]);lab(list[i],Xc+9.5,Y-0.8,2.5,LN,'left');lab(String([5,7.5,10,3,15,2,25][(i*3+j+h+bk)%7]),Xc+9.5,Y+3.2,1.9,'#8fa697','left');}}}
  x.strokeStyle='rgba(255,255,255,0.12)';x.lineWidth=0.8;x.beginPath();x.moveTo(150,6);x.lineTo(150,540);x.stroke();lab('SYSTEM I',77,4.5,2.8,'#9fb5a6');lab('SYSTEM II',223,4.5,2.8,'#9fb5a6');
  // the switch panel towards the windshield
  const row=(Y,ttl,list)=>{pnlRR(x,72,Y,220,42,3);x.fillStyle='#17181b';x.fill();x.strokeStyle=LN;x.lineWidth=0.5;x.stroke();x.fillStyle='#17181b';x.fillRect(80,Y-2,ttl.length*1.95+6,4);lab(ttl,83,Y,2.8,LN,'left');
    list.forEach(([t,s],i)=>{const X=98+i*54;T(X,Y+19,s);lab(t,X,Y+33,2.6);lab(s<0?'OFF':'ON',X+11,Y+13,2,'#8fa697');});};
  row(550,'TEST',[['FIRE E/W',-1],['WARN UNIT',-1],['HYD',-1],['LAMP',-1]]);row(598,'FUEL PUMPS',[['PRIME I',-1],['PRIME II',-1],['XFER F',1],['XFER A',1]]);
  row(646,'ELECTRICAL',[['AVIO MSTR I',1],['AVIO MSTR II',1],['INVERTER',1],['BUS TIE',1]]);row(694,'LIGHTS · PITOT',[['A-COLL',1],['POS',1],['PITOT I',-1],['PITOT II',-1]]);
  {pnlRR(x,72,742,220,48,3);x.fillStyle='#17181b';x.fill();x.strokeStyle=LN;x.lineWidth=0.5;x.stroke();['INSTR','CONSOLE','CKPT','VENT'].forEach((t,i)=>{K(98+i*54,762,8,10);lab(t,98+i*54,780,2.6);});}
  {cpUnit(x,8,548,58,242,null);x.fillStyle='#07080a';pnlRR(x,30,560,14,218,5);x.fill();pnlLabel(x,'ROTOR',37,660,4.4,'#ffb300');pnlLabel(x,'BRAKE',37,667,4.4,'#ffb300');pnlLabel(x,'PULL',21,600,3.4,'#c9ccd1');}
  return col?parts:cv;}
/* the panel's resolution: texels a nominal pixel, from the screen's (about 0.75 m to the panel) */
function panel3dK(){const dpr=typeof devicePixelRatio==='number'&&devicePixelRatio>0?devicePixelRatio:1;let f=(R3.h||800)*dpr/2/Math.tan((R3.cam&&R3.cam.fov||1.3)/2)*0.001/0.78;
  f*=P3_K;return gfxLite()?1:f>1.6?2:f>1.1?1.5:1;}   // texels per nominal pixel
/* the T's textures: the static one when the resolution or the profile changes; the moving parts' rectangles at 30 Hz, the
   copilot's at 10 (15 and 5 in light mode, 4 and 2 in the side views); the pedestal when one of its lamps changes */
function panel3dTick(){const gl=R3.gl;if(!R3.panelCv||!R3.ptTex)return;const k=panel3dK(),L=panelLayoutT(),key=[k,!!L.real,cfg.hud!==false].join('|'),t=R3.time;
  if(key!==P3.key){P3.key=key;P3.k=k;P3.ks=Math.min(k,2048/PNT.W);P3.L=L;
    const st=panelStaticT(L,P3.ks),su=cpTexUp(gl,R3.ptTex,st);P3.tw=su[2];P3.th=su[3];
    for(const q of R3.m.ptS)setUVs(q.m,[].concat(...q.pts.map(([a,c])=>[a*P3.ks/P3.tw,c*P3.ks/P3.th])));
    let aw=1,ah=1;while(aw<L.AW*k)aw*=2;while(ah<L.AH*k)ah*=2;P3.aw=aw;P3.ah=ah;gl.bindTexture(gl.TEXTURE_2D,R3.paTex);gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,aw,ah,0,gl.RGBA,gl.UNSIGNED_BYTE,null);
    for(const q of R3.m.ptD){const d=L.dyn.find(e=>e.id===q.id),cv=P3.cv[q.id]||(P3.cv[q.id]=document.createElement('canvas'));cv.width=Math.ceil(d.r[2]*k);cv.height=Math.ceil(d.r[3]*k);
      q.ax=Math.round(d.a[0]*k);q.ay=Math.round(d.a[1]*k);q.d=d;setPos(q.m,R3.tq(d.r,0.0008));setUV(q.m,q.ax/aw,q.ay/ah,(q.ax+cv.width)/aw,(q.ay+cv.height)/ah);}
    P3.T=P3.To=-1;}
  const lite=gfxLite(),side=VIEW.side,due=t-P3.T>=0.75/(side?4:lite?15:30)||t<P3.T||P3.T<0,dueO=t-P3.To>=0.75/(side?2:lite?5:10)||t<P3.To||P3.To<0;
  if(due||dueO){const st=PANEL.tCv,ks=P3.ks;let up=false;if(due)panelN2Step();
    for(const q of R3.m.ptD){if(q.id==='o'?!dueO:!due)continue;const cv=P3.cv[q.id],x=cv.getContext('2d'),r=q.d.r;x.setTransform(1,0,0,1,0,0);
      x.drawImage(st,r[0]*ks,r[1]*ks,r[2]*ks,r[3]*ks,0,0,r[2]*k,r[3]*k);x.setTransform(k,0,0,k,-r[0]*k,-r[1]*k);panelDynT(x,P3.L,q.id,k);x.setTransform(1,0,0,1,0,0);
      gl.bindTexture(gl.TEXTURE_2D,R3.paTex);gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL,false);gl.texSubImage2D(gl.TEXTURE_2D,0,q.ax,q.ay,gl.RGBA,gl.UNSIGNED_BYTE,cv);up=true;}
    if(up){gl.bindTexture(gl.TEXTURE_2D,R3.paTex);gl.generateMipmap(gl.TEXTURE_2D);}if(due)P3.T=t;if(dueO)P3.To=t;}
  const pk=pedKey();if(pk!==P3.ped){P3.ped=pk;const pu=cpTexUp(gl,R3.pedTex,pedTexDraw()),fa=200/840;setUV(R3.m.pedA,0,0,pu[0],pu[1]*fa);setUV(R3.m.pedB,0,pu[1]*fa,pu[0],pu[1]);}}
/* The cockpit has its own near plane of 2 cm, so the frame 0.2-1.5 m from
   the eye is sharp without costing the scenery its depth precision (the
   scene's near plane is 1 m). With a 24-bit depth buffer it is drawn
   first, into the front 1 % of the depth range (the scene gets the rest),
   so the ground and the sky behind the panel and the frame are never
   shaded; with 16 bits it is drawn last over a cleared depth buffer, as
   before 2.3. */
function cockpitVP(){const c=R3.cam;return m4mul(m4persp(c.fov,R3.w/R3.h,0.02,60),m4view(c.pos,c.f,c.u));}
function drawCockpit(){
  const gl=R3.gl,R=qmat(S.q);if(!R3.m.cockpit)return;
  const keep=R3.vp;R3.vp=cockpitVP();
  const M=m4model(R,S.pos),pr=R3.pr.cpt||R3.pr.lit;for(const m of R3.m.cockpit)drawMesh(pr,m,M);
  {const ro=R3.m.relO&&(cfg.realPanel?R3.m.relO.real:cfg.hud!==false?R3.m.relO.train:null);if(ro)drawMesh(pr,ro,M);}   // (2.45.0) the other wing's bezels, as the profile has it
  /* (2.26.3) the pedals show the feet's push from the datum: trimmed, both stand level at the bottom of the view. Drawn at their
     true place, the torque's left pedal in the hover stood forward and the right one back, lower in the picture and cut more by
     its bottom edge (the true position: the HUD's pedal bar) */
  {const a=-0.42*clamp(S.ctl.ped-TRIM.ped,-1,1),pv=R3.pedPivot;   // (2.43.0) the levers turn about the carrier: 24° at full travel, the tread 4.5 cm
   for(const [m,sg] of R3.m.pedals){const Ry=rotY(a*sg);drawMesh(pr,m,m4model(mmul(R,Ry),vadd(S.pos,mrot(R,vsub(pv,mrot(Ry,pv))))));}}
  /* (2.29.0) the cyclics lean with the stick (11.5° at full travel), the collectives rise with the lever (±8.6° about its middle) */
  const Rc=mmul(R,mmul(rotY(-0.20*clamp(S.ctl.lon,-1,1)),rotX(0.20*clamp(S.ctl.lat,-1,1)))),Rk=mmul(R,rotY(0.30*(clamp(S.ctl.col,0,1)-0.5)));
  for(const yc of [0.42,-0.42])drawMesh(pr,R3.m.cyc,m4model(Rc,vadd(S.pos,mrot(R,[1.95,yc,0.60]))));
  for(const yk of [0.19,-0.69])drawMesh(pr,R3.m.coll,m4model(Rk,vadd(S.pos,mrot(R,[1.22,yk,0.36]))));
  {const tb=S.eng.brake?1:0,dt=clamp(R3.time-(P3.bt===undefined?R3.time:P3.bt),0,0.2);P3.bt=R3.time;P3.brk=approach(P3.brk===undefined?tb:P3.brk,tb,dt*2.5);   // the rotor brake's handle, pulled down 40° when on
   drawMesh(pr,R3.m.rbr,m4model(mmul(R,rotY(0.70*P3.brk)),vadd(S.pos,mrot(R,[1.955,-0.112,-0.600]))));}
  if(R3.panelCv){panel3dTick();for(const q of R3.m.ptS)drawTexMesh(q.m,R3.ptTex,M);for(const q of R3.m.ptD)drawTexMesh(q.m,R3.paTex,M);
    drawTexMesh(R3.m.pedA,R3.pedTex,M,0.92);drawTexMesh(R3.m.pedB,R3.pedTex,M,0.92);drawTexMesh(R3.m.ovh,R3.ovTex,M,0.75);}
  R3.vp=keep;
}
function drawTexMesh(m,tex,M,shade){const gl=R3.gl,pr=R3.pr.tex,sh=shade||1;gl.useProgram(pr.p);
  gl.bindBuffer(gl.ARRAY_BUFFER,m.vp);gl.enableVertexAttribArray(pr.a.aP);gl.vertexAttribPointer(pr.a.aP,3,gl.FLOAT,false,0,0);
  gl.bindBuffer(gl.ARRAY_BUFFER,m.vt);gl.enableVertexAttribArray(pr.a.aT);gl.vertexAttribPointer(pr.a.aT,2,gl.FLOAT,false,0,0);
  gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,m.ib);gl.uniformMatrix4fv(pr.u.uMVP,false,m4mul(R3.vp,M));gl.uniform1f(pr.u.uAlpha,1);gl.uniform3fv(pr.u.uTint,(R3.ambC||[1,1,1]).map(v=>(0.55+0.45*Math.min(1,v))*sh));
  gl.activeTexture(gl.TEXTURE0);gl.bindTexture(gl.TEXTURE_2D,tex);gl.uniform1i(pr.u.uTex,0);gl.disable(gl.CULL_FACE);gl.drawElements(gl.TRIANGLES,m.n,gl.UNSIGNED_SHORT,0);gl.enable(gl.CULL_FACE);
  gl.disableVertexAttribArray(pr.a.aT);}
function drawCockpitGlass(){   // the roof windows' tint, transparent: after the scene
  const gl=R3.gl;if(!R3.m.cockpitGlass)return;const keep=R3.vp;R3.vp=cockpitVP();
  gl.enable(gl.BLEND);gl.blendFunc(gl.SRC_ALPHA,gl.ONE_MINUS_SRC_ALPHA);gl.depthMask(false);drawMesh(R3.pr.lit,R3.m.cockpitGlass,m4model(qmat(S.q),S.pos),0.55);gl.depthMask(true);gl.disable(gl.BLEND);
  R3.vp=keep;}
/* ---- near the ground: rotor-wash particles ----
   The surface types come from the ground shader's own hash, replicated
   here, so dust rises off ploughed and cropped fields, spray off the lake
   and a little grit off the pad. (2.0 to 2.1 also grew grass tufts and
   stones in a patch that followed the aircraft; seen from the cockpit they
   popped up as little cones, 'mini trees', and were removed in 2.2.) */
/* (2.17.2) No discard: a shader that discards keeps many GPUs from testing the depth before it runs, so every
   sprite was shaded also where the panel or the floor hides it; the corners are alpha 0 now (the particles do
   not write depth, so nothing changes in the picture). At most 128 px (was 256), and faded out within 1.5-4 m
   of the eye, where a sprite of dust filled a quarter of the screen. */
const VS_PART=`attribute vec3 aP;attribute vec4 aC;uniform mat4 uMVP;uniform float uScale;varying vec4 vC;varying float vF;
void main(){vec4 c=uMVP*vec4(aP,1.0);gl_Position=c;gl_PointSize=clamp(aC.a*uScale/max(c.w,0.5),1.0,128.0);vC=aC;vF=smoothstep(1.5,4.0,c.w);}`;
const FS_PART=`${GLSL_PREC}varying vec4 vC;varying float vF;uniform float uAlpha;void main(){vec2 q=gl_PointCoord-0.5;float r=dot(q,q)*4.0;gl_FragColor=vec4(vC.rgb,max(0.0,1.0-r)*uAlpha*vF);}`;
const NG={parts:null,pBuf:null,cBuf:null,n:0};
/* the shader's hash in single precision, step by step: near the wrap (mod 4096) it amplifies rounding a
   few thousand times, so double precision would paint different fields than the GPU does */
function ngHash(x,y){const F=Math.fround,fr=v=>v-Math.floor(v);x=((x%4096)+4096)%4096;y=((y%4096)+4096)%4096;
  let a=F(fr(F(x*F(0.1031)))),b=F(fr(F(y*F(0.1030)))),c=F(fr(F(x*F(0.0973))));
  const dd=F(F(a*F(b+33.33))+F(b*F(c+33.33))+F(c*F(a+33.33)));a=F(a+dd);b=F(b+dd);c=F(c+dd);return fr(F(F(a+b)*c));}
/* (2.33.0) The field the ground shader paints at a place (FS_GND: 90 m cells, whole, halved or quartered, each piece its
   crop by a hash): its kind, its corner and size, the direction of its rows. For what stands on the fields (the bales on
   the stubble, the tractor on the ploughed land, the herds on the meadows). */
function gndHash(x,y){const F=Math.fround,fr=v=>F(v-Math.floor(v));x=F(x);y=F(y);x=F(x-4096*Math.floor(x/4096));y=F(y-4096*Math.floor(y/4096));   // the shader's h(), step by step in single precision (ngHash takes its arguments in double: one hash in seven comes out different)
  let a=fr(F(x*F(0.1031))),b=fr(F(y*F(0.1030))),c=fr(F(x*F(0.0973)));const k=F(33.33),dd=F(F(F(a*F(b+k))+F(b*F(c+k)))+F(c*F(a+k)));a=F(a+dd);b=F(b+dd);c=F(c+dd);return fr(F(F(a+b)*c));}
function fieldAt(n,e){const cn=Math.floor(n/90),ce=Math.floor(e/90),sp=gndHash(cn+1.9,ce+1.9),kn=sp<0.3?1:sp<0.5?2:sp<0.7?1:2,ke=sp<0.5?1:2;
  const pn=Math.floor((n/90-cn)*kn),pe=Math.floor((e/90-ce)*ke),qn=cn*4+pn,qe=ce*4+pe,r1=gndHash(qn+0.3,qe+0.3),r2=gndHash(qn+3.7,qe+3.7);
  const far=(v,T)=>v>0.012&&v<0.988&&T.every(t=>Math.abs(v-t)>0.012),safe=far(sp,[0.3,0.5,0.7])&&far(r1,[0.40,0.55,0.67,0.75,0.83,0.92]);   // safe: no threshold within reach of a GPU's rounding (a product fused or not moves the hash by some thousandths)
  return {r1,r2,safe,n0:cn*90+pn*90/kn,e0:ce*90+pe*90/ke,sn:90/kn,se:90/ke,rowsE:r2<0.5,kind:r1<0.40?'meadow':r1<0.55?'green':r1<0.67?'grain':r1<0.75?'stubble':r1<0.83?'maize':r1<0.92?'plough':'fallow'};}
function fieldOpen(n,e){const g=groundH(n,e);return g<55&&g>0.3&&forestD(n,e)<0.47&&Math.hypot(groundH(n+4,e)-g,groundH(n,e+4)-g)/4<0.10&&!treeBlocked(n,e,6)&&!inWater(n,e)&&ngSurface(n,e)!=='paved'&&!nearFarm(n,e,40)&&!nearHamlet(n,e,30)&&Math.hypot(n-380,e-590)>160;}   // open farmland: low, not steep, no forest, road, water or settlement
function ngSurface(n,e){   // what the ground shader paints here: 'paved', 'water', 'grass', 'crop', 'plough'
  const seg=(px,py,ax,ay,bx,by)=>{const pax=px-ax,pay=py-ay,bax=bx-ax,bay=by-ay;const t=clamp((pax*bax+pay*bay)/(bax*bax+bay*bay),0,1);return Math.hypot(pax-bax*t,pay-bay*t);};
  if(seg(n,e,-900,-150,-100,-150)<10.5||seg(n,e,-100,-150,-40,-150)<5.5||seg(n,e,-40,-150,-40,-50)<5.5||(Math.abs(n)<40.5&&Math.abs(e)<60.5)||seg(n,e,-1500,-300,1500,-300)<4||seg(n,e,280,-1500,280,1500)<4)return 'paved';
  for(const b of BUILDINGS)if(Math.abs(n-b.n)<b.w+12&&Math.abs(e-b.e)<b.l+2)return 'paved';
  if(inWater(n,e))return 'water';
  {const T=TERRAIN.town;if(n>T.n0&&n<T.n1&&e>T.e0&&e<T.e1)return 'paved';}
  const fd=ngVn(n/260+9.2,e/260+4.4);if(fd>0.58)return 'grass';   // forest floor
  const r1=ngHash(Math.floor(n/45),Math.floor(e/45));return r1<0.55?'grass':r1<0.85?'crop':'plough';}
function ngVn(x,y){const i=Math.floor(x),j=Math.floor(y);let fx=x-i,fy=y-j;fx=fx*fx*(3-2*fx);fy=fy*fy*(3-2*fy);const a=ngHash(i,j),b=ngHash(i+1,j),c=ngHash(i,j+1),d=ngHash(i+1,j+1);return (a+(b-a)*fx)*(1-fy)+(c+(d-c)*fx)*fy;}
function ngInit(gl){R3.pr.part=glProg(gl,VS_PART,FS_PART);
  NG.parts=[];for(let i=0;i<500;i++)NG.parts.push({life:0});NG.pBuf=gl.createBuffer();NG.cBuf=gl.createBuffer();NG.rng=makeRng(11);}
/* Downwash at the ground: where the wake lands (under the hub, carried by
   the wind), how strong (thrust over weight, fading out by ~2.5 rotor
   diameters) and how wide. Shared by the ground ripples and
   particles. */
function ngWash(){const st=S.rot,R=qmat(S.q),hub=vadd(S.pos,mrot(R,H.rotor.hub));const hg=terrainH(hub[0],hub[1]),hh=-hub[2]-hg;
  const k=st.Om>20?clamp(st.T/(S.m*9.81),0,1.3)*clamp(1-hh/26,0,1):0;const drift=vscl([S.wind[0],S.wind[1],0],clamp(hh/10,0,1.5));
  return [hub[0]+drift[0],hub[1]+drift[1],k,H.rotor.R*(0.9+0.12*Math.max(hh,0))];}
function ngDraw(dt){const gl=R3.gl,w=R3.wash;if(!R3.pr.part)return;
  // particles: dust off dry fields, spray off water, a little grit on paved ground
  const rng=NG.rng,ps=NG.parts;const k=w[2];
  if(k>0.05&&!UI.paused&&!UI.freeze){const lite=gfxLite();let spawn=k*k*(dt*900)*(lite?0.4:1);
    for(let ip=0;ip<(lite?200:ps.length);ip++){const p=ps[ip];if(spawn<1&&rng()>spawn)break;if(p.life>0)continue;spawn--;
      const a=rng()*2*Math.PI,r=w[3]*(0.5+0.8*rng()),n=w[0]+Math.cos(a)*r,e=w[1]+Math.sin(a)*r;const sf=ngSurface(n,e);
      const col=sf==='water'?[0.92,0.95,0.97]:sf==='plough'?[0.55,0.45,0.33]:sf==='crop'?[0.62,0.58,0.42]:sf==='paved'?[0.70,0.70,0.68]:[0.50,0.52,0.38];
      const amt=sf==='water'?1:sf==='plough'?1:sf==='crop'?0.6:sf==='paved'?0.15:0.25;if(rng()>amt)continue;
      const v=(5+7*rng())*k;Object.assign(p,{pos:[n,e,-terrainH(n,e)-0.2],vel:[Math.cos(a)*v,Math.sin(a)*v,-(0.8+2.0*rng())*k],life:1.2+1.6*rng(),age:0,col,size:sf==='water'?0.5:0.7});}}
  let n=0;const P=[],C=[];
  for(const p of ps){if(p.life<=0)continue;if(!UI.paused&&!UI.freeze){p.age+=dt;if(p.age>p.life){p.life=0;continue;}const dr=Math.exp(-dt*1.2);p.vel=[p.vel[0]*dr+(R3.windXY?R3.windXY[0]:0)*dt*0.8,p.vel[1]*dr+(R3.windXY?R3.windXY[1]:0)*dt*0.8,p.vel[2]*dr+dt*0.6];p.pos=vadd(p.pos,vscl(p.vel,dt));
      const g=-terrainH(p.pos[0],p.pos[1]);if(p.pos[2]>g-0.05){p.pos[2]=g-0.05;p.vel[2]=-Math.abs(p.vel[2])*0.3;}}
    const f=p.age/p.life;P.push(...p.pos);C.push(p.col[0],p.col[1],p.col[2],p.size*(1+2.5*f));n++;p.alpha=(1-f)*Math.min(1,p.age*4);}
  if(n){const pr=R3.pr.part;gl.useProgram(pr.p);gl.bindBuffer(gl.ARRAY_BUFFER,NG.pBuf);gl.bufferData(gl.ARRAY_BUFFER,new Float32Array(P),gl.DYNAMIC_DRAW);gl.enableVertexAttribArray(pr.a.aP);gl.vertexAttribPointer(pr.a.aP,3,gl.FLOAT,false,0,0);
    gl.bindBuffer(gl.ARRAY_BUFFER,NG.cBuf);gl.bufferData(gl.ARRAY_BUFFER,new Float32Array(C),gl.DYNAMIC_DRAW);gl.enableVertexAttribArray(pr.a.aC);gl.vertexAttribPointer(pr.a.aC,4,gl.FLOAT,false,0,0);
    gl.uniformMatrix4fv(pr.u.uMVP,false,R3.vp);gl.uniform1f(pr.u.uScale,(R3.ph||R3.h)*0.9/Math.tan(R3.cam.fov/2)*0.5);gl.uniform1f(pr.u.uAlpha,0.22*Math.min(1,k*1.5));
    gl.enable(gl.BLEND);gl.blendFunc(gl.SRC_ALPHA,gl.ONE_MINUS_SRC_ALPHA);gl.depthMask(false);gl.drawArrays(gl.POINTS,0,n);gl.depthMask(true);gl.disable(gl.BLEND);}
}
/* ---- matrices (column-major mat4) ---- */
function m4persp(fov,asp,n,f){const t=1/Math.tan(fov/2);return new Float32Array([t/asp,0,0,0, 0,t,0,0, 0,0,(f+n)/(n-f),-1, 0,0,2*f*n/(n-f),0]);}
function m4mul(A,B){const C=new Float32Array(16);for(let i=0;i<4;i++)for(let j=0;j<4;j++){let s=0;for(let k=0;k<4;k++)s+=A[k*4+j]*B[i*4+k];C[i*4+j]=s;}return C;}
function m4view(C,f,u){const r=vnorm(vcross(f,u));const uu=vcross(r,f);return new Float32Array([r[0],uu[0],-f[0],0, r[1],uu[1],-f[1],0, r[2],uu[2],-f[2],0, -vdot(r,C),-vdot(uu,C),vdot(f,C),1]);}
function m4model(R,T){return new Float32Array([R[0],R[3],R[6],0, R[1],R[4],R[7],0, R[2],R[5],R[8],0, T[0],T[1],T[2],1]);}
const M4I=m4model([1,0,0,0,1,0,0,0,1],[0,0,0]);
function drawMesh(pr,m,M,alpha=1,parts){const gl=R3.gl;gl.useProgram(pr.p);
  gl.bindBuffer(gl.ARRAY_BUFFER,m.vp);gl.enableVertexAttribArray(pr.a.aP);gl.vertexAttribPointer(pr.a.aP,3,gl.FLOAT,false,0,0);
  const pk=m.packed;
  if(pr.a.aN>=0){gl.bindBuffer(gl.ARRAY_BUFFER,m.vn);gl.enableVertexAttribArray(pr.a.aN);if(pk)gl.vertexAttribPointer(pr.a.aN,3,gl.BYTE,true,4,0);else gl.vertexAttribPointer(pr.a.aN,3,gl.FLOAT,false,0,0);}
  if(pr.a.aC>=0){gl.bindBuffer(gl.ARRAY_BUFFER,m.vc);gl.enableVertexAttribArray(pr.a.aC);if(pk)gl.vertexAttribPointer(pr.a.aC,3,gl.UNSIGNED_BYTE,true,4,0);else gl.vertexAttribPointer(pr.a.aC,3,gl.FLOAT,false,0,0);}
  if(pr.a.aT>=0&&pr.sway){if(m.vt){gl.bindBuffer(gl.ARRAY_BUFFER,m.vt);gl.enableVertexAttribArray(pr.a.aT);if(pk)gl.vertexAttribPointer(pr.a.aT,2,gl.UNSIGNED_BYTE,true,2,0);else gl.vertexAttribPointer(pr.a.aT,2,gl.FLOAT,false,0,0);}else{gl.disableVertexAttribArray(pr.a.aT);const k=pr.aTconst||[0,0];gl.vertexAttrib2f(pr.a.aT,k[0],k[1]);}}
  gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,m.ib);
  gl.uniformMatrix4fv(pr.u.uMVP,false,m4mul(R3.vp,M));if(pr.u.uM)gl.uniformMatrix4fv(pr.u.uM,false,M);
  gl.uniform3fv(pr.u.uSun,R3.sun);gl.uniform3fv(pr.u.uCam,R3.cam.pos);if(pr.u.uAlpha)gl.uniform1f(pr.u.uAlpha,alpha);
  gl.uniform3fv(pr.u.uFog,R3.fog);if(pr.u.uSpec)gl.uniform1f(pr.u.uSpec,R3.spec||0);if(pr.u.uWash)gl.uniform4fv(pr.u.uWash,R3.wash||[0,0,0,1]);if(pr.u.uT)gl.uniform1f(pr.u.uT,R3.time);if(pr.u.uCloud)gl.uniform1f(pr.u.uCloud,cfg.cloud);if(pr.u.uWind)gl.uniform2fv(pr.u.uWind,R3.windXY||[0,0]);if(pr.u.uNight)gl.uniform1f(pr.u.uNight,R3.night||0);if(pr.u.uFogK)gl.uniform1f(pr.u.uFogK,R3.fogK||0.00026);if(pr.u.uSunC)gl.uniform3fv(pr.u.uSunC,R3.sunC||[1,1,1]);if(pr.u.uAmbC)gl.uniform3fv(pr.u.uAmbC,R3.ambC||[1,1,1]);if(pr.u.uZen)gl.uniform3fv(pr.u.uZen,R3.zen||[0.30,0.48,0.82]);
  if(pr.u.uNoise){gl.activeTexture(gl.TEXTURE1);gl.bindTexture(gl.TEXTURE_2D,R3.noiseTex);gl.uniform1i(pr.u.uNoise,1);gl.activeTexture(gl.TEXTURE0);}
  if(pr.u.uShore){gl.activeTexture(gl.TEXTURE2);gl.bindTexture(gl.TEXTURE_2D,R3.shoreTex);gl.uniform1i(pr.u.uShore,2);gl.activeTexture(gl.TEXTURE0);}
  const it=m.i32?gl.UNSIGNED_INT:gl.UNSIGNED_SHORT;if(parts){for(const b of parts)gl.drawElements(gl.TRIANGLES,b.n,it,b.o);}else gl.drawElements(gl.TRIANGLES,m.n,it,0);}
/* The world's static part, the ground and the shadows, as functions (2.12), drawn for the camera and
   view-projection in R3 (cam, vp). */
function sceneVisible(P){return R3.m.scene.filter(m=>sphereVisible(P,m.c,m.r));}   // (2.12) the scene's chunks in view
function drawStatics(cpos,lite,dt,rmax){const gl=R3.gl,P=frustumPlanes(R3.vp);   // rmax: the cars within it only, no boat or birds (the chin windows)
  for(const m of sceneVisible(P))drawMesh(R3.pr.bld,m,M4I);
  drawForest(P,cpos,lite,rmax);   // (2.9.2) trees, bushes, rocks, reeds
  lifeDraw(dt,rmax);}   // cars, the boat, birds, the windsocks and the turbines' rotors (86_life.js)
const TG_LOD=[700,1600];   // m from the eye to a block's near side: every line of the grid within the first, every other to the second, every fourth beyond
function tgLod(d,lite){const k=lite?0.75:1;return d<TG_LOD[0]*k?0:d<TG_LOD[1]*k?1:2;}
function drawGround(cpos,lite){const gl=R3.gl;
  {const g=R3.m.ground,P=frustumPlanes(R3.vp),R=[[],[]];let cur=null,cls=-1;   // (2.9.2) only the ground's blocks in view; (2.10) those beyond ~900 m with the light shader (a pixel covers over a metre there: none of the fine detail is left to see); consecutive blocks of a kind in one call
   let lod=-1;for(const b of g.blocks){const d=Math.hypot(b.c[0]-cpos[0],b.c[1]-cpos[1],b.c[2]-cpos[2])-b.r,k=!sphereVisible(P,b.c,b.r)?0:(lite||d>900)?2:1,L=tgLod(d,lite),x=b.lod[L];   // (2.50.0) and each block as fine as its distance asks
     if(k&&k===cls&&L===lod&&cur&&cur.o+cur.n*g.bpi===x.o)cur.n+=x.n;else if(k){cur={o:x.o,n:x.n};R[k-1].push(cur);}else cur=null;cls=k;lod=L;}
   if(R[0].length)drawMesh(R3.pr.gnd,g,M4I,1,R[0]);if(R[1].length)drawMesh(lite?R3.pr.gnd:R3.pr.gndLite,g,M4I,1,R[1]);}
  if(R3.m.river){gl.disable(gl.CULL_FACE);for(const m of R3.m.river)drawMesh(R3.pr.water,m,M4I);gl.enable(gl.CULL_FACE);}}   // the rivers, over the flood plain
/* Shadow: every aircraft mesh projected along the sun onto the ground plane under the aircraft.
   The stencil lets each pixel be darkened once, however many shadow triangles cover it (without
   a stencil buffer, depth-equal rejection does the same, less cleanly). (2.11) the scenery's first. */
function drawShadows(cpos,lite,A,near){const gl=R3.gl,{R,rt,st,hubW,Rh}=A;   // near: the chin windows' pass (2.12.2), the scenery's shadows only from close by
  const sun=R3.shSun,zg=-terrainH(S.pos[0],S.pos[1])-0.03,kx=sun[0]/sun[2],ky=sun[1]/sun[2];
  const Sh=new Float32Array([1,0,0,0, 0,1,0,0, -kx,-ky,0,0, kx*zg,ky*zg,zg,1]);   // column-major: x' = x - kx (z - zg), y' = y - ky (z - zg), z' = zg
  const hAbove=-S.pos[2]-terrainH(S.pos[0],S.pos[1]),al=clamp(0.58-hAbove*0.0045,0.06,0.42+0.16*clamp(1-(hAbove-2)/28,0,1));   // (2.39.0) darker near the ground (direct sun gone, only the sky's light: 0.58 below 2 m, the scenery's 0.42 by 30 m)
  const stc=R3.info&&R3.info.stencil;
  gl.enable(gl.BLEND);gl.blendFunc(gl.SRC_ALPHA,gl.ONE_MINUS_SRC_ALPHA);gl.enable(gl.POLYGON_OFFSET_FILL);gl.polygonOffset(-2,-8);gl.disable(gl.CULL_FACE);
  if(stc){gl.enable(gl.STENCIL_TEST);gl.stencilFunc(gl.EQUAL,0,0xff);gl.stencilOp(gl.KEEP,gl.KEEP,gl.INCR);gl.depthMask(false);}else gl.depthFunc(gl.LESS);
  const shd=(m,Mm,a)=>drawMesh(R3.pr.shadow,m,m4mul(Sh,Mm),a);
  {const sv=R3.sun;R3.sun=R3.shSun;const P=frustumPlanes(R3.vp);   // (2.11) the scenery's shadows first: the buildings, the turbines' rotors, the cars near by, the trees
   for(const m of sceneVisible(P)){const a=0.42*clamp((2600-(Math.hypot(m.c[0]-cpos[0],m.c[1]-cpos[1],m.c[2]-cpos[2])-m.r))/600,0,1);if(a>0.01)drawMesh(R3.pr.shd,m,M4I,a);}   // (2.33.0) fading out from 2 to 2.6 km: further off, in the haze, they were drawn (the town's 20 000 triangles from the field) and not seen
   if(typeof lifeShadows==='function')lifeShadows();   // the cars near by and the turbines' rotors (86_life.js)
   R3.pr.shd.aTconst=null;drawForestShadows(P,cpos,lite,near?50:undefined);R3.sun=sv;}
  shd(R3.m.body,m4model(R,S.pos),al);shd(R3.m.hub,m4model(Rh,hubW),al);
  for(let k=0;k<rt.N;k++){const psi=st.psi+2*Math.PI*k/rt.N;const a=Math.atan2(-rt.s*Math.sin(psi),-Math.cos(psi));shd(R3.m.blade,m4model(mmul(Rh,mmul(rotZ(a),rotY(st.beta[k]))),hubW),al);}
  if(st.Om>15){if(stc)gl.stencilFunc(gl.EQUAL,0,0xff);shd(R3.m.disc,m4model(Rh,hubW),al*0.18*clamp((st.Om-15)/25,0,1));}   // the spinning disc dims the ground a little
  if(stc){gl.disable(gl.STENCIL_TEST);gl.depthMask(true);}
  /* (2.39.0) The contact shadow: the light the aircraft takes from the sky over the ground right under it, whatever the sun
     does. A soft dark patch under the cabin and the boom: small and dark at the touchdown, wider and fainter as it rises,
     gone by about 8 m. In the sun's shadow it darkens further, as it does under a real aircraft on the ground. */
  {const hc=Math.max(0,hAbove-0.9),a=0.55/(1+(hc/1.2)**2);
   if(a>0.012&&R3.pr.contact&&R3.m.contact){const ps=S.eul[2],cx=Math.cos(ps),sx=Math.sin(ps),ax=3.6+0.7*hc,bx=1.4+0.7*hc,c=[S.pos[0]-0.8*cx,S.pos[1]-0.8*sx];
     const zc=-terrainH(c[0],c[1])-0.04,Rm=mmul(rotZ(ps),[ax,0,0,0,bx,0,0,0,1]);gl.depthMask(false);drawMesh(R3.pr.contact,R3.m.contact,m4model(Rm,[c[0],c[1],zc]),a);gl.depthMask(true);}}
  gl.disable(gl.POLYGON_OFFSET_FILL);gl.depthFunc(gl.LEQUAL);gl.disable(gl.BLEND);gl.enable(gl.CULL_FACE);}
/* The approach view (2.12). Below ~60 m and under ~40 kt on an approach the pilot's gaze lowers by itself, as a
   pilot's does on short final: the line of sight goes down to 25°, the view grows taller (75° instead of 62°), and
   with it the cockpit moves up the screen: the panel rises from the bottom to where it hangs in the airframe and
   under it the chin windows come into view (89_panel.js draws their frame), the ground 1-4 m ahead of the skids,
   the pad's markings, the aircraft's shadow. One picture, one projection: what leaves the windscreen's lower edge
   reappears under the panel where it belongs. The horizon stays in the top sixth of the view. The blend k follows
   height and ground speed with a 1.5 s lag, so it slides once per approach, not with every gust.
   (2.12.4) Only by key (4) since 2.12.4; the arming below decides the hint that offers it (and the one that
   offers the normal view back on a departure), no longer the view itself.
   (2.12.1) Only on the approach, never on the take-off: there the lowered gaze takes the horizon's picture away
   while the attitude is being set. The view is armed when the aircraft has been away from the ground (above ~90 m
   or faster than ~55 kt: the next time it is low and slow it is arriving), or when a flight starts in the air
   above 30 m or faster than 20 kt (the approach exercises); it is disarmed after 2 s on the skids (the next lift-
   off is a departure) and by a departure from the hover or a go-around (2.5 s of climbing above 300 fpm while
   speeding up, or above 600 fpm: a flare slows down, a correction in the hover is short). A flight that starts
   in the hover or on the pad starts disarmed.
   Automatic (cfg.apr 'auto'), held ('on') or never ('off'); key 4. */
const APR={k:0,armed:false,gT:0,dT:0,gs:0,acc:0,hint:'',hintT:0};
function aprEnv(){const gs=Math.hypot(S.vb[0],S.vb[1])/KT,h=-S.pos[2]-terrainH(S.pos[0],S.pos[1])-1.3;   // the skids' height (S.hAGL, also before the first step)
  return {h,gs,k:sm(90,45,h)*sm(55,30,gs)};}
function aprWant(){return cfg.apr==='on'?1:0;}   // (2.12.4) by key only (4): the situation gives a hint (aprHint), not the view
function aprArm(dt){const E=aprEnv();
  if(APR.S!==S){APR.armed=E.h>30||E.gs>20;APR.gT=0;APR.dT=0;APR.gs=E.gs;APR.acc=0;return;}   // a new flight: in the air and moving, an approach; in the hover or on the pad, a departure
  if(!(dt>0))return;
  APR.acc+=((E.gs-APR.gs)/dt-APR.acc)*Math.min(1,dt/0.6);APR.gs=E.gs;   // ground speed's rate, kt/s, smoothed
  if(E.k<0.02){APR.armed=true;APR.dT=0;APR.gT=0;return;}   // away from the ground: the next low and slow is an arrival
  APR.gT=S.onGround?APR.gT+dt:0;if(APR.gT>2)APR.armed=false;   // landed: the next lift-off is a departure
  const fpm=S.vs/FPM;if((fpm>300&&APR.acc>0.3)||fpm>600)APR.dT+=dt;else APR.dT=Math.max(0,APR.dT-dt);if(APR.dT>2.5)APR.armed=false;}   // climbing and speeding up, or climbing fast: a departure (a flare slows down, a correction in the hover is short)
function aprStep(dt){const rp=typeof REPLAY==='object'&&REPLAY.on,fresh=!rp&&APR.S!==S;if(!rp)aprArm(dt);if(fresh){APR.S=S;APR.k=aprWant();return;}   // a new flight (placeAt): straight to its view, no slide; in the replay (a state of its own every frame) the arming stands still
  APR.k+=(aprWant()-APR.k)*Math.min(1,dt/1.5);if(APR.k<0.002)APR.k=0;if(APR.k>0.998)APR.k=1;
  aprHint(dt,rp);}
/* (2.12.4) The hint (90_hud.js draws it above the panel, 8 s from the moment the situation arises): on an
   approach, low and slow, with the view off, '4 approach view'; on a departure (the view disarmed: after a
   landing, on the pad, in the hover, climbing away) with the view on, '4 back to the normal view'. */
function aprHint(dt,rp){const E=aprEnv(),h=rp||cfg.view!=='cockpit'?'':cfg.apr==='on'?(!APR.armed?'dep':''):(APR.armed&&E.k>0.6&&!S.onGround?'apr':'');
  if(APR.ack){APR.ack=false;APR.hint=h;APR.hintT=99;return;}   // the key was pressed: the situation as it now stands needs no hint
  if(h!==APR.hint){APR.hint=h;APR.hintT=0;}else APR.hintT+=dt;}
/* (2.12.2) The chin windows: their own small pass, after the main one (2.12.3: one for both). The main pass stops under the
   panel's top (the scissor, as in the normal cockpit view); each window's screen rectangle is then drawn
   with a projection cut down to it (the same pixels as the full view's projection would give, the frustum
   only as wide as the window, so only what is in it is drawn): the aircraft, the scenery and trees in it,
   the cars within reach, the ground, the shadows, the target's column and the predicted path. No sky (the
   windows look 36-60° down) and no downwash particles (right under the eye they are large sprites: the
   overdraw that made 2.12's approach view slow). */
function subRectM(x,y,w,h,bw,bh){const ax=x/bw*2-1,bx=(x+w)/bw*2-1,ay=y/bh*2-1,by=(y+h)/bh*2-1;
  return new Float32Array([2/(bx-ax),0,0,0, 0,2/(by-ay),0,0, 0,0,1,0, -(bx+ax)/(bx-ax),-(by+ay)/(by-ay),0,1]);}   // NDC of the rectangle onto the whole of NDC
/* (2.17.2) The chin windows in the view's own pass. Until 2.17.1 they were a picture of their own (2.12.4-2.12.8:
   drawn into a framebuffer of their own at half the resolution and laid in through a glass), which cost a second
   pass over the scene and, on integrated graphics and Vulkan drivers, the switch of framebuffers itself; off by
   default since 2.13 for that. Now, with the panel lifted (the approach view), the view is drawn over the whole
   screen, and first the band from the panel's top down is written into the depth buffer at the near plane with
   the colour off, the two windows (3 cm wider than the floor's openings, which 89_panel.js draws over them with
   their rims and the glass's tint) punched back to the far plane. The depth test then turns the scene away
   behind the panel and the floor before it is shaded: what is shaded is what shows, above the panel and in the
   windows, in one pass. */
function chinOcclOn(){return cfg.view==='cockpit'&&!cfg.panel3d&&HUD.panelUp>0&&HUD.panelA>0.99&&!!PANEL.lay&&!PERF.noChin;}
function chinOccl(W,Hh,pxr,bw,bh){const gl=R3.gl;
  if(!R3.pr.mask){R3.pr.mask=glProg(gl,'attribute vec3 aP;void main(){gl_Position=vec4(aP,1.0);}',GLSL_PREC+'void main(){gl_FragColor=vec4(0.0);}');R3.maskBuf=gl.createBuffer();}
  /* (2.17.3) Only ever nearer: the band less the windows, cut into trapezoids between the heights of the windows'
     corners, written with the ordinary depth test. 2.17.2 wrote the whole band near and the windows back to the far
     plane with the test off; a depth buffer written farther within a frame loses the GPU's coarse per-tile depth
     (hierarchical Z on AMD), and with it the early rejection the whole scheme rests on. */
  const N=(x,y)=>[x*pxr/bw*2-1,(Hh-y)*pxr/bh*2-1],T=[],yT=HUD.panelTop+20,Q=chinQuads(0.03);
  const quad=(ax,ay,bx,by,cx,cy,dx,dy)=>{const v=[N(ax,ay),N(bx,by),N(cx,cy),N(dx,dy)];for(const k of [0,1,2,0,2,3])T.push(v[k][0],v[k][1],-0.99999);};
  const span=(q,y)=>{let lo=Infinity,hi=-Infinity;for(let i=0;i<4;i++){const a=q[i],b=q[(i+1)%4];
      if(a[1]===y){lo=Math.min(lo,a[0]);hi=Math.max(hi,a[0]);}
      if((a[1]-y)*(b[1]-y)<0){const x=a[0]+(b[0]-a[0])*(y-a[1])/(b[1]-a[1]);lo=Math.min(lo,x);hi=Math.max(hi,x);}}
    return lo<=hi?[lo,hi]:null;};
  const ys=[yT,Hh+2];for(const q of Q)for(const v of q)if(v[1]>yT&&v[1]<Hh+2)ys.push(v[1]);ys.sort((a,b)=>a-b);
  for(let k=0;k+1<ys.length;k++){const y0=ys[k],y1=ys[k+1];if(y1-y0<0.01)continue;const ym=(y0+y1)/2;
    const holes=Q.map(q=>({q,m:span(q,ym)})).filter(h=>h.m).sort((a,b)=>a.m[0]-b.m[0]);let l0=0,l1=0;
    for(const h of holes){const s0=span(h.q,y0)||h.m,s1=span(h.q,y1)||h.m;quad(l0,y0,s0[0],y0,s1[0],y1,l1,y1);l0=s0[1];l1=s1[1];}
    quad(l0,y0,W,y0,W,y1,l1,y1);}
  const pr=R3.pr.mask;gl.useProgram(pr.p);gl.bindBuffer(gl.ARRAY_BUFFER,R3.maskBuf);gl.bufferData(gl.ARRAY_BUFFER,new Float32Array(T),gl.DYNAMIC_DRAW);
  gl.enableVertexAttribArray(pr.a.aP);gl.vertexAttribPointer(pr.a.aP,3,gl.FLOAT,false,0,0);
  gl.colorMask(false,false,false,false);gl.disable(gl.CULL_FACE);gl.depthFunc(gl.LEQUAL);gl.drawArrays(gl.TRIANGLES,0,T.length/3);
  gl.colorMask(true,true,true,true);gl.enable(gl.CULL_FACE);}
const LOOK_GLANCE={on:false};
/* ---- cameras ---- */
/* (2.16.5) No motion cues. 2.15 moved the head with the accelerations (a lag of the eye point and a nod
   with the load factor); every touch of the lever then moved the picture, which read as the aircraft itself
   nodding. Left out, like the rotor's vibration before: the picture moves only with the aircraft. */
function cameraUpdate(dt){
  const c=R3.cam,R=qmat(S.q),[phi,th,psi]=S.eul;
  // head: the mouse sets a target, the camera follows with a 120 ms lag; on release both return forward
  /* (2.13) Glances: Q and E held look out of the left and the right door window and down at the ground beside
     the skid (70° to the side, 25° down), the way a pilot glances while hovering; the stick stays in the hand
     (unlike C, which takes the mouse for the head). Released, the head comes back. Shift+Q and Shift+E are the
     tutor's quit and the engines. */
  const lk=DEV.look,K=DEV.keys,sh=K.ShiftLeft||K.ShiftRight,gl=sh||lk.on?0:Math.sign((K.KeyE?1:0)-(K.KeyQ?1:0)+(typeof padBtnOn==='function'?(padBtnOn('glanceR')?1:0)-(padBtnOn('glanceL')?1:0):0));   // (2.18.6) the glances from the controller as well
  LOOK_GLANCE.on=gl!==0;   // (2.42.0) this statement stood inside the comment above since 2.18.6: never set, so with the head tracked a glance left the panel in the view
  if(!lk.on){if(gl){lk.yawT=gl*70*DEG;lk.pitchT=-25*DEG;}else if(HT.on&&HT.ok&&cfg.view==='cockpit'){lk.yawT=HT.yaw;lk.pitchT=HT.pitch;}else{lk.yawT=(lk.yawT||0)*Math.max(0,1-dt*6);lk.pitchT=(lk.pitchT||0)*Math.max(0,1-dt*6);}}   // (2.13) the head by webcam (88_headtrack.js) after the glances
  const kf=Math.min(1,dt/0.12);lk.yaw+=((lk.yawT||0)-lk.yaw)*kf;lk.pitch+=((lk.pitchT||0)-lk.pitch)*kf;
  aprStep(dt);   // (2.12) the approach view's state, in every view (switching to the cockpit finds it current)
  if(cfg.view==='cockpit'){
    /* (2.29.0) in the 3D cockpit the head leans when it turns far: forward and towards the side it looks to, up to 0.10 and
       0.15 m at 140°, past its own seat's back to the cabin behind (the eye turning on the spot saw the seat's wing) */
    let eye=H.pilot.eye;if(cfg.panel3d){const ln=sm(1.3,2.4,Math.abs(lk.yaw||0));if(ln>0)eye=vadd(eye,[0.10*ln,0.15*ln*Math.sign(lk.yaw),0.02*ln]);}
    c.pos=vadd(S.pos,mrot(R,eye));
    // head yaw about the body vertical, then pitch; the line of sight looks down so that the bottom of the view sits ~36° below (the flight displays), see cockpitFov
    const fv=cockpitFov(R3.w/Math.max(1,R3.h),APR.k);
    const cy=Math.cos(lk.yaw),sy=Math.sin(lk.yaw),el=fv.down-lk.pitch,ce=Math.cos(el),se=Math.sin(el);
    c.f=mrot(R,[ce*cy,ce*sy,se]);c.u=mrot(R,[se*cy,se*sy,-ce]);c.fov=fv.v;c.gaze=fv.down;   // gaze: the line of sight's angle under the nose line (the panel's lift, 89_panel.js)
  }else if(cfg.view==='chase'){
    /* (2.31.2) A fixed camera. Until 2.31.1 it swung from the heading to the flight path above 12 m/s, followed both with
       a lag of a second and the position with a quarter of one, and a look around sprang back on release: it moved by
       itself and could not be foreseen. Now it stands still relative to the aircraft: 25 m away, 18° above, behind it,
       turning with the heading only (not with the pitch, the roll or the flight path). Look around (C, the right mouse
       button, the controller's look) carries it round the aircraft, all the way, and up and down; let go and it stays
       there. 2 again puts it back behind. The look's own values are spent here each frame, so the cockpit's head is not
       turned by them; the glances (Q, E) are the cockpit's. */
    if(c.lastView!=='chase'){lk.yawT=lk.pitchT=0;}   // a turned head from the cockpit does not carry the camera along
    if(lk.on){c.chaseYaw=wrapPi((c.chaseYaw||0)+(lk.yawT||0));c.chaseEl=clamp((c.chaseEl===undefined?0.32:c.chaseEl)+(lk.pitchT||0),-0.05,1.3);}
    lk.yawT=lk.pitchT=lk.yaw=lk.pitch=0;
    const base=c.lockPsi!==undefined?c.lockPsi:psi;   // lockPsi: a fixed camera azimuth in the world (screenshots)
    const az=base+(c.chaseYaw||0),elv=c.chaseEl===undefined?0.32:c.chaseEl,dist=25;
    const back=[-Math.cos(az)*Math.cos(elv)*dist,-Math.sin(az)*Math.cos(elv)*dist,-Math.sin(elv)*dist];
    const tgt=vadd(S.pos,back);
    const hg=terrainH(tgt[0],tgt[1]);if(tgt[2]>-hg-1.5)tgt[2]=-hg-1.5;   // not under the ground
    c.pos=tgt;c.f=vnorm(vsub(vadd(S.pos,[0,0,-1.5]),c.pos));c.u=[0,0,-1];c.fov=55*DEG;
  }else if(cfg.view==='orbit'&&c.orbit){   // fixed camera relative to the aircraft (screenshots): body-frame offset, looking at the CG
    c.pos=vadd(S.pos,mrot(qmat(S.q),c.orbit));c.f=vnorm(vsub(vadd(S.pos,c.orbitAt||[0,0,0]),c.pos));c.u=[0,0,-1];c.fov=(c.orbitFov||40)*DEG;
  }else{
    c.pos=[-70,55,-(terrainH(-70,55)+12.6)];const d=vsub(S.pos,c.pos);const dist=vlen(d);
    c.f=vnorm(d);c.u=[0,0,-1];c.fov=clamp(2*Math.atan(22/dist),8*DEG,60*DEG);
  }
  c.lastView=cfg.view;
}
/* The cockpit's field of view. A flat screen looked at from an arm's length
   spans 40-60 degrees; the wider the projection beyond that, the more the
   frame and the panel, a metre from the eye, stretch towards the edges. So
   both angles are bounded: the setting is the angle across (default 72°);
   the vertical angle stays between 46° and 62° (a narrow window sees less
   across instead of more up and down; a wide one up to 85° across), and
   the line of sight is lowered so that the bottom of the view sits ~36°
   below the horizontal, where the flight displays are. Until 2.2 the
   vertical angle was fixed at 64° (107° across in a 2.15:1 window); 2.3
   allowed up to 100° in either direction, which still stretched the frame
   in narrow and wide windows. Returns the vertical angle and the look-down
   angle. */
function cockpitFov(asp,k){
  /* (2.18.0, trial) The 3D cockpit of 2.0 back: the line of sight 9° down as then, its own field of view (90° across
     by default, up to 110°, not held to 62° in height: the edges are the door windows and the ground beside the
     aircraft, what a pilot sees out of the corner of his eye), and the approach view only the gaze, 24° lower:
     the lower windscreen and the chin windows are part of the cockpit, nothing more to draw. */
  if(VIEW.side){const h=clamp(VIEW.fov,30,120)*DEG,v=2*Math.atan(Math.tan(h/2)/asp),m=VIEW.msg;return {v,down:m&&m.gaze!==null&&m.gaze!==undefined?m.gaze:clamp(47*DEG-v/2,4*DEG,14*DEG)};}   // (2.20.0) an extra window: its own angle across, the main view's gaze
  if(cfg.panel3d){const h=clamp(cfg.fov3d||90,60,110)*DEG,v=clamp(2*Math.atan(Math.tan(h/2)/asp),64*DEG,95*DEG);return {v,down:clamp(47*DEG-v/2,4*DEG,14*DEG)+(k||0)*24*DEG};}   // (2.18.1) at least 64° high (a wide window widens the view instead), the bottom edge 47° down: the panel, under it the chin windows' front
  const h0=clamp(cfg.fov||72,50,90)*DEG,vMax=62*DEG,vMin=46*DEG,hMax=85*DEG;k=k||0;
  let v=2*Math.atan(Math.tan(h0/2)/asp);
  if(v>vMax)v=vMax;
  else if(v<vMin){const h=Math.min(hMax,Math.max(h0,2*Math.atan(Math.tan(vMin/2)*asp)));v=2*Math.atan(Math.tan(h/2)/asp);}
  const down=clamp(36*DEG-v/2,5*DEG,14*DEG);
  if(k<=0)return {v,down};
  /* (2.13) without the chin windows (the default): the gaze only, 15° lower, the view as tall as ever and the
     panel where it is: 15° more of the ground ahead of the nose above the panel, the horizon still in the top
     fifth, nothing more to draw */
  if(!cfg.aprChin)return {v,down:down+15*DEG*k};
  // (2.12) the approach view with the chin windows: taller (up to 75°) and the gaze down to 25°, the bottom of the view 63° below the nose line; the top keeps 10° of sky
  const va=v+(75*DEG-v)*k,bot=36*DEG+27*DEG*k,da=Math.min(bot-va/2,va/2-10*DEG);
  return {v:va,down:lerp(down,clamp(da,5*DEG,26*DEG),k)};}
/* (2.15) HAPI, the helicopter approach path indicator (ICAO Annex 14 Vol. II): one light beside the pad that
   shows the pilot where he is against the approach slope by its colour, seen within 15° either side of the
   approach course. Above: flashing green; on the slope (45 minutes of arc): green; slightly below (15
   minutes): red; below: flashing red; the flashing at 2 Hz. Here: 6° (the phantom's approach), the course
   360° (from the south, where the approach exercises start), the light 14 m west of the pad's centre. */
const HAPI={pos:[-4,-14],h:0.45,slope:6,course:0,half:15,sig:''};
function hapiSignal(eye){const [n,e]=HAPI.pos,z=-(terrainH(n,e)+HAPI.h),dn=eye[0]-n,de=eye[1]-e,dh=Math.hypot(dn,de),up=z-eye[2];
  if(dh<30||dh>5000)return '';const brg=Math.atan2(de,dn)/DEG,off=Math.abs(((brg-(HAPI.course+180))%360+540)%360-180);if(off>HAPI.half)return '';
  const el=Math.atan2(up,dh)/DEG,s=HAPI.slope;return el>s+0.375?'above':el>=s-0.375?'on':el>=s-0.625?'low':'below';}
function hapiDraw(x){HAPI.sig='';if(!(cfg.view==='cockpit'||cfg.view==='chase')||!R3.cam.f)return;const c=R3.cam,sig=hapiSignal(c.pos);HAPI.sig=sig;if(!sig)return;
  const [n,e]=HAPI.pos,w=[n,e,-(terrainH(n,e)+HAPI.h)],d=vsub(w,c.pos);if(vdot(d,c.f)<=0)return;const p=project(w);if(!p)return;
  const flash=(sig==='above'||sig==='below')&&((R3.time||performance.now()/1000)*2%1)>0.5;if(flash)return;
  const col=sig==='above'||sig==='on'?'111,255,140':'255,70,50',dist=vlen(d),r=clamp(1400/dist,2.2,7);
  x.save();if(cfg.view==='cockpit'&&HUD.panelA>0.5){x.beginPath();x.rect(0,0,R3.w,HUD.panelTop);x.clip();}
  const g=x.createRadialGradient(p[0],p[1],0,p[0],p[1],r*4);g.addColorStop(0,`rgba(${col},0.9)`);g.addColorStop(0.25,`rgba(${col},0.45)`);g.addColorStop(1,`rgba(${col},0)`);
  x.fillStyle=g;x.beginPath();x.arc(p[0],p[1],r*4,0,7);x.fill();x.fillStyle='rgba(255,255,255,0.95)';x.beginPath();x.arc(p[0],p[1],r*0.45,0,7);x.fill();x.restore();}
function project(w){const v=R3.vp;const x=v[0]*w[0]+v[4]*w[1]+v[8]*w[2]+v[12],y=v[1]*w[0]+v[5]*w[1]+v[9]*w[2]+v[13],z=v[2]*w[0]+v[6]*w[1]+v[10]*w[2]+v[14],ww=v[3]*w[0]+v[7]*w[1]+v[11]*w[2]+v[15];
  if(ww<=0.01)return null;return [(x/ww*0.5+0.5)*R3.w,(0.5-y/ww*0.5)*R3.h];}
/* The hour and the air (2.9): the sun crosses from the east (06:00) through the south (13:00, 58° up) to the
   west (20:00), warmer and weaker low down; the sky's zenith, the horizon (the fog colour) and the ambient light
   follow it; the visibility sets the haze (k = 3 / visibility: 5 % contrast left at that distance), and in mist
   the sky greys too. The aircraft's planar shadow keeps the sun at 20° or more (lower it would stretch to the
   horizon). */
function skyState(){const t=clamp(cfg.tod===undefined?11:cfg.tod,5.5,20.5),x=clamp((t-6)/14,0,1),el=Math.max(2.5*DEG,58*DEG*Math.sin(Math.PI*x)),az=(90+180*x)*DEG;
  R3.sun=vnorm([Math.cos(el)*Math.cos(az),Math.cos(el)*Math.sin(az),-Math.sin(el)]);const es=Math.max(el,20*DEG);R3.shSun=vnorm([Math.cos(es)*Math.cos(az),Math.cos(es)*Math.sin(az),-Math.sin(es)]);
  const k=sm(1*DEG,30*DEG,el),L=(a,b)=>[0,1,2].map(i=>a[i]+(b[i]-a[i])*k),vis=clamp(cfg.vis||12,1,25),mist=sm(9,1.5,vis);
  R3.sunC=L([1.0,0.50,0.26],[1.0,0.97,0.92]).map(v=>v*(0.55+0.45*k)*(1-0.35*mist));R3.ambC=L([0.62,0.60,0.74],[0.97,0.99,1.03]).map(v=>v*(0.72+0.28*k));
  const fog=L([0.88,0.64,0.50],[0.74,0.80,0.88]);R3.fog=fog.map((v,i)=>lerp(v,[0.78,0.80,0.83][i]*(0.75+0.25*k),mist));
  R3.zen=L([0.20,0.27,0.52],[0.30,0.48,0.82]).map((v,i)=>lerp(v,R3.fog[i]*0.95,mist*0.85));R3.fogK=3/(vis*1000);
  R3.night=sm(13*DEG,4*DEG,el);}   // (2.33.0) dusk and dawn: the windows and the lights come on as the sun goes under 13°
function render(dt){
  const gl=R3.gl,cv=R3.canvas;R3.time+=dt;R3.dtF=dt;
  drsStep(dt);
  const lite=gfxLite();
  const W=cv.clientWidth|0,Hh=cv.clientHeight|0,pxr=gfxPixelRatio(W,Hh),bw=Math.max(1,Math.round(W*pxr)),bh=Math.max(1,Math.round(Hh*pxr));if(cv.width!==bw||cv.height!==bh){cv.width=bw;cv.height=bh;}
  R3.w=W;R3.h=Hh;R3.ph=bh;R3.pxr=pxr;gl.viewport(0,0,bw,bh);   // R3.w/h: page pixels (the HUD projects into them); the drawing buffer has pxr times as many each way
  R3.pr.gnd=lite?R3.pr.gndLite:R3.pr.gndFull;R3.pr.sky=lite?R3.pr.skyLite:R3.pr.skyFull;
  cameraUpdate(dt);
  const c=R3.cam,vpFull=R3.vp=m4mul(m4persp(c.fov,W/Hh,1.0,R3.far),m4view(c.pos,c.f,c.u));
  skyState();R3.windXY=[S.wind[0],S.wind[1]];
  if(typeof tutorDark==='function'&&tutorDark()){gl.disable(gl.SCISSOR_TEST);gl.clearColor(0.030,0.042,0.055,1);gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT|gl.STENCIL_BUFFER_BIT);return;}   // (2.35.0) the cue trainer: no world, the symbols alone (90_hud.js)
  const R=qmat(S.q),rt=H.rotor,st=S.rot,hubW=vadd(S.pos,mrot(R,rt.hub)),Rh=mmul(R,rt.Rbh),A={R,rt,st,hubW,Rh};
  const chin=chinOcclOn();   // (2.17.2) the chin windows: in this pass, the view drawn over the whole screen
  /* (2.9.2) in the cockpit the instrument panel covers the bottom of the view: nothing is drawn under it */
  const cut=!chin&&cfg.view==='cockpit'&&!cfg.panel3d&&HUD.panelA>0.99&&HUD.panelTop<Hh-40?Math.round((Hh-HUD.panelTop-20)*pxr):0;   // (2.12.2) also over a lifted panel: the chin windows under it are their own small passes (renderChin)
  if(cut>0){gl.enable(gl.SCISSOR_TEST);gl.scissor(0,cut,bw,bh-cut);   // (2.12.3) and the viewport with it: the projection cut down to the part above the panel (the same pixels), so what lies under the panel is not even sent
    gl.viewport(0,cut,bw,bh-cut);R3.vp=m4mul(subRectM(0,cut,bw,bh-cut,bw,bh),vpFull);}else gl.disable(gl.SCISSOR_TEST);
  gl.clearColor(R3.fog[0],R3.fog[1],R3.fog[2],1);gl.clearStencil(0);gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT|gl.STENCIL_BUFFER_BIT);
  if(chin)chinOccl(W,Hh,pxr,bw,bh);   // (2.17.2) the panel and the floor first, into the depth buffer only
  /* Nearest first, so the depth test turns hidden pixels away before they are shaded: the cockpit, the
     aircraft, buildings and trees, then the ground, then the sky into whatever is left. Then the shadow
     and everything transparent. (Until 2.2 the sky and the ground were shaded first, under everything.) */
  const cockpit=cfg.view==='cockpit'&&!!cfg.panel3d&&!(VIEW.side&&!VIEW.frame),early=cockpit&&R3.info&&R3.info.depthBits>=24;   // the 3D cockpit only on request (cfg.panel3d); since 2.6.1 the cockpit is the flat panel (89_panel.js)
  if(typeof hqPre==='function')hqPre(lite);   // (2.54.0) the high-quality build's hook before anything is lit: its shadow texture for this frame
  if(early){gl.depthRange(0,0.01);drawCockpit();gl.depthRange(0.01,1);}
  // the aircraft
  R3.spec=0.55;drawMesh(R3.pr.lit,R3.m.body,m4model(R,S.pos));   // from the cockpit the cabin's own faces are back faces (culled): only skids, nose and tail show
  drawMesh(R3.pr.lit,R3.m.fen,m4model(R,S.pos));
  drawMesh(R3.pr.lit,R3.m.hub,m4model(Rh,hubW));
  if(!(cfg.view==='cockpit'&&st.Om>15))for(let k=0;k<rt.N;k++){const psi=st.psi+2*Math.PI*k/rt.N;const a=Math.atan2(-rt.s*Math.sin(psi),-Math.cos(psi));   // from the seat a turning rotor is its blur (the disc below), not four blades caught at random
    drawMesh(R3.pr.lit,R3.m.blade,m4model(mmul(Rh,mmul(rotZ(a),rotY(st.beta[k]))),hubW));}
  R3.spec=0;
  R3.wash=ngWash();   // (2.9: before the trees, which bend in it)
  drawStatics(c.pos,lite,dt);   // scenery, trees, windsocks, turbines, cars
  R3.wash=ngWash();
  drawGround(c.pos,lite);
  gl.depthMask(false);gl.disable(gl.CULL_FACE);drawMesh(R3.pr.sky,R3.m.sky,m4model([1,0,0,0,1,0,0,0,1],c.pos));gl.depthMask(true);gl.enable(gl.CULL_FACE);   // the sky dome (centred on the camera, just inside the far plane) where nothing else is
  drawShadows(c.pos,lite,{R,rt,st,hubW,Rh});
  ngDraw(dt);   // downwash particles (after the sky, which would otherwise paint over them)
  lifeSmoke(dt);   // the chimneys' smoke (86_life.js)
  lifeLights();   // (2.33.0) the aircraft's lights, and at dusk the field's, the town's, the cars' and the obstacles'
  // rotor disc blur at the tip-path plane, Fenestron blur, the phantom, the tutor's target, the prediction
  gl.enable(gl.BLEND);gl.blendFunc(gl.SRC_ALPHA,gl.ONE_MINUS_SRC_ALPHA);gl.depthMask(false);gl.disable(gl.CULL_FACE);
  if(st.Om>15){let b0=0,bc=0,bs=0;for(let k=0;k<rt.N;k++){const psi=st.psi+2*Math.PI*k/rt.N;b0+=st.beta[k];bc+=st.beta[k]*Math.cos(psi);bs+=st.beta[k]*Math.sin(psi);}
    b0/=rt.N;bc*=2/rt.N;bs*=2/rt.N;
    // tip-path plane: up(x,y) = b0 - bc x - s bs y in hub axes -> rotY(-bc) then rotX(s bs)
    const Rt=mmul(rotY(-bc),rotX(rt.s*bs));
    const Md=m4model(mmul(Rh,Rt),vadd(hubW,mrot(Rh,[0,0,-2.5*Math.sin(b0)]))),ad=clamp((st.Om-15)/25,0,1)*(cfg.view==='cockpit'?0.13:0.22);   // from the seat, looking up through it, fainter (2.9)
    drawMesh(R3.pr.lit,R3.m.disc,Md,ad);drawMesh(R3.pr.lit,R3.m.discRim,Md,ad*0.5);
    drawMesh(R3.pr.lit,R3.m.fenBlur,m4model(R,S.pos),clamp((st.Om-15)/25,0,1)*0.35);}
  // (until 1.9 a pale ring stood for the downwash; ground ripples and particles show it now)
  if(UI.phantom&&UI.phantom.S){const P=UI.phantom.S;drawMesh(R3.pr.lit,R3.m.phantom,m4model(qmat(P.q),P.pos),0.45);}
  if(TUTOR.target){const [n,e]=TUTOR.target;const pulse=0.25+0.15*Math.sin(R3.time*3);drawMesh(R3.pr.lit,R3.m.column,m4model(UPX,[n,e,-terrainH(n,e)]),pulse);}
  guideGL();   // click to fly: the target's column (92_coach.js)
  if(TUTOR.on&&TUTOR.gates&&TUTOR.gate>=0&&R3.m.gate)for(let k=0;k<3;k++){const i=TUTOR.gate+k;if(i>=TUTOR.gates.length)break;const g=TUTOR.gates[i],c=tGateC(g);   // (2.34.0) the circuit: this ring bright, the next two fainter
    drawMesh(R3.pr.lit,R3.m.gate,m4model(rotZ(g[3]*DEG),[c[0],c[1],-c[2]]),k===0?0.80:k===1?0.35:0.15);}
  if(PRED.res){predDisplay(dt);if(cfg.predict)predGL();}   // the predicted path anchored in the world and eased, the ghost (87_predict.js)
  else if(PD.touch||PD.crash)predDisplay(dt);
  landPtGL();   // (2.42.0) the landing point on the ground, in every level (87_predict.js)
  gl.depthMask(true);gl.disable(gl.BLEND);gl.enable(gl.CULL_FACE);
  if(early){gl.depthRange(0,0.01);drawCockpitGlass();}
  else if(cockpit){gl.clear(gl.DEPTH_BUFFER_BIT);drawCockpit();drawCockpitGlass();}
  gl.depthRange(0,1);gl.disable(gl.SCISSOR_TEST);R3.vp=vpFull;gl.viewport(0,0,bw,bh);   // the full view's projection again: the HUD projects with it
}
