'use strict';
// Preserve historical scope. Read-only inventory and task readiness; not an execution grant.
const LEGACY=["Agent Canvas","OpenHands","Paperclip","Symphony","Open SWE","Codex SDK","Codex Remote","Codex App Server","MCP","Agency Agents","Taste Skill","Impeccable","img2threejs","Awesome DESIGN.md","Langfuse","OpenLIT","Playwright","GitHub Actions Runner","GitHub Codespaces","Upstash"];
const STAGES=['installation','adapter','task_receipt','independent_acceptance','cost_privacy','last_success'];
const STATUSES=new Set(['blocked','planned','verified','integrated']);
const PRODUCTS=['shared','cement-sales','chemical-intelligence','academy'];
const invariant=(v,msg)=>{if(!v)throw Error(msg)};
const str=v=>typeof v==='string'&&v.trim().length>0;
function validate(m){
 invariant(m&&Array.isArray(m.tools),'MANIFEST_REQUIRED');
 invariant(m.safety?.production_changes===false&&m.safety?.paid_services_enabled===false,'SAFETY_DENIED');
 invariant(m.tools.length>=20&&LEGACY.every((n,i)=>m.tools[i]?.name===n),'LEGACY_SCOPE_CHANGED');
 const p=m.lifecycle_policy;
 invariant(p?.version===1&&p.legacy_count===20&&p.model_dispatch===false&&p.production===false&&p.paid_services===false,'LIFECYCLE_POLICY_DENIED');
 invariant(m.issue59?.model_dispatch===false&&m.issue59.production===false&&m.issue59.paid_services===false&&m.issue59.pilot?.native_executed===false&&m.issue59.pilot.live_connected===false,'HISTORICAL_AUTHORITY_DENIED');
 const names=new Set(),aliases=new Set();
 for(const [i,t] of m.tools.entries()){
  invariant(str(t.name)&&!names.has(t.name)&&STATUSES.has(t.status)&&str(t.evidence)&&str(t.next_step),'TOOL_RECORD_DENIED');names.add(t.name);
  if(t.status==='integrated')invariant(t.install_evidence&&t.integration_evidence&&t.test_evidence&&t.cost_evidence&&t.privacy_evidence&&t.regression_evidence&&t.source_change,'integrated requires five independent evidence fields');
  if(i<20){const a=t.issue59_audit;invariant(a&&a.level&&a.mode&&a.owner&&a.use&&a.evidence_url&&a.scope&&a.live_connected==='unverified'&&a.real_task_proven==='unverified','HISTORICAL_SNAPSHOT_CHANGED')}
  const l=t.lifecycle;
  invariant(l&&str(l.owner)&&Array.isArray(l.products)&&l.products.length&&l.products.every(x=>PRODUCTS.includes(x))&&['blocked','standby','on-demand','conditional'].includes(l.mode)&&str(l.trigger)&&str(l.source?.reference)&&str(l.target_runtime)&&str(l.blocker)&&str(l.next_action),'LIFECYCLE_FIELDS_DENIED');
  invariant(l.source.revision===null||str(l.source.revision),'SOURCE_REVISION_DENIED');
  invariant(Array.isArray(l.historical_evidence)&&l.historical_evidence.every(e=>str(e.reference)&&str(e.scope)&&str(e.as_of)),'HISTORICAL_EVIDENCE_DENIED');
  invariant(Array.isArray(l.aliases)&&l.aliases.every(str),'ALIAS_DENIED');
  for(const a of l.aliases){invariant(!aliases.has(a),'DUPLICATE_ALIAS');aliases.add(a)}
  // No manifest self-certification. A non-null current receipt requires the existing trusted coordinator verifier.
  invariant(l.current&&Object.keys(l.current).length===STAGES.length&&STAGES.every(k=>Object.hasOwn(l.current,k)&&l.current[k]===null),'CURRENT_RECEIPT_REQUIRES_TRUSTED_AUTHORITY');
  invariant(t.status!=='integrated','INTEGRATED_REQUIRES_CURRENT_AUTHORITY');
 }
 invariant([...aliases].every(a=>!names.has(a)),'ALIAS_COLLISION');
 invariant(Array.isArray(p.excluded)&&p.excluded.includes('Everything Claude Code')&&p.excluded.includes('Ruflo')&&p.excluded.every(x=>!names.has(x)),'EXCLUDED_TOOL_DENIED');
 invariant(p.scope_complete===false,'SCOPE_COMPLETENESS_UNPROVEN');
 invariant(p.profiles&&Object.keys(p.profiles).length>0,'TASK_PROFILES_REQUIRED');
 for(const [k,v] of Object.entries(p.profiles)){
  invariant(/^[a-z][a-z0-9-]{1,60}$/.test(k)&&str(v.owner)&&PRODUCTS.includes(v.product)&&Array.isArray(v.required)&&v.required.length&&Array.isArray(v.optional),'TASK_PROFILE_DENIED');
  const list=[...v.required,...v.optional];
  invariant(new Set(list).size===list.length&&list.every(n=>names.has(n)&&m.tools.find(t=>t.name===n).lifecycle.products.includes(v.product)),'TASK_TOOL_SCOPE_DENIED');
 }
 if(p.selection)validateSelection(m);
 return m;
}
function summary(m){
 validate(m);
 const records=m.tools.map(t=>({name:t.name,status:t.status,installEvidence:t.install_evidence||null,integrationEvidence:t.integration_evidence||null,testEvidence:t.test_evidence||null,costEvidence:t.cost_evidence||null,privacyEvidence:t.privacy_evidence||null,issue59Audit:t.issue59_audit||null,blocker:t.lifecycle.blocker,lifecycle:t.lifecycle,operational:false}));
 const counts=Object.fromEntries([...STATUSES].map(k=>[k,records.filter(r=>r.status===k).length]));
 return {manifestEntries:records.length,legacyEntries:20,counts,scopeComplete:false,operationalAccepted:0,issue59:m.issue59,tools:records};
}

