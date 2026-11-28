// Read-only deterministic role layer; authoritative server must provide complete Notion rows and authenticate role. No external model prompt or DB writes.
export function commercialRoleReport(role,plants,actions,asOf){
 const statuses=new Set(["Potansiyel","İlk temas","Numune","Deneme","Aktif müşteri","Rakipte","Takip dışı"]);
 const validDate=d=>typeof d==="string"&&/^\d{4}-\d{2}-\d{2}$/.test(d)&&Number.isFinite(Date.parse(d+"T00:00:00Z"))&&new Date(d+"T00:00:00Z").toISOString().slice(0,10)===d;
 const id=s=>typeof s==="string"?s.match(/^https:\/\/(?:app\.notion\.com|www\.notion\.so|notion\.so)\/(?:p\/)?([0-9a-f]{32})(?:\?[^#]*)?$/i)?.[1]?.toLowerCase()||null:null;
 const readLinks=x=>{try{const a=typeof x==="string"?JSON.parse(x):x;return Array.isArray(a)?a.map(id):[]}catch{return []}};
 if(!["analyst","agent"].includes(role)||!validDate(asOf)||!Array.isArray(plants)||!Array.isArray(actions))throw Error("scope_or_input");
 const index=new Map();let known=0,active=0,ownSupplier=0,verified=0;
 for(const p of plants){const i=id(p.url);if(!i||index.has(i))throw Error("plant_identity");const scope=p["Kayıt kapsamı"]==="Doğrulanmış tesis";const raw=p["Müşteri durumu"];const status=scope&&statuses.has(raw)?raw:null;const supplier=typeof p["Mevcut katkı tedarikçisi"]==="string"?p["Mevcut katkı tedarikçisi"].split("·").map(s=>s.trim().toUpperCase()):[];
 if(scope)verified++;if(status){known++;if(status==="Aktif müşteri")active++}if(scope&&supplier.includes("SCC"))ownSupplier++;
 index.set(i,{id:i,name:p.Firma||"Tesis",scope,status});
 }
 const seen=new Set(),queue=[];let rejected=0,excludedStatus=0;
 for(const a of actions){const i=id(a.url);if(!i||seen.has(i))throw Error("action_identity");seen.add(i);const links=readLinks(a.Fabrika),p=links.length===1?index.get(links[0]):null;
 if(!p?.scope){rejected++;continue}if(!["Yapılacak","Sürüyor","Bekliyor"].includes(a.Durum)){excludedStatus++;continue}
 const raw=typeof a["date:Termin:start"]==="string"?a["date:Termin:start"].slice(0,10):null;const due=validDate(raw)?raw:null;
 queue.push({id:i,plantId:p.id,name:p.name,kind:a.Tür||null,due,status:a.Durum,priority:a["Öncelik"]||null,overdue:due===null?null:due<asOf});
 }
 const rank={Yüksek:0,Orta:1,Düşük:2};queue.sort((a,b)=>Number(b.overdue===true)-Number(a.overdue===true)||(rank[a.priority]??3)-(rank[b.priority]??3)||(a.due??"9999").localeCompare(b.due??"9999")||a.id.localeCompare(b.id));
 return {domain:"cement_sales",role,asOf,plants:plants.length,verified,knownCustomerStatus:known,unknownCustomerStatus:plants.length-known,activeCustomers:known===verified&&verified>0?active:null,confirmedActiveRecords:active,ownSupplierEvidence:ownSupplier,openActions:queue.length,datedActions:queue.filter(a=>a.due!==null).length,undatedActions:queue.filter(a=>a.due===null).length,overdueActions:queue.filter(a=>a.overdue===true).length,rejected,excludedStatus,actions:role==="agent"?queue.slice(0,10):[],modelCalls:0,writes:0,mode:"local_evidence_only"};
}
