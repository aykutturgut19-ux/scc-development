'use strict';
// SCC KPI window is June–December 2026. Only compare FULLY completed months.
// In-progress and future zeroes are not evidence of declining sales activity.
const MONTHS=['Haziran','Temmuz','Ağustos','Eylül','Ekim','Kasım','Aralık'];
function trend(summary,asOf){
 if(!summary||summary.ok!==true||!Array.isArray(summary.monthly)||summary.monthly.length!==7)
  return {ok:false,error:'invalid_summary'};
 if(typeof asOf!=='string'||!/^[0-9]{4}-[0-9]{2}-[0-9]{2}$/.test(asOf))
  return {ok:false,error:'invalid_date'};
 const [year,month,day]=asOf.split('-').map(Number);
 const parsed=new Date(Date.UTC(year,month-1,day));
 if(parsed.getUTCFullYear()!==year||parsed.getUTCMonth()!==month-1||parsed.getUTCDate()!==day)
  return {ok:false,error:'invalid_date'};
 if(summary.monthly.some(n=>!Number.isSafeInteger(n)||n<0))return {ok:false,error:'invalid_counts'};
 // Number of full months from June 2026 through last month, capped at seven.
 const full=Math.max(0,Math.min(7,(year-2026)*12+month-6));
 if(full<2)return {ok:true,status:'insufficient_completed_months',compared:[],message:'Karşılaştırma için iki tamamlanmış ay gerekli.'};
 const previous=summary.monthly[full-2],current=summary.monthly[full-1];
 return {ok:true,status:'ready',compared:[{month:MONTHS[full-2],visits:previous},{month:MONTHS[full-1],visits:current}],delta:current-previous,direction:current>previous?'artış':current<previous?'azalış':'sabit',message:'Yalnız tamamlanmış aylardaki ziyaret sayıları karşılaştırıldı; satış/ciro sonucu çıkarılmadı.'};
}
module.exports={trend};
