'use strict';
const SOURCE='https://atlas-panel-7f4c.vercel.app/api/kart-verileri';
const TYPES=['visits','trials','samples'];
function unique(items){
 const seen=new Set(),out=[];
 for(const x of items){const id=String(x.url||'')||String(x.name||'')+'|'+String(x.extra||'');if(seen.has(id))continue;seen.add(id);out.push(x)}
 return out;
}
async function fetchCards(type,fetcher=fetch){
 if(!TYPES.includes(type))throw Error('Invalid type');
 const controller=new AbortController(),timeout=setTimeout(()=>controller.abort(),8000);
 try{
  const r=await fetcher(SOURCE+'?kart='+encodeURIComponent(type),{signal:controller.signal,cache:'no-store',headers:{Accept:'application/json'}});
  if(!r.ok)throw Error('Source HTTP '+r.status);
  const j=await r.json(),items=j.cards?.find(c=>c.key===type)?.items;
  if(!Array.isArray(items))throw Error('Invalid source schema');
  return {items:unique(items),rawCount:items.length};
 }finally{clearTimeout(timeout)}
}
function metrics(sets,now=new Date()){
 const visits=sets.visits.items;const monthly=Array(7).fill(0);let completed=0,periodVisits=0,invalidDates=0;
 for(const v of visits){
  const extra=String(v.extra||'');const done=extra.includes('Tamamlandı');
  if(done)completed++;
  const m=extra.match(/\b(20\d\d)-(\d\d)-(\d\d)\b/);
  if(!m){invalidDates++;continue}
  const [y,mo,d]=m.slice(1).map(Number),date=new Date(Date.UTC(y,mo-1,d));
  if(date.getUTCFullYear()!==y||date.getUTCMonth()!==mo-1||date.getUTCDate()!==d){invalidDates++;continue}
  if(!done||date>now||y!==2026||mo<6||mo>12)continue;
  periodVisits++;monthly[mo-6]++;
 }
 const counts=Object.fromEntries(TYPES.map(k=>[k,sets[k].items.length]));
 return {counts,completed,periodVisits,monthly,audit:{invalidDates,duplicateCount:TYPES.reduce((n,k)=>n+sets[k].rawCount-sets[k].items.length,0),sourceRecords:Object.fromEntries(TYPES.map(k=>[k,sets[k].rawCount])),uniqueRecords:counts}};
}
async function handler(req,res){
 res.setHeader('Cache-Control','private, no-store');
 res.setHeader('X-Content-Type-Options','nosniff');
 if(req.method!=='GET')return res.status(405).json({ok:false,error:'method_not_allowed'});
 const expected=process.env.SCC_DASHBOARD_API_TOKEN;
 if(!expected)return res.status(503).json({ok:false,error:'api_not_configured'});
 const actual=String(req.headers?.authorization||'');
 const crypto=require('node:crypto');
 const a=Buffer.from(actual),b=Buffer.from('Bearer '+expected);
 if(a.length!==b.length||!crypto.timingSafeEqual(a,b))return res.status(401).json({ok:false,error:'unauthorized'});
 try{
  const entries=await Promise.all(TYPES.map(async t=>[t,await fetchCards(t)]));
  const result=metrics(Object.fromEntries(entries));
  return res.status(200).json({ok:true,source:'cement-sales-existing-api',asOf:new Date().toISOString(),...result});
 }catch{return res.status(502).json({ok:false,error:'upstream_unavailable'})}
}
module.exports=handler;
module.exports._test={unique,fetchCards,metrics};
