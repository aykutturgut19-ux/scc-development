'use strict';
// Free, deterministic, read-only analyst. No external AI provider, credentials or CRM mutations.
const metricsHandler=require('./metrics');
const safeInt=x=>Number.isSafeInteger(x)&&x>=0?x:0;
function analyze(m){
 const counts={visits:safeInt(m.counts?.visits),trials:safeInt(m.counts?.trials),samples:safeInt(m.counts?.samples)};
 const monthly=Array.from({length:7},(_,i)=>safeInt(m.monthly?.[i]));
 const periodVisits=safeInt(m.periodVisits),completed=safeInt(m.completed);
 const insights=[];
 if(m.audit?.duplicateCount>0)insights.push({level:'warning',code:'DUPLICATE_RECORDS',message:'Kaynakta yinelenen kayıtlar tespit edildi; KPI öncesinde tekilleştirme uygulanıyor.',value:safeInt(m.audit.duplicateCount)});
 if(completed>counts.visits)insights.push({level:'warning',code:'COUNT_INCONSISTENCY',message:'Tamamlanan ziyaret sayısı toplam ziyaret sayısını aşıyor; veri mutabakatı gerekli.'});
 if(monthly.reduce((a,b)=>a+b,0)!==periodVisits)insights.push({level:'warning',code:'PERIOD_MISMATCH',message:'Aylık ziyaret toplamı dönem toplamıyla uyuşmuyor.'});
 const last=monthly.map((v,i)=>({month:202606+i,count:v}));
 // Compare only adjacent months with recorded activity; never mislabel a multi-month gap as month-on-month change.
 const active=last.filter(x=>x.count>0);
 if(active.length>1&&active[active.length-1].month-active[active.length-2].month===1){const prev=active[active.length-2],cur=active[active.length-1];insights.push({level:cur.count<prev.count?'attention':'info',code:'VISIT_TREND',message:cur.count<prev.count?'Son veri bulunan ayın ziyaret sayısı önceki veri bulunan aydan düşük.':'Son veri bulunan ayın ziyaret sayısı önceki veri bulunan aydan düşük değil.',current:cur,previous:prev});}
 if(!counts.trials)insights.push({level:'attention',code:'NO_TRIAL_RECORDS',message:'Kaynakta endüstriyel deneme kaydı görünmüyor; kayıt kapsamını kontrol edin.'});
 if(!counts.samples)insights.push({level:'attention',code:'NO_SAMPLE_RECORDS',message:'Kaynakta numune kaydı görünmüyor; kayıt kapsamını kontrol edin.'});
 return {ok:true,mode:'deterministic-read-only',source:m.source||'existing-metrics-api',asOf:m.asOf||null,counts,completed,periodVisits,monthly,insights,limitations:['Kaynak kart API verileri kullanılır; doğrudan Notion veri tabanı mutabakatı değildir.','Kayıt durumları ve tarihleri kaynak API gösterimine bağlıdır.','Öneriler istatistiksel gözlemdir; yapay zekâ modeli çağrılmaz.']};
}
module.exports=async(req,res)=>{
 res.setHeader('Cache-Control','private, no-store');res.setHeader('Content-Type','application/json; charset=utf-8');
 if(req.method!=='GET')return res.status(405).json({ok:false,error:'method_not_allowed'});
 // Auth is enforced by Vercel SSO on the isolated preview. This handler must never expose raw CRM records.
 const response={statusCode:200,body:null,headers:{},setHeader(k,v){this.headers[k]=v;return this},status(n){this.statusCode=n;return this},json(v){this.body=v;return this}};
 await metricsHandler({method:'GET'},response);
 if(response.statusCode!==200||!response.body?.ok)return res.status(502).json({ok:false,error:'metrics_unavailable'});
 return res.status(200).json(analyze(response.body));
};
module.exports.analyze=analyze;
