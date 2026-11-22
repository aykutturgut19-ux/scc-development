const SOURCE='https://atlas-panel-7f4c.vercel.app/api/kart-verileri';
async function getCard(key){const c=new AbortController();const timer=setTimeout(()=>c.abort(),8500);try{const r=await fetch(SOURCE+'?kart='+key,{signal:c.signal,cache:'no-store'});if(!r.ok)throw Error('source');const j=await r.json();const items=j.cards?.find(x=>x.key===key)?.items;if(!Array.isArray(items))throw Error('format');return items;}finally{clearTimeout(timer);}}
function summarize(items,now=new Date()){
  const monthly=Array(7).fill(0);let completed=0,periodVisits=0,undated=0,future=0;
  const parts=Object.fromEntries(new Intl.DateTimeFormat('en-US',{timeZone:'Europe/Istanbul',year:'numeric',month:'2-digit',day:'2-digit'}).formatToParts(now).filter(p=>p.type!=='literal').map(p=>[p.type,p.value]));
  const cutoff=`${parts.year}-${parts.month}-${parts.day}`;
  for(const x of items){
    const extra=String(x.extra||'');
    const done=extra.includes('Tamamlandı');
    if(done)completed++;
    const m=extra.match(/\b(20\d\d)-(\d\d)-(\d\d)\b/);
    if(!m){undated++;continue;}
    const day=m[0],month=+m[2];
    const parsed=new Date(day+'T00:00:00Z');
    if(!Number.isFinite(parsed.getTime())||parsed.toISOString().slice(0,10)!==day){undated++;continue;}
    if(day>cutoff){future++;continue;}
    if(done&&+m[1]===2026&&month>=6&&month<=12){periodVisits++;monthly[month-6]++;}
  }
  return {completed,periodVisits,monthly,undated,future};
}
module.exports=async(req,res)=>{res.setHeader('Cache-Control','private, no-store');if(req.method!=='GET')return res.status(405).json({ok:false});try{const raw=await Promise.all(['visits','trials','samples'].map(getCard));const sets=raw.map(items=>{const seen=new Set();return items.filter(x=>{const id=x.url||x.name+'|'+x.extra;if(seen.has(id))return false;seen.add(id);return true;});});const[v,t,s]=sets;const summary=summarize(v);const counts={visits:v.length,trials:t.length,samples:s.length};return res.status(200).json({ok:true,source:'cement-sales-existing-api',asOf:new Date().toISOString(),counts,...summary,audit:{duplicateCount:raw.reduce((n,a,i)=>n+a.length-sets[i].length,0),sourceRecords:{visits:raw[0].length,trials:raw[1].length,samples:raw[2].length},uniqueRecords:counts}});}catch{return res.status(502).json({ok:false});}};
module.exports.summarize=summarize;
