/* (2.23.0) Flight log analyser: what happened, and who did it.

   node test/loganalyze.js <log.csv|log.txt>

   Reads a log saved from the simulator (Download log; comma or tab separated) and lists the moments a
   pilot asks about: steps in a control the pilot's hand did not make, the laws changing, trim actions,
   and rotations that reverse. Logs from 2.23.0 on carry the pilot's inputs and the laws' state (pl pr pp
   pc yc, cl cr cp, tl tr tp, law yl), so a step is attributed for certain; older logs only have the
   controls at the rotor, and an attribution is marked as inferred.
   (2.24.0) Also a module: analyze(rows) returns the events, which the random campaign (test/realism.js)
   runs on every flight it flies, the way a log a pilot sends in is read. */
const fs=require('fs');
const f=(x,n=2)=>(+x).toFixed(n),T=r=>f(r.t,2)+' s';
function parse(text){const L=text.trim().split(/\r?\n/),sep=L[0].includes('\t')?'\t':',',hd=L[0].split(sep);
  return L.slice(1).map(l=>{const v=l.split(sep),o={};hd.forEach((h,i)=>{const x=+v[i];o[h]=Number.isFinite(x)&&v[i]!==''?x:v[i];});return o;});}
/* events: {t, kind, who, text}; kind 'step' (a control moved 0.08 or more in 0.1 s), 'law' (a law changed), 'reversal'
   (a rotation swung through zero by more than 15 °/s within a second); who 'pilot', 'trim', 'law' or '?' (older logs) */
function analyze(rows){
  const out=[];if(rows.length<8)return out;
  const full='pp' in rows[0]&&'cp' in rows[0];
  /* the controls as the laws commanded them (cl cr cp) where the log has them: the controls at the rotor lag those by the
     actuators, and a step would show a window later than the pilot's move */
  const ax=full?[['cp','pp','tp','pedal'],['cr','pr','tr','cyclic left/right'],['cl','pl','tl','cyclic fore/aft'],['col','pc',null,'collective']]:[['ped','pp','tp','pedal'],['lat','pr','tr','cyclic left/right'],['lon','pl','tl','cyclic fore/aft'],['col','pc',null,'collective']];
  for(let i=6;i<rows.length;i++){const a=rows[i],b=rows[i-6];   // 0.1 s windows
    for(const [c,p,tm,name] of ax){const d=a[c]-b[c];if(Math.abs(d)<0.08)continue;
      if(i>6&&Math.abs(rows[i-1][c]-rows[i-7][c])>=0.08)continue;   // report a step once
      let who,text;
      if(full){let dp=0;for(let k=i-6;k<=i;k++)if(Math.abs(rows[k][p]-b[p])>Math.abs(dp))dp=rows[k][p]-b[p];   // the pilot's largest move within the window: the controls at the rotor lag it
        const dt=tm?a[tm]-b[tm]:0;
        /* the SAS damper of the direct laws (Realistic): its share follows the rates, limited to 0.15 */
        const dmp=r=>{const g={lon:[0.35,r.q],lat:[-0.35,r.p],ped:[-0.4,r.r],cl:[0.35,r.q],cr:[-0.35,r.p],cp:[-0.4,r.r]}[c];return g&&r.law&&String(r.law).startsWith('damp')?Math.max(-0.15,Math.min(0.15,g[0]*g[1]*Math.PI/180)):0;},dd=dmp(a)-dmp(b);
        if(Math.abs(dt)>0.02){who='trim';text='trim action';}
        else if((c==='ped'||c==='cp')&&String(b.law).match(/^(damp|raw)/)&&Math.max(Math.abs(a.pp),Math.abs(b.pp))>0.85&&Math.abs(dp)>0.002){who='pilot';text='pilot (the pedal\'s last travel, to the stop)';}
        else if(Math.abs(dp)>=0.5*Math.abs(d)){who='pilot';text='pilot';}
        else if(Math.abs(dd)>=0.5*Math.abs(d)){who='damper';text=`the SAS damper (${f(dd)})`;}
        else if(Math.abs(dp)+Math.abs(dd)>=0.5*Math.abs(d)){who='pilot';text=`pilot (${f(dp)}) and the SAS damper (${f(dd)})`;}
        else{who='law';text=`not the pilot (input ${f(dp)}), cyclic law ${b.law} -> ${a.law}, yaw law ${b.yl} -> ${a.yl}`;}}
      else{const x=[35,40,45].find(v=>(b.ias-v)*(a.ias-v)<=0);who='?';text=x?`inferred: a law switching at ${x} kt (${f(b.ias,1)} -> ${f(a.ias,1)} kt)`:'pilot or law (not recorded)';}
      out.push({t:b.t,kind:'step',axis:c,who,text:`${T(b)}  ${name} step ${f(b[c])} -> ${f(a[c])} in 0.1 s: ${text}`});}
    if(full){if(a.law!==rows[i-1].law)out.push({t:a.t,kind:'law',who:'law',text:`${T(a)}  cyclic law ${rows[i-1].law} -> ${a.law}`});
      if(a.yl!==rows[i-1].yl)out.push({t:a.t,kind:'law',who:'law',text:`${T(a)}  yaw law ${rows[i-1].yl} -> ${a.yl}`});}
  }
  for(const [k,name] of [['r','yaw'],['p','roll'],['q','pitch']]){let last=-9;
    for(let i=60;i<rows.length;i++){const a=rows[i],b=rows[i-60];if(a.t-last<2)continue;
      if(a[k]*b[k]<0&&Math.abs(a[k]-b[k])>15){last=a.t;
        const ctl={r:'ped',p:'lat',q:'lon'}[k],pil={r:'pp',p:'pr',q:'pl'}[k];
        const pilotMoved=full?Math.abs(a[pil]-b[pil])>0.05:null;
        out.push({t:b.t,kind:'reversal',axis:k,who:full?(pilotMoved?'pilot':'law'):'?',
          text:`${T(b)}..${T(a)}  ${name} reverses ${f(b[k],1)} -> ${f(a[k],1)} °/s; control ${f(b[ctl])} -> ${f(a[ctl])}`+(full?`, pilot ${f(b[pil])} -> ${f(a[pil])}${k==='r'?`, yaw demand ${f(b.yc,1)} -> ${f(a.yc,1)} °/s`:''}`:'')});}}}
  out.sort((x,y)=>x.t-y.t);return out;
}
module.exports={parse,analyze};
if(require.main===module){
  const file=process.argv[2];if(!file){console.log('usage: node test/loganalyze.js <log>');process.exit(1);}
  const rows=parse(fs.readFileSync(file,'utf8'));const full='pp' in rows[0]&&'cp' in rows[0];
  console.log(`${rows.length} records, ${T(rows[0])} to ${T(rows[rows.length-1])}${full?'':'  (an older log: no pilot inputs recorded, attributions inferred)'}`);
  const ev=analyze(rows);console.log(ev.length?ev.map(e=>e.text).join('\n'):'nothing remarkable');
}
