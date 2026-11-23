'use strict';
const expected={visits:49,samples:51,trials:6};
(async()=>{
 let failures=0;
 for(const [type,notionCount] of Object.entries(expected)){
  try{
   const controller=new AbortController();
   const timeout=setTimeout(()=>controller.abort(),12000);
   let response;
   try{response=await fetch('https://atlas-panel-7f4c.vercel.app/api/kart-verileri?kart='+type,{signal:controller.signal,headers:{Accept:'application/json'}})}
   finally{clearTimeout(timeout)}
   if(!response.ok)throw Error('HTTP '+response.status);
   const json=await response.json();
   const card=json.cards?.find(c=>c.key===type);
   if(!Array.isArray(card?.items))throw Error('missing cards['+type+'].items');
   const rows=card.items;
   const dates=rows.filter(x=>typeof x?.date==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(x.date)).length;
   const urls=rows.filter(x=>typeof x?.url==='string'&&/^https:\/\/app\.notion\.com\/(?:p\/)?[a-f0-9]{32}/i.test(x.url)).length;
   const ids=rows.map(x=>/^https:\/\/app\.notion\.com\/(?:p\/)?([a-f0-9]{32})/i.exec(String(x?.url||''))?.[1]?.toLowerCase()).filter(Boolean);const uniqueIds=new Set(ids);const duplicateIds=ids.length-uniqueIds.size;const identityOk=rows.length===notionCount&&urls===rows.length&&duplicateIds===0;const status=identityOk&&dates===rows.length?'PASS':'FAIL';
   console.log(type+': '+status+' | Atlas rows='+rows.length+' | Notion baseline='+notionCount+' | dated='+dates+' | Notion URLs='+urls+' | duplicate IDs='+duplicateIds);
   if(status==='FAIL')failures++;
  }catch(e){failures++;console.error(type+': FAIL | '+e.message)}
 }
 if(failures){console.error('CRM source contract failed for '+failures+' module(s); do not promote to production.');process.exitCode=1}
 else console.log('All CRM source contracts passed.');
})().catch(e=>{console.error(e.message);process.exitCode=1});
