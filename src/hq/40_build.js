/* WHAT BUILDINGS ARE MADE OF (the high-quality build's step 4).
   Classic (2.51.0): roof tiles, boards and plaster are patterns the building shader computes: courses and
   joints, each a shade of the surface's colour. Here they are photographs (assets/build: roof tiles, weathered
   boards, trowelled plaster; ambientCG, CC0), read along the surface as the patterns were (across the wall or
   roof and down it; the boards upright) and divided by their mean colour, so a house keeps its own colour and
   gets the material's detail. hqBldSrc patches the building shader's text at the branch that computes the
   patterns; window glass and the buildings not rebuilt yet (the painted window rows) take the classic branch.
   Texture units: some adapters give a fragment shader 16 and no more, and the ground, the trees and the shadow
   texture have 15 of them. The three maps therefore share units 8 to 10 with the ground's normal maps: bound to
   them while the scenery is drawn, the normal maps while the ground is (drawStatics and drawGround are wrapped
   for that; the classic renderer is not changed). */
const HQ_BLD_UNIT=8,HQ_BLD_MATS=['roof','wood','plaster'];
const HQ_BLD_ANCH='if(vT.y>4.5){vec2 hn=n.xy/max(length(n.xy),1e-3);float u=dot(vW.xy,vec2(-hn.y,hn.x)),hg=vT.x-vW.z;';
const HQ_BLD_SET={S:[2.0,1.4,2.6]};   // m a tile: roof (eight tiles across the picture), boards (eight), plaster
function hqBldSrc(fs){const m='void main(){';if(fs.split(HQ_BLD_ANCH).length!==2||fs.split(m).length!==2)return {ok:false,src:fs};
  return {ok:true,src:fs.replace(m,'uniform sampler2D uHqB0;uniform sampler2D uHqB1;uniform sampler2D uHqB2;uniform vec3 uHqBM0;uniform vec3 uHqBM1;uniform vec3 uHqBM2;uniform vec3 uHqBS;\n'+m)
    .replace(HQ_BLD_ANCH,`if(vT.y>4.5&&vT.y<7.5){vec2 hn=n.xy/max(length(n.xy),1e-3);float u=dot(vW.xy,vec2(-hn.y,hn.x)),hg=vT.x-vW.z;
    if(vT.y<5.5){vec2 q=vec2(u,vW.z/max(sqrt(1.0-n.z*n.z),0.3))/uHqBS.x;c*=texture2D(uHqB0,q).rgb/uHqBM0*(0.92+0.16*h(floor(q*0.8)+vec2(5.0,2.0)));}   // tiles: across the roof and down its slope
    else if(vT.y<6.5)c*=texture2D(uHqB1,vec2(vW.z,u)/uHqBS.y).rgb/uHqBM1*(0.88+0.12*smoothstep(0.0,2.5,hg));   // boards: the picture's run upright
    else c*=mix(vec3(1.0),texture2D(uHqB2,vec2(u,vW.z)/uHqBS.z).rgb/uHqBM2,0.8)*(0.88+0.12*smoothstep(0.0,1.2,hg));}   // plaster and stone
  else `+HQ_BLD_ANCH)};}
const HQ_BLD={on:false,p:null,tex:null,mean:null,classic:null,prog:{},cur:null};
function hqBldCan(){const man=HQ.man;return !!(man&&man.build&&HQ_BLD_MATS.every(m=>man.build[m])&&HQ.units>=HQ_BLD_UNIT+3);}
function hqBldReady(o){return !o||!hqBldCan()||!!HQ_BLD.tex;}
function hqBldPrepare(o){const B=HQ_BLD;if(!o||!hqBldCan()||B.tex)return Promise.resolve();const gl=HQ.gl,man=HQ.man;
  if(!B.p)B.p=Promise.all(HQ_BLD_MATS.map(m=>hqAsset(man.build[m].c))).then(imgs=>{B.mean=HQ_BLD_MATS.map(m=>man.build[m].mean);B.tex=imgs.map((im,i)=>({t:hqTexture(gl,im,HQ_BLD_UNIT+i),unit:HQ_BLD_UNIT+i}));});
  return B.p;}
function hqBldApply(o){HQ_BLD.on=!!(o&&HQ_BLD.tex);}
/* the building program for what is on: the materials, the shadows, both, or the classic one */
function hqBldSelect(){const B=HQ_BLD,gl=HQ.gl;if(!B.classic)B.classic=R3.pr.bld;const sh=typeof HQ_SH==='object'&&HQ_SH.on,key=(B.on?'m':'')+(sh?'s':'');if(!key){R3.pr.bld=B.classic;B.cur=null;return;}
  try{if(!B.prog[key]){let src=FS_BLD;for(const f of [B.on&&hqBldSrc,sh&&hqShadowSrc]){if(!f)continue;const g=f(src);if(!g.ok)throw new Error('the building shader has changed');src=g.src;}
      const pr=glProg(gl,VS_BLD,src);for(const k in B.classic)if(!(k in pr))pr[k]=B.classic[k];for(const n of ['uHqB0','uHqB1','uHqB2','uHqBM0','uHqBM1','uHqBM2','uHqBS','uHqSM','uHqSV','uHqSK'])pr.u[n]=gl.getUniformLocation(pr.p,n);
      gl.useProgram(pr.p);if(B.on){for(let i=0;i<3;i++){gl.uniform1i(pr.u['uHqB'+i],HQ_BLD_UNIT+i);gl.uniform3f(pr.u['uHqBM'+i],B.mean[i][0],B.mean[i][1],B.mean[i][2]);}gl.uniform3f(pr.u.uHqBS,HQ_BLD_SET.S[0],HQ_BLD_SET.S[1],HQ_BLD_SET.S[2]);}
      B.prog[key]=pr;}
    R3.pr.bld=B.cur=B.prog[key];}
  catch(e){console.warn('EC135 HQ: buildings',e);HQ.err=String(e.message||e);R3.pr.bld=B.classic;B.cur=null;}}
/* units 8 to 10: the buildings' maps while the scenery is drawn, the ground's normal maps while the ground is */
function hqBindUnits(list){const gl=HQ.gl;for(const x of list){gl.activeTexture(gl.TEXTURE0+x.unit);gl.bindTexture(gl.TEXTURE_2D,x.t);}gl.activeTexture(gl.TEXTURE0);}
function hqWrapDraws(){if(HQ.wrapped)return;HQ.wrapped=true;const ds=drawStatics,dg=drawGround;
  drawStatics=function(){if(HQ_BLD.on)hqBindUnits(HQ_BLD.tex);return ds.apply(this,arguments);};
  drawGround=function(){if(HQ_BLD.tex)hqBindUnits(HQ.tex.filter(x=>x.unit>=HQ_BLD_UNIT&&x.unit<HQ_BLD_UNIT+3));return dg.apply(this,arguments);};}
