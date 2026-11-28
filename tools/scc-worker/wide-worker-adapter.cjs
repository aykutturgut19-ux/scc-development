'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs');
const {checks,routeNext}=require('./wide-discovery.cjs');
const {routes}=require('../scc-gateway/router/free-pool.cjs');
const central=require('./central-gateway-client.cjs');
const known=new Map(checks.map(([id,area,priority])=>['wide-'+id,{area,priority}]));
const allowed=Object.freeze(['Aider','Native Codex','Pullfrog','AI Auditor']);
function quotaDiagnostics(env,now=new Date()){
 const date=now.toISOString().slice(0,10),until=env.SCC_WIDE_BUDGET_VALID_UNTIL||'',issues=[];
 if(env.SCC_WIDE_DISCOVERY_FREE_BUDGET_CONFIRMED!=='true')issues.push('wide_budget_confirmation_missing');
 if(env.SCC_DEV_GROQ_FREE_CONFIRMED!=='true')issues.push('groq_free_confirmation_missing');
 if(!/^\d{4}-\d{2}-\d{2}$/.test(until))issues.push('budget_expiry_missing_or_invalid');
 else {const parsed=new Date(until+'T00:00:00Z');if(!Number.isFinite(parsed.getTime())||parsed.toISOString().slice(0,10)!==until)issues.push('budget_expiry_invalid_calendar');else if(until<date)issues.push('budget_expired');}
 return issues;
}
function quota(env,now=new Date()){return quotaDiagnostics(env,now).length===0;}
function envelope(l){
 const t=routeNext(l);if(!t)return null;
 const k=known.get(t.id);assert(k);assert.equal(k.priority,t.priority);assert(allowed.includes(t.worker));assert(allowed.includes(t.repairWorker));
 assert.equal(t.state,'triage_pending');assert.equal(t.checkStatus,'fail');assert(t.attempts<2);
 // Only allowlisted labels and synthetic booleans leave the repository.
 return {id:t.id,area:k.area,priority:k.priority,worker:t.worker,repairWorker:t.repairWorker,reviewer:'AI Auditor',regressionFailed:true};
}
function validate(x,e){
 assert(x&&Object.getPrototypeOf(x)===Object.prototype);assert.deepEqual(Object.keys(x).sort(),['finding','next','task']);
 assert.equal(x.task,e.id);assert(['dependency','implementation','configuration','unknown'].includes(x.finding));
 assert(['scoped_fixture_required','manual_review'].includes(x.next));
 return {task:e.id,worker:e.worker,repairWorker:e.repairWorker,reviewer:e.reviewer,finding:x.finding,next:x.next,source:'model_triage_only',productionWrites:0,codeExecuted:false};
}
function workerRoutes(env,now=new Date()){
 if(!quota(env,now))return [];
 // Only explicit, independently confirmed free providers. Preserve the existing Groq budget gate.
 return routes({SCC_PREVIEW_FREE_POOL_VALID_UNTIL:env.SCC_WIDE_BUDGET_VALID_UNTIL,
 SCC_GROQ_FREE_CONFIRMED:env.SCC_DEV_GROQ_FREE_CONFIRMED,SCC_GROQ_API_KEY:env.GROQ_API_KEY,SCC_GROQ_MODEL:'openai/gpt-oss-120b',
 SCC_OPENROUTER_API_KEY:env.SCC_WORKER_OPENROUTER_FREE_CONFIRMED==='true'?env.SCC_DEV_OPENROUTER_API_KEY:undefined,
 SCC_FREELLMAPI_FREE_CONFIRMED:env.SCC_FREELLMAPI_FREE_CONFIRMED,SCC_FREELLMAPI_URL:env.SCC_FREELLMAPI_URL,SCC_FREELLMAPI_KEY:env.SCC_FREELLMAPI_KEY,SCC_FREELLMAPI_MODEL:env.SCC_FREELLMAPI_MODEL},now.getTime());
}
// The authenticated central gateway owns provider eligibility, lease expiry and persistent quota.
// Keep the explicit workflow budget approval; never fall back to direct providers in central mode.
function canTriage(env,now=new Date()){if(env.SCC_CENTRAL_GATEWAY_ENABLED==='true'){if(env.SCC_WIDE_DISCOVERY_FREE_BUDGET_CONFIRMED!=='true')return false;try{return Boolean(central.config(env))}catch{return false}}return quota(env,now)&&workerRoutes(env,now).length>0;}
async function triage(l,env,fetchImpl=fetch,now=new Date()){
 const e=envelope(l);if(!e)return {state:'no_ready_task',modelCalls:0};
 if(env.SCC_CENTRAL_GATEWAY_ENABLED==='true'){if(!canTriage(env,now))return {state:'budget_blocked',modelCalls:0};const x=await central.request(e,env,fetchImpl);if(x.state!=='triaged')return x;return {...x,...validate({task:e.id,finding:x.finding,next:x.next},e)};}
 const candidates=workerRoutes(env,now);if(!candidates.length)return {state:'budget_blocked',modelCalls:0};
 let modelCalls=0,lastStatus=429;
 // One task per run; at most one attempt per approved provider, failover only on explicit 429.
 for(const cfg of candidates){
  const controller=new AbortController(),timer=setTimeout(()=>controller.abort(),12000);
  try{
   const body={model:cfg.model,temperature:0,max_tokens:Math.min(cfg.max,256),messages:[{role:'system',content:'Classify anonymous test failure only. Return JSON with task, finding (dependency, implementation, configuration, unknown), next (scoped_fixture_required, manual_review). No commands, code, or private data.'},{role:'user',content:JSON.stringify(e)}]};
   if(cfg.id==='groq')body.response_format={type:'json_object'};
   modelCalls++;
   const r=await fetchImpl(cfg.url,{method:'POST',redirect:'error',signal:controller.signal,headers:{Authorization:'Bearer '+cfg.key,'Content-Type':'application/json'},body:JSON.stringify(body)});
   lastStatus=r.status;
   if(r.status===429)continue;
   if(!r.ok)return {state:'provider_blocked',status:r.status,provider:cfg.id,modelCalls};
   const j=await r.json();return {state:'triaged',modelCalls,provider:cfg.id,...validate(JSON.parse(j.choices[0].message.content),e)};
  }finally{clearTimeout(timer)}
 }
 return {state:'provider_blocked',status:lastStatus,modelCalls};
}
async function selftest(){
 const l={version:1,policy:{production:false,paidFallback:false,maxTasksPerRun:1,maxAttempts:2},tasks:{},history:[]};
 const {reconcile}=require('./wide-discovery.cjs');
 for(const c of checks.filter(x=>['worker-groq','dashboard-panel','crm-api','mcp-policy'].includes(x[0])))reconcile(l,[{id:c[0],area:c[1],priority:c[2],rel:c[3],status:'fail'}],'1');
 assert.equal(envelope(l).worker,'AI Auditor');
 const env={SCC_WIDE_DISCOVERY_FREE_BUDGET_CONFIRMED:'true',SCC_WIDE_BUDGET_VALID_UNTIL:'2026-12-01',SCC_DEV_GROQ_FREE_CONFIRMED:'true',GROQ_API_KEY:'synthetic'};
 const now=new Date('2026-11-28T00:00:00Z');
 let calls=0;
 const mock=async(url,o)=>{calls++;assert.equal(url,'https://api.groq.com/openai/v1/chat/completions');assert.equal(o.redirect,'error');const b=JSON.parse(o.body);assert.equal(b.model,'openai/gpt-oss-120b');assert.equal(b.max_tokens,256);const e=JSON.parse(b.messages[1].content);assert(!('description'in e));return new Response(JSON.stringify({choices:[{message:{content:JSON.stringify({task:e.id,finding:'unknown',next:'scoped_fixture_required'})}}]}))};
 assert.deepEqual(quotaDiagnostics({},now),['wide_budget_confirmation_missing','groq_free_confirmation_missing','budget_expiry_missing_or_invalid']);assert.deepEqual(quotaDiagnostics({...env,SCC_WIDE_BUDGET_VALID_UNTIL:'2026-11-31'},now),['budget_expiry_invalid_calendar']);assert.deepEqual(quotaDiagnostics(env,new Date('2026-12-02')),['budget_expired']);assert.equal((await triage(l,{},mock,now)).state,'budget_blocked');assert.equal(calls,0);
 assert.equal((await triage(l,env,mock,new Date('2026-12-02'))).state,'budget_blocked');
 assert.equal((await triage(l,env,mock,now)).state,'triaged');assert.equal(calls,1);
 assert.throws(()=>validate({task:envelope(l).id,finding:'unknown',next:'manual_review',command:'execute'},envelope(l)));
 const second={...env,SCC_WORKER_OPENROUTER_FREE_CONFIRMED:'true',SCC_DEV_OPENROUTER_API_KEY:'synthetic2'};let seen=[];
 const fallback=await triage(l,second,async(url,o)=>{seen.push(url);const b=JSON.parse(o.body);if(seen.length===1){assert.equal(url,'https://api.groq.com/openai/v1/chat/completions');return new Response('{}',{status:429})}assert.equal(url,'https://openrouter.ai/api/v1/chat/completions');assert.equal(b.model,'openrouter/free');assert.equal(o.headers.Authorization,'Bearer synthetic2');return new Response(JSON.stringify({choices:[{message:{content:JSON.stringify({task:envelope(l).id,finding:'unknown',next:'manual_review'})}}]}))},now);
 assert.equal(fallback.state,'triaged');assert.equal(fallback.provider,'openrouter/free');assert.equal(fallback.modelCalls,2);assert.equal(seen.length,2);
 assert.equal(workerRoutes({...second,SCC_WORKER_OPENROUTER_FREE_CONFIRMED:'false'},now).length,1);
 let auth=0;const rejected=await triage(l,second,async()=>{auth++;return new Response('{}',{status:401})},now);assert.equal(rejected.status,401);assert.equal(auth,1);
 console.log('SCC_WORKER_SHARED_FREE_POOL_FAILOVER_PASS');
 for(const id of ['wide-mcp-policy','wide-crm-api','wide-worker-groq','wide-dashboard-panel']){const e=envelope(l);assert(e);l.tasks[e.id].state='resolved_observation';}
 assert.equal((await triage(l,env,mock,now)).state,'no_ready_task');assert.equal(calls,1);
 console.log('SCC_WIDE_WORKER_ADAPTER_SELFTEST_OK');
}
async function main(){const [cmd,ledger,out]=process.argv.slice(2);if(cmd==='selftest')return selftest();assert.equal(cmd,'triage');const l=JSON.parse(fs.readFileSync(ledger));const r=await triage(l,process.env);fs.writeFileSync(out,JSON.stringify(r,null,2)+'\n');console.log('SCC_WIDE_TRIAGE='+r.state)}
module.exports={envelope,quota,quotaDiagnostics,workerRoutes,canTriage,triage,validate};
if(require.main===module)main().catch(e=>{console.error('SCC_WIDE_ADAPTER_BLOCKED');process.exitCode=1});
