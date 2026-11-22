#!/usr/bin/env node
'use strict';
/* Safe, idempotent, one-way sync: visits -> Notion work calendar. */
const API='https://api.notion.com/v1';
const SOURCE=process.env.SCC_VISITS_DATA_SOURCE_ID||'9c74a4c3-4097-4331-af42-c693b51d4365';
const TARGET=process.env.SCC_CALENDAR_DATA_SOURCE_ID||'fe3bd751-9528-45e9-8ffd-4ef767a38057';
const TOKEN=process.env.SCC_NOTION_TOKEN;
const APPLY=process.env.SCC_CALENDAR_APPLY==='true';
const id=x=>String(x||'').replace(/-/g,'');
const text=p=>(p?.title||p?.rich_text||[]).map(x=>x.plain_text||x.text?.content||'').join('');
const select=p=>p?.select?.name||'';
const date=p=>p?.date?.start||null;
const title=(p,k)=>text(p?.[k]);
const key=(type,p)=>'AGENDA-'+type+'-'+id(p.id);
const validDate=s=>{if(!/^\\d{4}-\\d{2}-\\d{2}(?:T.*)?$/.test(s||''))return false;const day=s.slice(0,10);const d=new Date(day+'T00:00:00Z');return !Number.isNaN(d.getTime())&&d.toISOString().slice(0,10)===day};
function build(visit,type='Ziyaret'){
 const p=visit.properties||{};const when=date(p[type==='Takip'?'Takip tarihi':'Tarih']);
 if(!validDate(when))return null;
 if(type==='Ziyaret'&&select(p.Durum)!=='Tamamlandı')return null;
 const name=title(p,'Ziyaret')||'Ziyaret';
 const itemName=type==='Takip'?'Takip · '+name:name;
 const props={
  'Etkinlik':{title:[{text:{content:itemName.slice(0,1900)}}]},
  'Aktarım anahtarı':{rich_text:[{text:{content:key(type,visit)}}]},
  'Tarih':{date:{start:when}},
  'Tür':{select:{name:type}},
  'Durum':{select:{name:type==='Takip'?'Planlandı':'Gerçekleşti'}},
  'Kaynak':{url:visit.url}
 };
 // Relations are deliberately not written: Notion access/schema may reject them.
 return {parent:{type:'data_source_id',data_source_id:TARGET},properties:props};
}
async function request(path,body,method='POST'){
 if(!TOKEN)throw Error('SCC_NOTION_TOKEN missing; no writes attempted');
 const res=await fetch(API+path,{method,headers:{Authorization:'Bearer '+TOKEN,'Notion-Version':'2025-09-03','Content-Type':'application/json'},body:body?JSON.stringify(body):undefined});
 const data=await res.json();if(!res.ok)throw Error('Notion '+res.status+' '+(data.code||'')+' '+(data.message||'').slice(0,200));return data;
}
async function all(source){
 const result=[];let cursor;do{
 const data=await request('/data_sources/'+source+'/query',{page_size:100,...(cursor?{start_cursor:cursor}:{})});
 result.push(...(data.results||[]));cursor=data.has_more?data.next_cursor:null;
 if(data.has_more&&!cursor)throw Error('Missing pagination cursor');
 }while(cursor);return result;
}
async function sync({visits,events,apply=APPLY,create=async()=>{throw Error('No create callback')}}){
 const keys=new Set(events.map(e=>text(e.properties?.['Aktarım anahtarı'])).filter(Boolean));
 const legacySources=new Set(events.map(e=>e.properties?.Kaynak?.url).filter(Boolean));
 const todo=[];let skipped=0;
 for(const v of visits){for(const type of ['Ziyaret','Takip']){
 const item=build(v,type);if(!item){skipped++;continue}
 const k=key(type,v);
 if(keys.has(k)||(type==='Ziyaret'&&legacySources.has(v.url))){skipped++;continue}
 todo.push({key:k,payload:item});keys.add(k);
 }}
 const created=[];if(apply){for(const item of todo){const result=await create(item.payload);created.push({key:item.key,id:result.id});}}
 return {visits:visits.length,calendar:events.length,pending:todo.length,created:created.length,skipped,keys:todo.map(x=>x.key)};
}
async function main(){
 const visits=await all(SOURCE),events=await all(TARGET);
 const result=await sync({visits,events,create:p=>request('/pages',p)});
 console.log(JSON.stringify({mode:APPLY?'apply':'dry-run',...result}));
}
if(require.main===module)main().catch(e=>{console.error(e.message);process.exitCode=1});
module.exports={build,sync,key,validDate};
