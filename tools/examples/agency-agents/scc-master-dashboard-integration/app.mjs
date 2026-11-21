import {factories,events,regions} from './demo-data.mjs';
import {reconcile,capacitySummary,summarize,analyze} from './domain.mjs';
const $=id=>document.getElementById(id),data=reconcile(events,factories),fmt=new Intl.NumberFormat('tr-TR');
let region=null,opener=null;
function button(label,action){const b=document.createElement('button');b.type='button';b.textContent=label;b.addEventListener('click',action);return b;}
function openFactory(factory,event){
  opener=event.currentTarget;
  const scoped=data.events.filter(e=>e.factoryId===factory.id),kpi=summarize(scoped),insight=analyze(scoped,'2026-11-17');
  $('factory-card').dataset.factoryId=factory.id;$('factory-name').textContent=factory.name;
  $('factory-meta').textContent=`${factory.region} · ${factory.city} · Kurulu kapasite: ${factory.capacityTonsPerYear===null?'Bilinmiyor':fmt.format(factory.capacityTonsPerYear)+' ton/yıl'}`;
  $('factory-stats').replaceChildren();
  for(const [label,value] of [['Ziyaret',kpi.visits],['Numune',kpi.samples],['Deneme',kpi.trials]]){
    const term=document.createElement('dt'),detail=document.createElement('dd');term.textContent=label;detail.textContent=value;$('factory-stats').append(term,detail);
  }
  $('activities').replaceChildren(...scoped.map(e=>{const item=document.createElement('li');item.textContent=`${({visit:'Ziyaret',sample:'Numune',trial:'Deneme'})[e.kind]} · ${e.occurredOn??'Tarih bilinmiyor'} · ${e.status}`;return item;}));
  $('analysis').textContent=`${insight.overdue.length} gecikmiş açık takip. Takip tarihi bilinmeyen: ${insight.unknownFollowUp}.`;
  $('factory-card').showModal();
}
function render(){
  const regionFactories=factories.filter(f=>!region||f.region===region);
  const query=$('search').value.trim().toLocaleLowerCase('tr-TR');
  const visible=regionFactories.filter(f=>f.name.toLocaleLowerCase('tr-TR').includes(query)),capacity=capacitySummary(visible);
  $('capacity').textContent=`${visible.length} tesis · Bilinen kurulu kapasite: ${fmt.format(capacity.knownTonsPerYear)} ton/yıl · Kapasitesi bilinmeyen: ${capacity.unknownCapacityCount}`;
  $('schematic').replaceChildren(...visible.map(f=>{const b=button(f.id.slice(-2),event=>openFactory(f,event));b.setAttribute('aria-label',f.name);b.dataset.factoryId=f.id;return b;}));
  $('factory-list').replaceChildren(...visible.map(f=>button(f.name,event=>openFactory(f,event))));
  for(const b of $('regions').children)b.setAttribute('aria-pressed',String(b.textContent===region));
  const ids=new Set(visible.map(f=>f.id)),kpi=summarize(data.events.filter(e=>ids.has(e.factoryId)));
  for(const key of ['visits','samples','trials'])$(key).textContent=fmt.format(kpi[key]);
  $('completed').textContent=`${kpi.completedVisits} tamamlanan ziyaret`;
  $('rate').textContent=kpi.trialSuccessRate===null?'Bilinmiyor':new Intl.NumberFormat('tr-TR',{style:'percent',maximumFractionDigits:1}).format(kpi.trialSuccessRate);
  $('denominator').textContent=`${kpi.trialSuccesses}/${kpi.resolvedTrials} sonuçlanan deneme · Tarihsiz: ${kpi.undatedEvents}`;
}
$('regions').replaceChildren(...regions.map(name=>button(name,()=>{region=name;$('search').value='';render();})));
$('reset').addEventListener('click',()=>{region=null;$('search').value='';render();});
$('search').addEventListener('input',render);
$('close-card').addEventListener('click',()=>$('factory-card').close());
$('factory-card').addEventListener('close',()=>opener?.focus());
render();document.documentElement.dataset.ready='true';