// A plan is a handoff to the existing coordinator, never a grant. Aggregate
// gateways must not create another billable quota bucket for the same upstream.
function providerHandoff(names){
 const relevant=names.filter(n=>['OmniRoute','FreeLLMAPI','OpenRouter','Groq','Cloudflare AI','Agent Router','LiteLLM'].includes(n));
 if(!relevant.length)return null;
 const buckets={OpenRouter:'openrouter/free',Groq:'groq','Cloudflare AI':'cloudflare/ai'};
 return {authority:'existing_scc_cloudflare_gateway',ledger:'single-free-account-pool-v1',contract:'central role-order/triage only; no generic prompt proxy',paths:['/v1/role-order','/v1/triage'],directFallbackAllowed:false,additionalQuotaBucketsAllowed:false,routes:relevant.map(name=>({name,mode:Object.hasOwn(buckets,name)?'central_candidate':'metadata_only',quotaBucket:buckets[name]||null,operational:false})),requires:['task_scoped_grant','current_free_quota_and_privacy','central_atomic_reservation','independent_task_receipt'],dispatchAllowed:false};
}

function plan(m,profile,unavailable=[]){
 validate(m);invariant(typeof profile==='string'&&Object.hasOwn(m.lifecycle_policy.profiles,profile),'UNKNOWN_TASK_PROFILE');
 const v=m.lifecycle_policy.profiles[profile],project=n=>{const t=m.tools.find(x=>x.name===n),l=t.lifecycle;return {name:n,mode:l.mode,owner:l.owner,trigger:l.trigger,blocker:l.blocker,nextAction:l.next_action,operational:false}};
 const handoff=providerHandoff([...v.required,...v.optional]);
 return {profile,owner:v.owner,product:v.product,required:v.required.map(project),optional:v.optional.map(project),...(handoff?{providerHandoff:handoff}:{}),...(m.lifecycle_policy.selection?{capabilityOptions:selectCapabilities(m,profile,unavailable)}:{}),state:'held_pending_current_receipts',dispatchAllowed:false,modelCalls:0,authorityWrites:0};
}

