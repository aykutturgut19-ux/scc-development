'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs'),os=require('node:os'),path=require('node:path'),crypto=require('node:crypto');
const {test}=require('node:test');
const {openCoordinator}=require('./offline-coordinator.cjs');
const {snapshotIdentity}=require('./queue-memory-bridge.cjs');
const queue=require(process.env.ISSUE59_QUEUE_ENGINE);
function fixture(){
 const dir=fs.mkdtempSync(path.join(os.tmpdir(),'scc-coord-')),key=crypto.randomBytes(32),revision='a'.repeat(40),files={'src/queue.js':'function reserve(){return 1;}'},symbol='reserve';
 const rule=queue.RULES.find(x=>x.worker==='Aider'),taskId=rule.id,run='59',role='aider';
 const ledger={version:1,tasks:{},history:[],policy:{maxTasksPerRun:1,maxAttempts:2,production:false,paidFallback:false}};
 const task={id:taskId,priority:rule.priority,worker:rule.worker,fingerprint:'b'.repeat(64)};queue.reconcile(ledger,[task]);queue.claim(ledger,task,run);
 const {indexKey}=snapshotIdentity(revision,files);
 const receipt={scope:'synthetic',nativeAcceptanceRun:46194988591,revision,indexKey,engine:'0.12.1',publicArtifact:false,modelCalls:0,search:{cols:['name','label','lines','in','out'],groups:[{file:'src/queue.js',qn_prefix:'fixture',rows:[[symbol,'Function','1',0,0]]}],total:1,count:1,returned:1,has_more:false,truncated:false}};
 let c=openCoordinator(dir,key);c.recordTrustedReceipt(revision,files,receipt);
 const permit=()=>c.issue(ledger,{taskId,run,role,revision,indexKey,symbol},1000);
 return {dir,key,ledger,taskId,revision,files,receipt,permit,get c(){return c},restart(){c.close();c=openCoordinator(dir,key)},cleanup(){c.close();fs.rmSync(dir,{recursive:true,force:true})}};
}
function withFixture(name,fn){test(name,()=>{const f=fixture();try{fn(f)}finally{f.cleanup()}})}
withFixture('signed role scoped context and durable replay rejection',f=>{const p=f.permit();assert.equal(f.c.consume(f.ledger,p,f,'aider',1001).snippets.length,1);f.restart();assert.throws(()=>f.c.consume(f.ledger,p,f,'aider',1002),/REPLAY_DENIED/)});
withFixture('receipt survives process reopen',f=>{f.restart();assert.equal(f.c.reuse(f.revision,f.files,f.receipt),true)});
withFixture('changed source invalidates key',f=>assert.equal(f.c.reuse(f.revision,{'src/queue.js':'changed'},f.receipt),false));
withFixture('changed revision invalidates key',f=>assert.equal(f.c.reuse('c'.repeat(40),f.files,f.receipt),false));
withFixture('changed result rejected',f=>assert.equal(f.c.reuse(f.revision,f.files,{...f.receipt,search:{}}),false));
withFixture('forged signature rejected',f=>{const p=f.permit();p.body.role='codex';assert.throws(()=>f.c.consume(f.ledger,p,f,'codex',1001),/SIGNATURE_DENIED/)});
withFixture('other principal denied',f=>assert.throws(()=>f.c.consume(f.ledger,f.permit(),f,'pullfrog',1001),/PERMIT_DENIED/));
withFixture('expired permit denied',f=>assert.throws(()=>f.c.consume(f.ledger,f.permit(),f,'aider',61001),/PERMIT_DENIED/));
withFixture('closed claim denied',f=>{const p=f.permit();queue.finish(f.ledger,f.taskId,'59',true,'4');assert.throws(()=>f.c.consume(f.ledger,p,f,'aider',1001),/LEASE_DENIED/)});
withFixture('changed attempt denied',f=>{const p=f.permit();f.ledger.tasks[f.taskId].attempts++;assert.throws(()=>f.c.consume(f.ledger,p,f,'aider',1001),/LEASE_DENIED/)});
withFixture('private scope denied',f=>assert.throws(()=>f.c.recordTrustedReceipt(f.revision,f.files,{...f.receipt,scope:'private'}),/RECEIPT_DENIED/));
withFixture('metadata does not contain source',f=>{assert.equal(fs.readFileSync(path.join(f.dir,'receipts.sqlite')).includes(Buffer.from(f.files['src/queue.js'])),false)});
withFixture('tampered stored receipt rejected',f=>{const {DatabaseSync}=require('node:sqlite');let d=new DatabaseSync(path.join(f.dir,'receipts.sqlite'));d.exec("UPDATE receipts SET sig = 'bad'");d.close();assert.throws(()=>f.c.reuse(f.revision,f.files,f.receipt),/SIGNATURE_DENIED/)});
withFixture('unsafe database mode refused',f=>{fs.chmodSync(path.join(f.dir,'receipts.sqlite'),0o644);assert.throws(()=>openCoordinator(f.dir,f.key),/DB_DENIED/)});
