'use strict';
// Deterministic, provider-independent sales summary. Never invent customer-level facts.
function safeCount(v){return Number.isSafeInteger(v)&&v>=0?v:null;}
function summarize(metrics){
 if(!metrics||metrics.ok!==true)return {ok:false,error:'metrics_unavailable'};
 const counts=metrics.counts||{},visits=safeCount(counts.visits),trials=safeCount(counts.trials),samples=safeCount(counts.samples);
 const completed=safeCount(metrics.completed),periodVisits=safeCount(metrics.periodVisits);
 if([visits,trials,samples,completed,periodVisits].some(v=>v===null)||completed>visits||periodVisits>visits)return {ok:false,error:'metrics_invalid'};
 const monthly=Array.isArray(metrics.monthly)?metrics.monthly:[];
 if(monthly.length!==7||monthly.some(v=>safeCount(v)===null))return {ok:false,error:'monthly_invalid'};
 return {ok:true,source:'local-aggregate',providerCalls:0,counts:{visits,trials,samples},completed,periodVisits,monthly:monthly.slice(),notes:['Sayılar yalnız kaynak API toplamlarıdır.','Müşteri, ciro, dozaj veya satış tahmini yapılmadı.']};
}
module.exports={summarize};