function validateSelection(m){
 const s=m.lifecycle_policy.selection;invariant(s?.version===1&&s.groups&&s.profileGroups,'SELECTION_POLICY_REQUIRED');
 invariant(JSON.stringify(s.requireCurrentEvidence)===JSON.stringify(STAGES),'SELECTION_EVIDENCE_DENIED');
 const seen=new Set(),all=new Set(m.tools.map(t=>t.name));
 for(const [key,g] of Object.entries(s.groups)){
  invariant(/^[a-z][a-z0-9-]+$/.test(key)&&str(g.purpose)&&Array.isArray(g.names)&&g.names.length,'CAPABILITY_GROUP_DENIED');
  for(const n of g.names){invariant(all.has(n)&&!seen.has(n),'CAPABILITY_DUPLICATE_OR_UNKNOWN');seen.add(n)}
 }
 invariant(seen.size===all.size,'CAPABILITY_COVERAGE_DENIED');
 const profiles=m.lifecycle_policy.profiles;
 invariant(Object.keys(s.profileGroups).length===Object.keys(profiles).length,'PROFILE_COVERAGE_DENIED');
 const used=new Set();
 for(const [k,groups] of Object.entries(s.profileGroups)){
  invariant(Object.hasOwn(profiles,k)&&Array.isArray(groups)&&groups.length&&new Set(groups).size===groups.length&&groups.every(g=>Object.hasOwn(s.groups,g)),'PROFILE_CAPABILITY_DENIED');
  for(const g of groups)used.add(g);
  const allowed=new Set(groups.flatMap(g=>s.groups[g].names));
  invariant([...profiles[k].required,...profiles[k].optional].every(n=>allowed.has(n)),'PROFILE_REQUIRED_CAPABILITY_DENIED');
 }
 invariant(used.size===Object.keys(s.groups).length,'UNROUTED_CAPABILITY_DENIED');
 return s;
}
// Selection is a capability-aware recommendation, never an execution authorization.
// Current acceptance still requires the existing trusted coordinator verifier.
function selectCapabilities(m,profile,unavailable=[]){
 invariant(Array.isArray(unavailable)&&unavailable.every(n=>m.tools.some(t=>t.name===n)),'UNKNOWN_UNAVAILABLE_TOOL');
 const s=validateSelection(m),v=m.lifecycle_policy.profiles[profile],byName=new Map(m.tools.map(t=>[t.name,t]));
 return s.profileGroups[profile].map(key=>{
  const g=s.groups[key],eligible=g.names.filter(n=>byName.get(n).lifecycle.products.includes(v.product));
  const candidates=eligible.map(name=>{const t=byName.get(name),l=t.lifecycle;
   const requested=v.required.includes(name)?'required':v.optional.includes(name)?'optional':'discovered_option';
   const historical=l.historical_evidence.length>0;
   const rank=l.mode==='blocked'?4:l.mode==='standby'?3:l.mode==='conditional'?2:1;
   return {name,requested,mode:l.mode,rank,historicalEvidence:historical,sourceRevision:l.source.revision,
    state:l.mode==='blocked'?'blocked':l.mode==='standby'?'standby_review':l.mode==='conditional'?'conditional_review':'current_evidence_required',
    missingCurrent:STAGES.filter(k=>l.current[k]===null),blocker:l.blocker,nextAction:l.next_action,dispatchAllowed:false};
  }).sort((a,b)=>a.rank-b.rank||Number(b.historicalEvidence)-Number(a.historicalEvidence)||eligible.indexOf(a.name)-eligible.indexOf(b.name));
  const usable=candidates.filter(t=>t.rank===1&&!unavailable.includes(t.name));
  const missingRequired=candidates.filter(t=>t.requested==='required'&&!usable.includes(t)).map(t=>t.name);
  return {nextEvidenceProbe:(usable.find(t=>t.requested==='required')||usable[0])?.name??null,missingRequired,capability:key,purpose:g.purpose,candidates,selectedForExecution:null,requiresCurrentAuthority:true,
   alternativePolicy:'compare appropriate candidates, never substitute mandatory scientific evidence or independent review; no blind retry'};
 });
}

/* Recovery on existing task identity only. A capability group is not permission
 * to substitute one operation for another. Never turn a review into a repair.
 * No authority is obtained from manifest flags or caller-reported success. */
