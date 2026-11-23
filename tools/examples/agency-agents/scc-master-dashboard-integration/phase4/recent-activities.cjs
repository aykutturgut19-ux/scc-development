'use strict';
// Pure CRM activity selection. Reject unknown dates rather than invent a chronology.
const TYPES=new Set(['visits','samples','trials']);
function validDate(value){
 if(typeof value!=='string'||!/^\d{4}-\d{2}-\d{2}$/.test(value))return null;
 const d=new Date(value+'T00:00:00.000Z');
 return Number.isFinite(d.getTime())&&d.toISOString().slice(0,10)===value?value:null;
}
function recentActivities(records,asOf){
 const today=validDate(asOf);
 if(!today)return {ok:false,error:'invalid_as_of'};
 if(!Array.isArray(records))return {ok:false,error:'invalid_records'};
 const byId=new Map();
 for(const item of records){
  if(!item||!TYPES.has(item.type)||typeof item.sourceId!=='string'||!item.sourceId.trim())continue;
  const date=validDate(item.date);
  if(!date||date>today)continue;
  const id=item.type+':'+item.sourceId.trim().toLowerCase();
  const candidate={type:item.type,sourceId:item.sourceId.trim(),date,title:typeof item.title==='string'?item.title.slice(0,160):''};
  const previous=byId.get(id);
  if(!previous||candidate.date>previous.date)byId.set(id,candidate);
 }
 const items=[...byId.values()].sort((a,b)=>b.date.localeCompare(a.date)||a.type.localeCompare(b.type)||a.sourceId.localeCompare(b.sourceId)).slice(0,3);
 return {ok:true,items,count:items.length};
}
module.exports={recentActivities,validDate};
