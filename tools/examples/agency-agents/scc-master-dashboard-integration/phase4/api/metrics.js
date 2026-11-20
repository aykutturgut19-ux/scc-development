// Read-only preview metrics. Card summaries are not authoritative Notion KPI rows.
const SOURCE='https://atlas-panel-7f4c.vercel.app/api/kart-verileri';
const TYPES=['visits','trials','samples'];
const ISO_DATE=/\b(20\d\d)-(\d\d)-(\d\d)\b/;
function validDate(text){
  const m=String(text||'').match(ISO_DATE);
  if(!m)return null;
  const date=m[0],d=new Date(date+'T00:00:00Z');
  return Number.isFinite(d.getTime())&&d.toISOString().slice(0,10)===date?date:null;
}
function deduplicate(items){
  const seen=new Set(),unique=[];
  for(const x of items){
    const id=String(x?.url||'').trim()||String(x?.name||'')+'|'+String(x?.extra||'');
    if(seen.has(id))continue;
    seen.add(id);unique.push(x);
  }
  return unique;
}
async function getCard(key){
  const c=new AbortController(),timer=setTimeout(()=>c.abort(),8500);
  try{
    const r=await fetch(SOURCE+'?kart='+encodeURIComponent(key),{signal:c.signal,cache:'no-store'});
    if(!r.ok)throw Error('source');
    const j=await r.json(),items=j.cards?.find(x=>x.key===key)?.items;
    if(!Array.isArray(items))throw Error('format');
    return items;
  }finally{clearTimeout(timer);}
}
function summarize(raw,now=new Date()){
  const sets=raw.map(deduplicate),[v,t,s]=sets,monthly=Array(7).fill(0);
  let completed=0,periodVisits=0,completedPeriodVisits=0,undatedVisits=0,futureVisits=0;
  const today=now.toISOString().slice(0,10);
  for(const x of v){
    const extra=String(x?.extra||''),done=/\bTamamlandı\b/u.test(extra);
    if(done)completed++;
    const date=validDate(extra);
    if(!date){undatedVisits++;continue;}
    if(date>today){futureVisits++;continue;}
    if(date>='2026-06-01'&&date<='2026-12-31'){
      periodVisits++;monthly[Number(date.slice(5,7))-6]++;
      if(done)completedPeriodVisits++;
    }
  }
  const counts={visits:v.length,trials:t.length,samples:s.length};
  return {counts,completed,periodVisits,completedPeriodVisits,monthly,
    audit:{duplicateCount:raw.reduce((n,a,i)=>n+a.length-sets[i].length,0),
      sourceRecords:{visits:raw[0].length,trials:raw[1].length,samples:raw[2].length},
      uniqueRecords:counts,undatedVisits,futureVisits,
      authoritativeKpi:false,stableEventIdVerified:false,
      warning:'Card summaries cannot reconcile Notion source IDs, physical trial attendance or KPI actuals.'}};
}
module.exports=async(req,res)=>{
  res.setHeader('Cache-Control','private, no-store');
  if(req.method!=='GET')return res.status(405).json({ok:false});
  try{
    const raw=await Promise.all(TYPES.map(getCard));
    return res.status(200).json({ok:true,source:'cement-sales-existing-api',asOf:new Date().toISOString(),...summarize(raw)});
  }catch{return res.status(502).json({ok:false});}
};
module.exports.summarize=summarize;
module.exports.validDate=validDate;
