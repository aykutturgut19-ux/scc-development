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
 return m;
}
function summary(m){
 validate(m);
 const records=m.tools.map(t=>({name:t.name,status:t.status,installEvidence:t.install_evidence||null,integrationEvidence:t.integration_evidence||null,testEvidence:t.test_evidence||null,costEvidence:t.cost_evidence||null,privacyEvidence:t.privacy_evidence||null,issue59Audit:t.issue59_audit||null,blocker:t.lifecycle.blocker,lifecycle:t.lifecycle,operational:false}));
 const counts=Object.fromEntries([...STATUSES].map(k=>[k,records.filter(r=>r.status===k).length]));
 return {manifestEntries:records.length,legacyEntries:20,counts,scopeComplete:false,operationalAccepted:0,issue59:m.issue59,tools:records};
}
function plan(m,profile){
 validate(m);invariant(typeof profile==='string'&&Object.hasOwn(m.lifecycle_policy.profiles,profile),'UNKNOWN_TASK_PROFILE');
 const v=m.lifecycle_policy.profiles[profile],project=n=>{const t=m.tools.find(x=>x.name===n),l=t.lifecycle;return {name:n,mode:l.mode,owner:l.owner,trigger:l.trigger,blocker:l.blocker,nextAction:l.next_action,operational:false}};
 return {profile,owner:v.owner,product:v.product,required:v.required.map(project),optional:v.optional.map(project),state:'held_pending_current_receipts',dispatchAllowed:false,modelCalls:0,authorityWrites:0};
}
function load(file){return JSON.parse(require('node:fs').readFileSync(file,'utf8'))}
function status(m){const s=summary(m);return {total:s.manifestEntries,legacyTotal:s.legacyEntries,scopeComplete:s.scopeComplete,operationalAccepted:s.operationalAccepted,tools:s.tools.map(t=>({name:t.name,status:t.status,auditLevel:t.issue59Audit?.level||'scope-recorded',mode:t.lifecycle.mode,owner:t.lifecycle.owner,products:t.lifecycle.products,blocker:t.blocker,operational:t.operational})),codeMemoryPilot:{mode:m.issue59.pilot.mode,nativeExecuted:false,liveConnected:false,modelDispatch:false}}}
module.exports={validate,summary,plan,load,status,LEGACY};
if(require.main===module){const fs=require('node:fs');const m=load('tools/ecosystem/manifest.json');const s=summary(m);const file=process.env.SCC_ECOSYSTEM_REPORT||'/tmp/scc-ecosystem-evidence.json';fs.writeFileSync(file,JSON.stringify({...s,generatedAt:new Date().toISOString()},null,2)+'\n');console.log(JSON.stringify({manifestEntries:s.manifestEntries,legacyEntries:20,counts:s.counts,operationalAccepted:0,scopeComplete:false,report:file}))}
