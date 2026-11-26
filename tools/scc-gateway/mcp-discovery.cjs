'use strict';
const registry=require('./mcp-registry.json');
(async()=>{
 for(const [name,s] of Object.entries(registry.services)){
  const headers={'Content-Type':'application/json',Accept:'application/json, text/event-stream'};
  // Unauthenticated discovery only; no credentials, tools or private records.
  try{
   const r=await fetch(s.url,{method:'POST',headers,redirect:'manual',signal:AbortSignal.timeout(15000),body:JSON.stringify({jsonrpc:'2.0',id:1,method:'initialize',params:{protocolVersion:'2025-03-26',capabilities:{},clientInfo:{name:'scc-discovery',version:'1.0'}}})});
   const auth=r.headers.has('www-authenticate');
   console.log(JSON.stringify({service:name,http:r.status,authChallenge:auth,authenticated:false}));
   await r.body?.cancel();
   if(![200,400,401,403,405].includes(r.status))process.exitCode=1;
  }catch(e){console.log(JSON.stringify({service:name,error:e.name}));process.exitCode=1;}
 }
})().catch(()=>{process.exitCode=1});