const RECOVERY_ROUTES=Object.freeze({
 'wide-browser-guard':{operation:'browser_security_review',tools:['Playwright','AI Auditor','Superpowers']},
 'wide-impeccable-browser':{operation:'design_engine_browser_acceptance',tools:['Impeccable','Playwright','UI/UX Pro Max']},
 'wide-taste-full':{operation:'taste_design_review',tools:['Taste Skill','Playwright','Hallmark']},
 'wide-taste-layout':{operation:'taste_layout_review',tools:['Taste Skill','Playwright','Hallmark']},
 'wide-three-animation':{operation:'3d_render_acceptance',tools:['img2threejs','Playwright']},
 'wide-visual-layout':{operation:'visual_layout_acceptance',tools:['Playwright','UI/UX Pro Max','Impeccable','Taste Skill','Hallmark']},
 'wide-synthetic-dashboard-browser':{operation:'browser_fixture_acceptance',tools:['Playwright']},
 'wide-legacy-phase4-browser':{operation:'legacy_browser_acceptance',tools:['Playwright']},
 'wide-current-dashboard-browser':{operation:'current_product_browser_acceptance',tools:['Playwright','AI Auditor']},
 'wide-coordinator-isolation':{operation:'isolation_evidence',tools:['GitHub','GitHub Actions Runner','GitHub Codespaces','AI Auditor']},
 'wide-offline-restore':{operation:'existing_source_restore',tools:['GitHub','GitHub Codespaces','GitHub Actions Runner','Codebase Memory MCP']},
 'wide-workflow-gates':{operation:'workflow_gate_evidence',tools:['GitHub','GitHub Actions Runner','Superpowers','AI Auditor']},
 'wide-coordinator-pr52-integration':{operation:'existing_integration_evidence',tools:['GitHub','MCP','Superpowers','AI Auditor']},
});
function recoveryDecision(m,task,profile,failure='not_admitted',failedTool=null){
 const valid=['not_admitted','source_unavailable','runtime_unavailable','quota_unverified','privacy_denied','authorization_denied','execution_uncertain','result_invalid','independent_review_missing'];
 invariant(valid.includes(failure),'RECOVERY_FAILURE_DENIED');
 invariant(task&&str(task.id)&&str(task.state)&&Number.isSafeInteger(task.attempts)&&task.attempts>=0,'RECOVERY_TASK_DENIED');
 const available=new Map(selectCapabilities(m,profile).flatMap(g=>g.candidates.map(t=>[t.name,t])));
 const denied=['quota_unverified','privacy_denied','authorization_denied','execution_uncertain','result_invalid','independent_review_missing'];
 const stop=denied.includes(failure);
 const review=task.state==='review_pending';
 const exhausted=task.attempts>=2;
 const inactive=task.state==='resolved_observation'||task.state==='closed';
 const route=Object.hasOwn(RECOVERY_ROUTES,task.id)?RECOVERY_ROUTES[task.id]:null;
 const tools=review?['AI Auditor','GitHub','Superpowers']:route?.tools||[];
 // Review cannot use a writer as independent reviewer. GitHub and Superpowers
 // supply evidence only. Neither a historical pass nor a new option is a grant.
 const candidates=tools.filter(n=>available.has(n)).map(n=>{
  const t=available.get(n);
  const role=review?(n==='AI Auditor'?'independent_reviewer_candidate':'evidence_only'):'operation_evidence_candidate';
  return {name:n,role,mode:t.mode,state:t.state,missingCurrent:t.missingCurrent,blocker:t.blocker,dispatchAllowed:false};
 });
 const disposition=inactive?'preserve_no_replay':stop?'hold_no_fallback':review?'independent_review_only':exhausted?'attempt_limit_review':task.state==='claimed'?'active_claim_no_duplicate':!route?'explicit_operation_required':task.state==='coverage_blocked'?'recover_evidence_without_claim':'current_authority_required';
 const alternate=['source_unavailable','runtime_unavailable'].includes(failure);
 const canProbe=!stop&&!inactive&&!exhausted&&['coverage_blocked','review_pending'].includes(task.state)
   &&(alternate?tools.includes(failedTool)&&available.has(failedTool):failedTool===null);
 const next=canProbe?candidates.find(t=>t.name!==failedTool&&available.get(t.name).rank===1
    &&(!review||t.role==='independent_reviewer_candidate')):null;
 return {nextEvidenceProbe:next?.name??null,operation:review?'existing_result_independent_review':route?.operation||null,failure,disposition,candidates:inactive?[]:candidates,
  retryAllowed:false,selectedForExecution:null,requiresFreshAuthority:true,modelCalls:0,authorityWrites:0,dispatchAllowed:false};
}

