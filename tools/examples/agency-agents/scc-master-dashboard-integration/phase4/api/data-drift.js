'use strict';
/* Compare Notion source counts to the existing dashboard feed; no customer records are emitted. */
const crypto=require('node:crypto');
const health=require('./notion-health.js');
const central=require('./scc-central.js');
const TYPES=['visits','trials','samples'];
function compare(notion,feed){
 const counts={},drift=[];
 for(const k of TYPES){
  const n=notion[k].count,d=feed[k].items.length;
  counts[k]={notion:n,dashboard:d,difference:d-n,match:d===n};
  if(n!==d)drift.push(k);
 }
 return {counts,allMatch:drift.length===0,driftSources:drift};
}
function authorized(req,token){
 if(!token)return false;
 const a=Buffer.from(String(req.headers?.authorization||'')),b=Buffer.from('Bearer '+token);
 return a.length===b.length&&crypto.timingSafeEqual(a,b);
}
async function handler(req,res){
 res.setHeader('Cache-Control','private, no-store');res.setHeader('X-Content-Type-Options','nosniff');
 if(req.method!=='GET')return res.status(405).json({ok:false,error:'method_not_allowed'});
 const token=process.env.SCC_DASHBOARD_API_TOKEN,notionToken=process.env.SCC_NOTION_TOKEN;
 if(!token||!notionToken)return res.status(503).json({ok:false,error:'not_configured'});
 if(!authorized(req,token))return res.status(401).json({ok:false,error:'unauthorized'});
 const ids=Object.fromEntries(TYPES.map(k=>[k,process.env['SCC_NOTION_'+k.toUpperCase()+'_DATA_SOURCE_ID']]));
 if(TYPES.some(k=>!ids[k]))return res.status(503).json({ok:false,error:'source_ids_missing'});
 try{
  const [notionEntries,feedEntries]=await Promise.all([
   Promise.all(TYPES.map(async k=>[k,await health._test.countSource(ids[k],notionToken)])),
   Promise.all(TYPES.map(async k=>[k,await central._test.fetchCards(k)]))
  ]);
  const result=compare(Object.fromEntries(notionEntries),Object.fromEntries(feedEntries));
  return res.status(200).json({ok:true,asOf:new Date().toISOString(),comparison:'source-total-vs-deduplicated-dashboard',caveat:'Differences can include feed filters, not only missing records',...result});
 }catch{return res.status(502).json({ok:false,error:'comparison_unavailable'})}
}
module.exports=handler;module.exports._test={compare,authorized};
