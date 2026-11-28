'use strict';
function acceptance(sets,factory,{asOf=new Date().toISOString().slice(0,10)}={}){
 const {date,notionId,build}=factory,base=build(sets,{asOf}),keys=new Set(),trials=new Set();let visitCount=0,trialCount=0;
 function linked(row){let links=row.Fabrika;try{if(typeof links==='string')links=JSON.parse(links)}catch{return null}if(!Array.isArray(links)||links.length!==1)return null;const id=notionId(links[0]);return base.byId.has(id)?id:null;}
 for(const [type,rows] of [['visit',sets.visits],['trial',sets.trials]])for(const x of rows){
  const d=date(x['date:Tarih:start']),id=linked(x);if(!d||!id||d<'2026-05-13'||d>'2026-12-31'||d>asOf)continue;
  if(type==='visit'&&x.Durum==='Tamamlandı'){visitCount++;keys.add(d+':'+id)}
  if(type==='trial'&&x['Kaynak aksiyon']==='End. Deneme'&&x.Durum!=='Planlandı'){trialCount++;keys.add(d+':'+id);trials.add(id)}
 }
 const audit={};for(const k of ['calendar','actions','sales','payments']){if(!Array.isArray(sets[k]))throw Error('incomplete_'+k);const ids=sets[k].map(x=>notionId(x.url));if(ids.some(x=>!x)||new Set(ids).size!==ids.length)throw Error('duplicate_'+k);audit[k]={count:ids.length}}
 const cal=sets.calendar;const importKeys=cal.map(x=>typeof x['Aktarım anahtarı']==='string'&&x['Aktarım anahtarı'].trim()?x['Aktarım anahtarı'].trim():null);const known=importKeys.filter(Boolean);
 audit.calendar.dated=cal.filter(x=>date(x['date:Tarih:start'])).length;audit.calendar.missingImportKey=importKeys.length-known.length;audit.calendar.duplicateKnownKeys=known.length-new Set(known).size;
 return {source:'live_notion_cs01',counts:{plants:base.byId.size,capacity:base.audit.capacity.matched,market:base.audit.market.matched,visits:base.audit.visits.total,samples:base.audit.samples.total,trials:base.audit.trials.total,...Object.fromEntries(Object.entries(audit).map(([k,v])=>[k,v.count]))},kpi:{definition:'2026-05-13 through 2026-12-31; completed visit or physical trial, exact date + facility, through asOf',visitCount,trialCount,uniquePhysicalVisits:keys.size,trialFacilities:trials.size,visitTarget:60,trialFacilityTarget:5},calendar:audit.calendar,modelCalls:0,writes:0};
}
module.exports={acceptance};