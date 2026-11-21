'use strict';
const SOURCE='86528af3-d5d9-46ea-9109-4998111a3089';
const textProp=(p)=>p?.type==='title'?p.title?.map(x=>x.plain_text).join('')||'':p?.type==='rich_text'?p.rich_text?.map(x=>x.plain_text).join('')||'':'';
const num=(p)=>p?.type==='number'&&Number.isFinite(p.number)?p.number:null;
module.exports=async(req,res)=>{
res.setHeader('Cache-Control','private, max-age=0, s-maxage=300, stale-while-revalidate=300');
res.setHeader('X-Content-Type-Options','nosniff');
if(req.method!=='GET')return res.status(405).json({ok:false,error:'method'});
const token=process.env.NOTION_API_KEY||process.env.NOTION_TOKEN;
if(!token)return res.status(503).json({ok:false,error:'notion_credential_missing',configured:false});
try{
const rows=[];let cursor,hasMore=true,pages=0;
while(hasMore&&pages<20){
const ctrl=new AbortController();const timer=setTimeout(()=>ctrl.abort(),12000);
let response;
try{response=await fetch('https://api.notion.com/v1/data_sources/'+SOURCE+'/query',{method:'POST',headers:{Authorization:'Bearer '+token,'Notion-Version':'2025-09-03','Content-Type':'application/json'},body:JSON.stringify({page_size:100,...(cursor?{start_cursor:cursor}:{})}),signal:ctrl.signal})}finally{clearTimeout(timer)}
if(!response.ok){const status=response.status;return res.status(502).json({ok:false,error:'notion_upstream_'+status})}
const j=await response.json();if(!Array.isArray(j.results))throw Error('invalid_notion_response');
for(const page of j.results){const p=page.properties||{};rows.push({id:page.id,url:page.url,year:num(p['Yıl']),company:textProp(p['Firma']),plant:textProp(p['Tesis']),city:textProp(p['Şehir']),region:textProp(p['Bölge']),installedCapacity:num(p['Esas çimento kapasitesi t/yıl']),usedCapacity:num(p['Kullanılan kapasite üretim t']),utilization:num(p['Uygulanan KKO yüzde']),method:p['Üretim yöntemi']?.select?.name||null})}
hasMore=!!j.has_more;cursor=j.next_cursor;pages++;if(hasMore&&!cursor)throw Error('pagination_cursor_missing')
}
if(hasMore)return res.status(502).json({ok:false,error:'pagination_incomplete',received:rows.length});
const byYear={};for(const r of rows){const y=String(r.year??'unknown');const a=byYear[y]||(byYear[y]={count:0,usedCapacity:0,installedCapacity:0});a.count++;a.usedCapacity+=r.usedCapacity||0;a.installedCapacity+=r.installedCapacity||0}
return res.status(200).json({ok:true,source:'Notion data source '+SOURCE,count:rows.length,complete:true,byYear,rows,asOf:new Date().toISOString()});
}catch(e){return res.status(502).json({ok:false,error:'notion_query_failed'})}
};
