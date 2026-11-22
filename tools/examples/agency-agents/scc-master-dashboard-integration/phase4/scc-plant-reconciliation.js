/* Verified against individual Notion factory pages, 2026-11-22. Non-destructive addition to dashboard plant model. */
(function(){
'use strict';
const base=window.SCC_PLANT_DATA,records=window.SCC_CAPACITY_ESTIMATES?.records||[];
if(!base||!Array.isArray(base.plants))return;
const additions=[["41522dadc33a812e946ed20b3a0442a5","Küpeliler","Eskişehir"],["41522dadc33a811fba81c39ccb04e22d","Altın","Balıkesir"],["41522dadc33a8137aa45c4fa790133a0","Kentçim","Manisa"],["41522dadc33a813987b9f17f4643df97","Limak","Kilis"],["41522dadc33a811f86eac16da350c339","Bursa Çimento","Kütahya"],["41522dadc33a81ae8576d421fd3e4d85","OYAK İskenderun Tesis II","Hatay"],["41522dadc33a81deae65ee361684e2bd","Vezirhan Çimento","Bilecik"],["41522dadc33a81e08312da4cb082187f","Marmara Çimento","Düzce"],["41522dadc33a81a9a11af2d83af7b22e","Arkoz Çimento","Ağrı"],["41522dadc33a8182b5e5dee3c6ed5e58","Soma Çimento","Manisa"],["41522dadc33a81f0a194d29bf7b37366","OYAK İskenderun Tesis I","Hatay"]];
const ids=new Set(base.plants.map(p=>(String(p.url).match(/\/p\/([a-f0-9]{32})/)||[])[1]));
const missing=additions.filter(([id])=>!ids.has(id));
for(const [id,name,city] of missing){
 const record=records.find(r=>r.year===2025&&r.plantId===id);
 if(!record)throw Error('Missing verified 2025 capacity relation for '+id);
 base.plants.push({name,city,capacity:Number.isFinite(record.installed)?record.installed:null,customer:false,customerVerified:false,url:'https://app.notion.com/p/'+id,source:'Notion Fabrikalar',capacitySource:'Notion 2025 estimate',mapPinVerified:false});
}
window.SCC_PLANT_RECONCILIATION={expected:85,added:missing.length,allMapped:base.plants.length===85,notionPageIds:base.plants.map(p=>(String(p.url).match(/\/p\/([a-f0-9]{32})/)||[])[1]),mapPinsVerified:false};
document.addEventListener('DOMContentLoaded',()=>{
 const panel=document.getElementById('mapPanel');if(!panel)return;
 const details=document.createElement('details');details.style.cssText='margin:0 12px 12px;padding:10px;border:1px solid #4b345e;border-radius:8px;color:#e9d7fa;font-size:12px';
 const summary=document.createElement('summary');summary.textContent='11 ek Notion tesisi • fabrika kartları ve kapasite ilişkileri';details.append(summary);
 const description=document.createElement('p');description.textContent='Bu tesisler dashboard veri modeline ve bölgesel kapasite grafiklerine eklendi. Harita üzerindeki coğrafi işaretler henüz doğrulanmadı. Boş kapasite alanları tahmin edilmedi.';details.append(description);
 for(const [id,name,city] of additions){const a=document.createElement('a');a.href='https://app.notion.com/p/'+id;a.target='_blank';a.rel='noopener noreferrer';a.textContent=name+' · '+city;a.style.cssText='display:inline-block;margin:5px 10px 5px 0;color:#cf9bff';details.append(a)}
 panel.append(details);
});
})();
