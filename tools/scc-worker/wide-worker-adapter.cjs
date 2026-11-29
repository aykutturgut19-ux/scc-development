'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs');
const {checks,routeNext}=require('./wide-discovery.cjs');
// Candidate has no inference transport; central client retained for separately reviewed activation.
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
function workerRoutes(){return []}
function canTriage(){return false}
async function triage(l){const e=envelope(l);return e?{state:'budget_blocked',reason:'free_account_unverified',modelCalls:0}:{state:'no_ready_task',modelCalls:0}}
async function selftest(){const l={version:1,policy:{production:false,paidFallback:false,maxTasksPerRun:1,maxAttempts:2},tasks:{},history:[]};assert.equal((await triage(l)).state,'no_ready_task');assert.equal(canTriage({SCC_CENTRAL_GATEWAY_ENABLED:'true'}),false);assert.deepEqual(workerRoutes({}),[]);console.log('MR3_CENTRAL_HOLD_PASS')}
async function main(){const [cmd,ledger,out]=process.argv.slice(2);if(cmd==='selftest')return selftest();assert.equal(cmd,'triage');const l=JSON.parse(fs.readFileSync(ledger));const r=await triage(l,process.env);fs.writeFileSync(out,JSON.stringify(r,null,2)+'\n');console.log('SCC_WIDE_TRIAGE='+r.state)}
module.exports={envelope,quota,quotaDiagnostics,workerRoutes,canTriage,triage,validate};
if(require.main===module)main().catch(e=>{console.error('SCC_WIDE_ADAPTER_BLOCKED');process.exitCode=1});
