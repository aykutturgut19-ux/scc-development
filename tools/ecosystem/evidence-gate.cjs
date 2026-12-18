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
 const relevant=names.filter(n=>['OmniRoute','FreeLLMAPI','OpenRouter','Groq','Gemini','Cloudflare AI','Agent Router','LiteLLM'].includes(n));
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
  if(/^groq-(dispatch-available-models|null-model-record)$/.test(id)||id==='scoped-budget-calendar-validation'||/^general-offline-legacy-direct-model-path-/.test(id)||/^free-worker-pilot-[a-f0-9]{16}$/.test(id))return 'provider-reconciliation';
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


 // Bind exact historical Actions evidence to the existing manager projection.
 // This is NOT a live key check, quota lease, worker grant or reviewer approval.
const FREE_WORKER_PINS=Object.freeze([{"provider":"oidc","runId":50350725142,"jobId":155326980712,"revision":"1364e575d437e7fdf7aea27104ec6f703c7d0536","workflowBlob":"802328201acdf205bedb629dbf1cd60906632898","job":"task-oidc-review-admission","step":"Admit exact manager request through existing task OIDC verifier","result":"success","runResult":"failure","digest":"2404b471d87288d2d5e50e84450add799e4664df1b38b828627946f9bb91e973"},{"provider":"groq","runId":50351948208,"jobId":155331250053,"revision":"b1e96235268aa1b929b38b58ab8b9d14821b79ab","workflowBlob":"892a6d5d8e1954fc4d8fa118814c6370721f306c","job":"provider-metadata-admission","step":"Verify only existing Gemini and Groq API metadata; no inference","result":"failure","runResult":"failure","digest":"e44ae4720b5e881fd72ddfa05b6cfa658663ff9ac93db49a80e4e642a332895b"},{"provider":"gemini","runId":50352889426,"jobId":155334509319,"revision":"0eda28c1ac561765a24c7e753719642154a5e950","workflowBlob":"83ca6e23b485fa7de5fa759b411349cfd15e2a11","job":"provider-metadata-admission","step":"Verify existing Gemini metadata only without loading Groq credentials","result":"success","runResult":"success","digest":"4bcff168499141dccd297f73aefe16728645892da5cab7e066d750a42e85c8b2"}]);
const FREE_WORKER_LEDGER='59ea2d719e8f184523d2d80923b1b472065b9c3f';
const FREE_WORKER_LEDGER_BLOB='5afd25383ecab645f55339f01a9352fa96e4fb7a';
const FREE_WORKER_TASK='general-offline-legacy-direct-model-path-a64c0c5dd76ac87d';
const FREE_WORKER_WORKFLOW='.github/workflows/issue59-general-offline.yml';
const FREE_WORKER_BRANCH='development/issue59-worker-integration-20261129';
function parseFreeWorkerReceipt(log,kind){
 const deny=ok=>invariant(ok,'FREE_WORKER_RECEIPT_DENIED');
 deny(typeof log==='string'&&Buffer.byteLength(log)<=1048576);
 const lines=log.split(/\r?\n/).map(x=>x.replace(/^\d{4}-\d\d-\d\dT\S+ /,''));
 if(kind==='groq'){
  const hits=lines.map((x,i)=>({x,i})).filter(y=>y.x.trim()==='"contract": "scc_free_worker_credential_metadata_v1",');
  deny(hits.length===1);const i=hits[0].i;deny(i>=2&&lines[i-2].trim()==='{'&&lines[i-1].trim()==='"task": "tool-central-provider-metadata",');
  for(let j=i+1;j<Math.min(lines.length,i+100);j++){if(lines[j].trim()!=='}')continue;try{return JSON.parse(lines.slice(i-2,j+1).join('\n'))}catch{}}
  throw Error('FREE_WORKER_RECEIPT_DENIED');
 }
 const marker=kind==='oidc'?'SCC_MANAGER_OIDC_ADMISSION ':kind==='pilot'?'SCC_FREE_WORKER_PILOT_BOUND ':kind==='reservation'?'SCC_FREE_WORKER_RESERVATION_CONTRACT ':kind==='candidate'?'SCC_ANONYMOUS_GROQ_TASK_CANDIDATE ':kind==='p06'?'SCC_P06_GROQ_PILOT_SCOPE_ACCEPTED ':'SCC_GEMINI_METADATA_ONLY ';
 const hits=lines.filter(x=>x.startsWith(marker+'{'));deny(hits.length===1);return JSON.parse(hits[0].slice(marker.length));
}
function verifyFreeWorkerRecord(pin,record,sourceRoot){
 const c=require('../../roadmap2/general-offline-coordinator/core.cjs');let stage='RUN';const deny=ok=>invariant(ok,pin.provider==='reservation'?'FREE_WORKER_RECORD_'+stage+'_DENIED':'FREE_WORKER_RECORD_DENIED');
 const r=record?.run,jobs=record?.jobs?.jobs;
 deny(r?.id===pin.runId&&r.repository?.full_name==='aykutturgut19-ux/scc-development'&&r.head_repository?.full_name===r.repository.full_name&&r.head_branch===FREE_WORKER_BRANCH&&r.head_sha===pin.revision&&r.path===FREE_WORKER_WORKFLOW&&r.workflow_id===434811228&&r.actor?.id===357939051&&r.event==='push'&&r.run_attempt===1&&r.status==='completed'&&r.conclusion===pin.runResult);
 stage='JOB_LIST';deny(Array.isArray(jobs)&&jobs.length<=100&&jobs.filter(j=>j.id===pin.jobId).length===1);
 const j=jobs.find(j=>j.id===pin.jobId);
 stage='JOB_STEP';deny(j.run_id===pin.runId&&j.name===pin.job&&j.status==='completed'&&j.conclusion===pin.result&&j.steps?.some(x=>x.name===pin.step&&x.status==='completed'&&x.conclusion===pin.result));
 stage='MODEL_SKIP';deny(jobs.filter(x=>x.name==='task-model-review').length===1&&jobs.find(x=>x.name==='task-model-review').conclusion==='skipped');
 stage='SOURCE';deny(c.git(sourceRoot,['rev-parse',pin.revision+':'+FREE_WORKER_WORKFLOW])===pin.workflowBlob);
 const receipt=parseFreeWorkerReceipt(record.log,pin.provider);
 stage='DIGEST';
 const canonicalValue=x=>Array.isArray(x)?x.map(canonicalValue):x&&typeof x==='object'?Object.fromEntries(Object.keys(x).sort().map(k=>[k,canonicalValue(x[k])])):x;
 deny(c.digest(['reservation','candidate','p06'].includes(pin.provider)?canonicalValue(receipt):receipt)===pin.digest);
 return receipt;
}
function bindFreeWorkerPilot({sourceRoot,ledgerRoot,records}){
 const c=require('../../roadmap2/general-offline-coordinator/core.cjs'),deny=ok=>invariant(ok,'FREE_WORKER_PILOT_SCOPE_DENIED');
 const file='tools/scc-worker/dynamic-ledger.json',rev=c.git(ledgerRoot,['rev-parse','HEAD']),blob=c.git(ledgerRoot,['rev-parse',rev+':'+file]),sourceRev=c.git(sourceRoot,['rev-parse','HEAD']);
 deny(rev===FREE_WORKER_LEDGER&&blob===FREE_WORKER_LEDGER_BLOB&&Array.isArray(records)&&records.length===FREE_WORKER_PINS.length);
 const ledger=JSON.parse(c.git(ledgerRoot,['show',rev+':'+file])),manifest=JSON.parse(c.git(sourceRoot,['show',sourceRev+':tools/ecosystem/manifest.json']));
 const request=JSON.parse(c.git(sourceRoot,['show',sourceRev+':roadmap2/general-offline-coordinator/manifest.json'])).managerRequest;
 deny(manifest.tools.length===71&&Object.keys(manifest.lifecycle_policy.selection.groups).length===22&&Object.keys(manifest.lifecycle_policy.profiles).length===11&&request?.taskId===FREE_WORKER_TASK);
 const [oidc,groq,gemini]=FREE_WORKER_PINS.map((pin,i)=>verifyFreeWorkerRecord(pin,records[i],sourceRoot));
 const prior=c.managerReviewScope(ledger,request,rev,FREE_WORKER_PINS[0].revision,String(FREE_WORKER_PINS[0].runId));
 deny(c.digest(prior.scope)===oidc.scopeDigest&&prior.requestDigest===oidc.requestDigest&&oidc.ledgerBlob===blob&&oidc.taskDigest===request.taskDigest&&oidc.independentReviewerApproved===false);
 const g=groq.providers.find(x=>x.provider==='groq');
 deny(g.credentialAuthenticated===true&&g.metadataReads===1&&g.quotaBucket==='groq'&&gemini.credentialAuthenticated===true&&gemini.metadataReads===1&&gemini.groqMetadataReads===0&&gemini.priorGroqRun===FREE_WORKER_PINS[1].runId);
 const base=managerTaskHandoff(manifest,ledger,request.taskId);
 deny(base.disposition==='independent_review_only'&&base.dispatchAllowed===false&&base.modelCalls===0&&base.authorityWrites===0);
 const profile=manifest.lifecycle_policy.profiles['provider-reconciliation'],central=providerHandoff([...profile.required,...profile.optional,'Gemini']);
 deny(central.routes.find(x=>x.name==='Groq')?.quotaBucket==='groq'&&central.routes.find(x=>x.name==='Gemini')?.quotaBucket===null&&central.routes.filter(x=>['OmniRoute','FreeLLMAPI'].includes(x.name)).every(x=>x.mode==='metadata_only'&&x.quotaBucket===null));
 const tool=name=>manifest.tools.find(x=>x.name===name);
 const candidates=base.providerPilot.candidates.map(x=>{
  const receipt=x.name==='Groq'?g:gemini,pin=FREE_WORKER_PINS.find(p=>p.provider===x.name.toLowerCase());
  return {...x,credentialEvidence:'historical_authenticated_metadata',receiptRunId:pin.runId,receiptJobId:pin.jobId,catalogModels:receipt.candidates,quotaBucket:x.name==='Groq'?'groq':null,accountQuotaVerified:false,freeTierBindingVerified:false,privacyVerified:false,taskGrantVerified:false,operational:false};
 });
 const routing=central.routes.filter(x=>['OmniRoute','FreeLLMAPI','Groq','Gemini'].includes(x.name));
 return {...base,contract:'scc_manager_free_worker_pilot_readiness_v1',ledgerRevision:rev,ledgerBlob:blob,taskDigest:request.taskDigest,scopeDigest:oidc.scopeDigest,previousEvidence:{oidcRun:FREE_WORKER_PINS[0].runId,groqRun:FREE_WORKER_PINS[1].runId,geminiRun:FREE_WORKER_PINS[2].runId,oidcFreshGrant:false,credentialRecheck:false},providerPilot:{...base.providerPilot,candidates,centralRoute:{authority:central.authority,ledger:central.ledger,paths:central.paths,routing,directFallbackAllowed:false,additionalQuotaBucketsAllowed:false},routerReadiness:{OmniRoute:{mode:tool('OmniRoute').lifecycle.mode,exactRuntimeVerified:false},FreeLLMAPI:{mode:tool('FreeLLMAPI').lifecycle.mode,historicalIsolatedChecks:5,reportedBy:'user_host_output',liveRuntimeVerified:false}},existingIndependentReviewer:{name:'AI Auditor',approvalRequired:true,approved:false,canCloseTask:false},selectedForExecution:null,nextAction:'existing_task_independent_review_only_then_fresh_scoped_task_quota_privacy_and_owner_authorization'},toolsPreserved:manifest.tools.length,groupsPreserved:22,profilesPreserved:11,independentReviewerApproved:false,providerCalls:0,modelCalls:0,authorityWrites:0,productionWrites:0,dispatchAllowed:false,taskClaimed:false,taskClosed:false};
}

