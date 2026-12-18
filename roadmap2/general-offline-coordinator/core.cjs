'use strict';
const engine=require('../../tools/scc-worker/dynamic-engine.cjs');
const crypto=require('node:crypto'),{execFileSync}=require('node:child_process'),m=require('./manifest.json');
const digest=x=>crypto.createHash('sha256').update(JSON.stringify(x)).digest('hex');
const git=(root,args)=>execFileSync('git',args,{cwd:root,encoding:'utf8',timeout:5000,maxBuffer:2*1024*1024,env:{PATH:'/usr/bin:/bin',HOME:'/nonexistent',LANG:'C',GIT_CONFIG_NOSYSTEM:'1',GIT_CONFIG_GLOBAL:'/dev/null'}}).trim();
function policy(l){if(l?.version!==1||l.policy?.production!==false||l.policy?.paidFallback!==false||l.policy?.maxTasksPerRun!==1||l.policy?.maxAttempts!==2||!l.tasks||!Array.isArray(l.history))throw Error('POLICY_DENIED')}
function scan(root,l,approved=m.sourceCommit){policy(l);const revision=git(root,['rev-parse','HEAD']);if(![m.sourceCommit,m.schedulerCandidate?.sourceCommit].includes(approved)||revision!==approved)throw Error('REVISION_DENIED');const findings=[];
 for(const r of m.registry){let detail,identity;
 if(r.kind==='source_scan'){const blob=git(root,['rev-parse',revision+':'+r.path]),s=git(root,['show',revision+':'+r.path]);if(!s.includes(r.needle))continue;detail={path:r.path,blob,markerPresent:true,scope:'static marker, not proof of deployed bypass'};identity=blob;}
 else if(r.kind==='ledger_reconciliation'){const t=l.tasks['wide-coordinator-pr52-integration'],old=l.tasks['wide-current-dashboard-browser'];if(t?.reconciliationCoverage?.isolatedPassed!==15||t.browserStageAcceptance?.runId!==m.priorBrowserRun||old?.state!=='coverage_blocked')continue;detail={historicalTask:old.id,historicalState:old.state,isolatedCoverage:15,browserRun:m.priorBrowserRun,scope:'historical status needs review, not automatic closure'};identity=digest(detail);}
 else if(r.kind==='tracked_inventory'){const data=JSON.parse(git(root,['show',revision+':'+r.path])),tree=new Set(git(root,['ls-tree','-r','--name-only',revision]).split('\n'));const missing=data.records.filter(x=>!tree.has(x.path)).map(x=>x.id).sort();if(!missing.length)continue;detail={canonicalAbsent:missing,scope:'isolated coverage does not mean canonical files restored'};identity=digest(missing);}
 else throw Error('RULE_DENIED');
 const fingerprint=digest([r.id,identity]);findings.push({id:'general-offline-'+r.id+'-'+fingerprint.slice(0,16),rule:r.id,priority:r.priority,worker:r.worker,fingerprint,detail,sourceRevision:revision,modelDispatch:false});}
 return findings.sort((a,b)=>b.priority-a.priority||a.id.localeCompare(b.id));}
function discover(l,findings,now){policy(l);if(!Number.isSafeInteger(now)||now<0||!Array.isArray(findings)||findings.length>m.registry.length)throw Error('INPUT_DENIED');const n=structuredClone(l),seen=new Set();let created=0;
 for(const f of findings){const r=m.registry.find(x=>x.id===f.rule);if(!r||f.priority!==r.priority||f.worker!==r.worker||f.modelDispatch!==false||f.sourceRevision!==m.sourceCommit||!(/^[a-f0-9]{64}$/.test(f.fingerprint))||f.id!=='general-offline-'+r.id+'-'+f.fingerprint.slice(0,16)||seen.has(f.id))throw Error('FINDING_DENIED');seen.add(f.id);const t=n.tasks[f.id];if(t){if(t.fingerprint!==f.fingerprint||t.rule!==f.rule||t.modelDispatch!==false)throw Error('IDENTITY_CONFLICT');continue;}n.tasks[f.id]={...f,state:'ready',attempts:0,dispatchMode:'deterministic_offline_audit'};n.history.push({id:f.id,event:'discovered',revision:f.sourceRevision,modelCalls:0});created++;}
 const p=engine.selectOffline(n,findings,now);return {...p,created,modelDispatch:false,capacityDispatch:false};}
function claim(l,findings,now,owner){const p=discover(l,findings,now);if(!p.next)throw Error('CLAIM_DENIED');return engine.claimOffline(p.ledger,findings,now,owner)}
// The existing signed worker produces a finding receipt, never a task closure.
function validateFindingResultScope(t,result){
 const fields=['approved','detailDigest','fingerprint','id','modelCalls','nonce','productionWrites','run','sourceRevision','status'];
 if(!result||typeof result!=='object'||Array.isArray(result)||Object.keys(result).sort().join('|')!==fields.join('|')||!(/^[a-f0-9]{32}$/.test(result.nonce||''))||result.id!==t.id||result.fingerprint!==t.fingerprint||result.run!==t.run||result.sourceRevision!==t.sourceRevision||result.modelCalls!==0||result.productionWrites!==0||result.approved!==false||result.status!=='finding_confirmed'||result.detailDigest!==digest(t.detail))throw Error('RESULT_DENIED');
 return true;
}
function finish(l,lease,result,now){policy(l);const t=engine.assertOfflineLease(l,lease,now);validateFindingResultScope(t,result);const n=structuredClone(l),x=n.tasks[t.id];x.state='review_pending';delete x.offlineLease;x.offlineReceipt={...result,digest:digest(result)};n.history.push({id:t.id,event:'review_pending',run:t.run,modelCalls:0});return n}
// P06 handoff: the offline executor and independent deterministic reviewer use
// separate coordinator-owned challenges and keys. No native principal is granted.
function finishReviewed(l,lease,execution,review,challenge,now){
 policy(l);
 const t=engine.assertOfflineLease(l,lease,now);
 const deny=ok=>{if(!ok)throw Error('INDEPENDENT_REVIEW_DENIED')};
 deny(lease.until===t.offlineLease.until);
 deny(challenge&&Buffer.isBuffer(challenge.executionKey)&&Buffer.isBuffer(challenge.reviewKey)&&challenge.executionKey.length===32&&challenge.reviewKey.length===32&&!crypto.timingSafeEqual(challenge.executionKey,challenge.reviewKey));
 const nonce=x=>typeof x==='string'&&/^[a-f0-9]{32}$/.test(x);
 deny(nonce(challenge.executionNonce)&&nonce(challenge.reviewNonce)&&challenge.executionNonce!==challenge.reviewNonce);
 function signed(packet,key){
  deny(packet&&Object.keys(packet).sort().join(',')==='body,signature'&&packet.body&&typeof packet.signature==='string'&&/^[a-f0-9]{64}$/.test(packet.signature));
  const expected=crypto.createHmac('sha256',key).update(JSON.stringify(packet.body)).digest();
  deny(crypto.timingSafeEqual(Buffer.from(packet.signature,'hex'),expected));
 }
 signed(execution,challenge.executionKey);signed(review,challenge.reviewKey);
 validateFindingResultScope(t,execution.body);
 deny(execution.body.nonce===challenge.executionNonce);
 const b=review.body;
 deny(Object.keys(b).sort().join(',')==='approved,detailDigest,executionDigest,fingerprint,id,leaseDigest,modelCalls,nonce,productionWrites,run,sourceRevision,status');
 deny(b.status==='finding_reviewed'&&b.nonce===challenge.reviewNonce&&b.executionDigest===digest(execution.body)&&b.leaseDigest===digest(lease));
 const {executionDigest,leaseDigest,...finding}=b;
 validateFindingResultScope(t,{...finding,status:'finding_confirmed'});
 const n=finish(l,lease,execution.body,now);
 n.tasks[t.id].offlineIndependentReview={contract:'execution_body_v1',reviewerKind:'deterministic_offline',nativePrincipalAccepted:false,body:b,digest:digest(b)};
 return n;
}

// OIDC admission for the existing offline coordinator. A GitHub-signed job
// identity is NOT a native model grant or independent reviewer approval.
const taskOidcIssuer='https://token.actions.githubusercontent.com';
const taskOidcRepo='aykutturgut19-ux/scc-development';
const taskOidcRef='refs/heads/development/issue59-worker-integration-20261129';
const taskOidcWorkflow=taskOidcRepo+'/.github/workflows/issue59-general-offline.yml@'+taskOidcRef;
function taskReviewScope(l,id,ledgerRevision,workflowRevision,runId){
 policy(l);
 const t=l.tasks[id], deny=ok=>{if(!ok)throw Error('TASK_OIDC_SCOPE_DENIED')};
 deny(t?.id===id&&t.state==='review_pending'&&t.modelDispatch===false&&t.worker==='AI Auditor');
 deny(/^[a-f0-9]{64}$/.test(t.fingerprint)&&/^[a-f0-9]{40}$/.test(t.sourceRevision)&&/^[a-f0-9]{40}$/.test(ledgerRevision)&&/^[a-f0-9]{40}$/.test(workflowRevision)&&/^[1-9]\d{0,20}$/.test(runId));
 return {version:1,action:'review_evidence_only',taskId:id,fingerprint:t.fingerprint,sourceRevision:t.sourceRevision,taskRun:String(t.run),taskDigest:digest(t),ledgerRevision,workflowRevision,runId,modelDispatch:false,authorityWrites:false};
}
// A ChatGPT manager request is advisory and never a grant. This first
// pilot can only admit existing review evidence for the unchanged legacy task.
function managerReviewScope(l,request,ledgerRevision,workflowRevision,runId){
 const deny=ok=>{if(!ok)throw Error('MANAGER_REVIEW_SCOPE_DENIED')};
 deny(request&&Object.keys(request).sort().join(',')==='ledgerRevision,operation,taskDigest,taskId,version'&&request.version===1&&request.operation==='independent_review_evidence_only');
 deny(request.taskId==='general-offline-legacy-direct-model-path-a64c0c5dd76ac87d'&&request.taskDigest==='6bb8e2356e696aa7d09d7273e84f143a8b725f4172ed6ad9c2428e5c8f701d39'&&request.ledgerRevision===ledgerRevision);
 const scope=taskReviewScope(l,request.taskId,ledgerRevision,workflowRevision,runId);
 deny(scope.taskDigest===request.taskDigest);
 return {scope,requestDigest:digest(request),dispatchAllowed:false,modelCalls:0,authorityWrites:0,taskClosed:false};
}
function taskReviewAudience(scope){return 'scc-offline-task-review-v1-'+digest(scope)}
async function verifyTaskReviewIdentity(token,{ledger,taskId,ledgerRevision,workflowRevision,runId}){
 const scope=taskReviewScope(ledger,taskId,ledgerRevision,workflowRevision,runId);
 return verifyBoundTaskIdentity(token,scope,taskReviewAudience(scope),workflowRevision,runId);
}
async function verifyBoundTaskIdentity(token,scope,audience,workflowRevision,runId){
 const deny=(ok,label='shape')=>{if(!ok)throw Error('TASK_OIDC_IDENTITY_DENIED:'+label)};
 deny(typeof token==='string'&&token.length<=16384);
 const parts=token.split('.');deny(parts.length===3&&parts.every(x=>/^[A-Za-z0-9_-]+$/.test(x)));
 const parse=x=>JSON.parse(Buffer.from(x,'base64url').toString('utf8'));
 const h=parse(parts[0]),p=parse(parts[1]),now=Math.floor(Date.now()/1000);
 deny(h.alg==='RS256'&&typeof h.kid==='string'&&h.kid.length<=128&&!h.jku&&!h.x5u&&!h.crit);
 deny(p.iss===taskOidcIssuer,'issuer');deny(p.aud===audience,'audience');deny(p.repository===taskOidcRepo,'repository');deny(p.repository_id==='1461712800','repository_id');deny(p.repository_owner_id==='357939051','owner_id');deny(p.repository_visibility==='private','visibility');
 deny(p.ref===taskOidcRef,'ref');
 const subject='repo:aykutturgut19-ux@357939051/scc-development@1461712800:';
 deny(p.sub===subject+'ref:'+taskOidcRef,'subject');
 // Private GitHub Free repositories do not supply a protected review environment.
 // OIDC proves workload identity only; independent approval is verified separately.
 if(scope.action==='independent_observation_closure_review_only')deny(p.environment===undefined,'reviewer_environment_not_allowed');deny(p.event_name==='push','event');deny(p.workflow_ref===taskOidcWorkflow,'workflow_ref');deny(p.workflow_sha===workflowRevision,'workflow_sha');deny(p.sha===workflowRevision,'sha');
 deny(p.run_id===runId,'run_id');deny(p.run_attempt==='1','run_attempt');deny(p.runner_environment==='github-hosted','runner_environment');
 deny([p.exp,p.nbf,p.iat].every(Number.isSafeInteger)&&p.exp>now&&p.nbf<=now+15&&p.iat<=now+15&&p.exp>p.iat&&p.exp-p.iat<=600&&now-p.iat<=600,'time');
 const resp=await fetch(taskOidcIssuer+'/.well-known/jwks',{redirect:'error',signal:AbortSignal.timeout(5000)});
 deny(resp.ok,'jwks_http');const raw=await resp.text();deny(raw.length<=65536);
 const matches=JSON.parse(raw).keys?.filter(k=>k.kid===h.kid&&k.kty==='RSA'&&(!k.alg||k.alg==='RS256')&&(!k.use||k.use==='sig'));
 deny(matches?.length===1,'key_match');
 const key=crypto.createPublicKey({key:matches[0],format:'jwk'});
 deny(crypto.verify('RSA-SHA256',Buffer.from(parts[0]+'.'+parts[1]),key,Buffer.from(parts[2],'base64url')),'signature');
 return {scope,principal:{kind:'github_actions_workload',workflow:taskOidcWorkflow,runId,expiresAt:p.exp*1000},scopeDigest:digest(scope),nativePrincipalAccepted:false,taskClaimed:false,taskClosed:false,modelCalls:0,authorityWrites:0};
}


