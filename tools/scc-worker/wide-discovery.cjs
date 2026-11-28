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
 ['map-pins','dashboard',85,'tools/tests/scc-map-safe-11-pins.test.cjs'],
 ['browser-guard','security',95,'tools/browser/test-guard.py','browser-cache'],
 ['impeccable-browser','dashboard',75,'tools/browser/test-impeccable.py','design-cache'],
 ['taste-full','dashboard',75,'tools/browser/test-taste-full.py','design-cache'],
 ['taste-layout','dashboard',75,'tools/browser/test-taste.py','design-cache'],
 ['three-animation','dashboard',80,'tools/browser/test-three.mjs','browser-cache'],
 ['visual-layout','dashboard',80,'tools/browser/test-visual.mjs','browser-cache'],
 ['synthetic-dashboard-browser','dashboard',80,'tools/examples/agency-agents/scc-master-dashboard-integration/browser.test.mjs','browser-cache'],
 ['domain-reconciliation','crm',90,'tools/examples/agency-agents/scc-master-dashboard-integration/domain.test.mjs'],
 ['legacy-phase4-browser','dashboard',85,D+'browser.test.mjs','browser-cache'],
 ['current-dashboard-browser','dashboard',95,G+'test-dashboard-browser.mjs','browser-cache'],
 ['dynamic-engine','workers',95,'tools/scc-worker/dynamic-engine.test.cjs'],
 ['coordinator-isolation','security',100,'tools/test_coordination.py','coordinator-cache'],
 ['credential-scanner','security',100,'tools/test_precommit_audit.py'],
 ['offline-restore','workers',85,'tools/test_restore.py','coordinator-cache'],
 ['safety-gates','security',100,'tools/test_safety_gates.py','scratch'],
 ['workflow-gates','workers',90,'tools/test_workflow_gates.py','coordinator-cache']
]);
const routes=Object.freeze({
 workers:{worker:'Aider',repairWorker:'Native Codex',reviewer:'AI Auditor'},
 crm:{worker:'Pullfrog',repairWorker:'Native Codex',reviewer:'AI Auditor'},
 dashboard:{worker:'Native Codex',repairWorker:'Aider',reviewer:'AI Auditor'},
 security:{worker:'AI Auditor',repairWorker:'Native Codex',reviewer:'AI Auditor'}
});
const historical=new Set(['capacity-255','factory-map','map-pins']);
const hash=s=>crypto.createHash('sha256').update(s).digest('hex');
function verify(l){assert.equal(l.version,1);assert.equal(l.policy.production,false);assert.equal(l.policy.paidFallback,false);assert.equal(l.policy.maxTasksPerRun,1);assert.equal(l.policy.maxAttempts,2);assert(l.tasks&&Array.isArray(l.history));}
function runCheck(root,c){
 const [id,area,priority,rel,profile]=c, file=path.join(root,rel);
 let status='missing', reason=null;
 if(fs.existsSync(file)){
  // Cache-dependent suites run only in a separately prepared hermetic runner.
  // Never download browser binaries, packages, or tool sources in the daily scan.
  if(profile&&profile!=='scratch'){
   status='inconclusive';reason=profile+'_required';
  }else{
   const isPy=rel.endsWith('.py');
   const command=isPy?'python3':process.execPath;
   const env={PATH:process.env.PATH||'/usr/bin:/bin',HOME:'/tmp',CI:'true',TZ:'UTC',PYTHONDONTWRITEBYTECODE:'1',GIT_CONFIG_NOSYSTEM:'1',GIT_CONFIG_GLOBAL:'/dev/null',GIT_AUTHOR_NAME:'SCC test',GIT_AUTHOR_EMAIL:'test@example.invalid',GIT_COMMITTER_NAME:'SCC test',GIT_COMMITTER_EMAIL:'test@example.invalid'};
   const r=spawnSync(command,[file],{cwd:root,env,stdio:'ignore',timeout:profile==='scratch'?25000:8000,killSignal:'SIGKILL'});
   status=r.error?'inconclusive':r.status===0?'pass':r.status===null?'inconclusive':'fail';
   if(status==='inconclusive')reason='runtime_or_timeout';
  }
 }
 return {id,area,priority,rel,status,reason};
}
function inventory(root){
 const r=spawnSync('git',['ls-files','-z'],{cwd:root,encoding:'utf8',maxBuffer:8*1024*1024});
 assert.equal(r.status,0,'inventory_failed');
 const files=r.stdout.split('\0').filter(Boolean), covered=new Set(checks.map(c=>c[3]));
 return {workflows:files.filter(p=>p.startsWith('.github/workflows/')&&/\.ya?ml$/.test(p)).length,
 tools:files.filter(p=>p.startsWith('tools/')).length,
 unregisteredTests:files.filter(p=>/(?:test|spec|regression)[^/]*\.(?:cjs|mjs|js|py)$/.test(p)&&!covered.has(p)).length,
 browser:'not_run',liveCRM:'not_run',liveWorkers:'not_run',liveSecurity:'not_run'};
}
function reconcile(l,results,run){
 verify(l);assert(/^\d+$/.test(run));l.wideDiscovery??={checks:{},lastRun:null};
 const d=l.wideDiscovery;
 for(const c of results){
  assert(checks.some(x=>x[0]===c.id&&x[3]===c.rel));assert(['pass','fail','missing','inconclusive'].includes(c.status));
  const id='wide-'+c.id, prev=d.checks[c.id], same=prev?.status===c.status;
  d.checks[c.id]={status:c.status,area:c.area,lastRun:run,firstRun:same?prev.firstRun:run,...(c.reason?{reason:c.reason}:{})};
  const task=l.tasks[id];
  if(c.status==='fail'||c.status==='missing'||c.status==='inconclusive'){
   const route=routes[c.area], state=c.status==='fail'?'triage_pending':'coverage_blocked';
   const fingerprint=hash(id+'\n'+c.rel);
   if(!task){l.tasks[id]={id,priority:c.priority,...route,fingerprint,description:'Offline check: '+c.id,state,attempts:0,run,checkStatus:c.status,dispatchMode:'requires_scoped_adapter',...(historical.has(c.id)?{relatedPR:36,relatedTask:'SCC-INT-001'}:{})};l.history.push({id,event:state,run});}
   else {assert.equal(task.fingerprint,fingerprint);if(['resolved_observation','triage_pending','coverage_blocked'].includes(task.state)){if(task.state!==state){task.state=state;task.run=run;l.history.push({id,event:state,run});}task.checkStatus=c.status;}}
  }else if(c.status==='pass'&&['triage_pending','coverage_blocked'].includes(task?.state)){
   task.state='resolved_observation';task.checkStatus='pass';task.run=run;l.history.push({id,event:'probe_passed_not_worker_verified',run});
  }
 }
 d.lastRun=run;return l;
}
function routeNext(l){
 verify(l);
 const items=Object.values(l.tasks).filter(t=>t.id?.startsWith('wide-')&&t.state==='triage_pending'&&t.attempts<l.policy.maxAttempts);
 return items.sort((a,b)=>b.priority-a.priority||a.id.localeCompare(b.id))[0]||null;
}
function selftest(){
 const l={version:1,policy:{production:false,paidFallback:false,maxTasksPerRun:1,maxAttempts:2},tasks:{legacy:{state:'review_pending'}},history:[]};
 const c={id:checks[0][0],area:'workers',priority:90,rel:checks[0][3],status:'fail'};
 reconcile(l,[c],'1');reconcile(l,[c],'2');assert.equal(l.history.length,1);assert.equal(l.tasks.legacy.state,'review_pending');
 reconcile(l,[{...c,status:'missing'}],'3');assert.equal(l.tasks['wide-'+c.id].state,'coverage_blocked');
 reconcile(l,[{...c,status:'pass'}],'4');assert.equal(l.tasks['wide-'+c.id].state,'resolved_observation');assert.equal(l.tasks['wide-'+c.id].checkStatus,'pass');assert.equal(l.tasks['wide-'+c.id].run,'4');
 reconcile(l,[c],'5');assert.equal(l.tasks['wide-'+c.id].state,'triage_pending');assert.equal(Object.keys(l.tasks).length,2);assert.equal(routeNext(l).worker,'Aider');assert.equal(routeNext(l).dispatchMode,'requires_scoped_adapter');
 assert.throws(()=>reconcile({...l,policy:{...l.policy,paidFallback:true}},[c],'6'));
 console.log('SCC_WIDE_DISCOVERY_SELFTEST_OK');
}
function main(){
 const [cmd,ledger,report,run]=process.argv.slice(2);
 if(cmd==='selftest')return selftest();
 assert.equal(cmd,'scan');assert(ledger&&report&&run);
 const root=process.cwd(),l=JSON.parse(fs.readFileSync(ledger,'utf8'));verify(l);
 const results=checks.map(c=>runCheck(root,c));const coverage=inventory(root);coverage.testsNotExecuted=results.filter(c=>c.status==='missing'||c.status==='inconclusive').length;
 reconcile(l,results,run);l.wideDiscovery.coverage=coverage;
 fs.writeFileSync(ledger,JSON.stringify(l,null,2)+'\n');
 fs.writeFileSync(report,JSON.stringify({run,results,coverage,nextTriage:routeNext(l),modelCalls:0,productionWrites:0},null,2)+'\n');
 console.log(JSON.stringify({checks:results.map(({id,status,reason})=>({id,status,reason})),coverage}));
}
module.exports={checks,reconcile,runCheck,selftest,routeNext};
if(require.main===module)main();
