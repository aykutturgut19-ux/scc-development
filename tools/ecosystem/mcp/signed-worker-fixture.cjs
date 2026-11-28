'use strict';
// No native setup: consume synthetic fixture matching the previously accepted response format.
const fs=require('node:fs'),crypto=require('node:crypto'),path=require('node:path'),assert=require('node:assert/strict');
const {snapshotIdentity}=require('./queue-memory-bridge.cjs');
const {openCoordinator}=require('./offline-coordinator.cjs');
const {verifyEvidence}=require('./evidence-consumers.cjs');
const [engine,out,revision,run]=process.argv.slice(2);
const queue=require(path.resolve(engine));
const files={'example.js':'function cbmFixtureReserve(x) { return x + 1; }\n'};
const symbol='cbmFixtureReserve',key=crypto.randomBytes(32);
fs.mkdirSync(out,{mode:0o700});const store=path.join(out,'store');fs.mkdirSync(store,{mode:0o700});
const c=openCoordinator(store,key);
try{
 const snap=snapshotIdentity(revision,files);
 const receipt={scope:'synthetic',nativeAcceptanceRun:46194988591,revision,indexKey:snap.indexKey,engine:'0.12.1',modelCalls:0,publicArtifact:false,search:{cols:['name','label','lines','in','out'],groups:[{file:'example.js',qn_prefix:'fixture',rows:[[symbol,'Function','1',0,0]]}],total:1,returned:1,count:1,has_more:false,truncated:false}};
 c.recordTrustedReceipt(revision,files,receipt);
 for(const role of ['aider','codex','pullfrog','ai-auditor']){
  const r=queue.RULES.find(x=>x.worker===(role==='codex'?'Native Codex':'Aider'));
  const t={id:r.id,worker:r.worker,priority:r.priority,description:r.description,fingerprint:crypto.createHash('sha256').update(r.id+'\n'+r.old).digest('hex')};
  const ledger={version:1,tasks:{},history:[],policy:{maxTasksPerRun:1,maxAttempts:2,production:false,paidFallback:false}};
  queue.reconcile(ledger,[t]);queue.claim(ledger,t,run);
  const permit=c.issue(ledger,{taskId:t.id,run,role,revision,indexKey:snap.indexKey,symbol});
  const ctx=c.consume(ledger,permit,{files,receipt},role);
  if(role==='pullfrog'||role==='ai-auditor')assert.equal(verifyEvidence(ctx,role,ctx).status,'evidence_received');
  fs.writeFileSync(path.join(out,role+'.json'),JSON.stringify(ctx),{flag:'wx',mode:0o400});
  console.log('SIGNED_QUEUE_CONTEXT_PASS '+role);
 }
}finally{c.close()}