// Scope readiness to the existing reviewed development task and exact authority
// snapshot. A caller cannot turn a model-free review into a native dispatch.
const TASK_READINESS_PIN=Object.freeze({id:'general-offline-legacy-direct-model-path-a64c0c5dd76ac87d',ledgerRevision:'6412536b68f073e8cae5d25f61a2f567b3aa7cc8',ledgerBlob:'f1b1985446f3bce875e3506e9a7050795eacbf8c',repairBlob:'4a5680d7b9ebf3c0c09839399d0266912f9f0d2f'});
function loadReadinessTask(ledgerRoot,sourceRoot){
 const p=TASK_READINESS_PIN,file='tools/scc-worker/dynamic-ledger.json';
 if(git(ledgerRoot,['rev-parse','HEAD'])!==p.ledgerRevision||git(ledgerRoot,['rev-parse','HEAD:'+file])!==p.ledgerBlob)throw Error('READINESS_AUTHORITY_PIN_DENIED');
 const l=JSON.parse(git(ledgerRoot,['show','HEAD:'+file]));policy(l);
 const t=l.tasks[p.id],revision=git(sourceRoot,['rev-parse','HEAD']);
 if(t?.state!=='review_pending'||t.modelDispatch!==false||t.worker!=='AI Auditor'||t.repairEvidence?.newBlob!==p.repairBlob||git(sourceRoot,['rev-parse',revision+':'+t.repairEvidence.path])!==p.repairBlob)throw Error('READINESS_TASK_SCOPE_DENIED');
 const {digest:storedDigest,...body}=t.offlineReceipt||{};
 if(digest(body)!==storedDigest||!validateFindingResultScope(t,body))throw Error('READINESS_RECEIPT_DENIED');
 return {ledger:l,task:t,sourceRevision:revision};
}
function taskReadinessScope(ledgerRoot,sourceRoot,runId){
 const {ledger,sourceRevision}=loadReadinessTask(ledgerRoot,sourceRoot),p=TASK_READINESS_PIN;
 const s=taskReviewScope(ledger,p.id,p.ledgerRevision,sourceRevision,runId);
 return {...s,action:'provider_readiness_only',ledgerBlob:p.ledgerBlob};
}
const taskReadinessAudience=scope=>'scc-task-provider-readiness-v1-'+digest(scope);
// Reuse accepted repair evidence, but bind to the current exact ledger and
// never infer approval from historical review_evidence_only.
function prepareReviewClosure({ledgerRoot,historicalLedgerRoot,sourceRoot,runRecord,jobsRecord,log}){
 const {ledger,task,sourceRevision}=loadReadinessTask(ledgerRoot,sourceRoot);
 const verified=acceptExistingReview({ledgerRoot:historicalLedgerRoot,sourceRoot,runRecord,jobsRecord,log});
 if(verified.taskId!==task.id||verified.fingerprint!==task.fingerprint||verified.sourceBlob!==task.repairEvidence.newBlob||verified.sourceRevision!==sourceRevision||verified.reviewStage!=='verified'||verified.taskClosed!==false)throw Error('CLOSURE_REVIEW_SCOPE_DENIED');
 const prior=JSON.parse(git(historicalLedgerRoot,['show',verified.ledgerRevision+':tools/scc-worker/dynamic-ledger.json'])).tasks[task.id];
 if(!prior||digest(prior)!==digest(task))throw Error('CLOSURE_TASK_CHANGED');
 const scope={version:1,action:'independent_observation_closure',taskId:task.id,taskDigest:digest(task),ledgerRevision:TASK_READINESS_PIN.ledgerRevision,ledgerBlob:TASK_READINESS_PIN.ledgerBlob,sourceRevision,executionDigest:task.offlineReceipt.digest,reviewDigest:verified.digest,repairBlob:verified.sourceBlob,reviewRun:String(verified.reviewRun),reviewJob:String(verified.reviewJob),modelDispatch:false,production:false};
 return {scope,scopeDigest:digest(scope),ledgerDigest:digest(ledger),state:'review_pending',requiresIndependentApproval:true,taskClosed:false,authorityWrites:0,modelCalls:0};
}
// Invoked only by the existing trusted coordinator using its separately held
// reviewer challenge. It projects one transition; does not persist or push it.
async function projectIndependentClosure({ledgerRoot,historicalLedgerRoot,sourceRoot,runRecord,jobsRecord,log,approval,reviewChallenge,reviewerToken,reviewerRunId,reviewerWorkflowRevision,reviewerGrant,now}){
 const input={ledgerRoot,historicalLedgerRoot,sourceRoot,runRecord,jobsRecord,log};
 const c=prepareReviewClosure(input),{ledger,task}=loadReadinessTask(ledgerRoot,sourceRoot);
 const deny=ok=>{if(!ok)throw Error('CLOSURE_APPROVAL_DENIED')};
 deny(Number.isSafeInteger(now)&&reviewChallenge&&Buffer.isBuffer(reviewChallenge.key)&&reviewChallenge.key.length===32&&/^[a-f0-9]{32}$/.test(reviewChallenge.nonce||'')&&Number.isSafeInteger(reviewChallenge.expiresAt)&&reviewChallenge.expiresAt>now&&reviewChallenge.expiresAt-now<=60000);
 deny(approval&&Object.keys(approval).sort().join(',')==='body,reviewerSignature,signature'&&approval.body&&typeof approval.signature==='string'&&/^[a-f0-9]{64}$/.test(approval.signature));
 const b=approval.body;
 deny(Object.keys(b).sort().join(',')==='approved,decision,modelCalls,nonce,productionWrites,scopeDigest'&&b.approved===true&&b.decision==='resolve_development_observation'&&b.modelCalls===0&&b.productionWrites===0&&b.scopeDigest===c.scopeDigest&&b.nonce===reviewChallenge.nonce);
 const sig=crypto.createHmac('sha256',reviewChallenge.key).update(JSON.stringify(b)).digest();
 deny(crypto.timingSafeEqual(sig,Buffer.from(approval.signature,'hex')));
 // A coordinator challenge is necessary but not sufficient. Require a fresh
 // signed workload with a closure-only audience, distinct from prior work.
 deny(typeof reviewerRunId==='string'&&/^[1-9]\d{0,20}$/.test(reviewerRunId)&&![c.scope.reviewRun,String(task.verifiedRun?.runId)].includes(reviewerRunId));
 const reviewRevision=reviewerWorkflowRevision??c.scope.sourceRevision;
 deny(/^[a-f0-9]{40}$/.test(reviewRevision));
 deny(reviewerGrant&&reviewerGrant.scopeDigest===c.scopeDigest&&reviewerGrant.nonce===reviewChallenge.nonce&&reviewerGrant.expiresAt===reviewChallenge.expiresAt&&reviewerGrant.reviewerRunId===reviewerRunId&&reviewerGrant.reviewerWorkflowRevision===reviewRevision);
 const authorization=verifyIndependentReviewerApproval(approval,reviewerGrant);
 const reviewerScope=closureReviewerScope(c.scopeDigest,b,reviewChallenge.nonce,reviewRevision,reviewerRunId,authorization);
 const identity=await verifyBoundTaskIdentity(reviewerToken,reviewerScope,'scc-task-closure-review-v1-'+digest(reviewerScope),reviewRevision,reviewerRunId);
 deny(identity.principal.expiresAt> Date.now()&&reviewChallenge.expiresAt>Date.now()&&identity.scopeDigest===digest(reviewerScope));

 // Re-check exact authority and all task bytes after review, before projection.
 const fresh=loadReadinessTask(ledgerRoot,sourceRoot);
 deny(fresh.sourceRevision===c.scope.sourceRevision&&digest(fresh.ledger)===c.ledgerDigest&&digest(fresh.task)===c.scope.taskDigest&&!fresh.task.closureReceipt);
 const receipt={contract:'independent_observation_closure_v1',scope:c.scope,scopeDigest:c.scopeDigest,approvalDigest:digest(b),reviewerKind:'independent_ed25519_and_coordinator_challenge_and_github_workload',reviewerAuthorizationDigest:authorization.digest,reviewerKeySha256:authorization.keyPin,reviewerRunId,reviewerScopeDigest:identity.scopeDigest,decision:b.decision,modelCalls:0,productionWrites:0,releaseApproved:false};
 const n=structuredClone(fresh.ledger),t=n.tasks[task.id];t.state='resolved_observation';t.closureReceipt={...receipt,digest:digest(receipt)};
 n.history.push({id:task.id,event:'resolved_observation',receiptDigest:t.closureReceipt.digest,modelCalls:0});
 return {ledger:n,expectedParent:c.scope.ledgerRevision,expectedLedgerBlob:c.scope.ledgerBlob,receipt:t.closureReceipt,state:'closure_candidate',taskClosed:false,authorityWrites:0,requiresCentralCAS:true,requiresTrustedReviewerGrant:true,authorizationExpiresAt:Math.min(reviewChallenge.expiresAt,identity.principal.expiresAt)};
}


// Existing central Git authority only. The accepted development evidence remains
// bound to 32fa8b40; a later reviewer workflow is separately pinned by the
// trusted coordinator. Never take the trust grant or HMAC key from the packet.
const ACCEPTED_CLOSURE_SCOPE='8615cc65ae3f050388b9fbbc24aa6f9ef175d4c1c1ae8c274a280869f9864925';
function requireClosureBudget(env=process.env,now=Date.now()){
 const raw=env.SCC_CLOSURE_BUDGET_EXPIRES_AT||'',until=Number(raw);
 if(env.SCC_ACTIONS_HARD_STOP_CONFIRMED!=='true'||env.SCC_WIDE_DISCOVERY_FREE_BUDGET_CONFIRMED!=='true'||env.SCC_CLOSURE_BUDGET_SCOPE_DIGEST!==ACCEPTED_CLOSURE_SCOPE||!/^\d{13}$/.test(raw)||!Number.isSafeInteger(now)||!Number.isSafeInteger(until)||until<=now||until-now>1800000)throw Error('CURRENT_CLOSURE_BUDGET_REQUIRED');
 return until;
}

const ACCEPTED_CLOSURE_SOURCE='32fa8b40d3822f487f788fae40bc8d7f0317a44d';
const CENTRAL_LEDGER_REF='refs/heads/scc/dynamic-queue-ledger';
const CENTRAL_LEDGER_FILE='tools/scc-worker/dynamic-ledger.json';
const CENTRAL_LEDGER_URL='https://github.com/aykutturgut19-ux/scc-development.git';
function closureReviewerScope(scopeDigest,body,nonce,workflowRevision,runId,authorization){
 return {version:2,action:'independent_observation_closure_review_only',closureScopeDigest:scopeDigest,approvalDigest:digest(body),reviewerAuthorizationDigest:authorization.digest,reviewerKeySha256:authorization.keyPin,nonce,workflowRevision,runId,modelDispatch:false,authorityWrites:false};
}

// Only the independently controlled Ed25519 public key is provisioned to
// Actions and the writer. Neither host receives the reviewer's signing key.
// Canonical positional encoding binds the exact run, revisions and both keys.
function independentReviewerMessage(approval,g){
 return JSON.stringify(['scc-independent-closure-approval-v2',g.scopeDigest,g.reviewerRunId,g.reviewerWorkflowRevision,g.writerRevision,g.nonce,g.expiresAt,g.reviewerKeySha256,g.writerKeySha256,digest(approval.body),approval.signature]);
}
function verifyIndependentReviewerApproval(approval,g){
 const deny=ok=>{if(!ok)throw Error('INDEPENDENT_REVIEWER_SIGNATURE_DENIED')};
 deny(g&&Object.keys(g).sort().join(',')==='expiresAt,nonce,reviewerKeySha256,reviewerRunId,reviewerWorkflowRevision,scopeDigest,writerKeySha256,writerRevision');
 deny(g.scopeDigest===ACCEPTED_CLOSURE_SCOPE&&/^[1-9]\d{0,20}$/.test(g.reviewerRunId)&&/^[a-f0-9]{40}$/.test(g.reviewerWorkflowRevision)&&/^[a-f0-9]{40}$/.test(g.writerRevision)&&/^[a-f0-9]{32}$/.test(g.nonce)&&/^[a-f0-9]{64}$/.test(g.reviewerKeySha256)&&/^[a-f0-9]{64}$/.test(g.writerKeySha256));
 deny(Number.isSafeInteger(g.expiresAt)&&g.expiresAt>Date.now()&&g.expiresAt-Date.now()<=60000);
 deny(approval&&Object.keys(approval).sort().join(',')==='body,reviewerSignature,signature'&&approval.body&&/^[a-f0-9]{128}$/.test(approval.reviewerSignature||'')&&/^[a-f0-9]{64}$/.test(approval.signature||''));
 const b=approval.body;
 deny(Object.keys(b).sort().join(',')==='approved,decision,modelCalls,nonce,productionWrites,scopeDigest'&&b.approved===true&&b.decision==='resolve_development_observation'&&b.modelCalls===0&&b.productionWrites===0&&b.scopeDigest===g.scopeDigest&&b.nonce===g.nonce);
 const pem=process.env.SCC_CLOSURE_INDEPENDENT_REVIEWER_PUBLIC_KEY_PEM;
 deny(typeof pem==='string'&&pem.length<=4096&&/^[a-f0-9]{64}$/.test(process.env.SCC_CLOSURE_INDEPENDENT_REVIEWER_KEY_SHA256||''));
 const key=crypto.createPublicKey(pem);
 deny(key.asymmetricKeyType==='ed25519');
 const pin=crypto.createHash('sha256').update(key.export({type:'spki',format:'der'})).digest('hex');
 deny(pin===g.reviewerKeySha256&&pin===process.env.SCC_CLOSURE_INDEPENDENT_REVIEWER_KEY_SHA256);
 deny(g.writerKeySha256===process.env.SCC_CLOSURE_HANDOFF_WRITER_KEY_SHA256);
 const message=independentReviewerMessage(approval,g);
 deny(crypto.verify(null,Buffer.from(message),key,Buffer.from(approval.reviewerSignature,'hex')));
 return {keyPin:pin,digest:digest([message,approval.reviewerSignature])};
}

