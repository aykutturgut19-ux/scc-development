'use strict';
/* Private, read-only Notion data health endpoint. Never returns customer records. */
const crypto=require('node:crypto');
const SOURCES=['visits','trials','samples','calendar'];
function auth(req,token){
 if(!token)return false;
 const a=Buffer.from(String(req.headers?.authorization||'')),b=Buffer.from('Bearer '+token);
 return a.length===b.length&&crypto.timingSafeEqual(a,b);
}
async function countSource(id,token,fetcher=fetch){
 let cursor,count=0,pages=0;
 do{
  const controller=new AbortController(),timer=setTimeout(()=>controller.abort(),9000);
  let response;
  try{response=await fetcher('https://api.notion.com/v1/data_sources/'+encodeURIComponent(id)+'/query',{method:'POST',signal:controller.signal,headers:{Authorization:'Bearer '+token,'Notion-Version':'2025-09-03','Content-Type':'application/json'},body:JSON.stringify({page_size:100,...(cursor?{start_cursor:cursor}:{})})});}
  finally{clearTimeout(timer)}
  if(!response.ok)throw Error('Notion HTTP '+response.status);
  const body=await response.json();
  if(!Array.isArray(body.results))throw Error('Invalid Notion schema');
  count+=body.results.length;pages++;
  if(pages>1000)throw Error('Page limit exceeded');
  if(body.has_more&&!body.next_cursor)throw Error('Missing pagination cursor');
  cursor=body.has_more?body.next_cursor:null;
 }while(cursor);
 return {count,pages};
}
async function handler(req,res){
 res.setHeader('Cache-Control','private, no-store');
 res.setHeader('X-Content-Type-Options','nosniff');
 if(req.method!=='GET')return res.status(405).json({ok:false,error:'method_not_allowed'});
 const access=process.env.SCC_DASHBOARD_API_TOKEN;
 if(!access||!process.env.SCC_NOTION_TOKEN)return res.status(503).json({ok:false,error:'not_configured'});
 if(!auth(req,access))return res.status(401).json({ok:false,error:'unauthorized'});
 const ids=Object.fromEntries(SOURCES.map(k=>[k,process.env['SCC_NOTION_'+k.toUpperCase()+'_DATA_SOURCE_ID']]));
 if(SOURCES.some(k=>!ids[k]))return res.status(503).json({ok:false,error:'source_ids_missing'});
 try{
  const results=await Promise.all(SOURCES.map(async k=>[k,await countSource(ids[k],process.env.SCC_NOTION_TOKEN)]));
  return res.status(200).json({ok:true,readOnly:true,asOf:new Date().toISOString(),sources:Object.fromEntries(results),checks:{allSourcesAccessible:true,calendarCountCompared:false}});
 }catch{return res.status(502).json({ok:false,error:'notion_read_failed'})}
}
module.exports=handler;module.exports._test={auth,countSource};
