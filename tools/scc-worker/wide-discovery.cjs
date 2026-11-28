'use strict';
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict'),crypto=require('node:crypto');
const {spawnSync}=require('node:child_process');
const G='tools/scc-gateway/', D='tools/examples/agency-agents/scc-master-dashboard-integration/phase4/';
const checks=Object.freeze([
 ['worker-groq','workers',90,G+'groq-worker-policy.test.cjs'],
 ['worker-router','workers',90,G+'router/test.cjs'],
 ['worker-gateway','workers',85,G+'test-worker-gateway.cjs'],
 ['mcp-policy','security',100,G+'test-mcp-policy.cjs'],
 ['oauth-vault','security',100,G+'test-oauth-vault.cjs'],
 ['oauth-pkce','security',100,G+'test-oauth-pkce.cjs'],
 ['refresh','security',95,G+'test-refresh-coordinator.cjs'],
 ['supabase-refresh','crm',95,G+'test-supabase-refresh-adapter.cjs'],
 ['notion-role','crm',95,G+'test-notion-role-runtime.cjs'],
 ['dashboard-auth','security',100,G+'test-dashboard-auth.cjs'],
 ['dashboard-ai-role','dashboard',90,G+'test-ai-api-role.cjs'],
 ['dashboard-panel','dashboard',85,G+'test-ai-panel.cjs'],
 ['crm-api','crm',95,D+'api.test.cjs'],
 ['capacity-255','crm',90,'tools/tests/phase4-capacity-255-regression.cjs'],
 ['factory-map','dashboard',90,'tools/tests/scc-85-plant-dashboard.test.cjs'],
 ['map-pins','dashboard',85,'tools/tests/scc-map-safe-11-pins.test.cjs']
]);
const hash=s=>crypto.createHash('sha256').update(s).digest('hex');
function verify(l){assert.equal(l.version,1);assert.equal(l.policy.production,false);assert.equal(l.policy.paidFallback,false);assert.equal(l.policy.maxTasksPerRun,1);assert.equal(l.policy.maxAttempts,2);assert(l.tasks&&Array.isArray(l.history));}
function runCheck(root,c){
 const [id,area,priority,rel]=c, file=path.join(root,rel);
 let status='missing';
 if(fs.existsSync(file)){
  const r=spawnSync(process.execPath,[file],{cwd:root,env:{PATH:'/usr/bin:/bin',HOME:'/tmp',CI:'true',TZ:'UTC'},stdio:'ignore',timeout:8000,killSignal:'SIGKILL'});
  status=r.error?'inconclusive':r.status===0?'pass':r.status===null?'inconclusive':'fail';
 }
 return {id,area,priority,rel,status};
}
function inventory(root){
 const r=spawnSync('git',['ls-files','-z'],{cwd:root,encoding:'utf8',maxBuffer:8*1024*1024});
 assert.equal(r.status,0,'inventory_failed');
 const files=r.stdout.split('\0').filter(Boolean), covered=new Set(checks.map(c=>c[3]));
 return {workflows:files.filter(p=>p.startsWith('.github/workflows/')&&/\.ya?ml$/.test(p)).length,
 tools:files.filter(p=>p.startsWith('tools/')).length,
 testsNotExecuted:files.filter(p=>/(?:test|spec|regression)[^/]*\.(?:cjs|mjs|js|py)$/.test(p)&&!covered.has(p)).length,
 browser:'not_run',liveCRM:'not_run',liveWorkers:'not_run',liveSecurity:'not_run'};
}
function reconcile(l,results,run){
 verify(l);assert(/^\d+$/.test(run));l.wideDiscovery??={checks:{},lastRun:null};
 const d=l.wideDiscovery;
 for(const c of results){
  assert(checks.some(x=>x[0]===c.id&&x[3]===c.rel));assert(['pass','fail','missing','inconclusive'].includes(c.status));
  const id='wide-'+c.id, prev=d.checks[c.id], same=prev?.status===c.status;
  d.checks[c.id]={status:c.status,area:c.area,lastRun:run,firstRun:same?prev.firstRun:run};
  const task=l.tasks[id];
  if(c.status==='fail'){
   const fingerprint=hash(id+'\n'+c.rel);
   if(!task){l.tasks[id]={id,priority:c.priority,worker:'triage',fingerprint,description:'Offline regression failed: '+c.id,state:'triage_pending',attempts:0,run};l.history.push({id,event:'triage_pending',run});}
   else {assert.equal(task.fingerprint,fingerprint);if(task.state==='resolved_observation'){task.state='triage_pending';task.run=run;l.history.push({id,event:'regression_reopened',run});}}
  }else if(c.status==='pass'&&task?.state==='triage_pending'){
   task.state='resolved_observation';l.history.push({id,event:'probe_passed_not_worker_verified',run});
  }
 }
 d.lastRun=run;return l;
}
function selftest(){
 const l={version:1,policy:{production:false,paidFallback:false,maxTasksPerRun:1,maxAttempts:2},tasks:{legacy:{state:'review_pending'}},history:[]};
 const c={id:checks[0][0],area:'workers',priority:90,rel:checks[0][3],status:'fail'};
 reconcile(l,[c],'1');reconcile(l,[c],'2');assert.equal(l.history.length,1);assert.equal(l.tasks.legacy.state,'review_pending');
 reconcile(l,[{...c,status:'missing'}],'3');assert.equal(l.tasks['wide-'+c.id].state,'triage_pending');
 reconcile(l,[{...c,status:'pass'}],'4');assert.equal(l.tasks['wide-'+c.id].state,'resolved_observation');
 reconcile(l,[c],'5');assert.equal(l.tasks['wide-'+c.id].state,'triage_pending');assert.equal(Object.keys(l.tasks).length,2);
 assert.throws(()=>reconcile({...l,policy:{...l.policy,paidFallback:true}},[c],'6'));
 console.log('SCC_WIDE_DISCOVERY_SELFTEST_OK');
}
function main(){
 const [cmd,ledger,report,run]=process.argv.slice(2);
 if(cmd==='selftest')return selftest();
 assert.equal(cmd,'scan');assert(ledger&&report&&run);
 const root=process.cwd(),l=JSON.parse(fs.readFileSync(ledger,'utf8'));verify(l);
 const results=checks.map(c=>runCheck(root,c));const coverage=inventory(root);
 reconcile(l,results,run);l.wideDiscovery.coverage=coverage;
 fs.writeFileSync(ledger,JSON.stringify(l,null,2)+'\n');
 fs.writeFileSync(report,JSON.stringify({run,results,coverage,modelCalls:0,productionWrites:0},null,2)+'\n');
 console.log(JSON.stringify({checks:results.map(({id,status})=>({id,status})),coverage}));
}
module.exports={checks,reconcile,runCheck,selftest};
if(require.main===module)main();