function readTrustedClosureGrant(){
 const env=process.env,deny=ok=>{if(!ok)throw Error('TRUSTED_CLOSURE_GRANT_REQUIRED')};
 deny(env.SCC_ACTIONS_HARD_STOP_CONFIRMED==='true');
 deny(typeof env.SCC_CLOSURE_REVIEWER_GRANT_JSON==='string'&&env.SCC_CLOSURE_REVIEWER_GRANT_JSON.length<=2048);
 const g=JSON.parse(env.SCC_CLOSURE_REVIEWER_GRANT_JSON),now=Date.now(),budgetUntil=requireClosureBudget(env,now);
 deny(g&&Object.keys(g).sort().join(',')==='expiresAt,nonce,reviewerKeySha256,reviewerRunId,reviewerWorkflowRevision,scopeDigest,writerKeySha256,writerRevision');
 deny(g.scopeDigest===ACCEPTED_CLOSURE_SCOPE&&typeof g.reviewerRunId==='string'&&/^[1-9]\d{0,20}$/.test(g.reviewerRunId)&&/^[a-f0-9]{40}$/.test(g.reviewerWorkflowRevision)&&/^[a-f0-9]{40}$/.test(g.writerRevision)&&/^[a-f0-9]{32}$/.test(g.nonce));
 deny(/^[a-f0-9]{64}$/.test(g.reviewerKeySha256)&&/^[a-f0-9]{64}$/.test(g.writerKeySha256));
 deny(Number.isSafeInteger(g.expiresAt)&&g.expiresAt>now&&g.expiresAt-now<=60000&&g.expiresAt<=budgetUntil);
 deny(/^[a-f0-9]{64}$/.test(env.SCC_CLOSURE_REVIEWER_CHALLENGE_KEY_HEX||''));
 return {grant:g,challenge:{key:Buffer.from(env.SCC_CLOSURE_REVIEWER_CHALLENGE_KEY_HEX,'hex'),nonce:g.nonce,expiresAt:g.expiresAt}};
}
function assertClosureRuntime(revision){
 const deny=ok=>{if(!ok)throw Error('CLOSURE_RUNTIME_REVISION_DENIED')};
 deny(git(__dirname,['rev-parse','HEAD'])===revision);
 for(const name of ['core.cjs','run.cjs']){
  deny(git(__dirname,['hash-object',name])===git(__dirname,['rev-parse','HEAD:roadmap2/general-offline-coordinator/'+name]));
 }
}
function trustedClosureGrant(){
 const env=process.env;
 if(env.SCC_CLOSURE_AUTHORITY_WRITE_ENABLED!=='true'||env.SCC_CLOSURE_REVIEWER_ENABLED==='true')throw Error('TRUSTED_CLOSURE_WRITER_REQUIRED');
 const x=readTrustedClosureGrant();
 try{
  if(env.GITHUB_RUN_ID===x.grant.reviewerRunId)throw Error('CLOSURE_ROLE_CONFLICT');
  assertClosureRuntime(x.grant.writerRevision);
  return x;
 }catch(e){x.challenge.key.fill(0);throw e}
}
// Only an already independently signed approval is admitted. No reviewer
// approval is generated by the coordinator or inferred from historical evidence.
// This entry runs in a separately granted Actions workload, never the writer.
async function issueClosureReviewerIdentity(approval){
 const env=process.env,deny=ok=>{if(!ok)throw Error('CLOSURE_REVIEWER_ADMISSION_DENIED')};
 deny(env.SCC_CLOSURE_REVIEWER_ENABLED==='true'&&env.SCC_CLOSURE_AUTHORITY_WRITE_ENABLED!=='true');
 const {grant:g,challenge}=readTrustedClosureGrant();
 try{
  deny(env.GITHUB_ACTIONS==='true'&&env.GITHUB_REPOSITORY===taskOidcRepo&&env.GITHUB_REF===taskOidcRef&&env.GITHUB_EVENT_NAME==='push'&&env.GITHUB_RUN_ATTEMPT==='1'&&env.GITHUB_RUN_ID===g.reviewerRunId&&env.GITHUB_SHA===g.reviewerWorkflowRevision&&env.GITHUB_WORKFLOW_SHA===g.reviewerWorkflowRevision&&env.GITHUB_WORKFLOW_REF===taskOidcWorkflow);
  assertClosureRuntime(g.reviewerWorkflowRevision);
  deny(approval&&Object.keys(approval).sort().join(',')==='body,reviewerSignature,signature'&&approval.body&&typeof approval.signature==='string'&&/^[a-f0-9]{64}$/.test(approval.signature));
  const b=approval.body;
  deny(Object.keys(b).sort().join(',')==='approved,decision,modelCalls,nonce,productionWrites,scopeDigest'&&b.approved===true&&b.decision==='resolve_development_observation'&&b.modelCalls===0&&b.productionWrites===0&&b.scopeDigest===g.scopeDigest&&b.nonce===g.nonce);
  deny(crypto.timingSafeEqual(crypto.createHmac('sha256',challenge.key).update(JSON.stringify(b)).digest(),Buffer.from(approval.signature,'hex')));
  const authorization=verifyIndependentReviewerApproval(approval,g);
  const scope=closureReviewerScope(g.scopeDigest,b,g.nonce,g.reviewerWorkflowRevision,g.reviewerRunId,authorization),audience='scc-task-closure-review-v1-'+digest(scope);
  const u=new URL(env.ACTIONS_ID_TOKEN_REQUEST_URL);
  deny(u.protocol==='https:'&&u.hostname.endsWith('.actions.githubusercontent.com')&&!u.username&&!u.password&&!u.hash&&typeof env.ACTIONS_ID_TOKEN_REQUEST_TOKEN==='string'&&env.ACTIONS_ID_TOKEN_REQUEST_TOKEN.length>0);
  deny(Date.now()<g.expiresAt);
  u.searchParams.set('audience',audience);
  const response=await fetch(u,{headers:{Authorization:'Bearer '+env.ACTIONS_ID_TOKEN_REQUEST_TOKEN},redirect:'error',signal:AbortSignal.timeout(8000)});
  deny(response.ok);
  const raw=await response.text();deny(raw.length<=32768);
  const token=JSON.parse(raw).value;
  const identity=await verifyBoundTaskIdentity(token,scope,audience,g.reviewerWorkflowRevision,g.reviewerRunId);
  deny(identity.scopeDigest===digest(scope)&&identity.principal.expiresAt>Date.now()&&g.expiresAt>Date.now());
  return {token,receipt:{state:'reviewer_identity_verified',scopeDigest:identity.scopeDigest,closureScopeDigest:g.scopeDigest,reviewerRunId:g.reviewerRunId,authorizationExpiresAt:Math.min(identity.principal.expiresAt,g.expiresAt),taskClosed:false,authorityWrites:0,modelCalls:0}};
 }finally{challenge.key.fill(0)}
}

// The Actions artifact contains only a short-lived authenticated ciphertext.
// The writer's private key never enters GitHub Actions. The separate trusted
// grant remains the authority; encryption is transport, not approval.
function closureHandoffKeyPin(key){
 const pub=key.type==='public'?key:crypto.createPublicKey(key);
 if(pub.asymmetricKeyType!=='rsa'||pub.asymmetricKeyDetails.modulusLength<3072||pub.asymmetricKeyDetails.modulusLength>4096)throw Error('CLOSURE_HANDOFF_KEY_DENIED');
 const pin=crypto.createHash('sha256').update(pub.export({type:'spki',format:'der'})).digest('hex');
 if(pin!==process.env.SCC_CLOSURE_HANDOFF_WRITER_KEY_SHA256)throw Error('CLOSURE_HANDOFF_KEY_DENIED');
 return {pub,pin};
}
function closureHandoffContext(g,pin){
 return {version:1,contract:'scc_closure_handoff_v1',scopeDigest:g.scopeDigest,reviewerRunId:g.reviewerRunId,reviewerWorkflowRevision:g.reviewerWorkflowRevision,writerRevision:g.writerRevision,nonce:g.nonce,expiresAt:g.expiresAt,writerKeySha256:pin};
}
async function sealClosureReviewerHandoff(approval){
 const {grant:g,challenge}=readTrustedClosureGrant();
 challenge.key.fill(0);
 const pem=process.env.SCC_CLOSURE_HANDOFF_WRITER_PUBLIC_KEY_PEM;
 if(typeof pem!=='string'||pem.length>8192)throw Error('CLOSURE_HANDOFF_KEY_DENIED');
 const {pub,pin}=closureHandoffKeyPin(crypto.createPublicKey(pem));
 if(pin!==g.writerKeySha256)throw Error('CLOSURE_HANDOFF_KEY_DENIED');
 const context=closureHandoffContext(g,pin),aad=Buffer.from(JSON.stringify(context));
 const out=await issueClosureReviewerIdentity(approval);
 if(Date.now()>=out.receipt.authorizationExpiresAt||out.receipt.closureScopeDigest!==g.scopeDigest||out.receipt.reviewerRunId!==g.reviewerRunId)throw Error('CLOSURE_HANDOFF_EXPIRED');
 const key=crypto.randomBytes(32),iv=crypto.randomBytes(12);
 try{
  const cipher=crypto.createCipheriv('aes-256-gcm',key,iv);
  cipher.setAAD(aad);
  const plaintext=Buffer.from(JSON.stringify({approval,reviewerToken:out.token}));
  try{
   const ciphertext=Buffer.concat([cipher.update(plaintext),cipher.final()]);
   const wrappedKey=crypto.publicEncrypt({key:pub,oaepHash:'sha256',padding:crypto.constants.RSA_PKCS1_OAEP_PADDING,oaepLabel:aad},key);
   return {envelope:{context,wrappedKey:wrappedKey.toString('base64'),iv:iv.toString('base64'),tag:cipher.getAuthTag().toString('base64'),ciphertext:ciphertext.toString('base64')},receipt:out.receipt};
  }finally{plaintext.fill(0)}
 }finally{key.fill(0)}
}
function openClosureReviewerHandoff(envelope,privatePem){
 const {grant:g,challenge}=trustedClosureGrant();challenge.key.fill(0);
 const deny=ok=>{if(!ok)throw Error('CLOSURE_HANDOFF_DENIED')};
 deny(typeof privatePem==='string'&&privatePem.length<=16384);
 const privateKey=crypto.createPrivateKey(privatePem),{pin}=closureHandoffKeyPin(privateKey),context=closureHandoffContext(g,pin);
 deny(pin===g.writerKeySha256);
 deny(envelope&&Object.keys(envelope).sort().join(',')==='ciphertext,context,iv,tag,wrappedKey'&&JSON.stringify(envelope.context)===JSON.stringify(context)&&Date.now()<g.expiresAt);
 const decode=(v,max)=>{deny(typeof v==='string'&&v.length<=Math.ceil(max/3)*4&&/^[A-Za-z0-9+/]+={0,2}$/.test(v));const b=Buffer.from(v,'base64');deny(b.length<=max&&b.toString('base64')===v);return b;};
 const aad=Buffer.from(JSON.stringify(context)),iv=decode(envelope.iv,12),tag=decode(envelope.tag,16),wrapped=decode(envelope.wrappedKey,512),ciphertext=decode(envelope.ciphertext,32768);
 deny(iv.length===12&&tag.length===16&&ciphertext.length>0);
 const key=crypto.privateDecrypt({key:privateKey,oaepHash:'sha256',padding:crypto.constants.RSA_PKCS1_OAEP_PADDING,oaepLabel:aad},wrapped);
 try{
  deny(key.length===32);
  const decipher=crypto.createDecipheriv('aes-256-gcm',key,iv);decipher.setAAD(aad);decipher.setAuthTag(tag);
  const plaintext=Buffer.concat([decipher.update(ciphertext),decipher.final()]);
  try{
   const packet=JSON.parse(plaintext.toString('utf8'));
   deny(packet&&Object.keys(packet).sort().join(',')==='approval,reviewerToken'&&typeof packet.reviewerToken==='string'&&packet.reviewerToken.length<=16384&&Date.now()<g.expiresAt);
   // Central writer independently verifies HMAC, JWT signature, scope and expiry.
   return packet;
  }finally{plaintext.fill(0)}
 }finally{key.fill(0)}
}


