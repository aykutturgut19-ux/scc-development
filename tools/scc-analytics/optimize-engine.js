'use strict';
const n=x=>typeof x==='number'&&Number.isFinite(x)&&x>=0;
function normalizeDose(d,basis,clinker,active){
 if(!n(d)||!n(active)||active<=0||active>100)return null;
 if(basis==='clinker_mass'&&(!n(clinker)||clinker<=0||clinker>100))return null;
 if(!['clinker_mass','cement_mass'].includes(basis))return null;
 const product=d*(basis==='clinker_mass'?clinker/100:1);
 return {productGPerTCement:product,activeGPerTCement:product*active/100};
}
function optimize(data,id){
 const c=data.optimizationCohorts.find(x=>x.id===id);if(!c)return [];
 const candidates=data.experiments.filter(e=>c.ids.includes(e.id)).map(e=>({id:e.id,name:e.formulation,values:c.metrics.map(m=>e.results.find(r=>r.metric===m.key&&r.age===m.age&&r.unit===m.unit)?.trial??null)})).filter(x=>x.values.every(n));
 const dominates=(a,b)=>c.metrics.every((m,i)=>m.dir==='min'?a.values[i]<=b.values[i]:a.values[i]>=b.values[i])&&c.metrics.some((m,i)=>m.dir==='min'?a.values[i]<b.values[i]:a.values[i]>b.values[i]);
 return candidates.map(a=>({...a,pareto:!candidates.some(b=>b!==a&&dominates(b,a))}));
}
function simulate({dose,basis,clinker,active,price,energy,electricity,reduce,clinkerCost,replacement}){
 const d=normalizeDose(dose,basis,clinker,active);
 if(!d||![price,electricity,reduce,clinkerCost,replacement].every(n)||typeof energy!=='number'||!Number.isFinite(energy)||!n(clinker)||clinker>100||reduce>clinker)return null;
 const additive=d.productGPerTCement/1000*price,net=energy*electricity+reduce/100*(clinkerCost-replacement)-additive;
 return {...d,additive,net};
}
function plan({family,mill,cement,clinker,c3s,c2s,c3a,c4af}){
 if(!['amine','pce','hybrid'].includes(family)||!['ball','vrm','hpgr'].includes(mill)||!cement||![clinker,c3s,c2s,c3a,c4af].every(n)||clinker>100||c3s+c2s+c3a+c4af>100.1)return null;
 return {status:'hypothesis_only',arms:['Katkısız kontrol','Mevcut ticari katkı kontrolü',family==='amine'?'Amin adayı':family==='pce'?'PCE adayı':'Amin ve PCE ayrı kollar + hibrit aday'],conditions:['Aynı klinker partisi ve SCM/alçı oranı','Aynı hedef Blaine ve PSD; aynı dozaj temeli','Doz seviyelerini yetkili laboratuvar onaylasın; en az üç bağımsız tekrar','1/2/7/28g MPa, kWh/t, t/h, priz, akış, su ihtiyacı','VRM/HPGR/bilyalı sonuçlarını birbirine aktarma; saha onayı olmadan klinker azaltma'],note:'Dozaj-performans eğrisi mevcut veriden tahmin edilmez; mineral değerleri aday seçim garantisi değildir.'};
}
if(typeof module==='object')module.exports={normalizeDose,optimize,simulate,plan};
