'use strict';
const a=require('node:assert/strict'),fs=require('node:fs'),os=require('node:os'),path=require('node:path'),crypto=require('node:crypto'),{execFileSync,execFile}=require('node:child_process'),{promisify}=require('node:util'),m=require('./manifest.json'),{scan,discover,claim,finish,finishReviewed,digest}=require('./core.cjs');
if(process.argv[2]==='--existing-task-tool-options'){
 try{
  if(process.argv.length!==4)throw Error('TASK_TOOL_OPTIONS_ARGUMENTS');
  const root=path.resolve(process.argv[3]),c=require('./core.cjs'),g=require('../../tools/ecosystem/evidence-gate.cjs');
  const revision=c.git(root,['rev-parse','HEAD']),file='tools/scc-worker/dynamic-ledger.json';
  const ledger=JSON.parse(c.git(root,['show',revision+':'+file]));
  const data=g.load(path.resolve(__dirname,'../../tools/ecosystem/manifest.json'));
  console.log('SCC_EXISTING_TASK_TOOL_OPTIONS '+JSON.stringify({ledgerRevision:revision,...g.taskToolOptions(data,ledger)}));
 }catch(e){console.error('SCC_TASK_TOOL_OPTIONS_HELD '+(/^[A-Z_]+$/.test(e.message)?e.message:'INPUT_DENIED'));process.exitCode=1}return;
}
if(process.argv[2]==='--inspect-existing-cloudflare-review'){
 try{
  if(process.argv.length!==8)throw Error('MODEL_REVIEW_ARGUMENTS');
  const [ledgerRoot,sourceRoot,runFile,jobsFile,logFile]=process.argv.slice(3);
  const read=(p,max)=>{const st=fs.statSync(p);if(!st.isFile()||st.size>max)throw Error('MODEL_REVIEW_INPUT_DENIED');return fs.readFileSync(p,'utf8')};
  const out=require('./core.cjs').inspectExistingCloudflareTaskReview({ledgerRoot,sourceRoot,runRecord:JSON.parse(read(runFile,65536)),jobsRecord:JSON.parse(read(jobsFile,262144)),log:read(logFile,524288)});
  console.log('SCC_HISTORICAL_MODEL_REVIEW_EVIDENCE '+JSON.stringify(out));
 }catch(e){console.error('SCC_HISTORICAL_MODEL_REVIEW_HELD '+(/^[A-Z_]+$/.test(e.message)?e.message:'EVIDENCE_DENIED'));process.exitCode=1}return;
}
if(process.argv[2]==='--execute-cloudflare-task-review'){
 (async()=>{
  if(process.argv.length!==5)throw Error('TASK_MODEL_REVIEW_ARGUMENTS');
  const out=await require('./core.cjs').executeCloudflareTaskReview(process.argv[3],process.argv[4]);
  console.log('SCC_TASK_MODEL_REVIEW_RECEIPT '+JSON.stringify(out));
 })().catch(e=>{console.error('SCC_TASK_MODEL_REVIEW_HELD '+(/^[A-Z0-9_]+$/.test(e.message)?e.message:'EXECUTION_UNCERTAIN_NO_RETRY'));process.exitCode=1});return;
}
if(process.argv[2]==='--prepare-cloudflare-task-review'){
 try{
  if(process.argv.length!==5)throw Error('MODEL_REVIEW_ARGUMENTS');
  const out=require('./core.cjs').prepareCloudflareTaskReview({ledgerRoot:process.argv[3],sourceRoot:process.argv[4]});
  console.log('SCC_TASK_MODEL_REVIEW_REQUEST '+JSON.stringify(out));
 }catch(e){console.error('SCC_TASK_MODEL_REVIEW_HELD '+(/^[A-Z_]+$/.test(e.message)?e.message:'REVIEW_DENIED'));process.exitCode=1}return;
}
if(process.argv[2]==='--independent-machine-reviewer'){
 require('./closure-reviewer-host.cjs').review(process.argv.slice(3)).catch(e=>{console.error('SCC_INDEPENDENT_MACHINE_HELD '+(/^[A-Z_]+$/.test(e.message)?e.message:'MACHINE_REVIEW_DENIED'));process.exitCode=1});return;
}
if(process.argv[2]==='--accept-existing-review'){try{if(process.argv.length!==8)throw Error('REVIEW_ARGUMENTS');const [ledgerRoot,sourceRoot,runFile,jobsFile,logFile]=process.argv.slice(3);const readBounded=(p,max)=>{const st=fs.statSync(p);if(!st.isFile()||st.size>max)throw Error('REVIEW_INPUT_DENIED');return fs.readFileSync(p,'utf8')};const receipt=require('./core.cjs').acceptExistingReview({ledgerRoot,sourceRoot,runRecord:JSON.parse(readBounded(runFile,65536)),jobsRecord:JSON.parse(readBounded(jobsFile,131072)),log:readBounded(logFile,524288)});console.log('SCC_REVIEW_RECEIPT_ACCEPTED '+JSON.stringify(receipt));}catch(e){console.error('REVIEW_RECEIPT_HELD '+e.message);process.exitCode=1}return;}
if(process.argv[2]==='--schedule-plan'){try{if(process.argv.length!==5)throw Error('SCHEDULE_ARGUMENTS');const result=require('./core.cjs').schedulePlan(path.resolve(process.argv[3]),path.resolve(process.argv[4]),Date.now());console.log('MR3_SCHEDULE_PLAN '+JSON.stringify(result));}catch(e){console.error(e.message);process.exitCode=1}return;}