// Existing private issue #59 is only a bounded non-secret grant mailbox.
// No comment, repository variable or GitHub actor is an approval authority.
// The separate Ed25519 signature and writer challenge are mandatory.
async function awaitIndependentReviewerHandoff(){
 const env=process.env,deny=ok=>{if(!ok)throw Error('CLOSURE_GRANT_MAILBOX_DENIED')};
 deny(env.SCC_CLOSURE_REVIEWER_ENABLED==='true'&&env.SCC_CLOSURE_AUTHORITY_WRITE_ENABLED!=='true'&&env.SCC_ACTIONS_HARD_STOP_CONFIRMED==='true');
 deny(env.GITHUB_ACTIONS==='true'&&env.GITHUB_REPOSITORY===taskOidcRepo&&env.GITHUB_REF===taskOidcRef&&env.GITHUB_EVENT_NAME==='push'&&env.GITHUB_RUN_ATTEMPT==='1'&&/^[1-9]\d{0,20}$/.test(env.GITHUB_RUN_ID||'')&&/^[a-f0-9]{40}$/.test(env.GITHUB_SHA||'')&&env.GITHUB_WORKFLOW_SHA===env.GITHUB_SHA&&env.GITHUB_WORKFLOW_REF===taskOidcWorkflow);
 assertClosureRuntime(env.GITHUB_SHA);
 deny(typeof env.GH_TOKEN==='string'&&env.GH_TOKEN.length>0);
 // Verify trust roots before making even a mailbox request.
 const reviewer=crypto.createPublicKey(env.SCC_CLOSURE_INDEPENDENT_REVIEWER_PUBLIC_KEY_PEM||'');
 deny(reviewer.asymmetricKeyType==='ed25519'&&crypto.createHash('sha256').update(reviewer.export({type:'spki',format:'der'})).digest('hex')===env.SCC_CLOSURE_INDEPENDENT_REVIEWER_KEY_SHA256);
 closureHandoffKeyPin(crypto.createPublicKey(env.SCC_CLOSURE_HANDOFF_WRITER_PUBLIC_KEY_PEM||''));
 deny(/^[a-f0-9]{64}$/.test(env.SCC_CLOSURE_REVIEWER_CHALLENGE_KEY_HEX||''));
 const start=Date.now(),budgetUntil=requireClosureBudget(env,start),since=new Date(start-120000).toISOString();
 const endpoint=new URL('https://api.github.com/repos/aykutturgut19-ux/scc-development/issues/59/comments');
 endpoint.searchParams.set('since',since);endpoint.searchParams.set('per_page','100');
 const prefix='SCC_CLOSURE_GRANT_V2 ';
 for(let i=0;i<12&&Date.now()-start<60000&&Date.now()<budgetUntil;i++){
  const response=await fetch(endpoint,{headers:{Authorization:'Bearer '+env.GH_TOKEN,Accept:'application/vnd.github+json','X-GitHub-Api-Version':'2022-11-28'},redirect:'error',signal:AbortSignal.timeout(4000)});
  deny(response.ok&&!/rel="next"/.test(response.headers.get('link')||''));
  const raw=await response.text();deny(raw.length<=1048576);
  const comments=JSON.parse(raw);deny(Array.isArray(comments)&&comments.length<=100);
  const valid=new Map();
  for(const comment of comments){
   if(typeof comment.body!=='string'||!comment.body.startsWith(prefix)||comment.body.length>12000)continue;
   try{
    const packet=JSON.parse(comment.body.slice(prefix.length));
    if(!packet||Object.keys(packet).sort().join(',')!=='approval,grant')continue;
    const g=packet.grant;
    if(g?.reviewerRunId!==env.GITHUB_RUN_ID||g.reviewerWorkflowRevision!==env.GITHUB_SHA)continue;
    const auth=verifyIndependentReviewerApproval(packet.approval,g);
    const sig=crypto.createHmac('sha256',Buffer.from(env.SCC_CLOSURE_REVIEWER_CHALLENGE_KEY_HEX,'hex')).update(JSON.stringify(packet.approval.body)).digest();
    if(!crypto.timingSafeEqual(sig,Buffer.from(packet.approval.signature,'hex')))continue;
    valid.set(auth.digest,packet);
   }catch{continue}
  }
  deny(valid.size<=1);
  if(valid.size===1){
   const packet=valid.values().next().value;
   // This is an input to verification, not a grant minted by the workflow.
   env.SCC_CLOSURE_REVIEWER_GRANT_JSON=JSON.stringify(packet.grant);
   return await sealClosureReviewerHandoff(packet.approval);
  }
  if(i<11&&Date.now()-start<55000)await new Promise(resolve=>setTimeout(resolve,4000));
 }
 throw Error('INDEPENDENT_REVIEWER_GRANT_NOT_RECEIVED');
}

async function commitIndependentClosure(input){
 // Only this entry point can publish. The historical preparation and candidate
 // projection are deliberately not authority writes.
 const {grant,challenge}=trustedClosureGrant();
 const prepared=prepareReviewClosure(input);
 if(prepared.scopeDigest!==grant.scopeDigest||prepared.scope.sourceRevision!==ACCEPTED_CLOSURE_SOURCE)throw Error('ACCEPTED_CLOSURE_SCOPE_DENIED');
 const candidate=await projectIndependentClosure({...input,reviewChallenge:challenge,reviewerRunId:grant.reviewerRunId,reviewerWorkflowRevision:grant.reviewerWorkflowRevision,reviewerGrant:grant,now:Date.now()});
 const {ledgerRoot,sourceRoot}=input,fs=require('node:fs'),os=require('node:os'),path=require('node:path');
 const before=loadReadinessTask(ledgerRoot,sourceRoot),id=prepared.scope.taskId,receipt=candidate.receipt;
 const deny=ok=>{if(!ok)throw Error('CENTRAL_CLOSURE_DELTA_DENIED')};
 deny(candidate.expectedParent===TASK_READINESS_PIN.ledgerRevision&&candidate.expectedLedgerBlob===TASK_READINESS_PIN.ledgerBlob&&digest(before.ledger)===prepared.ledgerDigest&&receipt.scopeDigest===prepared.scopeDigest);
 const {digest:receiptDigest,...receiptBody}=receipt;
 deny(receiptDigest===digest(receiptBody)&&receipt.reviewerRunId===grant.reviewerRunId&&receipt.reviewerKeySha256===grant.reviewerKeySha256&&/^[a-f0-9]{64}$/.test(receipt.reviewerAuthorizationDigest)&&receipt.modelCalls===0&&receipt.productionWrites===0&&receipt.releaseApproved===false);
 // Construct the only permitted transition again from the exact base.
 const expected=structuredClone(before.ledger);
 expected.tasks[id].state='resolved_observation';
 expected.tasks[id].closureReceipt=receipt;
 expected.history.push({id,event:'resolved_observation',receiptDigest,modelCalls:0});
 deny(digest(expected)===digest(candidate.ledger)&&Object.keys(expected.tasks).length===Object.keys(before.ledger.tasks).length&&expected.history.length===before.ledger.history.length+1);
 const dir=fs.mkdtempSync(path.join(os.tmpdir(),'scc-closure-index-'));
 const env={PATH:process.env.PATH||'/usr/bin:/bin',HOME:process.env.HOME||'/nonexistent',LANG:'C',GIT_TERMINAL_PROMPT:'0',GIT_CONFIG_NOSYSTEM:'1',GIT_INDEX_FILE:path.join(dir,'index')};
 // Pass only existing Git authentication context, never reviewer secrets.
 for(const name of ['USER','LOGNAME','GH_TOKEN','GITHUB_TOKEN','GIT_ASKPASS','SSH_AUTH_SOCK'])if(process.env[name])env[name]=process.env[name];
 const call=(args,input)=>execFileSync('/usr/bin/git',['-c','protocol.allow=never','-c','protocol.https.allow=always','-c','http.followRedirects=false',...args],{cwd:ledgerRoot,env,encoding:'utf8',input,timeout:15000,maxBuffer:2*1024*1024,stdio:['pipe','pipe','pipe']}).trim();
 const remoteHead=()=>{const line=call(['ls-remote','--exit-code','--refs',CENTRAL_LEDGER_URL,CENTRAL_LEDGER_REF]);const match=/^([a-f0-9]{40})\trefs\/heads\/scc\/dynamic-queue-ledger$/.exec(line);if(!match)throw Error('CENTRAL_REF_DENIED');return match[1]};
 const live=()=>{if(Date.now()>=candidate.authorizationExpiresAt)throw Error('CLOSURE_AUTHORIZATION_EXPIRED');};
 let commit=null,pushAttempted=false;
 try{
  live();
  if(remoteHead()!==candidate.expectedParent)throw Error('CENTRAL_AUTHORITY_CHANGED');
  call(['read-tree',candidate.expectedParent]);
  const blob=call(['hash-object','-w','--stdin'],JSON.stringify(expected,null,2)+'\n');
  deny(/^[a-f0-9]{40}$/.test(blob));
  const baseEntry=call(['ls-tree',candidate.expectedParent,'--',CENTRAL_LEDGER_FILE]);
  deny(baseEntry==='100644 blob '+candidate.expectedLedgerBlob+'\t'+CENTRAL_LEDGER_FILE);
  call(['update-index','--cacheinfo','100644,'+blob+','+CENTRAL_LEDGER_FILE]);
  const tree=call(['write-tree']);
  commit=call(['commit-tree',tree,'-p',candidate.expectedParent,'-m','queue: independently approved development observation closure']);
  deny(/^[a-f0-9]{40}$/.test(commit)&&call(['rev-parse',commit+'^'])===candidate.expectedParent&&call(['diff-tree','--no-commit-id','--name-only','-r',commit])===CENTRAL_LEDGER_FILE);
  deny(call(['rev-parse',commit+':'+CENTRAL_LEDGER_FILE])===blob&&digest(JSON.parse(call(['show',commit+':'+CENTRAL_LEDGER_FILE])))===digest(expected));
  live();
  if(remoteHead()!==candidate.expectedParent)throw Error('CENTRAL_AUTHORITY_CHANGED');
  live();
  // Exactly one attempt. The candidate is a child of the expected parent;
  // the lease rejects both concurrent advancement and an unexpected rewind.
  pushAttempted=true;
  call(['push','--force-with-lease='+CENTRAL_LEDGER_REF+':'+candidate.expectedParent,CENTRAL_LEDGER_URL,commit+':'+CENTRAL_LEDGER_REF]);
  // Read remote ref, fetch its objects and verify the exact single transition.
  if(remoteHead()!==commit)throw Error('CENTRAL_READBACK_CHANGED');
  call(['fetch','--no-tags','--no-write-fetch-head',CENTRAL_LEDGER_URL,CENTRAL_LEDGER_REF]);
  if(remoteHead()!==commit||call(['rev-parse',commit+':'+CENTRAL_LEDGER_FILE])!==blob||digest(JSON.parse(call(['show',commit+':'+CENTRAL_LEDGER_FILE])))!==digest(expected))throw Error('CENTRAL_READBACK_CHANGED');
  return {state:'resolved_observation',taskClosed:true,commit,ledgerBlob:blob,receiptDigest,remoteReadback:true,authorityWrites:1,modelCalls:0,productionWrites:0,releaseApproved:false};
 }catch(e){
  if(pushAttempted)return {state:'central_write_unconfirmed',taskClosed:false,commit,authorityWrites:null,modelCalls:0,productionWrites:0,retryAllowed:false};
  // Never emit subprocess errors (credentials or terminal escape sequences).
  throw Error(['CENTRAL_AUTHORITY_CHANGED','CLOSURE_AUTHORIZATION_EXPIRED','CENTRAL_CLOSURE_DELTA_DENIED'].includes(e.message)?e.message:'CENTRAL_CLOSURE_HELD');
 }finally{fs.rmSync(dir,{recursive:true,force:true});challenge.key.fill(0)}
}

// The workflow must hold a fresh task-specific OIDC token, not a static
// provider key. This is the existing bridge, not a new provider endpoint.
async function readTaskProviderReadiness(ledgerRoot,sourceRoot,env=process.env,fetcher=fetch){
 const held=reason=>({state:'held',reason,modelCalls:0,authorityWrites:0,dispatchAllowed:false,taskClosed:false});
 const date=env.SCC_WIDE_BUDGET_VALID_UNTIL;
 if(env.SCC_TASK_READINESS_ENABLED!=='true'||env.SCC_ACTIONS_HARD_STOP_CONFIRMED!=='true'||env.SCC_WIDE_DISCOVERY_FREE_BUDGET_CONFIRMED!=='true'||!(/^\d{4}-\d{2}-\d{2}$/.test(date||''))||!Number.isFinite(Date.parse(date+'T00:00:00Z'))||new Date(date+'T00:00:00Z').toISOString().slice(0,10)!==date||date<new Date().toISOString().slice(0,10))return held('CURRENT_READINESS_APPROVAL_REQUIRED');
 if(env.GITHUB_ACTIONS!=='true'||env.GITHUB_REPOSITORY!==taskOidcRepo||env.GITHUB_REF!==taskOidcRef||env.GITHUB_EVENT_NAME!=='push'||env.GITHUB_RUN_ATTEMPT!=='1')return held('WORKLOAD_SCOPE_DENIED');
 try{
  const scope=taskReadinessScope(ledgerRoot,sourceRoot,env.GITHUB_RUN_ID);
  if(scope.workflowRevision!==env.GITHUB_SHA||env.GITHUB_WORKFLOW_SHA!==scope.workflowRevision||env.GITHUB_WORKFLOW_REF!==taskOidcWorkflow||env.SCC_TASK_READINESS_WORKFLOW_REVISION!==scope.workflowRevision)return held('WORKFLOW_REVISION_DENIED');
  const url=new URL(env.ACTIONS_ID_TOKEN_REQUEST_URL);
  if(url.protocol!=='https:'||!url.hostname.endsWith('.actions.githubusercontent.com')||url.username||url.password||url.hash||typeof env.ACTIONS_ID_TOKEN_REQUEST_TOKEN!=='string'||!env.ACTIONS_ID_TOKEN_REQUEST_TOKEN)return held('OIDC_ISSUE_DENIED');
  url.searchParams.set('audience',taskReadinessAudience(scope));
  const response=await fetcher(url,{headers:{Authorization:'Bearer '+env.ACTIONS_ID_TOKEN_REQUEST_TOKEN},redirect:'error',signal:AbortSignal.timeout(8000)});
  if(!response.ok)return held('OIDC_ISSUE_DENIED');
  const token=(await response.json()).value;
  if(typeof token!=='string'||token.length>8192||token.split('.').length!==3)return held('OIDC_ISSUE_DENIED');
  const r=await fetcher('https://scc-private-gateway-bridge-test.private-model-c1c3023b04598b4f.workers.dev/v1/task/provider-readiness',{method:'POST',headers:{Authorization:'Bearer '+token,'Content-Type':'application/json'},body:JSON.stringify(scope),redirect:'error',signal:AbortSignal.timeout(10000)});
  if(!r.ok){
   // Allowlisted gateway error category only: never log response bodies or credentials.
   let detail='';
   try{const raw=await r.text();if(raw.length<=2048){const code=JSON.parse(raw)?.error;if(['task_readiness_held','task_readiness_unavailable','gateway_unavailable','task_scope_denied','unauthorized','invalid_scope'].includes(code))detail='_'+code.toUpperCase();}}catch{}
   return held('GATEWAY_READINESS_HTTP_'+r.status+detail);
  }
  const raw=await r.text();if(raw.length>32768)return held('READINESS_RESPONSE_DENIED');
  const x=JSON.parse(raw),view=x.readiness;
  if(x.scopeDigest!==digest(scope)||digest(x.scope)!==digest(scope)||x.dispatchAllowed!==false||x.modelCalls!==0||x.authorityWrites!==0||x.taskClosed!==false||view?.authority!=='single-free-account-pool-v1'||view.state!=='metadata_only'||view.dispatchAllowed!==false||view.modelCalls!==0||view.authorityWrites!==0||!Array.isArray(view.providers)||view.providers.map(v=>v.id).sort().join(',')!=='cloudflare/ai,groq,openrouter/free'||!view.providers.every(v=>v.providerQuotaVerified===false&&v.taskGrantVerified===false&&v.operational===false))return held('READINESS_RESPONSE_DENIED');
  if(digest(taskReadinessScope(ledgerRoot,sourceRoot,env.GITHUB_RUN_ID))!==digest(scope))return held('READINESS_AUTHORITY_CHANGED');
  if(!view.providers.every(v=>typeof v.configured==='boolean'&&typeof v.localQuotaWindowAvailable==='boolean'))return held('READINESS_PROVIDER_SHAPE_DENIED');
  // Only a sanitized projection, never an OIDC token or provider credential.
  return {state:'task_bound_readiness_observed',scopeDigest:x.scopeDigest,taskId:scope.taskId,providers:view.providers.map(v=>({id:v.id,configured:v.configured===true,localQuotaWindowAvailable:v.localQuotaWindowAvailable===true,providerQuotaVerified:false,taskGrantVerified:false,operational:false})),dispatchAllowed:false,modelCalls:0,authorityWrites:0,taskClosed:false};
 }catch{return held('TASK_READINESS_UNAVAILABLE')}
}

