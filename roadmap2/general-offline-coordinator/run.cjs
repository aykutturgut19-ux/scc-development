'use strict';
const a=require('node:assert/strict'),fs=require('node:fs'),os=require('node:os'),path=require('node:path'),crypto=require('node:crypto'),{execFileSync,execFile}=require('node:child_process'),{promisify}=require('node:util'),m=require('./manifest.json'),{scan,discover,claim,finish,finishReviewed,digest}=require('./core.cjs');
if(process.argv[2]==='--accept-existing-review'){try{if(process.argv.length!==8)throw Error('REVIEW_ARGUMENTS');const [ledgerRoot,sourceRoot,runFile,jobsFile,logFile]=process.argv.slice(3);const readBounded=(p,max)=>{const st=fs.statSync(p);if(!st.isFile()||st.size>max)throw Error('REVIEW_INPUT_DENIED');return fs.readFileSync(p,'utf8')};const receipt=require('./core.cjs').acceptExistingReview({ledgerRoot,sourceRoot,runRecord:JSON.parse(readBounded(runFile,65536)),jobsRecord:JSON.parse(readBounded(jobsFile,131072)),log:readBounded(logFile,524288)});console.log('SCC_REVIEW_RECEIPT_ACCEPTED '+JSON.stringify(receipt));}catch(e){console.error('REVIEW_RECEIPT_HELD '+e.message);process.exitCode=1}return;}
if(process.argv[2]==='--schedule-plan'){try{if(process.argv.length!==5)throw Error('SCHEDULE_ARGUMENTS');const result=require('./core.cjs').schedulePlan(path.resolve(process.argv[3]),path.resolve(process.argv[4]),Date.now());console.log('MR3_SCHEDULE_PLAN '+JSON.stringify(result));}catch(e){console.error(e.message);process.exitCode=1}return;}
const focused=process.argv[4]==='--review-handoff';
const repo=path.resolve(process.argv[2]),source=path.resolve(process.argv[3]),ref='refs/heads/issue59-general-isolated',file='tools/scc-worker/dynamic-ledger.json';
const git=(args,input)=>execFileSync('git',args,{cwd:repo,encoding:'utf8',input,timeout:10000,maxBuffer:2097152,env:{PATH:'/usr/bin:/bin',HOME:'/nonexistent',LANG:'C',GIT_CONFIG_NOSYSTEM:'1',GIT_CONFIG_GLOBAL:'/dev/null',GIT_AUTHOR_NAME:'offline-audit',GIT_AUTHOR_EMAIL:'offline@example.invalid',GIT_COMMITTER_NAME:'offline-audit',GIT_COMMITTER_EMAIL:'offline@example.invalid'}}).trim();
const read=()=>JSON.parse(git(['show',ref+':'+file])),head=()=>git(['rev-parse',ref]);
function cas(old,l){fs.writeFileSync(path.join(repo,file),JSON.stringify(l,null,2)+'\n');git(['add','--',file]);const tree=git(['write-tree']),c=git(['commit-tree',tree,'-p',old,'-m','isolated general audit']);git(['update-ref',ref,c,old]);return c}
(async()=>{a.equal(git(['rev-parse','HEAD']),m.ledgerCommit);git(['update-ref',ref,m.ledgerCommit,'0'.repeat(40)]);const initial=read(),findings=scan(source,initial),now=Date.now();if(!focused){a.equal(findings.length,3);a.equal(findings[0].priority,100);}const p=claim(initial,findings,now,crypto.randomBytes(16).toString('hex')),old=cas(m.ledgerCommit,p.ledger);if(!focused){a.equal(discover(read(),findings,now).created,0);a.equal(discover(read(),findings,now).next,null);a.throws(()=>git(['update-ref',ref,m.ledgerCommit,m.ledgerCommit]));a.throws(()=>finish(read(),{...p.lease,owner:'b'.repeat(32)},{},now),/STALE_LEASE/);}
const dir=fs.mkdtempSync(path.join(os.tmpdir(),'scc-general-'));try{const nonce=crypto.randomBytes(16).toString('hex'),key=crypto.randomBytes(32),rf=path.join(dir,'request'),kf=path.join(dir,'key');fs.writeFileSync(kf,key,{mode:0o400,flag:'wx'});fs.writeFileSync(rf,JSON.stringify({task:p.task,ledger:initial,nonce,run:p.lease.run}),{mode:0o400,flag:'wx'});const out=await promisify(execFile)(process.execPath,[path.join(__dirname,'worker.cjs'),source,rf,kf],{cwd:dir,encoding:'utf8',timeout:15000,maxBuffer:4096,env:{PATH:'/usr/bin:/bin',HOME:'/nonexistent',LANG:'C'}});a.equal(out.stderr,'');const {body,signature}=JSON.parse(out.stdout);a.equal(body.nonce,nonce);const expected=crypto.createHmac('sha256',key).update(JSON.stringify(body)).digest('hex');a(/^[a-f0-9]{64}$/.test(signature)&&crypto.timingSafeEqual(Buffer.from(signature,'hex'),Buffer.from(expected,'hex')));a.equal(head(),old);if(!focused)a.throws(()=>finish(read(),p.lease,{...body,modelCalls:1},Date.now()),/RESULT_DENIED/);
const reviewNonce=crypto.randomBytes(16).toString('hex'),reviewKey=crypto.randomBytes(32),rq=path.join(dir,'review-request'),rk=path.join(dir,'review-key');
fs.unlinkSync(kf);
fs.writeFileSync(rk,reviewKey,{mode:0o400,flag:'wx'});
fs.writeFileSync(rq,JSON.stringify({task:p.task,ledger:initial,nonce:reviewNonce,run:p.lease.run,review:{executionDigest:digest(body),leaseDigest:digest(p.lease)}}),{mode:0o400,flag:'wx'});
const checked=await promisify(execFile)(process.execPath,[path.join(__dirname,'worker.cjs'),source,rq,rk],{cwd:dir,encoding:'utf8',timeout:15000,maxBuffer:4096,env:{PATH:'/usr/bin:/bin',HOME:'/nonexistent',LANG:'C'}});
a.equal(checked.stderr,'');const execution={body,signature},review=JSON.parse(checked.stdout),challenge={executionKey:key,reviewKey,executionNonce:nonce,reviewNonce};
const claimed=read(),stamp=Date.now();a.equal(head(),old);
if(focused){
 const sign=(b,k)=>({body:b,signature:crypto.createHmac('sha256',k).update(JSON.stringify(b)).digest('hex')});
 const bad=[
  [{...execution,signature:'0'.repeat(64)},review,challenge],
  [execution,{...review,signature:'0'.repeat(64)},challenge],
  [execution,sign({...review.body,executionDigest:'0'.repeat(64)},reviewKey),challenge],
  [execution,sign({...review.body,leaseDigest:'0'.repeat(64)},reviewKey),challenge],
  [execution,sign({...review.body,nonce},reviewKey),challenge],
  [execution,sign(review.body,key),{...challenge,reviewKey:key}],
  [execution,sign({...review.body,approved:true},reviewKey),challenge]
 ];
 for(const [e,r,c] of bad)a.throws(()=>finishReviewed(claimed,p.lease,e,r,c,stamp),/INDEPENDENT_REVIEW_DENIED|RESULT_DENIED/);
 a.equal(head(),old);
}
const end=finishReviewed(claimed,p.lease,execution,review,challenge,stamp);cas(old,end);
if(focused){
 const t=read().tasks[p.task.id];a.equal(t.state,'review_pending');a.equal(t.offlineIndependentReview.body.executionDigest,digest(body));a.equal(t.offlineIndependentReview.nativePrincipalAccepted,false);a.equal(t.offlineReceipt.approved,false);
 console.log('SCC_INDEPENDENT_REVIEW_HANDOFF '+JSON.stringify({taskId:t.id,executionDigest:digest(body),reviewDigest:t.offlineIndependentReview.digest,negativeCases:7,independentProcesses:2,distinctKeys:true,localCas:true,state:t.state,nativePrincipalAccepted:false,remoteWrites:0,modelCalls:0,productionWrites:0,taskClosed:false}));
 return;
}
const next=discover(read(),findings,Date.now());a.equal(next.created,0);a.equal(next.next.priority,95);a.notEqual(next.next.id,p.task.id);a.throws(()=>finish(read(),p.lease,body,Date.now()),/STALE_LEASE/);for(const id of Object.keys(initial.tasks))a.deepEqual(end.tasks[id],initial.tasks[id]);console.log('GENERAL_OFFLINE_RESULT '+JSON.stringify({findings,completed:end.tasks[p.task.id],next:next.next.id,oldTasksPreserved:Object.keys(initial.tasks).length,atomicLocalLedger:true,duplicateSuppressed:true,signatureVerified:true,remotePush:false,modelCalls:0,productionWrites:0}));
}finally{fs.rmSync(dir,{recursive:true,force:true})}})().catch(e=>{console.error(e.stack||e.message);process.exitCode=1});
