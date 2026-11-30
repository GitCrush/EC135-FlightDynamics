/* (2.23.0) Flight log analyser: what happened, and who did it.

   node test/loganalyze.js <log.csv|log.txt>

   Reads a log saved from the simulator (Download log; comma or tab separated) and lists the moments a
   pilot asks about: steps in a control the pilot's hand did not make, the laws changing, trim actions,
   and rotations that reverse. Logs from 2.23.0 on carry the pilot's inputs and the laws' state (pl pr pp
   pc yc, cl cr cp, tl tr tp, law yl), so a step is attributed for certain; older logs only have the
   controls at the rotor, and an attribution is marked as inferred. */
const fs=require('fs');
const file=process.argv[2];if(!file){console.log('usage: node test/loganalyze.js <log>');process.exit(1);}
const L=fs.readFileSync(file,'utf8').trim().split(/\r?\n/),sep=L[0].includes('\t')?'\t':',',hd=L[0].split(sep);
const rows=L.slice(1).map(l=>{const v=l.split(sep),o={};hd.forEach((h,i)=>{const x=+v[i];o[h]=Number.isFinite(x)&&v[i]!==''?x:v[i];});return o;});
const full='pp' in rows[0]&&'cp' in rows[0];
const out=[],f=(x,n=2)=>(+x).toFixed(n),T=r=>f(r.t,2)+' s';
const ax=[['ped','pp','cp','tp','pedal'],['lat','pr','cr','tr','cyclic left/right'],['lon','pl','cl','tl','cyclic fore/aft'],['col','pc',null,null,'collective']];
console.log(`${rows.length} records, ${T(rows[0])} to ${T(rows[rows.length-1])}${full?'':'  (an older log: no pilot inputs recorded, attributions inferred)'}`);
for(let i=6;i<rows.length;i++){const a=rows[i],b=rows[i-6];   // 0.1 s windows
  for(const [c,p,cm,tm,name] of ax){const d=a[c]-b[c];if(Math.abs(d)<0.08)continue;
    if(i>6&&Math.abs(rows[i-1][c]-rows[i-7][c])>=0.08)continue;   // report a step once
    let who;
    if(full){const dp=a[p]-b[p],dt=tm?a[tm]-b[tm]:0;who=Math.abs(dt)>0.02?'trim action':Math.abs(dp)>=0.5*Math.abs(d)?'pilot':`not the pilot (input ${f(dp)}), law ${b.yl||b.law} -> ${a.yl||a.law}`;}
    else{const ias0=b.ias,ias1=a.ias,x=[35,40,45].find(v=>(ias0-v)*(ias1-v)<=0);who=x?`inferred: a law switching at ${x} kt (${f(ias0,1)} -> ${f(ias1,1)} kt)`:'pilot or law (not recorded)';}
    out.push(`${T(b)}  ${name} step ${f(b[c])} -> ${f(a[c])} in 0.1 s: ${who}`);}
  if(full){if(a.law!==rows[i-1].law)out.push(`${T(a)}  cyclic law ${rows[i-1].law} -> ${a.law}`);if(a.yl!==rows[i-1].yl)out.push(`${T(a)}  yaw law ${rows[i-1].yl} -> ${a.yl}`);}
}
/* rotations that reverse: the rate swings through zero by more than 15 °/s within a second */
for(const [k,name] of [['r','yaw'],['p','roll'],['q','pitch']]){let last=-9;
  for(let i=60;i<rows.length;i++){const a=rows[i],b=rows[i-60];if(a.t-last<2)continue;
    if(a[k]*b[k]<0&&Math.abs(a[k]-b[k])>15){last=a.t;
      const ctl={r:'ped',p:'lat',q:'lon'}[k],pil={r:'pp',p:'pr',q:'pl'}[k];
      out.push(`${T(b)}..${T(a)}  ${name} reverses ${f(b[k],1)} -> ${f(a[k],1)} °/s; control ${f(b[ctl])} -> ${f(a[ctl])}`+(full?`, pilot ${f(b[pil])} -> ${f(a[pil])}${k==='r'?`, yaw demand ${f(b.yc,1)} -> ${f(a.yc,1)} °/s`:''}`:''));}}}
out.sort((x,y)=>parseFloat(x)-parseFloat(y));
console.log(out.length?out.join('\n'):'nothing remarkable');
