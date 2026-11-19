'use strict';
const MONTHS=['Haziran','Temmuz','Ağustos','Eylül','Ekim','Kasım','Aralık'];
function buildAnalysisContext(metrics, now=new Date()) {
  const today=new Intl.DateTimeFormat('en-CA',{timeZone:'Europe/Istanbul',year:'numeric',month:'2-digit',day:'2-digit'}).format(now);
  const [year,month]=today.split('-').map(Number);
  const raw=Array.isArray(metrics.monthly)?metrics.monthly:[];
  const monthly=MONTHS.map((name,i)=>{
    const targetMonth=i+6, future=year<2026||(year===2026&&month<targetMonth);
    const value=raw[i];
    return {month:name,year:2026,visits:future?null:Number.isInteger(value)&&value>=0?value:null,status:future?'henüz başlamadı':'raporlanan'};
  });
  const counts=metrics.counts||{};
  const nonnegative=v=>Number.isInteger(v)&&v>=0?v:null;
  return {reportDate:today,units:{samples:'adet kayıt',trials:'adet deneme',visits:'adet ziyaret'},totalVisits:nonnegative(counts.visits),completedVisits:nonnegative(metrics.completed),periodVisits:nonnegative(metrics.periodVisits),samples:nonnegative(counts.samples),industrialTrials:nonnegative(counts.trials),monthly,definitions:{totalVisits:'Kaynakta bulunan tüm ziyaret kayıtları',completedVisits:'Durumu tamamlanan ziyaretler; dönem içi ziyaret ile aynı kavram değildir',periodVisits:'KPI dönemine (1 Haziran-31 Aralık 2026) düşen ziyaretler',monthly:'Aylar Haziran-Aralık 2026 sırasındadır; gelecekteki aylar için null veri yok anlamına gelir, düşüş değildir'}};
}
module.exports={buildAnalysisContext};