if(process.argv[2]==='--task-readiness-scope'||process.argv[2]==='--task-provider-readiness'||process.argv[2]==='--prepare-review-closure'){
 (async()=>{
  const c=require('./core.cjs'),cmd=process.argv[2],args=process.argv.slice(3);
  if(cmd==='--task-readiness-scope'){
   if(args.length!==3)throw Error('READINESS_ARGUMENTS');
   const scope=c.taskReadinessScope(args[0],args[1],args[2]);console.log('SCC_TASK_READINESS_SCOPE '+JSON.stringify({scope,scopeDigest:c.digest(scope),audience:c.taskReadinessAudience(scope),dispatchAllowed:false,modelCalls:0,authorityWrites:0}));return;
  }
  if(cmd==='--task-provider-readiness'){
   if(args.length!==2)throw Error('READINESS_ARGUMENTS');
   const out=await c.readTaskProviderReadiness(...args);console.log('SCC_TASK_PROVIDER_READINESS '+JSON.stringify(out));if(out.state==='held')process.exitCode=1;return;
  }
  if(args.length!==6)throw Error('CLOSURE_ARGUMENTS');
  const [ledgerRoot,historicalLedgerRoot,sourceRoot,runFile,jobsFile,logFile]=args;
  const read=(p,max)=>{const st=fs.statSync(p);if(!st.isFile()||st.size>max)throw Error('CLOSURE_INPUT_DENIED');return fs.readFileSync(p,'utf8')};
  const out=c.prepareReviewClosure({ledgerRoot,historicalLedgerRoot,sourceRoot,runRecord:JSON.parse(read(runFile,65536)),jobsRecord:JSON.parse(read(jobsFile,131072)),log:read(logFile,524288)});
  console.log('SCC_TASK_CLOSURE_PREPARED '+JSON.stringify(out));
 })().catch(e=>{console.error(String(e.message).slice(0,120));process.exitCode=1});return;
}



if(process.argv[2]==='--issue-closure-reviewer-identity'){
 (async()=>{
  if(process.argv.length!==5)throw Error('CLOSURE_REVIEWER_ARGUMENTS');
  const [approvalFile,tokenFile]=process.argv.slice(3);
  const fd=fs.openSync(approvalFile,fs.constants.O_RDONLY|fs.constants.O_NOFOLLOW);
  let approval;
  try{const st=fs.fstatSync(fd);if(!st.isFile()||st.size>8192||(st.mode&0o077)!==0)throw Error('CLOSURE_INPUT_DENIED');approval=JSON.parse(fs.readFileSync(fd,'utf8'))}finally{fs.closeSync(fd)}
  const out=await require('./core.cjs').issueClosureReviewerIdentity(approval);
  // Private handoff file only; never stdout, workflow artifacts or summaries.
  fs.writeFileSync(tokenFile,out.token,{mode:0o600,flag:'wx'});
  console.log('SCC_CLOSURE_REVIEWER_IDENTITY '+JSON.stringify(out.receipt));
 })().catch(e=>{console.error('SCC_CLOSURE_REVIEWER_HELD '+(/^[A-Z_]+$/.test(e.message)?e.message:'REVIEWER_DENIED'));process.exitCode=1});return;
}



