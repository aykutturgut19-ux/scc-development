'use strict';
const finite=x=>typeof x==='number'&&Number.isFinite(x);
function compare(r){
 if(!finite(r.base)||!finite(r.trial))return {delta:null,relative:null,unit:r.unit};
 let factor=r.metric==='blaine'&&r.unit==='m2/kg'?10:1;
 let base=r.base*factor,trial=r.trial*factor,unit=factor===10?'cm2/g':r.unit;
 return {base,trial,unit,delta:trial-base,relative:base!==0?(trial-base)/base*100:null};
}
function audit(e){
 const gaps=[];for(const [key,label] of [['mill','Değirmen'],['clinker','Klinker oranı'],['mineralogy','C3S/C2S/C3A/C4AF'],['comparator','Kontrol tanımı'],['location','Kaynak konumu'],['dose','Dozaj']])if(e[key]==null)gaps.push(label);
 if(e.doseBasis==='unknown')gaps.push('Dozaj madde bazı');
 if(e.family==='unknown')gaps.push('Kimyasal aile');
 return {gaps,independent:false,claim:e.sourceType==='patent'?'Patent başvuru sahibi bildirimi':e.sourceType==='industry_report'?'Sektör/tedarikçi bildirimi':e.sourceType==='article'?'Yayınlanan laboratuvar deneyi; bağımsız tekrar yok':'Kaynak türü doğrulanmalı',results:e.results.map(r=>({...r,...compare(r)}))};
}
function filter(data,{family='all',scale='all',cement='all',metric='all'}={}){
 return data.experiments.filter(e=>(family==='all'||e.family===family)&&(scale==='all'||e.scale===scale)&&(cement==='all'||e.cement===cement)&&(metric==='all'||e.results.some(r=>r.metric===metric))).map(e=>({...e,...audit(e)}));
}
function cost({dose,price,energySaving,electricity,clinkerPoints,clinkerCost,replacementCost}){
 if(![dose,price,energySaving,electricity,clinkerPoints,clinkerCost,replacementCost].every(x=>finite(x)&&x>=0)||clinkerPoints>100)return null;
 const additive=dose/1000*price,energy=energySaving*electricity,material=clinkerPoints/100*(clinkerCost-replacementCost);
 return {additive,energy,material,net:energy+material-additive,status:'scenario_only'};
}
if(typeof module==='object')module.exports={compare,audit,filter,cost};
