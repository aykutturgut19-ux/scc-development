'use strict';
// Test real pinned ledger in a separate checkout, no Git push; existing signed protocol.
const a=require('node:assert/strict'),fs=require('node:fs'),os=require('node:os'),path=require('node:path'),crypto=require('node:crypto'),{execFileSync,execFile}=require('node:child_process'),{promisify}=require('node:util');
const {openCoordinator}=require('../../tools/ecosystem/mcp/offline-coordinator.cjs'),{snapshotIdentity}=require('../../tools/ecosystem/mcp/queue-memory-bridge.cjs'),{runProtocol}=require('../../tools/ecosystem/mcp/result-protocol.cjs');
const {revision}=require('../../tools/ecosystem/mcp/maintenance-task.cjs');
const {buildPlan,scan}=require('../shared-discovery-coordinator.cjs');
const repo=path.resolve(process.argv[2]),base='84b785f28fcd401f86f8b9568548df2713bd812e',ref='refs/heads/issue59-isolated-ledger',file='tools/scc-worker/dynamic-ledger.json',taskId='wide-coordinator-pr52-integration',run='20261129002',rev=revision();
const git=(args,input)=>execFileSync('git',args,{cwd:repo,encoding:'utf8',input,timeout:10000,maxBuffer:1024*1024,env:{PATH:'/usr/bin:/bin',HOME:'/nonexistent',LANG:'C',GIT_CONFIG_NOSYSTEM:'1',GIT_CONFIG_GLOBAL:'/dev/null',GIT_AUTHOR_NAME:'offline-audit',GIT_AUTHOR_EMAIL:'offline@example.invalid',GIT_COMMITTER_NAME:'offline-audit',GIT_COMMITTER_EMAIL:'offline@example.invalid'}}).trim();
const read=()=>JSON.parse(git(['show',ref+':'+file])),head=()=>git(['rev-parse',ref]);
function cas(old,l){fs.writeFileSync(path.join(repo,file),JSON.stringify(l,null,2)+'\n');git(['add','--',file]);const tree=git(['write-tree']),commit=git(['commit-tree',tree,'-p',old,'-m','offline isolated ledger test']);git(['update-ref',ref,commit,old]);return commit}
const sha=x=>crypto.createHash('sha256').update(x).digest('hex');
(async()=>{a.equal(git(['rev-parse','HEAD']),base);git(['update-ref',ref,base,'0'.repeat(40)]);
const baseline=read(),l=structuredClone(baseline),t=l.tasks[taskId];a.equal(t.state,'coverage_blocked');a.equal(t.attempts,1);a(!Object.values(l.tasks).some(x=>x.state==='claimed'));
a.equal(buildPlan(l,scan(rev),rev).report.created,0);t.state='claimed';t.attempts++;t.run=run;t.revision=rev;t.modelDispatch=false;l.history.push({id:taskId,event:'claimed',run,attempt:t.attempts,modelCalls:0});const claimHead=cas(base,l);a.throws(()=>git(['update-ref',ref,base,base]));a.equal(read().tasks[taskId].state,'claimed');
const dir=fs.mkdtempSync(path.join(os.tmpdir(),'scc-shared-ledger-')),coordinator=openCoordinator(dir,crypto.randomBytes(32));try{
const files={'src/queue.js':'function reserve(){return 1;}'},symbol='reserve',{indexKey}=snapshotIdentity(rev,files);
const receipt={scope:'synthetic',nativeAcceptanceRun:46194988591,revision:rev,indexKey,engine:'0.12.1',publicArtifact:false,modelCalls:0,search:{cols:['name','label','lines','in','out'],groups:[{file:'src/queue.js',qn_prefix:'fixture',rows:[[symbol,'Function','1',0,0]]}],total:1,count:1,returned:1,has_more:false,truncated:false}};
coordinator.recordTrustedReceipt(rev,files,receipt);const claim={owner:crypto.randomUUID(),fence:2,taskId,revision:rev,role:'ai-auditor'},permit=coordinator.issue(read(),{taskId,run,role:claim.role,revision:rev,indexKey,symbol});
const loadTrusted=()=>({claim,ledger:read(),files,receipt});let outcome;
await runProtocol({coordinator,loadTrusted,permit,role:claim.role,commit:async(c,preflight)=>{
 const pre=JSON.parse(preflight);a.equal(pre.status,'evidence_received');a.equal(pre.modelDispatch,false);a.equal(head(),claimHead);
 const nonce=crypto.randomBytes(16).toString('hex'),key=crypto.randomBytes(32),kf=path.join(dir,'worker-key'),rf=path.join(dir,'request');
 fs.writeFileSync(kf,key,{mode:0o400,flag:'wx'});fs.writeFileSync(rf,JSON.stringify({taskId,run,revision:rev,role:c.role,nonce,ledger:read()}),{mode:0o400,flag:'wx'});
 const out=await promisify(execFile)(process.execPath,[path.join(__dirname,'worker.cjs'),rf,kf],{cwd:dir,encoding:'utf8',timeout:15000,maxBuffer:4096,env:{PATH:'/usr/bin:/bin',HOME:'/nonexistent',LANG:'C'}});
 a.equal(out.stderr,'');const {body,signature}=JSON.parse(out.stdout);const expected=crypto.createHmac('sha256',key).update(JSON.stringify(body)).digest('hex');
 a.equal(signature,expected);a.equal(body.nonce,nonce);a.equal(body.revision,rev);a.equal(body.taskId,taskId);a.equal(body.run,run);a.equal(body.modelCalls,0);a.equal(body.approved,false);a.equal(body.productionWrites,0);
 a.deepEqual(body.passed,require('./manifest.json').restoredControls);a.equal(head(),claimHead);
 const current=read(),task=current.tasks[taskId];a.equal(task.state,'claimed');a.equal(task.run,run);a.equal(task.fingerprint,t.fingerprint);
 task.state='coverage_blocked';task.claimCompleted=true;task.signedOfflineResult={...body,digest:sha(JSON.stringify(body)),preflightDigest:sha(preflight)};current.history.push({id:taskId,event:'coverage_blocked',run,attempt:2,modelCalls:0,reason:'five isolated dependency controls verified; ten remain'});cas(claimHead,current);outcome=task.signedOfflineResult;return true;
}});
const end=read();a.equal(end.tasks[taskId].attempts,2);a.equal(end.tasks[taskId].state,'coverage_blocked');a.equal(Object.keys(end.tasks).length,Object.keys(baseline.tasks).length);for(const id of Object.keys(baseline.tasks))if(id!==taskId)a.deepEqual(end.tasks[id],baseline.tasks[id]);a.equal(buildPlan(end,scan(rev),rev).report.next,null);a.throws(()=>coordinator.consume(end,permit,{files,receipt},claim.role));console.log('ISSUE59_SHARED_SIGNED_LEDGER_RESULT '+JSON.stringify({outcome,ledgerCAS:true,replayDenied:true,existingTasksPreserved:Object.keys(end.tasks).length-1,actualGitPush:false,scope:'pinned ledger isolated checkout; synthetic memory context; independent signed deterministic child'}));
}finally{coordinator.close();fs.rmSync(dir,{recursive:true,force:true})}
})().catch(e=>{console.error(e.message);process.exitCode=1});
