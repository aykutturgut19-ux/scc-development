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
function taskReviewAudience(scope){return 'scc-offline-task-review-v1-'+digest(scope)}
async function verifyTaskReviewIdentity(token,{ledger,taskId,ledgerRevision,workflowRevision,runId}){
 const scope=taskReviewScope(ledger,taskId,ledgerRevision,workflowRevision,runId);
 const deny=(ok,label='shape')=>{if(!ok)throw Error('TASK_OIDC_IDENTITY_DENIED:'+label)};
 deny(typeof token==='string'&&token.length<=16384);
 const parts=token.split('.');deny(parts.length===3&&parts.every(x=>/^[A-Za-z0-9_-]+$/.test(x)));
 const parse=x=>JSON.parse(Buffer.from(x,'base64url').toString('utf8'));
 const h=parse(parts[0]),p=parse(parts[1]),now=Math.floor(Date.now()/1000);
 deny(h.alg==='RS256'&&typeof h.kid==='string'&&h.kid.length<=128&&!h.jku&&!h.x5u&&!h.crit);
 deny(p.iss===taskOidcIssuer,'issuer');deny(p.aud===taskReviewAudience(scope),'audience');deny(p.repository===taskOidcRepo,'repository');deny(p.repository_id==='1461712800','repository_id');deny(p.repository_owner_id==='357939051','owner_id');deny(p.repository_visibility==='private','visibility');
 deny(p.ref===taskOidcRef,'ref');deny(p.sub==='repo:aykutturgut19-ux@357939051/scc-development@1461712800:ref:'+taskOidcRef,'subject');deny(p.event_name==='push','event');deny(p.workflow_ref===taskOidcWorkflow,'workflow_ref');deny(p.workflow_sha===workflowRevision,'workflow_sha');deny(p.sha===workflowRevision,'sha');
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
module.exports={scan,discover,claim,finish,digest,git,scheduleDecision,schedulePlan,acceptExistingReview,validateFindingResultScope,finishReviewed,taskReviewScope,taskReviewAudience,verifyTaskReviewIdentity};
