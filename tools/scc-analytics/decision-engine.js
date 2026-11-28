'use strict';
const stages=['visits','samples','trials','offers','sales'];
const present=x=>typeof x==='string'&&x.trim().length>0;
const finite=x=>typeof x==='number'&&Number.isFinite(x)&&x>=0;
function cementKey(x){
 if(!present(x))return null;
 // Exact EN designation incl strength and early strength class. Do not equate ASTM/PPC or generic slag.
 const s=x.toUpperCase().replace(/,/g,'.').replace(/\s+/g,' ').trim();
 const m=s.match(/^CEM (I{1,3}|IV|V|VI)(?:\/([ABC])[- ]([A-Z]+(?:-[A-Z]+)*))? (32\.5|42\.5|52\.5)\s*([NRL])$/);
 return m?m.slice(1).map(v=>v??'').join('|'):null;
}
function millKey(x){if(!present(x))return null;const v=x.trim().toLowerCase();if(['ball mill','closed circuit ball mill','bilyalı değirmen','bilyalı'].includes(v))return 'ball';if(['vrm','vertical roller mill','dik değirmen'].includes(v))return 'vrm';if(['hpgr','roller press','valsli pres'].includes(v))return 'hpgr';return null;}
function production(row){if(!finite(row.production2025))return {kind:'unknown',value:null};return {kind:row.productionMethod==='Şirket üretim açıklaması'?'company_reported':present(row.productionMethod)?'method_not_company_disclosed':'unknown_method',value:row.production2025,method:row.productionMethod??null};}
function technical(row,science){
 const t=row.technical;const gaps=[];
 if(!t||!cementKey(t.cement))gaps.push('Kesin çimento tipi ve dayanım sınıfı');
 if(!t||!millKey(t.mill))gaps.push('Değirmen / hat tipi');
 if(!t||!finite(t.clinker)||t.clinker>100)gaps.push('Klinker oranı');
 if(!t||!t.mineralogy)gaps.push('Klinker mineralojisi ve ölçüm yöntemi');
 if(!t||!finite(t.dose)||!present(t.doseBasis))gaps.push('Dozaj ve kütle/aktif madde bazı');
 if(!t?.strength28)gaps.push('Referans ve 28g dayanım ölçümü');
 if(!t?.energy)gaps.push('Referans ve deneme özgül enerji ölçümü');
 // Related literature on exact cement is a research lead, not a candidate recommendation.
 const ck=cementKey(t?.cement),mk=millKey(t?.mill);
 const leads=ck?science.experiments.filter(e=>cementKey(e.cement)===ck).map(e=>({id:e.id,title:e.title,formulation:e.formulation??null,mill:e.mill,sourceType:e.sourceType,scale:e.scale,url:e.url??null,millMatch:mk!==null&&mk===millKey(e.mill),status:'research_only'})):[];
 return {status:row.score===null?'identity_review':!t?'no_trial_context':gaps.length?'measurement_required':'expert_review_required',gaps,leads,recipe:null};
}
function report(radar,science){
 if(radar?.mode!=='live_notion_radar'||radar.modelCalls!==0||radar.writes!==0||!Array.isArray(radar.rows)||!Array.isArray(radar.weekly)||radar.weekly.length!==2||!Array.isArray(science?.experiments))throw Error('incomplete_inputs');
 const seen=new Set();const rows=radar.rows.map(x=>{if(typeof x.id!=='string'||!/^[a-f0-9]{32}$/.test(x.id)||seen.has(x.id))throw Error('invalid_identity');seen.add(x.id);
 const tech=technical(x,science),p=production(x),actions=[];
 if(x.score===null)actions.push('Tesis kimliğini doğrula');else if(x.technical)actions.push('Deneme kontrol koşullarını ve eksik ölçümleri tamamla');else if(x.latest?.sample)actions.push('Numune sonucunu takip et; deneme ön koşullarını doğrula');else if(x.latest?.visit)actions.push('Takip görüşmesini planla');else actions.push('Faaliyet geçmişini doğrula');
 if(p.kind==='unknown')actions.push('Üretim kaynağını tamamla');else if(p.kind!=='company_reported')actions.push('Üretim tahminini / yöntemini doğrula');
 return {id:x.id,name:x.name,city:x.city,score:x.score,source:x.source,production:p,technical:tech,actions,latest:x.latest};
 });
 for(const w of radar.weekly){if(!Array.isArray(w.stages)||w.stages.length!==5||w.stages.some((s,i)=>s.key!==stages[i]||!Number.isSafeInteger(s.records)||s.records<0||!Number.isSafeInteger(s.facilities)||s.facilities<0||s.facilities>s.records))throw Error('week_invalid')}
 return {asOf:radar.asOf,scienceAsOf:science.asOf,weekly:radar.weekly,rows,coverage:{facilities:rows.length,verified:rows.filter(x=>x.score!==null).length,trialContexts:rows.filter(x=>!['no_trial_context','identity_review'].includes(x.technical.status)).length,relatedLiterature:rows.filter(x=>x.technical.leads.length).length,recipes:0},conversion:null,modelCalls:0,writes:0};
}
if(typeof module==='object')module.exports={cementKey,millKey,technical,report};