function scheduleDecision(l,findings,now){
 policy(l);if(!Array.isArray(findings)||findings.length>m.registry.length)throw Error('FINDINGS_DENIED');
 const seen=new Set(),eligible=[],known=[],review=[];
 for(const f of findings){
  const r=m.registry.find(x=>x.id===f?.rule);
  if(!r||seen.has(f.id)||f.sourceRevision!==m.schedulerCandidate.sourceCommit||f.modelDispatch!==false||f.priority!==r.priority||f.worker!==r.worker||!(/^[a-f0-9]{64}$/.test(f.fingerprint))||f.id!=='general-offline-'+r.id+'-'+f.fingerprint.slice(0,16))throw Error('SCHEDULER_FINDING_DENIED');
  seen.add(f.id);const t=l.tasks[f.id];
  if(!t){review.push({id:f.id,reason:'new_observation_requires_review'});continue;}
  if(t.rule!==f.rule||t.fingerprint!==f.fingerprint||t.priority!==f.priority||t.worker!==f.worker||t.modelDispatch!==false||t.dispatchMode!=='deterministic_offline_audit'||JSON.stringify(t.detail)!==JSON.stringify(f.detail))throw Error('IDENTITY_CONFLICT');
  if(t.sourceRevision===f.sourceRevision){eligible.push(f);continue;}
  if(t.state==='ready'||t.state==='claimed')review.push({id:f.id,reason:'source_revision_requires_review'});
  else known.push({id:f.id,state:t.state});
 }
 const p=engine.selectOffline(l,eligible,now);
 return {state:p.active?'active_claim':review.length?'review_required':p.next?'ready_for_review':'no_ready_task',sourceRevision:m.schedulerCandidate.sourceCommit,taskCount:Object.keys(l.tasks).length,known:known.concat(eligible.filter(f=>f.id!==p.next?.id).map(f=>({id:f.id,state:l.tasks[f.id].state}))),review,next:!p.active&&!review.length&&p.next?p.next.id:null,proposedRecoveryEvents:p.ledger.history.length-l.history.length,modelCalls:0,productionWrites:0,capacityDispatch:false,remoteWrites:false,mode:'read_only_candidate'};
}
function schedulePlan(root,ledgerRoot,now){
 const s=m.schedulerCandidate;
 if(s?.mode!=='read_only_candidate'||s.modelDispatch!==false||s.capacityDispatch!==false||s.remoteWrites!==false||s.requiresReviewForNewFindings!==true||git(ledgerRoot,['rev-parse','HEAD'])!==s.ledgerCommit)throw Error('SCHEDULER_PIN_DENIED');
 const l=JSON.parse(git(ledgerRoot,['show',s.ledgerCommit+':tools/scc-worker/dynamic-ledger.json']));
 return scheduleDecision(l,scan(root,l,s.sourceCommit),now);
}

/* Read-only integration of a prior successful Actions review, using exact private
 * repository metadata fetched by the trusted workflow. No model dispatch, live
 * authority mutation, self-approval or production acceptance. */