// ChatGPT Free/Plus is an untrusted manager, not an execution principal.
// A manager selects a canonical existing task; no prompt, provider key, quota
// override, model request, claim, ledger write, or reviewer impersonation is accepted.
function managerTaskProjection(m,t,profile){
 const state=t.state, active=state==='claimed', closed=['resolved_observation','closed'].includes(state);
 const review=state==='review_pending', exhausted=!Number.isSafeInteger(t.attempts)||t.attempts>=2;
 const providerProfile=profile==='provider-reconciliation';
 const disposition=closed?'preserve_no_replay':active?'active_claim_no_duplicate':review?'independent_review_only':exhausted?'attempt_limit_review':profile&&['ready','coverage_blocked'].includes(state)?'coordinator_evidence_only':'hold_unknown_or_unmapped_task';
 const candidates=providerProfile?['Groq','Gemini'].map(name=>{
  const tool=m.tools.find(x=>x.name===name);invariant(tool,'PILOT_PROVIDER_NOT_IN_MANIFEST');
  return {name,mode:tool.lifecycle.mode,route:name==='Groq'?'existing_central_candidate':'existing_manifest_standby_gateway_binding_missing',
   quotaBucket:name==='Groq'?'groq':null,accountQuotaVerified:false,privacyVerified:false,taskGrantVerified:false,operational:false};
 }):[];
 return {contract:'scc_manager_existing_task_v1',taskId:t.id,profile:profile||null,taskState:state,disposition,
  ingress:'authenticated_existing_coordinator_only',chatSubscriptionRequired:false,managerCredentialIsGrant:false,
  providerPilot:{candidates,authority:'existing_scc_cloudflare_gateway',ledger:'single-free-account-pool-v1',
   routing:['OmniRoute','FreeLLMAPI'],directFallbackAllowed:false,additionalQuotaBucketsAllowed:false,
   required:['exact_existing_provider_binding','current_account_free_tier_no_payment','positive_account_model_quota','public_or_synthetic_data_only','task_scoped_oidc_grant','central_atomic_reservation','explicit_model_call_authorization','independent_task_receipt'],
   nextAction:review?'preserve_existing_result_and_obtain_independent_review':active||closed||exhausted?'do_not_replay':'obtain_current_evidence_without_dispatch'},
  dispatchAllowed:false,modelCalls:0,authorityWrites:0,taskClosed:false};
}
function managerTaskHandoff(m,ledger,taskId){
 invariant(typeof taskId==='string'&&/^[a-z0-9][a-z0-9-]{0,127}$/.test(taskId),'MANAGER_TASK_ID_DENIED');
 const all=taskToolOptions(m,ledger),entry=all.tasks.find(x=>x.id===taskId);
 invariant(entry,'MANAGER_TASK_UNKNOWN');
 return entry.managerHandoff;
}

function taskToolOptions(m,ledger){
 validate(m);invariant(ledger?.version===1&&ledger.policy?.production===false&&ledger.policy?.paidFallback===false&&ledger.policy?.maxTasksPerRun===1&&ledger.policy?.maxAttempts===2&&ledger.tasks&&typeof ledger.tasks==='object','TASK_LEDGER_POLICY_DENIED');
 const ids=Object.keys(ledger.tasks);invariant(ids.length<=1000,'TASK_LEDGER_LIMIT');
 const match=id=>{
  if(/^wide-(browser-guard|impeccable-browser|taste-full|taste-layout|three-animation|visual-layout|synthetic-dashboard-browser|legacy-phase4-browser|current-dashboard-browser)$/.test(id))return 'ui-acceptance';
  if(/^wide-(coordinator-isolation|offline-restore)$/.test(id))return 'host-recovery';
  if(/^wide-(workflow-gates|coordinator-pr52-integration)$/.test(id))return 'coordination-review';
  if(/^groq-(dispatch-available-models|null-model-record)$/.test(id)||id==='scoped-budget-calendar-validation'||/^general-offline-legacy-direct-model-path-/.test(id))return 'provider-reconciliation';
  if(id==='scoped-ledger-resolution-evidence')return 'coordination-review';
  return null;
 };
 return {contract:'scc_existing_task_tool_options_v1',state:'recommendation_only',tasks:ids.map(id=>{
  const t=ledger.tasks[id];invariant(t.id===id&&str(t.state),'TASK_IDENTITY_DENIED');
  if(t.state==='resolved_observation'||t.state==='closed')return {id,state:t.state,profile:null,disposition:'preserve_existing_observation_no_replay',managerHandoff:managerTaskProjection(m,t,null)};
  const profile=match(id);
  return {id,state:t.state,profile,disposition:profile?'consider_capability_options_without_claim':'explicit_task_profile_required',options:profile?selectCapabilities(m,profile):[],recovery:profile?recoveryDecision(m,t,profile):null,managerHandoff:managerTaskProjection(m,t,profile),dispatchAllowed:false};
 }),dispatchAllowed:false,modelCalls:0,authorityWrites:0,taskClosed:false};
}