if(process.argv[2]==='--await-closure-reviewer-handoff'){
 (async()=>{
  if(process.argv.length!==4)throw Error('CLOSURE_HANDOFF_ARGUMENTS');
  const out=await require('./core.cjs').awaitIndependentReviewerHandoff();
  fs.writeFileSync(process.argv[3],JSON.stringify(out.envelope),{mode:0o600,flag:'wx'});
  console.log('SCC_CLOSURE_HANDOFF_SEALED '+JSON.stringify(out.receipt));
 })().catch(e=>{console.error('SCC_CLOSURE_HANDOFF_HELD '+(/^[A-Z_]+$/.test(e.message)?e.message:'CLOSURE_HANDOFF_DENIED'));process.exitCode=1});return;
}

if(process.argv[2]==='--seal-closure-reviewer-handoff'||process.argv[2]==='--commit-sealed-closure'){
 (async()=>{
  const c=require('./core.cjs'),cmd=process.argv[2],args=process.argv.slice(3);
  const read=(p,max,priv=false)=>{const fd=fs.openSync(p,fs.constants.O_RDONLY|fs.constants.O_NOFOLLOW);try{const st=fs.fstatSync(fd);if(!st.isFile()||st.size>max||(priv&&(st.mode&0o077)!==0))throw Error('CLOSURE_INPUT_DENIED');return fs.readFileSync(fd,'utf8')}finally{fs.closeSync(fd)}};
  if(cmd==='--seal-closure-reviewer-handoff'){
   if(args.length!==2)throw Error('CLOSURE_HANDOFF_ARGUMENTS');
   const out=await c.sealClosureReviewerHandoff(JSON.parse(read(args[0],8192,true)));
   fs.writeFileSync(args[1],JSON.stringify(out.envelope),{mode:0o600,flag:'wx'});
   console.log('SCC_CLOSURE_HANDOFF_SEALED '+JSON.stringify(out.receipt));return;
  }
  if(args.length!==8)throw Error('CLOSURE_HANDOFF_ARGUMENTS');
  const [ledgerRoot,historicalLedgerRoot,sourceRoot,runFile,jobsFile,logFile,envelopeFile,keyFile]=args;
  const packet=c.openClosureReviewerHandoff(JSON.parse(read(envelopeFile,65536)),read(keyFile,16384,true));
  const result=await c.commitIndependentClosure({ledgerRoot,historicalLedgerRoot,sourceRoot,runRecord:JSON.parse(read(runFile,65536)),jobsRecord:JSON.parse(read(jobsFile,131072)),log:read(logFile,524288),...packet});
  console.log('SCC_CENTRAL_CLOSURE_RESULT '+JSON.stringify(result));if(!result.taskClosed)process.exitCode=1;
 })().catch(e=>{console.error('SCC_CLOSURE_HANDOFF_HELD '+(/^[A-Z_]+$/.test(e.message)?e.message:'CLOSURE_HANDOFF_DENIED'));process.exitCode=1});return;
}

if(process.argv[2]==='--commit-independent-closure'){
 (async()=>{
  if(process.argv.length!==11)throw Error('CLOSURE_COMMIT_ARGUMENTS');
  const [ledgerRoot,historicalLedgerRoot,sourceRoot,runFile,jobsFile,logFile,approvalFile,tokenFile]=process.argv.slice(3);
  const read=(p,max,priv=false)=>{const fd=fs.openSync(p,fs.constants.O_RDONLY|fs.constants.O_NOFOLLOW);try{const st=fs.fstatSync(fd);if(!st.isFile()||st.size>max||(priv&&(st.mode&0o077)!==0))throw Error('CLOSURE_INPUT_DENIED');return fs.readFileSync(fd,'utf8')}finally{fs.closeSync(fd)}};
  const result=await require('./core.cjs').commitIndependentClosure({ledgerRoot,historicalLedgerRoot,sourceRoot,runRecord:JSON.parse(read(runFile,65536)),jobsRecord:JSON.parse(read(jobsFile,131072)),log:read(logFile,524288),approval:JSON.parse(read(approvalFile,8192,true)),reviewerToken:read(tokenFile,16384,true).trim()});
  console.log('SCC_CENTRAL_CLOSURE_RESULT '+JSON.stringify(result));if(!result.taskClosed)process.exitCode=1;
 })().catch(e=>{console.error('SCC_CENTRAL_CLOSURE_HELD '+(/^[A-Z_]+$/.test(e.message)?e.message:'CLOSURE_DENIED'));process.exitCode=1});return;
}

