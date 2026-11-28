'use strict';
const a=require('node:assert/strict'),{run,plan}=require('./general-dispatch.cjs');
const l={version:1,policy:{production:false,paidFallback:false,maxTasksPerRun:1,maxAttempts:2},tasks:{},history:[]};
const now=new Date('2026-11-28T00:00:00Z'),commit='a'.repeat(40),url='https://scc-private-gateway-bridge-test.example.workers.dev/v1/triage';
const env={SCC_CENTRAL_GATEWAY_ENABLED:'true',SCC_CENTRAL_GATEWAY_URL:url,SCC_CENTRAL_GATEWAY_OIDC_TOKEN:'test.synthetic.jwt',SCC_WIDE_DISCOVERY_FREE_BUDGET_CONFIRMED:'true',SCC_DEV_GROQ_FREE_CONFIRMED:'true',SCC_WIDE_BUDGET_VALID_UNTIL:'2026-11-30',GROQ_API_KEY:'never-use-direct'};
(async()=>{
 const routes=[['worker-gateway','Aider','Native Codex','workers'],['crm-api','Pullfrog','Native Codex','crm'],['dashboard-panel','Native Codex','Aider','dashboard'],['mcp-policy','AI Auditor','Native Codex','security']];
 for(const [id,worker,repairWorker,area] of routes){
  let calls=0;const obs=[{id,status:'fail',run:'123',commit}],mock=async(u,o)=>{calls++;a.equal(u,url);a.equal(o.headers.Authorization,'Bearer test.synthetic.jwt');a.equal(o.redirect,'error');const b=JSON.parse(o.body);a.deepEqual(Object.keys(b).sort(),['area','id','priority','role']);a.equal(b.area,area);a.equal(b.role,'triage');a(!o.body.includes(commit));a(!o.body.includes(worker));a(!o.body.includes('never-use-direct'));return new Response(JSON.stringify({ok:true,role:'triage',finding:'configuration',next:'manual_review',provider:'groq',modelCalls:1}))};
  const result=await run(l,obs,env,mock,now);a.equal(result.state,'scope_required');a.equal(result.task.worker,worker);a.equal(result.task.repairWorker,repairWorker);a.equal(result.task.reviewer,'AI Auditor');a.equal(result.triage.transport,'central_gateway');a.equal(result.triage.provider,'groq');a.equal(result.triage.codeExecuted,false);a.equal(result.productionWrites,0);a.equal(calls,1);
  const recorded={...l,generalDispatch:{[result.task.fingerprint]:{state:'scope_required'}}};a.equal((await run(recorded,obs,env,mock,now)).state,'no_ready_task');a.equal(calls,1);
  let blockedCalls=0;const quota=await run(l,obs,env,async(u)=>{blockedCalls++;a.equal(u,url);return new Response('{}',{status:429})},now);a.equal(quota.state,'provider_blocked');a.equal(quota.triage.status,429);a.equal(quota.modelCalls,null);a.equal(blockedCalls,1);
  let one=0;const known=await run(l,obs,env,async()=>{one++;return new Response(JSON.stringify({ok:false,error:'free_quota_unavailable',modelCalls:0}),{status:429,headers:{'Content-Type':'application/json','Retry-After':'4'}})},now);a.equal(known.modelCalls,0);a.equal(known.retryAfter,4);a.equal(known.triage.retryAfter,4);a.equal(one,1);
  a.equal((await run(l,obs,{...env,SCC_CENTRAL_GATEWAY_OIDC_TOKEN:''},mock,now)).state,'budget_blocked');a.equal(calls,1);
  console.log('SCC_CENTRAL_WORKER_ROUTE_PASS '+worker+' (synthetic transport)');
 }
 a.equal((await run(l,[{id:'worker-gateway',status:'pass',run:'123',commit}],env,()=>{throw Error('no model call')},now)).state,'no_ready_task');
 const after=new Date('2026-12-01T00:00:00Z'),obs=[{id:'worker-gateway',status:'fail',run:'124',commit}];let calls=0;
 const cf={...env,SCC_DEV_GROQ_FREE_CONFIRMED:'false',GROQ_API_KEY:undefined};
 const mock=async(u,o)=>{calls++;a.equal(u,url);a.equal(o.headers.Authorization,'Bearer test.synthetic.jwt');return new Response(JSON.stringify({ok:true,role:'triage',finding:'configuration',next:'manual_review',provider:'cloudflare/ai',modelCalls:1}))};
 a.equal((await run(l,obs,cf,mock,after)).triage.provider,'cloudflare/ai');a.equal(calls,1);
 const denied=await run(l,obs,cf,async(u)=>{calls++;a.equal(u,url);return new Response(JSON.stringify({ok:false,error:'free_budget_not_confirmed'}),{status:503})},after);
 a.equal(denied.state,'provider_blocked');a.equal(denied.triage.status,503);a.equal(calls,2);
 a.equal((await run(l,obs,{...cf,SCC_WIDE_DISCOVERY_FREE_BUDGET_CONFIRMED:'false'},mock,after)).state,'budget_blocked');a.equal(calls,2);
 a.equal((await run(l,obs,{...cf,SCC_CENTRAL_GATEWAY_ENABLED:'false'},mock,after)).state,'budget_blocked');a.equal(calls,2);
 console.log('SCC_CENTRAL_ONLY_AFTER_LEGACY_EXPIRY_NO_FALLBACK_PASS');
 console.log('SCC_ALL_FOUR_CENTRAL_DISPATCH_CONTRACT_PASS');
})().catch(e=>{console.error(e.message);process.exitCode=1});
