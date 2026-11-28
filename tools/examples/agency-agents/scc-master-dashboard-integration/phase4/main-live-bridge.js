'use strict';
(()=>{
 if(window.parent!==window){try{if(window.parent.location.origin===location.origin&&window.parent.SCCLive){window.SCCLive=window.parent.SCCLive;return;}}catch{}}
 let pending=null, cached=null, expiry=0;
 const status=(message)=>{const x=document.getElementById('sccLiveSource');if(x)x.textContent=message};
 async function load(){
  if(cached&&Date.now()<expiry)return cached;if(pending)return pending;
  pending=(async()=>{status('Notion canlı bağlantısı okunuyor…');
   const get=await fetch('/api/context',{credentials:'same-origin',cache:'no-store'});if(!get.ok)throw Error('session');const {csrf,research,researchAsOf}=await get.json();if(typeof csrf!=='string')throw Error('session_shape');
   document.dispatchEvent(new CustomEvent('scc-research',{detail:{research,researchAsOf}}));
   const response=await fetch('/api/context',{method:'POST',credentials:'same-origin',cache:'no-store',headers:{'Content-Type':'application/json','X-SCC-CSRF':csrf},body:'{}'});
   if(!response.ok)throw Error('read');const x=await response.json();if(x.mode!=='live_notion'||!Array.isArray(x.factories)||!x.metrics||!x.activity)throw Error('source');cached=x;expiry=Date.now()+120000;
   status('CANLI NOTION · '+new Date(x.asOf).toLocaleString('tr-TR'));return x;
  })().catch(e=>{cached=null;expiry=0;status('Canlı Notion okuması doğrulanamadı. Önceki korumalı çalışma ekranını kullanabilirsin.');throw e}).finally(()=>pending=null);
  return pending;
 }
 async function fetchRead(url){
  try{const u=new URL(url,location.origin);if(u.origin!==location.origin)throw Error('origin');const x=await load();let body;
   if(u.pathname==='/api/metrics')body=x.metrics;
   else if(u.pathname==='/api/crm'&&['visits','samples','trials'].includes(u.searchParams.get('type'))){const type=u.searchParams.get('type');body={ok:true,items:x.activity[type],type,source:'notion_exact_relations'};}
   else throw Error('route');
   return new Response(JSON.stringify(body),{status:200,headers:{'Content-Type':'application/json'}});
  }catch{return new Response(JSON.stringify({ok:false}),{status:502,headers:{'Content-Type':'application/json'}});}
 }
 async function factory(id){if(!/^[a-f0-9]{32}$/i.test(id))throw Error('factory_id');const x=await load(),f=x.factories.find(p=>p.id===id.toLowerCase());if(!f)throw Error('factory_missing');return {factory:f,asOf:x.asOf,source:x.mode};}
 function notionId(value){try{const u=new URL(value);if(u.protocol!=='https:'||!['app.notion.com','www.notion.so','notion.so'].includes(u.hostname)||u.username||u.password)return null;return u.pathname.match(/([a-f0-9]{32})\/?$/i)?.[1]?.toLowerCase()||null}catch{return null}}
 window.SCCLive={load,fetchRead,factory,notionId};
})();
