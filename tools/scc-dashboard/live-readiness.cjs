'use strict';
const endpoints=[
 ['notion-dashboard','https://atlas-panel-7f4c.vercel.app/'],
 ['existing-card-api','https://atlas-panel-7f4c.vercel.app/api/kart-verileri?kart=visits'],
 ['isolated-preview-metrics','https://scc-master-dashboard-integration-n3a4rtnw6-aykutturgut19-5511.vercel.app/api/metrics']
];
(async()=>{
 let failures=0;
 for(const [name,url] of endpoints){
  const controller=new AbortController();const timer=setTimeout(()=>controller.abort(),12000);
  try{
   const response=await fetch(url,{signal:controller.signal,redirect:'manual',headers:{Accept:'application/json, text/html'}});
   const type=response.headers.get('content-type')||'';
   const status=response.status;
   const isProtected=[401,403,307,308].includes(status);
   const ok=name==='isolated-preview-metrics' ? (status===401||status===403||status===200&&type.includes('json')) : status===200&&(!name.includes('api')||type.includes('json'));
   if(ok&&name==='existing-card-api'){const payload=await response.json();if(!Array.isArray(payload.cards)||!payload.cards.some(c=>c.key==='visits'&&Array.isArray(c.items))){console.log(JSON.stringify({name,ok:false,error:'invalid_live_crm_card_schema'}));failures++;continue;}}
   console.log(JSON.stringify({name,status,contentType:type,ok,protected:isProtected,previewDataVerified:name==='isolated-preview-metrics'?status===200:undefined}));
   if(!ok)failures++;
  }catch(e){console.log(JSON.stringify({name,ok:false,error:e.name==='AbortError'?'timeout':'network_error'}));failures++}
  finally{clearTimeout(timer)}
 }
 if(failures){console.error('LIVE_READINESS_BLOCKED: '+failures+' checks failed. Production unchanged.');process.exitCode=1}
 else console.log('LIVE_READINESS_HTTP_PASS: production and CRM endpoint reachable; protected preview 401/403 is expected, but authenticated preview and CRM/KPI reconciliation remain unverified. NO RELEASE APPROVAL.');
})();