module.exports={validate,summary,plan,load,status,LEGACY,verifyHistoricalReviewRecord,verifyHistoricalReview,providerHandoff,selectCapabilities,taskToolOptions,recoveryDecision,managerTaskHandoff,bindFreeWorkerPilot};

const FREE_WORKER_READINESS_PIN=Object.freeze({"provider":"pilot","runId":50354247160,"jobId":155339257346,"revision":"503ec70893aba2d426c6e3b2108d177a305ab50f","workflowBlob":"b4758a3066a1da7c119a28156f8dc953de87504c","job":"accept-existing-review","step":"Bind the accepted metadata to the existing manager and independent reviewer task","result":"success","runResult":"success","digest":"ea63ba68ded115bcc3dcdd52787051c53467674511d25c2a6aebc2751862aa28"});

const GROQ_P06_PIN=Object.freeze({"provider":"p06","runId":50361531754,"jobId":155364558289,"revision":"8989a27325285ddad764a95ee9bf7c555f682002","workflowBlob":"bcff4e3a7235844373b1df93628429bfa4906c8a","job":"task-oidc-review-admission","step":"Accept scoped patched bridge core quota read and independent review contract offline","result":"success","runResult":"success","digest":"0915b5e9e002516772ac4e9d0045dd4818f17d3c98dc2df5149347904f366f29"});
module.exports.verifyP06Candidate=(record,sourceRoot)=>verifyFreeWorkerRecord(GROQ_P06_PIN,record,sourceRoot);
const GROQ_P05_PIN=Object.freeze({"provider":"candidate","runId":50358589188,"jobId":155354360693,"revision":"f124f3bc50d436fec0fba12582bc9f4ae2681f3e","workflowBlob":"0247fed368bf52288d2ecf2df37b5818649c481b","job":"accept-existing-review","step":"Prepare new held anonymous task through the existing coordinator","result":"success","runResult":"success","digest":"05e1e17fb7a768567ad96411dff9150a8fe5b4264e01d396865638b4557d467f"});
module.exports.verifyP05Candidate=(record,sourceRoot)=>verifyFreeWorkerRecord(GROQ_P05_PIN,record,sourceRoot);
const FREE_WORKER_RESERVATION_PIN=Object.freeze({"provider":"reservation","runId":50355990552,"jobId":155345339471,"revision":"ab7c04f76176d277cf3a2f960c1f7b33f27eb947","workflowBlob":"fa68c2677452b40fea36755a9282aa3f955b4319","job":"accept-existing-review","step":"Bind existing central quota source and separate reviewer public identity","result":"success","runResult":"success","digest":"7fb67acc15235486740c709a4daece9bd9fb56deee61d7bccdc4a1d82e24ecf7"});
if(require.main===module&&process.argv[2]==='--prepare-anonymous-groq-task'){
 (async()=>{
  invariant(process.argv.length===7,'FREE_WORKER_CANDIDATE_ARGUMENTS');
  const fs=require('node:fs'),path=require('node:path'),root=path.resolve(process.argv[6]),sourceRoot=path.resolve(process.argv[3]);
  const read=(name,max)=>{const fd=fs.openSync(path.join(root,name),fs.constants.O_RDONLY|fs.constants.O_NOFOLLOW);try{const st=fs.fstatSync(fd);invariant(st.isFile()&&st.size<=max&&(st.mode&0o077)===0,'FREE_WORKER_PROOF_FILE_DENIED');return fs.readFileSync(fd,'utf8')}finally{fs.closeSync(fd)}};
  const prior=verifyFreeWorkerRecord(FREE_WORKER_RESERVATION_PIN,{run:JSON.parse(read('reservation.run.json',65536)),jobs:JSON.parse(read('reservation.jobs.json',262144)),log:read('reservation.job.log',1048576)},sourceRoot);
  const c=require('../../roadmap2/general-offline-coordinator/core.cjs'),ledgerRoot=path.resolve(process.argv[4]);
  const out=await c.prepareAnonymousGroqTask({ledgerRoot,gatewayRoot:path.resolve(process.argv[5]),prior});
  const ledger=JSON.parse(c.git(ledgerRoot,['show','HEAD:tools/scc-worker/dynamic-ledger.json']));
  const before=c.digest(ledger),projection=structuredClone(ledger);projection.tasks[out.task.id]=out.task;
  const eco=JSON.parse(c.git(sourceRoot,['show','HEAD:tools/ecosystem/manifest.json']));
  invariant(eco.tools.length===71&&Object.keys(eco.lifecycle_policy.selection.groups).length===22&&Object.keys(eco.lifecycle_policy.profiles).length===11,'PILOT_ECOSYSTEM_DRIFT');
  const handoff=managerTaskHandoff(eco,projection,out.task.id);
  invariant(handoff.profile==='provider-reconciliation'&&handoff.taskState==='coverage_blocked'&&handoff.dispatchAllowed===false&&handoff.taskClosed===false&&handoff.authorityWrites===0&&c.digest(ledger)===before,'PILOT_PROJECTION_DENIED');
  console.log('SCC_ANONYMOUS_GROQ_TASK_CANDIDATE '+JSON.stringify({...out,managerHandoff:handoff,toolsPreserved:71,groupsPreserved:22,profilesPreserved:11}));
 })().catch(e=>{console.error('SCC_ANONYMOUS_GROQ_CANDIDATE_HELD '+(/^[A-Z_]+$/.test(e.message)?e.message:'PROOF_DENIED'));process.exitCode=1});
}else if(require.main===module&&process.argv[2]==='--prepare-free-worker-pilot'){
 (async()=>{
  invariant(process.argv.length===7,'FREE_WORKER_PILOT_PREPARE_ARGUMENTS');
  const fs=require('node:fs'),path=require('node:path'),root=path.resolve(process.argv[6]),sourceRoot=path.resolve(process.argv[3]);
  const read=(name,max)=>{const fd=fs.openSync(path.join(root,name),fs.constants.O_RDONLY|fs.constants.O_NOFOLLOW);try{const st=fs.fstatSync(fd);invariant(st.isFile()&&st.size<=max&&(st.mode&0o077)===0,'FREE_WORKER_PROOF_FILE_DENIED');return fs.readFileSync(fd,'utf8')}finally{fs.closeSync(fd)}};
  const prior=verifyFreeWorkerRecord(FREE_WORKER_READINESS_PIN,{run:JSON.parse(read('pilot.run.json',65536)),jobs:JSON.parse(read('pilot.jobs.json',262144)),log:read('pilot.job.log',1048576)},sourceRoot);
  const c=require('../../roadmap2/general-offline-coordinator/core.cjs');
  const out=await c.prepareFreeWorkerPilotContract({ledgerRoot:path.resolve(process.argv[4]),gatewayRoot:path.resolve(process.argv[5]),prior});
  console.log('SCC_FREE_WORKER_RESERVATION_CONTRACT '+JSON.stringify(out));
 })().catch(e=>{console.error('SCC_FREE_WORKER_RESERVATION_HELD '+(/^[A-Z_]+$/.test(e.message)?e.message:'PROOF_DENIED'));process.exitCode=1});
}else if(require.main===module&&process.argv[2]==='--bind-free-worker-pilot'){
 try{
  invariant(process.argv.length===6,'FREE_WORKER_PILOT_ARGUMENTS');
  const fs=require('node:fs'),path=require('node:path'),root=path.resolve(process.argv[5]);
  const read=(name,max)=>{const fd=fs.openSync(path.join(root,name),fs.constants.O_RDONLY|fs.constants.O_NOFOLLOW);try{const st=fs.fstatSync(fd);invariant(st.isFile()&&st.size<=max&&(st.mode&0o077)===0,'FREE_WORKER_PROOF_FILE_DENIED');return fs.readFileSync(fd,'utf8')}finally{fs.closeSync(fd)}};
  const records=FREE_WORKER_PINS.map(p=>({run:JSON.parse(read(p.provider+'.run.json',65536)),jobs:JSON.parse(read(p.provider+'.jobs.json',262144)),log:read(p.provider+'.job.log',1048576)}));
  const out=bindFreeWorkerPilot({sourceRoot:path.resolve(process.argv[3]),ledgerRoot:path.resolve(process.argv[4]),records});
  console.log('SCC_FREE_WORKER_PILOT_BOUND '+JSON.stringify(out));
 }catch(e){console.error('SCC_FREE_WORKER_PILOT_HELD '+(/^[A-Z_]+$/.test(e.message)?e.message:'PROOF_DENIED'));process.exitCode=1}
}else if(require.main===module&&process.argv[2]==='--manager-task'){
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
