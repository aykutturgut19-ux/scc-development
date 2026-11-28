(()=>{'use strict';
function commercialMetrics(input){
 const {annualCementTonnes, doseGramsPerTonne, pricePerKg, costPerKg, utilization, realizedSalesKg}=input;
 const valid=x=>typeof x==="number"&&Number.isFinite(x)&&x>=0;
 const potential=valid(annualCementTonnes)&&valid(doseGramsPerTonne)&&valid(utilization)&&utilization<=1?annualCementTonnes*doseGramsPerTonne/1000*utilization:null;
 const revenue=potential!==null&&valid(pricePerKg)?potential*pricePerKg:null;
 const margin=potential!==null&&valid(pricePerKg)&&valid(costPerKg)?potential*(pricePerKg-costPerKg):null;
 const penetration=potential!==null&&potential>0&&valid(realizedSalesKg)?realizedSalesKg/potential:null;
 return {potentialKg:potential,potentialRevenue:revenue,potentialGrossMargin:margin,penetration,mode:"scenario_not_forecast"};
}
function analyseCommercial(context){
 const known=x=>typeof x==="number"&&Number.isFinite(x)&&x>=0;
 const clean=x=>typeof x==="string"&&x.trim()&&!/^(formulaResult|rollupResult):/i.test(x)&&!["bilinmiyor","kayıt yok","—","-"].includes(x.trim().toLocaleLowerCase("tr-TR"))?x.trim():null;
 if(context?.mode!=="live_notion"||!Array.isArray(context.factories)||!Number.isFinite(Date.parse(context.asOf)))throw Error("not_live");
 const date=x=>{const d=typeof x==="string"?x.match(/^\d{4}-\d{2}-\d{2}(?=$|[T ·])/u)?.[0]:null;return d&&Number.isFinite(Date.parse(d+"T00:00:00Z"))&&new Date(d+"T00:00:00Z").toISOString().slice(0,10)===d&&d<=context.asOf.slice(0,10)?d:null};
 const ids=new Set(),supplierCounts=new Map(),rows=[];let knownSuppliers=0,multi=0;
 for(const f of context.factories){
  if(typeof f.id!=="string"||!/^[a-f0-9]{32}$/i.test(f.id)||ids.has(f.id.toLowerCase()))throw Error("identity");
  ids.add(f.id.toLowerCase());
  const supplier=clean(f.supplier),labels=new Map();
  for(const part of (supplier||"").split("·")){const v=clean(part);if(v)labels.set(v.toLocaleLowerCase("tr-TR"),v)}
  if(labels.size)knownSuppliers++;if(labels.size>1)multi++;
  for(const [key,label] of labels){const a=supplierCounts.get(key)||{name:label,facilities:0};a.facilities++;supplierCounts.set(key,a)}
  const cs=Array.isArray(f.capacity)?f.capacity.filter(c=>c.year===2025&&c.periodEndMonth===12):[];
  if(cs.length>1)throw Error("duplicate_capacity");
  const production=known(cs[0]?.production)?cs[0].production:null;
  const events=[["Deneme",date(f.latest?.trials)],["Numune",date(f.latest?.samples)],["Ziyaret",date(f.latest?.visits)]].filter(x=>x[1]).sort((a,b)=>b[1].localeCompare(a[1]));
  rows.push({id:f.id,name:clean(f.name)||"İsimsiz tesis",supplier:supplier||null,productDose:clean(f.currentProductDose),production,productionMethod:clean(cs[0]?.productionMethod),event:events[0]||null});
 }
 return {asOf:context.asOf,total:rows.length,knownSuppliers,multi,unknownSuppliers:rows.length-knownSuppliers,rows,followups:rows.filter(x=>x.event).sort((a,b)=>b.event[1].localeCompare(a.event[1])||a.id.localeCompare(b.id)),suppliers:[...supplierCounts.values()].sort((a,b)=>b.facilities-a.facilities||a.name.localeCompare(b.name,"tr")),share:null};
}
function scenarioFromProduction(metrics,row,inputs){
 const v=x=>typeof x==="number"&&Number.isFinite(x)&&x>=0;
 if(!v(row?.production)||!v(inputs.dose)||!v(inputs.share)||inputs.share>100)return null;
 const m=metrics({annualCementTonnes:row.production,doseGramsPerTonne:inputs.dose,utilization:inputs.share/100,pricePerKg:inputs.price,costPerKg:inputs.cost,realizedSalesKg:null});
 return Object.values(m).some(x=>typeof x==="number"&&!Number.isFinite(x))?null:m;
}
function mountCommercial(){
 const $=id=>document.getElementById(id), text=(node,value)=>{node.textContent=value},fmt=n=>n==null?"Bilinmiyor":n.toLocaleString("tr-TR",{maximumFractionDigits:1}),el=(tag,v)=>{const n=document.createElement(tag);if(v!==undefined)text(n,v);return n};let data=null;
 const panel=$("cs02Panel");if(!panel)return;
 const reset=()=>{data=null;for(const id of ["cs02Suppliers","cs02Followups","cs02Plant"])$(id).replaceChildren();text($("cs02Summary"),"");text($("cs02Result"),"")};
 async function load(){reset();$("cs02Refresh").disabled=true;text($("cs02Status"),"Canlı Notion okunuyor…");try{
  data=analyseCommercial(await window.SCCLive.load());
  text($("cs02Summary"),data.total+" kaynak kaydı · "+data.knownSuppliers+" tedarikçisi bilinen · "+data.unknownSuppliers+" bilinmeyen · "+data.multi+" çoklu tedarikçi");
  for(const s of data.suppliers){$("cs02Suppliers").append(el("li",s.name+": "+s.facilities+" tesis"))}
  for(const r of data.followups.slice(0,8)){$("cs02Followups").append(el("li",r.name+" · "+r.event.join(" · ")+" · "+(r.supplier||"Tedarikçi bilinmiyor")))}
  const blank=el("option","Tesis seç");blank.value="";$("cs02Plant").append(blank);
  for(const r of data.rows){const option=el("option",r.name+" · "+fmt(r.production)+" t");option.value=r.id;$("cs02Plant").append(option)}
  text($("cs02Status"),"Canlı kaynak · "+new Date(data.asOf).toLocaleString("tr-TR"));
 }catch{reset();text($("cs02Status"),"Canlı veri doğrulanamadı; örnek veri gösterilmedi.")}finally{$("cs02Refresh").disabled=false}}
 function calculate(){const r=data?.rows.find(x=>x.id===$("cs02Plant").value);const read=id=>$(id).value.trim()===""?null:Number($(id).value);
  const m=scenarioFromProduction(commercialMetrics,r,{dose:read("cs02Dose"),share:read("cs02Share"),price:read("cs02Price"),cost:read("cs02Cost")});
  if(!m){text($("cs02Result"),"Tam yıllık üretim ve geçerli dozaj / erişilebilir pay gerekli.");return}
  text($("cs02Result"),"2025 üretimi: "+fmt(r.production)+" t · "+(r.productionMethod||"Yöntem bilinmiyor")+" | Varsayımsal: "+fmt(m.potentialKg)+" kg/yıl · ciro "+fmt(m.potentialRevenue)+" · brüt katkı "+fmt(m.potentialGrossMargin)+" (seçilen para birimi/yıl). Satış tahmini değildir.");
 }
 $("cs02Refresh").addEventListener("click",load);$("cs02Calc").addEventListener("click",calculate);
 panel.addEventListener("toggle",()=>{if(panel.open&&!data&&!$("cs02Refresh").disabled)load()});
}
mountCommercial();})();