function acceptExistingReview({ledgerRoot,sourceRoot,runRecord,jobsRecord,log}){
 const p=m.reviewReceiptCandidate,file='tools/scc-worker/dynamic-ledger.json';
 const deny=(ok)=>{if(!ok)throw Error('REVIEW_RECEIPT_DENIED')};
 deny(p?.mode==='candidate_review_only');
 deny(git(ledgerRoot,['rev-parse','HEAD'])===p.ledgerCommit&&git(ledgerRoot,['rev-parse','HEAD:'+file])===p.ledgerBlob);
 const l=JSON.parse(git(ledgerRoot,['show','HEAD:'+file]));policy(l);
 const t=l.tasks[p.taskId],repair=t?.repairEvidence;
 deny(t?.state==='review_pending'&&t.id===p.taskId&&t.fingerprint===p.fingerprint&&t.worker==='AI Auditor'&&t.modelDispatch===false&&repair?.reviewRequired===true&&repair.newBlob===p.sourceBlob&&repair.modelCalls===0&&repair.productionWrites===0);
 const sourceRevision=git(sourceRoot,['rev-parse','HEAD']);
 deny(git(sourceRoot,['rev-parse',p.reviewRevision+':'+p.workflowPath])===p.workflowBlob);
 deny(git(sourceRoot,['rev-parse',p.reviewRevision+':'+repair.path])===p.sourceBlob&&git(sourceRoot,['rev-parse','HEAD:'+repair.path])===p.sourceBlob);
 const r=runRecord;
 deny(r?.id===p.runId&&r.repository?.full_name===p.repository&&r.head_repository?.full_name===p.repository&&r.head_branch===p.branch&&r.head_sha===p.reviewRevision&&r.path===p.workflowPath&&r.workflow_id===p.workflowId&&r.event==='push'&&r.run_attempt===1&&r.status==='completed'&&r.conclusion==='success');
 const jobs=jobsRecord?.jobs;
 deny(Array.isArray(jobs)&&jobs.filter(j=>j.id===p.jobId).length===1);
 const job=jobs.find(j=>j.id===p.jobId);
 deny(job.run_id===p.runId&&job.name==='review-existing-task'&&job.status==='completed'&&job.conclusion==='success'&&job.steps?.some(s=>s.name==='Review the existing pending repair, no model, no ledger writes'&&s.status==='completed'&&s.conclusion==='success'));
 deny(typeof log==='string'&&log.length<=524288);
 const lines=log.split(/\r?\n/),matches=lines.filter(s=>/^\d{4}-\d\d-\d\dT\S+ SCC_EXISTING_TASK_REVIEW \{/.test(s));
 deny(matches.length===1&&lines.filter(s=>/^\d{4}-\d\d-\d\dT\S+ SCC_REVIEW_LEDGER_UNCHANGED$/.test(s)).length===1);
 const record=JSON.parse(matches[0].slice(matches[0].indexOf('SCC_EXISTING_TASK_REVIEW ')+'SCC_EXISTING_TASK_REVIEW '.length));
 const {digest:proofDigest,...body}=record;
 const expected={id:p.taskId,fingerprint:p.fingerprint,revision:p.reviewRevision,run:String(p.runId),ledgerRevision:p.ledgerCommit,sourceBlob:p.sourceBlob,cases:p.cases,outboundCalls:0,modelCalls:0,productionWrites:0,ledgerWrites:0,decision:'review_evidence_only',approved:false};
 deny(Object.keys(body).length===Object.keys(expected).length&&Object.entries(expected).every(([k,v])=>body[k]===v)&&digest(body)===proofDigest&&proofDigest===p.digest);
 // The review substage is complete. This is not a native worker grant or final task closure.
 const receipt={taskId:t.id,fingerprint:t.fingerprint,ledgerRevision:p.ledgerCommit,reviewRevision:p.reviewRevision,sourceRevision,sourceBlob:p.sourceBlob,reviewRun:p.runId,reviewJob:p.jobId,priorProofDigest:proofDigest,reviewStage:'verified',state:t.state,taskClosed:false,authorityWrites:0,modelCalls:0,productionWrites:0,releaseApproved:false};
 return {...receipt,digest:digest(receipt)};
}

// Prepare one review-only request for an already executed repair. This is NOT
// an owner/worker grant, model transport, central claim or closure receipt.
function prepareCloudflareTaskReview({ledgerRoot,sourceRoot,now=Date.now()}){
 const deny=(ok)=>{if(!ok)throw Error('MODEL_REVIEW_REQUEST_DENIED')};
 const ledgerRevision='6412536b68f073e8cae5d25f61a2f567b3aa7cc8',ledgerBlob='f1b1985446f3bce875e3506e9a7050795eacbf8c',ledgerPath='tools/scc-worker/dynamic-ledger.json';
 const sourceRevision='5d4c5e412cabf967de768d98e379d31cc0368b54',sourceBlob='0eea9b5b9905ca72436ce081dbfdf390fe39c010',target='tools/scc-worker/wide-worker-adapter.cjs';
 deny(git(ledgerRoot,['rev-parse','HEAD'])===ledgerRevision&&git(ledgerRoot,['rev-parse','HEAD:'+ledgerPath])===ledgerBlob);
 deny(git(sourceRoot,['rev-parse','HEAD'])===sourceRevision&&git(sourceRoot,['rev-parse','HEAD:'+target])===sourceBlob);
 const l=JSON.parse(git(ledgerRoot,['show','HEAD:'+ledgerPath]));policy(l);
 const t=l.tasks['scoped-budget-calendar-validation'];
 deny(t?.state==='review_pending'&&t.worker==='AI Auditor'&&t.fingerprint==='ca34bd862cf2c0b418d0df8f25a5621f9969389544ca9b79c1528c0bdc2d173c'&&t.run==='46130210931'&&t.verifiedJob==='140933472586'&&t.pr===53&&t.modelCalls===1&&t.productionWrites===0&&t.modelDispatch!==false);
 const source=git(sourceRoot,['show',sourceRevision+':'+target]);
 deny(source.includes('budget_expiry_invalid_calendar')&&source.includes('budget_expired')&&source.includes('parsed.toISOString().slice(0,10)!==until'));
 // Exact owner-supplied observation, not a reusable provider API attestation.
 const observedAt=Date.parse('2026-12-14T21:21:21Z'),expiresAt=Math.min(observedAt+30*60*1000,Date.parse('2026-12-15T00:00:00Z'));
 deny(Number.isSafeInteger(now)&&now>=observedAt&&now<expiresAt);
 const scope={version:1,action:'request_existing_repair_model_review',taskId:t.id,fingerprint:t.fingerprint,taskDigest:digest(t),ledgerRevision,ledgerBlob,sourceRevision,sourceBlob,priorRun:t.run,priorJob:t.verifiedJob,provider:'cloudflare/ai',model:'@cf/ibm-granite/granite-4.0-h-micro',quotaEvidenceKind:'owner_dashboard_observation',quotaEvidenceSha256:'fdd78eb828b983b096a36712c3579957f52527930c4ea726d58bce1a59fe6b6d',observedAt,observedUsedNeurons:0,observedLimitNeurons:10000,expiresAt,maxModelCalls:1,maxInputTokens:1024,maxOutputTokens:128,classification:'anonymous_calendar_logic_only',repairReplay:false,authorityWrites:false};
 return {state:'awaiting_trusted_execution_grant',scope,scopeDigest:digest(scope),dispatchAllowed:false,modelCalls:0,taskClaimed:false,taskClosed:false,authorityWrites:0,requiresIndependentClosure:true};
}


// Existing private gateway, separate owner-issued one-use model review grant.
// The readiness audience, old native fixtures and central writer stay unchanged.
async function executeCloudflareTaskReview(ledgerRoot,sourceRoot,env=process.env,fetcher=fetch){
 const deny=ok=>{if(!ok)throw Error('TASK_MODEL_REVIEW_DENIED')};
 const p=prepareCloudflareTaskReview({ledgerRoot,sourceRoot}),scope=p.scope;
 const day=env.SCC_WIDE_BUDGET_VALID_UNTIL;
 deny(env.SCC_ACTIONS_HARD_STOP_CONFIRMED==='true'&&env.SCC_WIDE_DISCOVERY_FREE_BUDGET_CONFIRMED==='true'&&/^\d{4}-\d{2}-\d{2}$/.test(day||'')&&Number.isFinite(Date.parse(day+'T00:00:00Z'))&&new Date(day+'T00:00:00Z').toISOString().slice(0,10)===day&&day>=new Date().toISOString().slice(0,10));
 deny(env.GITHUB_ACTIONS==='true'&&env.GITHUB_REPOSITORY===taskOidcRepo&&env.GITHUB_REF===taskOidcRef&&env.GITHUB_EVENT_NAME==='push'&&env.GITHUB_RUN_ATTEMPT==='1'&&/^[1-9]\d{0,20}$/.test(env.GITHUB_RUN_ID||''));
 deny(typeof env.SCC_TASK_MODEL_REVIEW_GRANT_JSON==='string'&&env.SCC_TASK_MODEL_REVIEW_GRANT_JSON.length<=4096);
 const g=JSON.parse(env.SCC_TASK_MODEL_REVIEW_GRANT_JSON);
 deny(g&&Object.keys(g).sort().join(',')==='authority,grantId,scope,version,workflowRevision'&&g.version===1&&g.authority==='owner_control_plane'&&g.grantId===p.scopeDigest&&JSON.stringify(g.scope)===JSON.stringify(scope));
 deny(g.workflowRevision===env.GITHUB_SHA&&g.workflowRevision===env.GITHUB_WORKFLOW_SHA&&env.GITHUB_WORKFLOW_REF===taskOidcWorkflow&&/^[a-f0-9]{40}$/.test(g.workflowRevision||''));
 const request={grantId:g.grantId,scopeDigest:p.scopeDigest,workflowRevision:g.workflowRevision,runId:env.GITHUB_RUN_ID};
 const requestDigest=digest(request),u=new URL(env.ACTIONS_ID_TOKEN_REQUEST_URL);
 deny(u.protocol==='https:'&&u.hostname.endsWith('.actions.githubusercontent.com')&&!u.username&&!u.password&&!u.hash&&typeof env.ACTIONS_ID_TOKEN_REQUEST_TOKEN==='string'&&env.ACTIONS_ID_TOKEN_REQUEST_TOKEN.length>0);
 u.searchParams.set('audience','scc-task-model-review-v1-'+requestDigest);
 const issued=await fetcher(u,{headers:{Authorization:'Bearer '+env.ACTIONS_ID_TOKEN_REQUEST_TOKEN},redirect:'error',signal:AbortSignal.timeout(8000)});
 deny(issued.ok);
 const token=(await issued.json()).value;deny(typeof token==='string'&&token.length<=8192&&token.split('.').length===3&&Date.now()<scope.expiresAt);
 const response=await fetcher('https://scc-private-gateway-bridge-test.private-model-c1c3023b04598b4f.workers.dev/v1/task/model-review',{method:'POST',headers:{Authorization:'Bearer '+token,'Content-Type':'application/json'},body:JSON.stringify(request),redirect:'error',signal:AbortSignal.timeout(55000)});
 const raw=await response.text();deny(raw.length<=8192);
 let v;try{v=JSON.parse(raw)}catch{throw Error('TASK_MODEL_REVIEW_RESPONSE_DENIED')}
 if(!response.ok){const code=v?.error;throw Error(['review_grant_held','review_scope_denied','review_quota_held','review_already_consumed','review_admission_held','review_provider_failed','review_output_rejected'].includes(code)?'TASK_MODEL_REVIEW_'+code.toUpperCase():'TASK_MODEL_REVIEW_HTTP_'+response.status)}
 deny(v?.state==='model_review_candidate'&&v.grantId===g.grantId&&v.scopeDigest===p.scopeDigest&&v.runId===request.runId&&v.provider===scope.provider&&v.model===scope.model&&v.modelCalls===1&&v.authorityWrites===0&&v.taskClosed===false&&v.independentAcceptance===false&&v.taskId===scope.taskId);
 deny(v.finding&&Object.keys(v.finding).sort().join(',')==='decision,reason'&&['pass','concern','inconclusive'].includes(v.finding.decision)&&['calendar_roundtrip_and_expiry','calendar_validation_gap','expiry_comparison_gap','uncertain'].includes(v.finding.reason));
 return {state:v.state,taskId:v.taskId,grantId:v.grantId,scopeDigest:v.scopeDigest,runId:v.runId,provider:v.provider,model:v.model,finding:v.finding,modelCalls:1,authorityWrites:0,taskClosed:false,independentAcceptance:false};
}


// A model transport success is not a review decision or independent approval.
// Ambiguous/contradictory enum pairs never authorize task closure.
function classifyCloudflareReviewFinding(finding){
 if(!finding||Array.isArray(finding)||Object.keys(finding).sort().join(',')!=='decision,reason'||!['pass','concern','inconclusive'].includes(finding.decision)||!['calendar_roundtrip_and_expiry','calendar_validation_gap','expiry_comparison_gap','uncertain'].includes(finding.reason))throw Error('MODEL_REVIEW_FINDING_INVALID');
 const compatible=(finding.decision==='pass'&&finding.reason==='calendar_roundtrip_and_expiry')||(finding.decision==='concern'&&['calendar_validation_gap','expiry_comparison_gap'].includes(finding.reason))||(finding.decision==='inconclusive'&&finding.reason==='uncertain');
 return {consistent:compatible,disposition:compatible?'independent_review_required':'hold_decision_reason_conflict',independentAcceptance:false,closureAllowed:false};
}

// Read the actual immutable historical model receipt without replaying its grant.
// Reuse the existing pinned task and source checks at the receipt timestamp, not
// at a fabricated current authorization time. No provider/central write path.
function inspectExistingCloudflareTaskReview({ledgerRoot,sourceRoot,runRecord,jobsRecord,log}){
 const deny=ok=>{if(!ok)throw Error('HISTORICAL_MODEL_RECEIPT_DENIED')};
 const rev='7565fb5db23401d4e8808172f21dde4420fb0539',runId=49399813677,jobId=152046236476;
 const run=runRecord;
 deny(run?.id===runId&&run.repository?.full_name===taskOidcRepo&&run.head_repository?.full_name===taskOidcRepo&&run.head_branch===taskOidcRef.slice('refs/heads/'.length)&&run.head_sha===rev&&run.workflow_id===434811228&&run.path==='.github/workflows/issue59-general-offline.yml'&&run.event==='push'&&run.run_attempt===1&&run.status==='completed'&&run.conclusion==='success');
 const jobs=jobsRecord?.jobs;
 deny(Array.isArray(jobs)&&jobs.filter(j=>j.id===jobId).length===1);
 const job=jobs.find(j=>j.id===jobId);
 deny(job.run_id===runId&&job.name==='task-model-review'&&job.status==='completed'&&job.conclusion==='success'&&['Verify exact current task and existing repair','Execute one owner-granted model review through private gateway','Preserve central ledger after review'].every(n=>job.steps?.filter(s=>s.name===n&&s.status==='completed'&&s.conclusion==='success').length===1));
 deny(typeof log==='string'&&log.length<=524288);
 const rows=log.split(/\r?\n/).filter(s=>/^\d{4}-\d\d-\d\dT\S+ SCC_TASK_MODEL_REVIEW_RECEIPT \{/.test(s));
 deny(rows.length===1);
 const at=Date.parse(rows[0].split(' ')[0]);
 const prepared=prepareCloudflareTaskReview({ledgerRoot,sourceRoot,now:at}),scope=prepared.scope;
 const v=JSON.parse(rows[0].slice(rows[0].indexOf('SCC_TASK_MODEL_REVIEW_RECEIPT ')+'SCC_TASK_MODEL_REVIEW_RECEIPT '.length));
 deny(v&&Object.keys(v).sort().join(',')==='authorityWrites,finding,grantId,independentAcceptance,model,modelCalls,provider,runId,scopeDigest,state,taskClosed,taskId'&&v.state==='model_review_candidate'&&v.taskId===scope.taskId&&v.runId===String(runId)&&v.grantId===prepared.scopeDigest&&v.scopeDigest===prepared.scopeDigest&&v.model===scope.model&&v.provider===scope.provider&&v.modelCalls===1&&v.authorityWrites===0&&v.taskClosed===false&&v.independentAcceptance===false);
 const disposition=classifyCloudflareReviewFinding(v.finding);
 const evidence={contract:'existing_cloudflare_model_review_evidence_v1',taskId:scope.taskId,taskDigest:scope.taskDigest,ledgerRevision:scope.ledgerRevision,ledgerBlob:scope.ledgerBlob,sourceRevision:scope.sourceRevision,sourceBlob:scope.sourceBlob,executionRevision:rev,executionRunId:String(runId),executionJobId:String(jobId),originalScopeDigest:prepared.scopeDigest,originalReceiptDigest:digest(v),finding:v.finding,originalModelCalls:1,modelCalls:0,authorityWrites:0,taskClosed:false,independentAcceptance:false,reviewDisposition:disposition.disposition,closureAllowed:false};
 return {...evidence,evidenceDigest:digest(evidence)};
}


 // P04: a read-only contract for the existing central reservation and separate
 // reviewer. It cannot create a grant, reserve capacity, claim a task, or
 // turn historical metadata into a live account quota.
async function prepareFreeWorkerPilotContract({ledgerRoot,gatewayRoot,prior,reviewerEnv=process.env}){
 const deny=ok=>{if(!ok)throw Error('FREE_WORKER_PILOT_CONTRACT_DENIED')};
 const ledgerRevision='59ea2d719e8f184523d2d80923b1b472065b9c3f',ledgerBlob='5afd25383ecab645f55339f01a9352fa96e4fb7a';
 const gatewayRevision='0b94fd497442d89bcb49b4a16f89dde01c55fba5',gatewayPins={"tools/scc-gateway/cloudflare/worker.mjs":"9bc6a3a95afebde6148c2ba48939277b983dadaf","tools/scc-gateway/cloudflare/quota-core.mjs":"b62fefe8efc28c0468855fd2e33e11c2d55213c9","tools/scc-gateway/cloudflare/bridge.mjs":"fccacbb199c493854afd14f1b3f781c6c09eb704","tools/scc-gateway/cloudflare/github-oidc.mjs":"07daad6708fc3b42b7f5b389f552bf0cbe0b3e86","tools/scc-gateway/cloudflare/gateway.mjs":"a28d50e1d4e9ba62f80c54572a79b155a1140cb0","tools/scc-gateway/cloudflare/budget-policy.mjs":"63f68d67dd09f22dc1e88092c53a4dfa5cfaabfc","tools/scc-gateway/router/free-pool.cjs":"60fb4629e2464f823f123e43056750bf0614824f","tools/scc-gateway/router/index.cjs":"93262ca0772f64939b1d38c58652ebc90ec3e885"};
 deny(digest(prior)==='ea63ba68ded115bcc3dcdd52787051c53467674511d25c2a6aebc2751862aa28'&&prior.contract==='scc_manager_free_worker_pilot_readiness_v1'&&prior.ledgerRevision===ledgerRevision&&prior.ledgerBlob===ledgerBlob&&prior.dispatchAllowed===false&&prior.taskClaimed===false&&prior.taskClosed===false&&prior.modelCalls===0&&prior.providerCalls===0&&prior.authorityWrites===0&&prior.independentReviewerApproved===false);
 const ledgerPath='tools/scc-worker/dynamic-ledger.json';
 deny(git(ledgerRoot,['rev-parse','HEAD'])===ledgerRevision&&git(ledgerRoot,['rev-parse','HEAD:'+ledgerPath])===ledgerBlob&&git(ledgerRoot,['hash-object',ledgerPath])===ledgerBlob);
 const ledger=JSON.parse(git(ledgerRoot,['show','HEAD:'+ledgerPath]));policy(ledger);
 deny(ledger.tasks[prior.taskId]?.state==='review_pending'&&digest(ledger.tasks[prior.taskId])===prior.taskDigest);
 deny(git(gatewayRoot,['rev-parse','HEAD'])===gatewayRevision);
 for(const [file,sha] of Object.entries(gatewayPins))deny(git(gatewayRoot,['rev-parse','HEAD:'+file])===sha&&git(gatewayRoot,['hash-object',file])===sha);
 const qpath=require('node:path').join(gatewayRoot,'tools/scc-gateway/cloudflare/quota-core.mjs');
 const q=await import(require('node:url').pathToFileURL(qpath).href);
 deny(q.providers.includes('groq')&&!q.providers.includes('gemini')&&q.policy.minute===1&&q.policy.day===20&&q.policy.leaseMs===60000&&typeof q.reserveState==='function');
 const w=git(gatewayRoot,['show','HEAD:tools/scc-gateway/cloudflare/worker.mjs']);
 deny(w.includes("idFromName('single-free-account-pool-v1')")&&w.includes('reserve(provider,now)')&&w.includes('transactionSync(')&&w.includes('if(result.ok)s.exec(')&&w.includes('providerReadiness('));
 const groq=prior.providerPilot.candidates.find(x=>x.name==='Groq'),gemini=prior.providerPilot.candidates.find(x=>x.name==='Gemini');
 deny(groq?.quotaBucket==='groq'&&groq.catalogModels.includes('openai/gpt-oss-20b')&&gemini?.quotaBucket===null&&prior.providerPilot.centralRoute.additionalQuotaBucketsAllowed===false&&prior.providerPilot.centralRoute.directFallbackAllowed===false);
 // Real independent reviewer/writer PUBLIC pins only; no secret, signature or
 // old closure grant is read or minted. An absent/mismatched pin stays held.
 let reviewerKeyPinVerified=false,writerDistinct=false;
 const pem=reviewerEnv.SCC_CLOSURE_INDEPENDENT_REVIEWER_PUBLIC_KEY_PEM,pin=reviewerEnv.SCC_CLOSURE_INDEPENDENT_REVIEWER_KEY_SHA256,writer=reviewerEnv.SCC_CLOSURE_HANDOFF_WRITER_KEY_SHA256;
 try{if(typeof pem==='string'&&pem.length<=4096&&/^[a-f0-9]{64}$/.test(pin||'')){const k=crypto.createPublicKey(pem);reviewerKeyPinVerified=k.asymmetricKeyType==='ed25519'&&crypto.createHash('sha256').update(k.export({type:'spki',format:'der'})).digest('hex')===pin;writerDistinct=reviewerKeyPinVerified&&/^[a-f0-9]{64}$/.test(writer||'')&&writer!==pin}}catch{}
 const eligible=Object.values(ledger.tasks).filter(t=>t.state==='ready'&&t.modelDispatch===true);
 const stateCounts={};for(const t of Object.values(ledger.tasks))stateCounts[t.state]=(stateCounts[t.state]||0)+1;
 const reservation={authority:'existing_scc_cloudflare_gateway',objectName:'single-free-account-pool-v1',method:'QuotaLedger.reserve',algorithm:'reserveState',gatewayRevision,quotaCoreBlob:gatewayPins['tools/scc-gateway/cloudflare/quota-core.mjs'],workerBlob:gatewayPins['tools/scc-gateway/cloudflare/worker.mjs'],candidateProvider:'groq',candidateModel:'openai/gpt-oss-20b',existingBucket:'groq',centralLimits:{perMinute:q.policy.minute,perDay:q.policy.day,leaseMs:q.policy.leaseMs},maxModelCalls:1,proposedMaxInputTokens:1024,proposedMaxOutputTokens:128,allowFallback:false,allowRetry:false,newBucketAllowed:false,accountQuotaVerified:false,localLiveQuotaWindowVerified:false,liveGatewayBindingVerified:false,taskId:null,requestId:null,claimed:false,reserved:false,requires:['fresh_ready_task_and_task_digest','current_exact_authority_snapshot','owner_explicit_model_pilot_grant','account_bound_free_quota_and_no_payment','public_or_synthetic_data_only','fresh_task_bound_oidc','central_one_use_claim_and_atomic_reserve','separate_independent_reviewer_receipt']};
 const reviewer={role:'AI Auditor',reviewerKeyPinVerified,writerDistinct,requiresFreshScope:['taskId','taskDigest','ledgerRevision','reservationContractDigest','executionReceiptDigest','provider','model','decision','reviewerNonce','expiresAt'],existingClosureGrantReusable:false,independentSignatureVerified:false,approvalGranted:false,closureAllowed:false};
 const blockers=['NO_FRESH_AUTHORIZED_READY_TASK','LIVE_GATEWAY_AND_ACCOUNT_QUOTA_BINDING_REQUIRED','EXPLICIT_MODEL_CALL_AUTHORIZATION_REQUIRED','FRESH_INDEPENDENT_REVIEW_SCOPE_REQUIRED','FREELLMAPI_LIVE_HOST_UNVERIFIED'];if(!reviewerKeyPinVerified||!writerDistinct)blockers.push('INDEPENDENT_PUBLIC_KEY_BINDING_HELD');
 return {contract:'existing_free_worker_pilot_reservation_readiness_v1',state:'held_no_dispatch',priorRunId:50354247160,priorScopeDigest:prior.scopeDigest,ledgerRevision,ledgerBlob,stateCounts,taskCount:Object.keys(ledger.tasks).length,eligibleReadyTasks:eligible.map(t=>t.id),selectedForExecution:null,previousTask:{id:prior.taskId,state:'review_pending',disposition:'independent_review_only_no_replay'},reservation,reservationContractDigest:digest(reservation),reviewer,routerBinding:{FreeLLMAPI:{historicalIsolatedChecks:5,liveRuntimeVerified:false,existingPoolSourceBlob:gatewayPins['tools/scc-gateway/router/free-pool.cjs'],mode:'held_adapter_no_direct_fallback'},OmniRoute:{installedIdentityVerified:false,requiredForPilot:false,mode:'standby_no_installation'},OpenRouter:{distinctProvider:true,requiredForPilot:false},Gemini:{catalogAuthenticated:true,quotaBucket:null,mode:'metadata_only_gateway_binding_required'}},blockers,providerCalls:0,modelCalls:0,quotaReservations:0,authorityWrites:0,productionWrites:0,dispatchAllowed:false,taskClaimed:false,taskClosed:false,independentReviewerApproved:false};
}


 // P05: materialize a *held* manager task proposal in the existing task
 // schema. No live calls, grant minting, ledger mutation, reservation or claim.
 async function prepareAnonymousGroqTask({ledgerRoot,gatewayRoot,prior}){
  const deny=ok=>{if(!ok)throw Error('FREE_WORKER_CANDIDATE_DENIED')};
  const p=m.freeWorkerPilotCandidate,r=prior?.reservation;
  const canonicalValue=x=>Array.isArray(x)?x.map(canonicalValue):x&&typeof x==='object'?Object.fromEntries(Object.keys(x).sort().map(k=>[k,canonicalValue(x[k])])):x;
  deny(digest(canonicalValue(prior))==='7fb67acc15235486740c709a4daece9bd9fb56deee61d7bccdc4a1d82e24ecf7'&&prior.contract==='existing_free_worker_pilot_reservation_readiness_v1'&&prior.state==='held_no_dispatch'&&prior.dispatchAllowed===false&&prior.modelCalls===0&&prior.quotaReservations===0&&prior.authorityWrites===0&&prior.reviewer.reviewerKeyPinVerified===true&&prior.reviewer.writerDistinct===true);
  deny(digest(r)===prior.reservationContractDigest&&r.candidateProvider===p.provider&&r.candidateModel===p.model&&r.maxModelCalls===p.maxCalls&&r.proposedMaxInputTokens===p.maxInputTokens&&r.proposedMaxOutputTokens===p.maxOutputTokens&&r.allowFallback===false&&r.allowRetry===false);
  deny(p.version===1&&p.operation==='prepare_anonymous_triage_candidate_only'&&p.priorRunId===50355990552&&p.area==='security'&&p.priority===95&&p.modelDispatch===false&&p.authorityWrites===false&&p.allowFallback===false&&p.allowRetry===false);
  const file='tools/scc-worker/dynamic-ledger.json';
  deny(git(ledgerRoot,['rev-parse','HEAD'])===prior.ledgerRevision&&git(ledgerRoot,['rev-parse','HEAD:'+file])===prior.ledgerBlob&&git(ledgerRoot,['hash-object',file])===prior.ledgerBlob);
  const ledger=JSON.parse(git(ledgerRoot,['show','HEAD:'+file]));policy(ledger);
  deny(Object.keys(ledger.tasks).length===23&&!Object.values(ledger.tasks).some(t=>t.state==='ready'||t.state==='claimed')&&ledger.tasks[prior.previousTask.id]?.state==='review_pending');
  deny(git(gatewayRoot,['rev-parse','HEAD'])===r.gatewayRevision);
  const sources={'tools/scc-gateway/cloudflare/gateway.mjs':'a28d50e1d4e9ba62f80c54572a79b155a1140cb0','tools/scc-gateway/cloudflare/bridge.mjs':'fccacbb199c493854afd14f1b3f781c6c09eb704','tools/scc-gateway/cloudflare/quota-core.mjs':r.quotaCoreBlob,'tools/scc-gateway/cloudflare/worker.mjs':r.workerBlob};
  for(const [path,sha] of Object.entries(sources))deny(git(gatewayRoot,['rev-parse','HEAD:'+path])===sha&&git(gatewayRoot,['hash-object',path])===sha);
  const gateway=git(gatewayRoot,['show','HEAD:tools/scc-gateway/cloudflare/gateway.mjs']);
  // The historical triage route is deliberately NOT called: it fixes 120b,
  // may advance to other providers / Workers AI, and lacks the new scope.
  deny(gateway.includes("SCC_GROQ_MODEL:'openai/gpt-oss-120b'")&&gateway.includes('return await fallback()||limited()')&&gateway.includes('Math.min(cfg.max,256)'));
  const detail={observation:'existing_triage_source_fails_one_provider_one_model_no_fallback_contract',area:p.area,priority:p.priority,sourceBlobs:sources,priorReservationDigest:prior.reservationContractDigest};
  const fingerprint=digest(['anonymous-groq-pilot-contract-triage-v1',detail]);
  const task={id:'free-worker-pilot-'+fingerprint.slice(0,16),rule:'anonymous-groq-pilot-contract-triage-v1',priority:p.priority,worker:'Groq',reviewer:'AI Auditor',fingerprint,sourceRevision:r.gatewayRevision,detail,description:'Classify an anonymous failed routing-policy check; advisory result only.',state:'coverage_blocked',attempts:0,dispatchMode:'requires_scoped_adapter',modelDispatch:false};
  deny(!ledger.tasks[task.id]&&!ledger.history.some(e=>e.id===task.id));
  const request={id:digest(['anonymous-triage-request-v1',fingerprint]).slice(0,32),role:'triage',area:p.area,priority:p.priority};
  const qpath=require('node:path').join(gatewayRoot,'tools/scc-gateway/cloudflare/quota-core.mjs');
  const q=await import(require('node:url').pathToFileURL(qpath).href);
  deny(q.validRequest(request)===true&&q.providers.includes('groq')&&q.policy.minute===1&&q.policy.day===20);
  const taskDigest=digest(task),requestDigest=digest(request);
  const scope={taskId:task.id,taskDigest,requestDigest,ledgerRevision:prior.ledgerRevision,ledgerBlob:prior.ledgerBlob,reservationContractDigest:prior.reservationContractDigest,provider:p.provider,model:p.model,maxModelCalls:p.maxCalls,maxInputTokens:p.maxInputTokens,maxOutputTokens:p.maxOutputTokens,allowRetry:false,allowFallback:false,dataClass:'anonymous_enum_only',grantIssued:false};
  return {contract:'scc_held_anonymous_groq_task_candidate_v1',priorRunId:p.priorRunId,task,taskDigest,request,requestDigest,scope,scopeDigest:digest(scope),requestSchemaAccepted:true,route:'/v1/triage',routeEligible:false,routeBlockers:['LEGACY_MODEL_120B_NOT_20B','LEGACY_FALLBACK_POSSIBLE','LEGACY_OUTPUT_CAP_NOT_PINNED_128','FRESH_TASK_OIDC_REQUIRED'],resultSchema:{exactKeys:['finding','next'],finding:['dependency','implementation','configuration','unknown'],next:['scoped_fixture_required','manual_review'],commandsAllowed:false,codeAllowed:false,closureAllowed:false},independentReview:{role:'AI Auditor',historicalPublicKeyPinVerified:true,requiresFreshScope:['taskId','taskDigest','requestDigest','scopeDigest','executionReceiptDigest','decision','reviewerNonce','expiresAt'],approved:false},ledgerRevision:prior.ledgerRevision,ledgerBlob:prior.ledgerBlob,priorTaskCount:23,candidateOnly:true,ledgerInserted:false,ownerGrant:false,liveQuotaVerified:false,accountQuotaVerified:false,dispatchAllowed:false,selectedForExecution:null,taskClaimed:false,taskClosed:false,modelCalls:0,providerCalls:0,quotaReservations:0,authorityWrites:0,productionWrites:0};
 }


 // P06 review evidence only: a separate signer binds an eventual execution
 // receipt to the exact candidate and fresh reviewer scope. Never closes a task.
 function pilotReviewMessage(scope,receipt){
  const deny=ok=>{if(!ok)throw Error('GROQ_PILOT_REVIEW_SCOPE_DENIED')};
  deny(scope&&receipt&&Object.keys(scope).sort().join(',')==='candidateScopeDigest,executionReceiptDigest,executorRunId,expiresAt,reviewerKeySha256,reviewerNonce,reviewerRunId,reviewerWorkflowRevision,taskDigest,taskId,writerKeySha256');
  deny(scope.taskId==='free-worker-pilot-5643c175f86a6b24'&&scope.taskDigest==='de8169ee30a77e33f582f9a475459d1bbf0da5cc827db09d5576fd7060f8411b'&&scope.candidateScopeDigest==='492db84cf1bf80e9d89335615accbcdfae602689177a93394b12dce4fe31620f'&&scope.executionReceiptDigest===digest(receipt));
  deny(/^[1-9]\d{0,20}$/.test(scope.executorRunId)&&/^[1-9]\d{0,20}$/.test(scope.reviewerRunId)&&scope.executorRunId!==scope.reviewerRunId&&/^[a-f0-9]{40}$/.test(scope.reviewerWorkflowRevision)&&/^[a-f0-9]{32}$/.test(scope.reviewerNonce)&&/^[a-f0-9]{64}$/.test(scope.reviewerKeySha256)&&/^[a-f0-9]{64}$/.test(scope.writerKeySha256)&&scope.reviewerKeySha256!==scope.writerKeySha256);
  deny(Object.keys(receipt).sort().join(',')==='candidateScopeDigest,executionRunId,model,modelCalls,provider,requestDigest,reservationDigest,result,taskDigest,taskId');
  deny(receipt.taskId===scope.taskId&&receipt.taskDigest===scope.taskDigest&&receipt.candidateScopeDigest===scope.candidateScopeDigest&&receipt.requestDigest==='861591a6f1b0354bf23555f7e07548794a6de57202b2393ec6ec5d136710ab46'&&receipt.executionRunId===scope.executorRunId&&receipt.provider==='groq'&&receipt.model==='openai/gpt-oss-20b'&&receipt.modelCalls===1&&/^[a-f0-9]{64}$/.test(receipt.reservationDigest||''));
  const r=receipt.result;
  deny(r&&Object.keys(r).sort().join(',')==='finding,next'&&['dependency','implementation','configuration','unknown'].includes(r.finding)&&['scoped_fixture_required','manual_review'].includes(r.next));
  return ['scc-groq-pilot-independent-review-v1',scope.taskId,scope.taskDigest,scope.candidateScopeDigest,scope.executionReceiptDigest,scope.executorRunId,scope.reviewerRunId,scope.reviewerWorkflowRevision,scope.reviewerNonce,scope.expiresAt,scope.reviewerKeySha256,scope.writerKeySha256];
 }
 function verifyGroqPilotReviewerEvidence({scope,receipt,approval,reviewerEnv=process.env,now=Date.now()}){
  const deny=ok=>{if(!ok)throw Error('GROQ_PILOT_REVIEW_SIGNATURE_DENIED')};
  const msg=pilotReviewMessage(scope,receipt);
  deny(Number.isSafeInteger(now)&&Number.isSafeInteger(scope.expiresAt)&&scope.expiresAt>now&&scope.expiresAt-now<=60000);
  deny(approval&&Object.keys(approval).sort().join(',')==='decision,signature'&&['accept_advisory_result','reject_advisory_result'].includes(approval.decision)&&/^[a-f0-9]{128}$/.test(approval.signature||''));
  const pem=reviewerEnv.SCC_CLOSURE_INDEPENDENT_REVIEWER_PUBLIC_KEY_PEM,pin=reviewerEnv.SCC_CLOSURE_INDEPENDENT_REVIEWER_KEY_SHA256,writer=reviewerEnv.SCC_CLOSURE_HANDOFF_WRITER_KEY_SHA256;
  deny(typeof pem==='string'&&pem.length<=4096&&pin===scope.reviewerKeySha256&&writer===scope.writerKeySha256);
  const key=crypto.createPublicKey(pem);
  deny(key.asymmetricKeyType==='ed25519'&&crypto.createHash('sha256').update(key.export({type:'spki',format:'der'})).digest('hex')===pin);
  deny(crypto.verify(null,Buffer.from(JSON.stringify([...msg,approval.decision])),key,Buffer.from(approval.signature,'hex')));
  // A cryptographic review is not proof of real execution or authority.
  // External trusted execution provenance and a separate current CAS grant
  // are mandatory before any future task closure.
  return {reviewEvidenceSignatureVerified:true,reviewerKeyPin:pin,decision:approval.decision,executionProvenanceVerified:false,independentClosureAuthorized:false,taskClosed:false,authorityWrites:0,modelCalls:0};
 }


 // P07 candidate-only central claim. No authority push/ref update is exposed
 // here. Existing closure writer/grant is NOT a model grant.
 const GROQ_PILOT_CENTRAL_WRITE_LOCKED=true;
 const GROQ_PILOT_P07_PIN=Object.freeze({"taskId":"free-worker-pilot-5643c175f86a6b24","taskDigest":"de8169ee30a77e33f582f9a475459d1bbf0da5cc827db09d5576fd7060f8411b","requestDigest":"861591a6f1b0354bf23555f7e07548794a6de57202b2393ec6ec5d136710ab46","candidateScopeDigest":"492db84cf1bf80e9d89335615accbcdfae602689177a93394b12dce4fe31620f","ledgerRevision":"59ea2d719e8f184523d2d80923b1b472065b9c3f","ledgerBlob":"5afd25383ecab645f55339f01a9352fa96e4fb7a","reservationContractDigest":"b968b02fb52ec632db9fd73af0485ecd52b01f3a9c09a07cc0c7862b0040c177","requestId":"d9054657bab189eebf19fd2c5f2d1cb5"});
 function projectGroqPilotClaim({ledger,expectedParent,expectedLedgerBlob,grant,now=Date.now()}){
  const deny=ok=>{if(!ok)throw Error('GROQ_PILOT_CLAIM_DENIED')};
  policy(ledger);
  const p=GROQ_PILOT_P07_PIN,t=ledger.tasks[p.taskId],hex40=x=>typeof x==='string'&&/^[a-f0-9]{40}$/.test(x),hex64=x=>typeof x==='string'&&/^[a-f0-9]{64}$/.test(x);
  deny(hex40(expectedParent)&&hex40(expectedLedgerBlob)&&t?.id===p.taskId&&t.state==='ready'&&t.attempts===0&&t.modelDispatch===true);
  deny(digest({...t,state:'coverage_blocked',modelDispatch:false})===p.taskDigest);
  deny(!Object.values(ledger.tasks).some(x=>x.state==='claimed')&&!ledger.history.some(x=>x.id===p.taskId&&['claimed','review_pending','execution_uncertain','resolved_observation','closed'].includes(x.event)));
  deny(grant&&Object.keys(grant).sort().join(',')==='accountQuotaEvidenceDigest,action,allowFallback,allowRetry,authority,candidateTaskDigest,expiresAt,issuedAt,ledgerBlob,ledgerRevision,maxCalls,maxInputTokens,maxOutputTokens,model,nonce,provider,readyTaskDigest,requestId,runId,taskId,workflowRevision');
  deny(grant.authority==='owner_control_plane'&&grant.action==='claim_one_anonymous_groq_pilot'&&grant.taskId===p.taskId&&grant.candidateTaskDigest===p.taskDigest&&grant.readyTaskDigest===digest(t)&&grant.ledgerRevision===expectedParent&&grant.ledgerBlob===expectedLedgerBlob&&grant.requestId===p.requestId);
  deny(grant.provider==='groq'&&grant.model==='openai/gpt-oss-20b'&&grant.maxCalls===1&&grant.maxInputTokens===1024&&grant.maxOutputTokens===128&&grant.allowRetry===false&&grant.allowFallback===false&&hex64(grant.accountQuotaEvidenceDigest)&&hex40(grant.workflowRevision)&&/^[1-9]\d{0,20}$/.test(grant.runId||'')&&/^[a-f0-9]{32}$/.test(grant.nonce||''));
  deny(Number.isSafeInteger(now)&&Number.isSafeInteger(grant.issuedAt)&&Number.isSafeInteger(grant.expiresAt)&&grant.issuedAt<=now&&grant.expiresAt>now&&grant.expiresAt-grant.issuedAt<=60000);
  const ownerGrantDigest=digest(grant),lease={version:1,taskId:p.taskId,taskDigest:p.taskDigest,requestId:p.requestId,readyLedgerRevision:expectedParent,readyLedgerBlob:expectedLedgerBlob,ownerGrantDigest,accountQuotaEvidenceDigest:grant.accountQuotaEvidenceDigest,workflowRevision:grant.workflowRevision,runId:grant.runId,nonce:grant.nonce,claimedAt:now,expiresAt:grant.expiresAt,attempt:1,maxCalls:1,retryAllowed:false};
  const claimDigest=digest(lease),n=structuredClone(ledger);
  // The existing generic dispatcher cannot select this dedicated lease.
  n.tasks[p.taskId]={...t,state:'claimed',attempts:1,run:grant.runId,modelDispatch:false,pilotLease:{...lease,claimDigest}};
  n.history.push({id:p.taskId,event:'claimed',run:grant.runId,attempt:1,claimDigest,modelCalls:0});
  return {ledger:n,lease,claimDigest,expectedParent,expectedLedgerBlob,ownerGrantDigest,dispatchAllowed:false,authorityWrites:0,taskClaimed:false,candidateOnly:true};
 }
 function stageGroqPilotClaimCommit({ledgerRoot,expectedParent,expectedLedgerBlob,grant,now=Date.now()}){
  const fs=require('node:fs'),os=require('node:os'),path=require('node:path'),file=CENTRAL_LEDGER_FILE;
  if(git(ledgerRoot,['rev-parse','HEAD'])!==expectedParent||git(ledgerRoot,['rev-parse',expectedParent+':'+file])!==expectedLedgerBlob||git(ledgerRoot,['hash-object',file])!==expectedLedgerBlob)throw Error('GROQ_PILOT_CAS_BASE_DENIED');
  const before=JSON.parse(git(ledgerRoot,['show',expectedParent+':'+file])),candidate=projectGroqPilotClaim({ledger:before,expectedParent,expectedLedgerBlob,grant,now});
  const dir=fs.mkdtempSync(path.join(os.tmpdir(),'scc-pilot-index-'));
  const env={PATH:'/usr/bin:/bin',HOME:'/nonexistent',LANG:'C',GIT_CONFIG_NOSYSTEM:'1',GIT_CONFIG_GLOBAL:'/dev/null',GIT_INDEX_FILE:path.join(dir,'index'),GIT_AUTHOR_NAME:'SCC candidate',GIT_AUTHOR_EMAIL:'candidate@invalid',GIT_COMMITTER_NAME:'SCC candidate',GIT_COMMITTER_EMAIL:'candidate@invalid'};
  const call=(args,input)=>execFileSync('/usr/bin/git',['-c','protocol.allow=never',...args],{cwd:ledgerRoot,env,encoding:'utf8',input,timeout:5000,maxBuffer:2*1024*1024,stdio:['pipe','pipe','pipe']}).trim();
  try{
   call(['read-tree',expectedParent]);
   const blob=call(['hash-object','-w','--stdin'],JSON.stringify(candidate.ledger,null,2)+'\n');
   if(call(['ls-tree',expectedParent,'--',file])!=='100644 blob '+expectedLedgerBlob+'\t'+file)throw Error('GROQ_PILOT_CAS_BASE_DENIED');
   call(['update-index','--cacheinfo','100644,'+blob+','+file]);
   const tree=call(['write-tree']),commit=call(['commit-tree',tree,'-p',expectedParent,'-m','queue: single held Groq pilot claim candidate']);
   if(call(['rev-parse',commit+'^'])!==expectedParent||call(['diff-tree','--no-commit-id','--name-only','-r',commit])!==file||call(['rev-parse',commit+':'+file])!==blob||digest(JSON.parse(call(['show',commit+':'+file])))!==digest(candidate.ledger))throw Error('GROQ_PILOT_CAS_DELTA_DENIED');
   // No update-ref, remote push or publication. The caller is allowed only
   // to examine the candidate; future authority publication needs its own grant.
   return {...candidate,commit,claimedLedgerBlob:blob,centralRef:CENTRAL_LEDGER_REF,centralWriteLocked:GROQ_PILOT_CENTRAL_WRITE_LOCKED,refUpdated:false};
  }finally{fs.rmSync(dir,{recursive:true,force:true})}
 }
 function groqPilotExecutionScopeFromClaim(staged){
  const p=GROQ_PILOT_P07_PIN,l=staged?.lease;
  if(!l||staged.claimDigest!==digest(l)||staged.ownerGrantDigest!==l.ownerGrantDigest||staged.expectedParent!==l.readyLedgerRevision||staged.expectedLedgerBlob!==l.readyLedgerBlob||staged.centralRef!==CENTRAL_LEDGER_REF||!(/^[a-f0-9]{40}$/.test(staged.commit||''))||!(/^[a-f0-9]{40}$/.test(staged.claimedLedgerBlob||''))||l.taskId!==p.taskId||l.taskDigest!==p.taskDigest)throw Error('GROQ_PILOT_EXECUTION_SCOPE_DENIED');
  return {version:1,action:'execute_one_anonymous_groq_pilot',...p,p06ReceiptDigest:'0915b5e9e002516772ac4e9d0045dd4818f17d3c98dc2df5149347904f366f29',readyLedgerRevision:l.readyLedgerRevision,readyLedgerBlob:l.readyLedgerBlob,claimedLedgerRevision:staged.commit,claimedLedgerBlob:staged.claimedLedgerBlob,claimDigest:staged.claimDigest,ownerGrantDigest:l.ownerGrantDigest,accountQuotaEvidenceDigest:l.accountQuotaEvidenceDigest,workflowRevision:l.workflowRevision,runId:l.runId,expiresAt:l.expiresAt,provider:'groq',model:'openai/gpt-oss-20b',maxCalls:1,maxInputTokens:1024,maxOutputTokens:128,allowRetry:false,allowFallback:false,modelDispatch:true,authorityWrites:false};
 }
 // Bind the P06 independent signer to the exact P07 claim and one-use
 // reservation, not merely an arbitrary output object. Still no closure.
 function verifyGroqPilotExecutionReview({staged,scope,reservation,receipt,reviewerScope,approval,reviewerEnv=process.env,now=Date.now()}){
  const expected=groqPilotExecutionScopeFromClaim(staged),deny=ok=>{if(!ok)throw Error('GROQ_PILOT_EXECUTION_RECEIPT_DENIED')};
  deny(digest(scope)===digest(expected));
  deny(reservation&&Object.keys(reservation).sort().join(',')==='authority,claimDigest,executionScopeDigest,expiresAt,maxCalls,model,ownerGrantDigest,provider,requestId,reservedAt,runId,taskDigest,taskId,version');
  deny(reservation.version===1&&reservation.authority==='single-free-account-pool-v1'&&reservation.provider==='groq'&&reservation.model==='openai/gpt-oss-20b'&&reservation.requestId===scope.requestId&&reservation.taskId===scope.taskId&&reservation.taskDigest===scope.taskDigest&&reservation.executionScopeDigest===digest(scope)&&reservation.claimDigest===scope.claimDigest&&reservation.ownerGrantDigest===scope.ownerGrantDigest&&reservation.runId===scope.runId&&reservation.maxCalls===1&&Number.isSafeInteger(reservation.reservedAt)&&reservation.reservedAt>=staged.lease.claimedAt&&reservation.reservedAt<scope.expiresAt&&reservation.expiresAt===Math.min(scope.expiresAt,reservation.reservedAt+60000));
  deny(receipt&&receipt.reservationDigest===digest(reservation)&&receipt.executionRunId===scope.runId&&reviewerScope?.executionReceiptDigest===digest(receipt)&&reviewerScope.executorRunId===scope.runId);
  const out=verifyGroqPilotReviewerEvidence({scope:reviewerScope,receipt,approval,reviewerEnv,now});
  return {...out,claimDigest:scope.claimDigest,reservationDigest:receipt.reservationDigest,executionReceiptDigest:digest(receipt),exactClaimReservationReceiptLinked:true,actualExecutionProvenanceVerified:false,independentClosureAuthorized:false,taskClosed:false,authorityWrites:0};
 }

module.exports={GROQ_PILOT_CENTRAL_WRITE_LOCKED,projectGroqPilotClaim,stageGroqPilotClaimCommit,groqPilotExecutionScopeFromClaim,verifyGroqPilotExecutionReview,pilotReviewMessage,verifyGroqPilotReviewerEvidence,prepareAnonymousGroqTask,prepareFreeWorkerPilotContract,inspectExistingCloudflareTaskReview,classifyCloudflareReviewFinding,executeCloudflareTaskReview,prepareCloudflareTaskReview,scan,discover,claim,finish,digest,git,scheduleDecision,schedulePlan,acceptExistingReview,validateFindingResultScope,finishReviewed,taskReviewScope,managerReviewScope,taskReviewAudience,verifyTaskReviewIdentity,taskReadinessScope,taskReadinessAudience,prepareReviewClosure,projectIndependentClosure,commitIndependentClosure,issueClosureReviewerIdentity,sealClosureReviewerHandoff,openClosureReviewerHandoff,awaitIndependentReviewerHandoff,readTaskProviderReadiness};
