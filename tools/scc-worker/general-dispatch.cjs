'use strict';
const fs=require('node:fs'),a=require('node:assert/strict'),crypto=require('node:crypto');
const {checks,reconcile}=require('./wide-discovery.cjs');
const {triage,canTriage}=require('./wide-worker-adapter.cjs');
const roles=Object.freeze({workers:['Aider','Native Codex','AI Auditor'],crm:['Pullfrog','Native Codex','AI Auditor'],dashboard:['Native Codex','Aider','AI Auditor'],security:['AI Auditor','Native Codex','AI Auditor']});
const hash=x=>crypto.createHash('sha256').update(x).digest('hex');
function validate(l){a.equal(l.version,1);a.equal(l.policy.production,false);a.equal(l.policy.paidFallback,false);a.equal(l.policy.maxTasksPerRun,1);a.equal(l.policy.maxAttempts,2);a(l.tasks&&Array.isArray(l.history))}
function plan(l,observations){
 validate(l);a(Array.isArray(observations));const observed=new Set(),out=[];
 for(const x of observations){const check=checks.find(c=>c[0]===x.id);a(check);a(!observed.has(x.id));observed.add(x.id);a(['pass','fail','inconclusive','missing'].includes(x.status));a(/^\d+$/.test(x.run));a(/^[a-f0-9]{40}$/.test(x.commit));
  if(x.status!=='fail')continue;
  const id='wide-'+x.id,previous=l.tasks[id];if(previous&&(['review_pending','claimed','blocked'].includes(previous.state)||previous.attempts>=l.policy.maxAttempts))continue;
  const fingerprint=hash([id,x.commit,x.run].join('\n'));if(l.generalDispatch?.[fingerprint])continue;
  const [worker,repairWorker,reviewer]=roles[check[1]];
  out.push({id,check:check[0],area:check[1],priority:check[2],worker,repairWorker,reviewer,run:x.run,commit:x.commit,fingerprint,mode:'anonymous_triage_then_scope_required'});
 }
 return out.sort((x,y)=>y.priority-x.priority||x.id.localeCompare(y.id))[0]||null;
}
async function run(l,observations,env,fetcher=fetch,now=new Date()){
 const t=plan(l,observations);if(!t)return {state:'no_ready_task',modelCalls:0,productionWrites:0};
 if(!canTriage(env,now))return {state:'budget_blocked',task:t,modelCalls:0,productionWrites:0};
 const c=checks.find(c=>c[0]===t.check),scratch={version:1,policy:l.policy,tasks:{},history:[]};
 reconcile(scratch,[{id:c[0],area:c[1],priority:c[2],rel:c[3],status:'fail'}],t.run);
 const result=await triage(scratch,env,fetcher,now);
 return {state:result.state==='triaged'?'scope_required':result.state,task:t,triage:result,modelCalls:result.modelCalls,...(Number.isInteger(result.retryAfter)?{retryAfter:result.retryAfter}:{}),productionWrites:0,execution:'no_unreviewed_patch',next:'register_exact_fixture_and_independent_regression'};
}
async function selftest(){const l={version:1,policy:{production:false,paidFallback:false,maxTasksPerRun:1,maxAttempts:2},tasks:{},history:[]};const commit='a'.repeat(40),obs=checks.map(c=>({id:c[0],status:'fail',run:'123',commit}));const t=plan(l,obs);a.equal(t.priority,100);a.equal(t.worker,'AI Auditor');a.equal(plan(l,obs.map(x=>({...x,status:'pass'}))),null);l.generalDispatch={[t.fingerprint]:{state:'scope_required'}};a.notEqual(plan(l,obs).fingerprint,t.fingerprint);let calls=0;const env={SCC_WIDE_DISCOVERY_FREE_BUDGET_CONFIRMED:'true',SCC_DEV_GROQ_FREE_CONFIRMED:'true',SCC_WIDE_BUDGET_VALID_UNTIL:'2026-11-30',GROQ_API_KEY:'synthetic'};
 const x=await run(l,obs,env,async(url,o)=>{calls++;a.equal(url,'https://api.groq.com/openai/v1/chat/completions');const e=JSON.parse(JSON.parse(o.body).messages[1].content);a(!('commit'in e));a(!('source'in e));return new Response(JSON.stringify({choices:[{message:{content:JSON.stringify({task:e.id,finding:'implementation',next:'scoped_fixture_required'})}}]}))},new Date('2026-11-28'));a.equal(x.state,'scope_required');a.equal(x.productionWrites,0);a.equal(calls,1);a.equal((await run(l,obs,{},()=>{throw Error('unexpected')},new Date('2026-11-28'))).state,'budget_blocked');console.log('SCC_GENERAL_DISPATCH_CONTRACT_PASS');}
async function main(){const [cmd,l,o,out]=process.argv.slice(2);if(cmd==='selftest')return selftest();a.equal(cmd,'dispatch');const result=await run(JSON.parse(fs.readFileSync(l)),JSON.parse(fs.readFileSync(o)),process.env);fs.writeFileSync(out,JSON.stringify(result,null,2));console.log('SCC_GENERAL_DISPATCH_RESULT='+JSON.stringify(result));if(!['scope_required','no_ready_task'].includes(result.state))process.exitCode=1;}
module.exports={plan,run};
if(require.main===module)main().catch(()=>{console.error('SCC_GENERAL_DISPATCH_BLOCKED');process.exitCode=1});