function load(file){return JSON.parse(require('node:fs').readFileSync(file,'utf8'))}
function status(m){const s=summary(m);return {total:s.manifestEntries,legacyTotal:s.legacyEntries,scopeComplete:s.scopeComplete,operationalAccepted:s.operationalAccepted,tools:s.tools.map(t=>({name:t.name,status:t.status,auditLevel:t.issue59Audit?.level||'scope-recorded',mode:t.lifecycle.mode,owner:t.lifecycle.owner,products:t.lifecycle.products,blocker:t.blocker,operational:t.operational})),codeMemoryPilot:{mode:m.issue59.pilot.mode,nativeExecuted:false,liveConnected:false,modelDispatch:false}}}

// Exact historical admission from the existing coordinator. Never an operational
// receipt or a general trust root: untrusted caller files cannot authorize execution.
const REVIEW_PIN={"repository":"aykutturgut19-ux/scc-development","branch":"development/issue59-worker-integration-20261129","workflowPath":".github/workflows/issue59-general-offline.yml","workflowId":434811228,"runId":49167724409,"jobId":151251049401,"jobName":"task-oidc-review-admission","step":"Verify GitHub workload identity scoped to existing pending task","workflowBlob":"ba5f7fe11c50dd947d14a41598260f687a1bc967","ledgerBlob":"34ad753580b4edc9047ce0e2ec0cd4ea4d3eb394","marker":{"scope":{"version":1,"action":"review_evidence_only","taskId":"general-offline-legacy-direct-model-path-a64c0c5dd76ac87d","fingerprint":"a64c0c5dd76ac87d1adeb944a2373762ddc463ad945c6197def62dc5947a91ce","sourceRevision":"00d65457dec15e9e81e8847083a2b0a0fcedd49e","taskRun":"1795972729360","taskDigest":"6bb8e2356e696aa7d09d7273e84f143a8b725f4172ed6ad9c2428e5c8f701d39","ledgerRevision":"41eba61902cf0824197499561e369d9f0fb14a25","workflowRevision":"7960d05c89b6b6df797d03481e443fa7a545b696","runId":"49167724409","modelDispatch":false,"authorityWrites":false},"principal":{"kind":"github_actions_workload","workflow":"aykutturgut19-ux/scc-development/.github/workflows/issue59-general-offline.yml@refs/heads/development/issue59-worker-integration-20261129","runId":"49167724409","expiresAt":1797198451000},"scopeDigest":"05c545edea01e72329fde33c77617f34d77061b73fec2b56706f5e0cbb40846a","nativePrincipalAccepted":false,"taskClaimed":false,"taskClosed":false,"modelCalls":0,"authorityWrites":0,"negativeCases":5,"ledgerUnchanged":true,"taskState":"review_pending","independentReviewerApproved":false}};
function verifyHistoricalReviewRecord(run,jobs,log){
 const p=REVIEW_PIN, s=p.marker.scope, deny=ok=>invariant(ok,'HISTORICAL_REVIEW_DENIED');
 deny(run?.id===p.runId&&run.repository?.full_name===p.repository&&run.head_repository?.full_name===p.repository&&run.head_branch===p.branch&&run.head_sha===s.workflowRevision&&run.path===p.workflowPath&&run.workflow_id===p.workflowId&&run.event==='push'&&run.run_attempt===1&&run.status==='completed'&&run.conclusion==='success');
 deny(Array.isArray(jobs)&&jobs.filter(j=>j.id===p.jobId).length===1);
 const j=jobs.find(j=>j.id===p.jobId);
 deny(j.run_id===p.runId&&j.name===p.jobName&&j.status==='completed'&&j.conclusion==='success'&&j.steps?.some(x=>x.name===p.step&&x.status==='completed'&&x.conclusion==='success'));
 deny(typeof log==='string'&&log.length<=524288);
 const lines=log.split(/\r?\n/).filter(x=>/^\d{4}-\d\d-\d\dT\S+ SCC_TASK_OIDC_REVIEW_ADMISSION \{/.test(x));
 deny(lines.length===1);
 const a=JSON.parse(lines[0].slice(lines[0].indexOf('SCC_TASK_OIDC_REVIEW_ADMISSION ')+'SCC_TASK_OIDC_REVIEW_ADMISSION '.length));
 deny(JSON.stringify(a)===JSON.stringify(p.marker));
 return {kind:'historical_review_evidence_only',runId:p.runId,jobId:p.jobId,taskId:s.taskId,scopeDigest:a.scopeDigest,taskDigest:s.taskDigest,taskState:a.taskState,independentReviewerApproved:false,operational:false,dispatchAllowed:false,taskClosed:false,authorityWrites:0,modelCalls:0};
}
function verifyHistoricalReview({ledgerRoot,sourceRoot,runRecord,jobsRecord,log}){
 const out=verifyHistoricalReviewRecord(runRecord,jobsRecord?.jobs,log),p=REVIEW_PIN,s=p.marker.scope;
 const c=require('../../roadmap2/general-offline-coordinator/core.cjs'),file='tools/scc-worker/dynamic-ledger.json';
 const deny=ok=>invariant(ok,'HISTORICAL_REVIEW_SOURCE_DENIED');
 // Read historical Git objects, not working-tree content or an untrusted manifest.
 deny(c.git(ledgerRoot,['rev-parse',s.ledgerRevision+':'+file])===p.ledgerBlob);
 deny(c.git(sourceRoot,['rev-parse',s.workflowRevision+':'+p.workflowPath])===p.workflowBlob);
 const l=JSON.parse(c.git(ledgerRoot,['show',s.ledgerRevision+':'+file]));
 const scope=c.taskReviewScope(l,s.taskId,s.ledgerRevision,s.workflowRevision,s.runId);
 deny(JSON.stringify(scope)===JSON.stringify(s)&&c.digest(scope)===p.marker.scopeDigest);
 return {...out,ledgerBlob:p.ledgerBlob,workflowBlob:p.workflowBlob,sourcePinsVerified:true,verificationScope:'historical record and exact source; not current identity or independent approval'};
}

module.exports={validate,summary,plan,load,status,LEGACY,verifyHistoricalReviewRecord,verifyHistoricalReview,providerHandoff,selectCapabilities,taskToolOptions,recoveryDecision,managerTaskHandoff};
if(require.main===module&&process.argv[2]==='--manager-task'){
 try{
  invariant(process.argv.length===5,'MANAGER_TASK_ARGUMENTS');
  const path=require('node:path'),c=require('../../roadmap2/general-offline-coordinator/core.cjs');
  const root=path.resolve(process.argv[3]),revision=c.git(root,['rev-parse','HEAD']);
  invariant(/^[a-f0-9]{40}$/.test(revision),'MANAGER_LEDGER_REVISION_DENIED');
  const file='tools/scc-worker/dynamic-ledger.json',blob=c.git(root,['rev-parse',revision+':'+file]);
  const ledger=JSON.parse(c.git(root,['show',revision+':'+file]));
  const m=load(path.resolve(__dirname,'manifest.json'));
  const out=managerTaskHandoff(m,ledger,process.argv[4]);
  console.log('SCC_MANAGER_TASK_HANDOFF '+JSON.stringify({ledgerRevision:revision,ledgerBlob:blob,taskDigest:c.digest(ledger.tasks[out.taskId]),...out}));
 }catch(e){console.error('SCC_MANAGER_TASK_HELD '+(/^[A-Z_]+$/.test(e.message)?e.message:'INPUT_DENIED'));process.exitCode=1}
}else if(require.main===module){const fs=require('node:fs');const m=load('tools/ecosystem/manifest.json');const s=summary(m);const file=process.env.SCC_ECOSYSTEM_REPORT||'/tmp/scc-ecosystem-evidence.json';fs.writeFileSync(file,JSON.stringify({...s,generatedAt:new Date().toISOString()},null,2)+'\n');console.log(JSON.stringify({manifestEntries:s.manifestEntries,legacyEntries:20,counts:s.counts,operationalAccepted:0,scopeComplete:false,report:file}))}
