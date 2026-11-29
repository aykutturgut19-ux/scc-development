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
function finish(l,lease,result,now){policy(l);const t=engine.assertOfflineLease(l,lease,now);if(result?.id!==t.id||result.fingerprint!==t.fingerprint||result.run!==t.run||result.sourceRevision!==t.sourceRevision||result.modelCalls!==0||result.productionWrites!==0||result.approved!==false||result.status!=='finding_confirmed'||result.detailDigest!==digest(t.detail))throw Error('RESULT_DENIED');const n=structuredClone(l),x=n.tasks[t.id];x.state='review_pending';delete x.offlineLease;x.offlineReceipt={...result,digest:digest(result)};n.history.push({id:t.id,event:'review_pending',run:t.run,modelCalls:0});return n}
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
module.exports={scan,discover,claim,finish,digest,git,scheduleDecision,schedulePlan};
