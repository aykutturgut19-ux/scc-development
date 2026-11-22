#!/usr/bin/env node
'use strict';
/* Read-only Notion reconciliation; no API writes, no raw customer data in report. */
const SOURCES={
 visits:process.env.SCC_VISITS_DATA_SOURCE_ID||'9c74a4c3-4097-4331-af42-c693b51d4365',
 trials:process.env.SCC_TRIALS_DATA_SOURCE_ID||'9f7d73c0-955a-4ad9-888a-fa1c403b087f',
 samples:process.env.SCC_SAMPLES_DATA_SOURCE_ID||'c19ba00c-8c40-45a4-b31e-fb1f6638445a',
 calendar:process.env.SCC_CALENDAR_DATA_SOURCE_ID||'fe3bd751-9528-45e9-8ffd-4ef767a38057'
};
const TYPES={visits:'Ziyaret',trials:'Endüstriyel deneme',samples:'Numune sevki'};
function plain(p){return (p?.rich_text||p?.title||[]).map(x=>x.plain_text||x.text?.content||'').join('')}
async function readAll(id,fetcher=fetch,token=process.env.SCC_NOTION_TOKEN){
 if(!token)throw Error('SCC_NOTION_TOKEN missing');
 const result=[];let cursor;let pages=0;
 do{
  const r=await fetcher('https://api.notion.com/v1/data_sources/'+id+'/query',{method:'POST',headers:{Authorization:'Bearer '+token,'Notion-Version':'2025-09-03','Content-Type':'application/json'},body:JSON.stringify({page_size:100,...(cursor?{start_cursor:cursor}:{})})});
  if(!r.ok)throw Error('Notion read failed: HTTP '+r.status);
  const j=await r.json();if(!Array.isArray(j.results))throw Error('Notion response invalid');
  result.push(...j.results);pages++;
  if(pages>1000)throw Error('Pagination limit');
  if(j.has_more&&!j.next_cursor)throw Error('Missing next_cursor');
  cursor=j.has_more?j.next_cursor:null;
 }while(cursor);
 return result;
}
function audit(data){
 const events=data.calendar||[];const counts={};const coverage={};const seenKeys=new Set();let duplicateKeys=0,invalidEvents=0;
 const byType=new Map();
 for(const e of events){
  const p=e.properties||{},kind=p['Tür']?.select?.name||'';
  const k=plain(p['Aktarım anahtarı']);if(k){if(seenKeys.has(k))duplicateKeys++;seenKeys.add(k)}
  if(!kind)invalidEvents++;
  if(!byType.has(kind))byType.set(kind,new Set());
  const source=p.Kaynak?.url;if(source)byType.get(kind).add(source);
 }
 for(const [name,type] of Object.entries(TYPES)){
  const rows=data[name]||[];counts[name]=rows.length;
  const urls=byType.get(type)||new Set();
  let matched=0,missing=0,notApplicable=0,missingSourceUrls=0;
  for(const r of rows){
   const p=r.properties||{};
   if(name==='visits'&&p.Durum?.select?.name!=='Tamamlandı'){notApplicable++;continue}
   if(name==='samples'&&!p['Gönderim tarihi']?.date?.start){notApplicable++;continue}
   if(name==='trials'&&!((p['Tarih']||p['Deneme tarihi'])?.date?.start)){notApplicable++;continue}
   if(!r.url){missingSourceUrls++;continue}
   if(urls.has(r.url))matched++;else missing++;
  }
  coverage[name]={calendarType:type,matched,missing,notApplicable,missingSourceUrls};
 }
 return {ok:true,readOnly:true,counts:{...counts,calendar:events.length},coverage,duplicateKeys,invalidEvents,limitations:['Missing calendar events are counted but never created','Trial date field requires source schema verification','Calendar source URL matching does not prove content equality']};
}
async function main(){
 const data={};for(const [k,id] of Object.entries(SOURCES))data[k]=await readAll(id);
 console.log(JSON.stringify(audit(data)));
}
if(require.main===module)main().catch(e=>{console.error(e.message);process.exitCode=1});
module.exports={readAll,audit};