if(process.argv[2]==='--manager-review-admission'){
 (async()=>{
  if(process.argv.length!==4)throw Error('MANAGER_REVIEW_ARGUMENTS');
  const c=require('./core.cjs'),g=require('../../tools/ecosystem/evidence-gate.cjs'),env=process.env,ledgerRoot=path.resolve(process.argv[3]);
  const deny=ok=>{if(!ok)throw Error('MANAGER_REVIEW_ADMISSION_DENIED')};
  const date=env.SCC_WIDE_BUDGET_VALID_UNTIL||'';
  deny(env.SCC_ACTIONS_HARD_STOP_CONFIRMED==='true'&&env.SCC_WIDE_DISCOVERY_FREE_BUDGET_CONFIRMED==='true'&&/^\d{4}-\d{2}-\d{2}$/.test(date)&&Number.isFinite(Date.parse(date+'T00:00:00Z'))&&new Date(date+'T00:00:00Z').toISOString().slice(0,10)===date&&date>=new Date().toISOString().slice(0,10));
  deny(env.GITHUB_ACTIONS==='true'&&env.GITHUB_REPOSITORY==='aykutturgut19-ux/scc-development'&&env.GITHUB_REF==='refs/heads/development/issue59-worker-integration-20261129'&&env.GITHUB_ACTOR_ID==='357939051'&&env.GITHUB_EVENT_NAME==='push'&&env.GITHUB_RUN_ATTEMPT==='1');
  const root=process.cwd(),revision=c.git(root,['rev-parse','HEAD']),ledgerRevision=c.git(ledgerRoot,['rev-parse','HEAD']),file='tools/scc-worker/dynamic-ledger.json',manifest='roadmap2/general-offline-coordinator/manifest.json';
  deny(revision===env.GITHUB_SHA&&revision===env.GITHUB_WORKFLOW_SHA&&env.GITHUB_WORKFLOW_REF==='aykutturgut19-ux/scc-development/.github/workflows/issue59-general-offline.yml@refs/heads/development/issue59-worker-integration-20261129');
  const request=JSON.parse(c.git(root,['show',revision+':'+manifest])).managerRequest;
  // Initial pilot consumes the null -> request transition only. Same request
  // and any later replay are held; no dynamic queue mutation is permitted.
  deny(JSON.parse(c.git(root,['show','HEAD^:'+manifest])).managerRequest===null);
  const ledger=JSON.parse(c.git(ledgerRoot,['show',ledgerRevision+':'+file])),blob=c.git(ledgerRoot,['rev-parse',ledgerRevision+':'+file]);
  const prepared=c.managerReviewScope(ledger,request,ledgerRevision,revision,env.GITHUB_RUN_ID);
  const data=JSON.parse(c.git(root,['show',revision+':tools/ecosystem/manifest.json']));
  const handoff=g.managerTaskHandoff(data,ledger,request.taskId);
  deny(handoff.disposition==='independent_review_only'&&handoff.dispatchAllowed===false&&handoff.modelCalls===0&&handoff.authorityWrites===0);
  const url=new URL(env.ACTIONS_ID_TOKEN_REQUEST_URL);
  deny(url.protocol==='https:'&&url.hostname.endsWith('.actions.githubusercontent.com')&&!url.username&&!url.password&&!url.hash&&typeof env.ACTIONS_ID_TOKEN_REQUEST_TOKEN==='string'&&env.ACTIONS_ID_TOKEN_REQUEST_TOKEN.length>0);
  url.searchParams.set('audience',c.taskReviewAudience(prepared.scope));
  const response=await fetch(url,{headers:{Authorization:'Bearer '+env.ACTIONS_ID_TOKEN_REQUEST_TOKEN},redirect:'error',signal:AbortSignal.timeout(8000)});
  deny(response.ok);const token=(await response.json()).value;
  const accepted=await c.verifyTaskReviewIdentity(token,{ledger,taskId:request.taskId,ledgerRevision,workflowRevision:revision,runId:env.GITHUB_RUN_ID});
  deny(accepted.scopeDigest===c.digest(prepared.scope)&&accepted.scope.taskDigest===request.taskDigest&&accepted.taskClaimed===false&&accepted.taskClosed===false&&accepted.modelCalls===0&&accepted.authorityWrites===0&&c.git(ledgerRoot,['rev-parse','HEAD'])===ledgerRevision&&c.git(ledgerRoot,['rev-parse','HEAD:'+file])===blob);
  console.log('SCC_MANAGER_OIDC_ADMISSION '+JSON.stringify({contract:'existing_manager_review_admission_v1',requestDigest:prepared.requestDigest,ledgerBlob:blob,scopeDigest:accepted.scopeDigest,taskId:request.taskId,taskDigest:request.taskDigest,ledgerRevision,workflowRevision:revision,runId:env.GITHUB_RUN_ID,principal:accepted.principal,managerCredentialIsGrant:false,independentReviewerApproved:false,dispatchAllowed:false,taskClaimed:false,taskClosed:false,modelCalls:0,authorityWrites:0}));
 })().catch(e=>{console.error('SCC_MANAGER_OIDC_HELD '+(/^[A-Z0-9_]+$/.test(e.message)?e.message:'ADMISSION_DENIED'));process.exitCode=1});return;
}
if(process.argv[2]==='--oidc-review-admission'){
 (async()=>{
  const [ledgerRoot,ledgerRevision,workflowRevision,runId]=process.argv.slice(3);
  const c=require('./core.cjs'),id='general-offline-legacy-direct-model-path-a64c0c5dd76ac87d',file='tools/scc-worker/dynamic-ledger.json';
  a.equal(c.git(ledgerRoot,['rev-parse','HEAD']),ledgerRevision);
  a.equal(c.git(ledgerRoot,['rev-parse','HEAD:'+file]),'34ad753580b4edc9047ce0e2ec0cd4ea4d3eb394');
  a.equal(c.git(process.cwd(),['rev-parse','HEAD']),workflowRevision);
  const l=JSON.parse(c.git(ledgerRoot,['show','HEAD:'+file])),before=c.digest(l);
  const scope=c.taskReviewScope(l,id,ledgerRevision,workflowRevision,runId),aud=c.taskReviewAudience(scope);
  const url=new URL(process.env.ACTIONS_ID_TOKEN_REQUEST_URL);
  a.equal(url.protocol,'https:');url.searchParams.set('audience',aud);
  const resp=await fetch(url,{headers:{Authorization:'Bearer '+process.env.ACTIONS_ID_TOKEN_REQUEST_TOKEN},redirect:'error',signal:AbortSignal.timeout(8000)});
  a(resp.ok,'OIDC_ISSUE_FAILED');const token=(await resp.json()).value;
  const opts={ledger:l,taskId:id,ledgerRevision,workflowRevision,runId};
  const accepted=await c.verifyTaskReviewIdentity(token,opts);
  const bad=structuredClone(l);bad.tasks[id].fingerprint='0'.repeat(64);
  await a.rejects(()=>c.verifyTaskReviewIdentity(token,{...opts,ledger:bad}),/TASK_OIDC_IDENTITY_DENIED/);
  await a.rejects(()=>c.verifyTaskReviewIdentity(token,{...opts,ledgerRevision:'0'.repeat(40)}),/TASK_OIDC_IDENTITY_DENIED/);
  await a.rejects(()=>c.verifyTaskReviewIdentity(token,{...opts,runId:'1'}),/TASK_OIDC_IDENTITY_DENIED/);
  const p=token.split('.');p[2]=(p[2][0]==='A'?'B':'A')+p[2].slice(1);
  await a.rejects(()=>c.verifyTaskReviewIdentity(p.join('.'),opts),/TASK_OIDC_IDENTITY_DENIED/);
  const wrong=structuredClone(l);wrong.tasks[id].state='ready';
  await a.rejects(()=>c.verifyTaskReviewIdentity(token,{...opts,ledger:wrong}),/TASK_OIDC_SCOPE_DENIED/);
  a.equal(c.digest(l),before);a.equal(c.git(ledgerRoot,['rev-parse','HEAD']),ledgerRevision);
  console.log('SCC_TASK_OIDC_REVIEW_ADMISSION '+JSON.stringify({...accepted,negativeCases:5,ledgerUnchanged:true,taskState:l.tasks[id].state,independentReviewerApproved:false}));
 })().catch(e=>{console.error('TASK_OIDC_HELD '+e.message);process.exitCode=1});return;
}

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

// Existing task-scoped, read-only provider readiness activation; no model dispatch.
