'use strict';
const stages=['visits','samples','trials','offers','sales'];
const present=x=>typeof x==='string'&&x.trim().length>0;
const finite=x=>typeof x==='number'&&Number.isFinite(x)&&x>=0;
function production(row){if(!finite(row.production2025))return {kind:'unknown',value:null};return {kind:row.productionMethod==='Şirket üretim açıklaması'?'company_reported':present(row.productionMethod)?'method_not_company_disclosed':'unknown_method',value:row.production2025,method:row.productionMethod??null};}
function report(radar){
 if(radar?.mode!=='live_notion_radar'||radar.modelCalls!==0||radar.writes!==0||!Array.isArray(radar.rows)||!Array.isArray(radar.weekly)||radar.weekly.length!==2)throw Error('incomplete_inputs');
 const seen=new Set();const rows=radar.rows.map(x=>{if(typeof x.id!=='string'||!/^[a-f0-9]{32}$/.test(x.id)||seen.has(x.id))throw Error('invalid_identity');seen.add(x.id);
 const p=production(x),actions=[];
 if(x.score===null)actions.push('Tesis kimliğini doğrula');else if(x.technical)actions.push('Deneme sonucu ve sonraki müşteri aksiyonunu takip et');else if(x.latest?.sample)actions.push('Numune sonucunu takip et; deneme ön koşullarını doğrula');else if(x.latest?.visit)actions.push('Takip görüşmesini planla');else actions.push('Faaliyet geçmişini doğrula');
 if(p.kind==='unknown')actions.push('Üretim kaynağını tamamla');else if(p.kind!=='company_reported')actions.push('Üretim tahminini / yöntemini doğrula');
 return {id:x.id,name:x.name,city:x.city,score:x.score,source:x.source,production:p,actions,latest:x.latest};
 });
 for(const w of radar.weekly){if(!Array.isArray(w.stages)||w.stages.length!==5||w.stages.some((s,i)=>s.key!==stages[i]||!Number.isSafeInteger(s.records)||s.records<0||!Number.isSafeInteger(s.facilities)||s.facilities<0||s.facilities>s.records))throw Error('week_invalid')}
 return {asOf:radar.asOf,weekly:radar.weekly,rows,coverage:{facilities:rows.length,verified:rows.filter(x=>x.score!==null).length,trialFollowups:rows.filter(x=>x.latest?.trial).length},conversion:null,modelCalls:0,writes:0};
}
if(typeof module==='object')module.exports={report};
