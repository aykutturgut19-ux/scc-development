'use strict';
const assert=require('node:assert/strict');
const {test}=require('node:test');
const {snapshotIdentity,contextForClaim,indexReuse}=require('./queue-memory-bridge.cjs');
// Point to the actual pinned queue engine (never execute its AI entrypoints).
const queue=require(process.env.ISSUE59_QUEUE_ENGINE);
const revision='a'.repeat(40),run='59',symbol='reserve',files={'src/queue.js':'function reserve(x){return x+1;}\n'};
function setup(worker='Aider'){
 const rule=queue.RULES.find(r=>r.worker===worker);
 assert.ok(rule);
 const t={id:rule.id,worker,priority:rule.priority,description:rule.description,fingerprint:'b'.repeat(64)};
 const ledger={version:1,tasks:{},history:[],policy:{maxTasksPerRun:1,maxAttempts:2,production:false,paidFallback:false}};
 queue.reconcile(ledger,[t]);queue.claim(ledger,t,run);
 const id=snapshotIdentity(revision,files);
 return {ledger,taskId:t.id,run,role:worker==='Aider'?'aider':'codex',revision,files,symbol,receipt:{scope:'synthetic',nativeAcceptanceRun:46194988591,revision,indexKey:id.indexKey,modelCalls:0,publicArtifact:false,engine:'0.12.1',search:{cols:['name','label','lines','in','out'],groups:[{qn_prefix:'fixture',file:'src/queue.js',rows:[[symbol,'Function','1',0,0]]}],total:1,returned:1,count:1,has_more:false,truncated:false}}};
}
for(const role of ['aider','codex','pullfrog','ai-auditor'])test(role+' consumes real queue claim with synthetic search receipt',()=>{
 const a=setup(role==='codex'?'Native Codex':'Aider');a.role=role;
 const before=JSON.stringify(a.ledger),r=contextForClaim(a);
 assert.equal(r.role,role);assert.equal(r.modelDispatch,false);assert.equal(r.nativeExecution,false);
 assert.equal(JSON.stringify(a.ledger),before);
 if(['aider','codex'].includes(role))assert.equal(r.snippets[0].text,files['src/queue.js'].trim());
 else{assert.equal(r.referenceCount,1);assert.equal(r.snippets,undefined);assert.equal(r.references,undefined);}
});
for(const [name,mutate,error] of [
 ['wrong run',a=>a.run='60','LEASE_DENIED'],
 ['unclaimed',a=>a.ledger.tasks[a.taskId].state='ready','LEASE_DENIED'],
 ['wrong worker',a=>a.role='codex','WRONG_WORKER'],
 ['paid fallback',a=>a.ledger.policy.paidFallback=true,'QUEUE_DENIED'],
 ['production',a=>a.ledger.policy.production=true,'QUEUE_DENIED'],
 ['stale revision',a=>a.revision='c'.repeat(40),'STALE_OR_UNVERIFIED_INDEX'],
 ['changed content',a=>a.files={'src/queue.js':'function reserve(){return 2;}'},'STALE_OR_UNVERIFIED_INDEX'],
 ['private scope',a=>a.receipt.scope='reviewed-private','STALE_OR_UNVERIFIED_INDEX'],
 ['model call',a=>a.receipt.modelCalls=1,'STALE_OR_UNVERIFIED_INDEX'],
 ['public artifact',a=>a.receipt.publicArtifact=true,'STALE_OR_UNVERIFIED_INDEX'],
 ['wrong file',a=>a.receipt.search.groups[0].file='src/other.js','GROUP_DENIED'],
 ['truncated page',a=>a.receipt.search.truncated=true,'INCOMPLETE_PAGE'],
 ['secret path',a=>a.files={'secrets/key.js':'function reserve(){}'},'PATH_DENIED']
])test(name,()=>{const a=setup();mutate(a);assert.throws(()=>contextForClaim(a),new RegExp(error));});
test('same verified index can be reused; changed revision/content cannot',()=>{
 const a=snapshotIdentity(revision,files),b={...a,verified:true,engine:'0.12.1',profile:'fast'};
 assert.equal(indexReuse(b,a),true);
 assert.equal(indexReuse({...b,verified:false},a),false);
 assert.equal(indexReuse(b,snapshotIdentity('c'.repeat(40),files)),false);
 assert.equal(indexReuse(b,snapshotIdentity(revision,{'src/queue.js':'changed'})),false);
});
test('finished claim cannot be reused',()=>{
 const a=setup();queue.finish(a.ledger,a.taskId,a.run,true,'4');assert.throws(()=>contextForClaim(a),/LEASE_DENIED/);
});
