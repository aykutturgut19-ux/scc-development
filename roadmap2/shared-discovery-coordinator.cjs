'use strict';
// Existing PR #52 registry imported without its direct-provider adapter; prior tests are not rerun.
// Evidence: {"sourceRevision":"b15da2e4d2bfd63bd4e0ce2013db55dffcf9e343","registryBlob":"6e70963851233cf89e86c18d5f4ab1913012a795","ledgerBlob":"b56d020ac0d466f8e69e768ad630a7d028863c3b","scope":"actual pinned GitHub paths plus existing ledger; V8 executed same buildPlan function; no hosted CI, SQL or protocol execution","observations":[{"id":"worker-groq","path":"tools/scc-gateway/groq-worker-policy.test.cjs","presence":"missing"},{"id":"worker-router","path":"tools/scc-gateway/router/test.cjs","presence":"missing"},{"id":"mcp-policy","path":"tools/scc-gateway/test-mcp-policy.cjs","presence":"missing"},{"id":"refresh","path":"tools/scc-gateway/test-refresh-coordinator.cjs","presence":"missing"},{"id":"dashboard-auth","path":"tools/scc-gateway/test-dashboard-auth.cjs","presence":"missing"},{"id":"capacity-255","path":"tools/tests/phase4-capacity-255-regression.cjs","presence":"missing"},{"id":"factory-map","path":"tools/tests/scc-85-plant-dashboard.test.cjs","presence":"missing"},{"id":"domain-reconciliation","path":"tools/examples/agency-agents/scc-master-dashboard-integration/domain.test.mjs","presence":"present","blob":"53e408d17dee47ff6d52c2c7a8b822c761148473"}],"report":{"revision":"b15da2e4d2bfd63bd4e0ce2013db55dffcf9e343","scope":"tracked_test_presence_only","registryCount":32,"checked":8,"missing":[{"id":"wide-dashboard-auth","path":"tools/scc-gateway/test-dashboard-auth.cjs","area":"security","priority":100,"priorState":null,"presence":"missing"},{"id":"wide-mcp-policy","path":"tools/scc-gateway/test-mcp-policy.cjs","area":"security","priority":100,"priorState":null,"presence":"missing"},{"id":"wide-refresh","path":"tools/scc-gateway/test-refresh-coordinator.cjs","area":"security","priority":95,"priorState":null,"presence":"missing"},{"id":"wide-capacity-255","path":"tools/tests/phase4-capacity-255-regression.cjs","area":"crm","priority":90,"priorState":"resolved_observation","presence":"missing"},{"id":"wide-factory-map","path":"tools/tests/scc-85-plant-dashboard.test.cjs","area":"dashboard","priority":90,"priorState":"resolved_observation","presence":"missing"},{"id":"wide-worker-groq","path":"tools/scc-gateway/groq-worker-policy.test.cjs","area":"workers","priority":90,"priorState":null,"presence":"missing"},{"id":"wide-worker-router","path":"tools/scc-gateway/router/test.cjs","area":"workers","priority":90,"priorState":null,"presence":"missing"}],"present":[{"id":"wide-domain-reconciliation","path":"tools/examples/agency-agents/scc-master-dashboard-integration/domain.test.mjs","area":"crm","priority":90,"priorState":null,"presence":"present"}],"unknown":[{"id":"wide-coordinator-isolation","path":"tools/test_coordination.py","area":"security","priority":100,"presence":"unknown"},{"id":"wide-credential-scanner","path":"tools/test_precommit_audit.py","area":"security","priority":100,"presence":"unknown"},{"id":"wide-oauth-pkce","path":"tools/scc-gateway/test-oauth-pkce.cjs","area":"security","priority":100,"presence":"unknown"},{"id":"wide-oauth-vault","path":"tools/scc-gateway/test-oauth-vault.cjs","area":"security","priority":100,"presence":"unknown"},{"id":"wide-safety-gates","path":"tools/test_safety_gates.py","area":"security","priority":100,"presence":"unknown"},{"id":"wide-browser-guard","path":"tools/browser/test-guard.py","area":"security","priority":95,"presence":"unknown"},{"id":"wide-crm-api","path":"tools/examples/agency-agents/scc-master-dashboard-integration/phase4/api.test.cjs","area":"crm","priority":95,"presence":"unknown"},{"id":"wide-current-dashboard-browser","path":"tools/scc-gateway/test-dashboard-browser.mjs","area":"dashboard","priority":95,"presence":"unknown"},{"id":"wide-dynamic-engine","path":"tools/scc-worker/dynamic-engine.test.cjs","area":"workers","priority":95,"presence":"unknown"},{"id":"wide-notion-role","path":"tools/scc-gateway/test-notion-role-runtime.cjs","area":"crm","priority":95,"presence":"unknown"},{"id":"wide-supabase-refresh","path":"tools/scc-gateway/test-supabase-refresh-adapter.cjs","area":"crm","priority":95,"presence":"unknown"},{"id":"wide-dashboard-ai-role","path":"tools/scc-gateway/test-ai-api-role.cjs","area":"dashboard","priority":90,"presence":"unknown"},{"id":"wide-workflow-gates","path":"tools/test_workflow_gates.py","area":"workers","priority":90,"presence":"unknown"},{"id":"wide-dashboard-panel","path":"tools/scc-gateway/test-ai-panel.cjs","area":"dashboard","priority":85,"presence":"unknown"},{"id":"wide-legacy-phase4-browser","path":"tools/examples/agency-agents/scc-master-dashboard-integration/phase4/browser.test.mjs","area":"dashboard","priority":85,"presence":"unknown"},{"id":"wide-map-pins","path":"tools/tests/scc-map-safe-11-pins.test.cjs","area":"dashboard","priority":85,"presence":"unknown"},{"id":"wide-offline-restore","path":"tools/test_restore.py","area":"workers","priority":85,"presence":"unknown"},{"id":"wide-worker-gateway","path":"tools/scc-gateway/test-worker-gateway.cjs","area":"workers","priority":85,"presence":"unknown"},{"id":"wide-synthetic-dashboard-browser","path":"tools/examples/agency-agents/scc-master-dashboard-integration/browser.test.mjs","area":"dashboard","priority":80,"presence":"unknown"},{"id":"wide-three-animation","path":"tools/browser/test-three.mjs","area":"dashboard","priority":80,"presence":"unknown"},{"id":"wide-visual-layout","path":"tools/browser/test-visual.mjs","area":"dashboard","priority":80,"presence":"unknown"},{"id":"wide-impeccable-browser","path":"tools/browser/test-impeccable.py","area":"dashboard","priority":75,"presence":"unknown"},{"id":"wide-taste-full","path":"tools/browser/test-taste-full.py","area":"dashboard","priority":75,"presence":"unknown"},{"id":"wide-taste-layout","path":"tools/browser/test-taste.py","area":"dashboard","priority":75,"presence":"unknown"}],"created":1,"next":{"taskId":"wide-coordinator-pr52-integration","relatedPR":52,"relatedIssue":1,"owner":"AI Auditor","mode":"offline_reconciliation_only","highestPriority":100,"firstGap":"wide-dashboard-auth"},"activeClaim":false,"modelCalls":0,"dispatchAllowed":false,"productionWrites":0,"approved":false,"testsRerun":0},"assertionsPassed":12,"assertionsFailed":0,"existingTasks":19,"productionChanged":false,"archiveKeyChanged":false,"modelCalls":0}
const registry=Object.freeze([
  {
    "id": "worker-groq",
    "area": "workers",
    "priority": 90,
    "path": "tools/scc-gateway/groq-worker-policy.test.cjs",
    "profile": null
  },
  {
    "id": "worker-router",
    "area": "workers",
    "priority": 90,
    "path": "tools/scc-gateway/router/test.cjs",
    "profile": null
  },
  {
    "id": "worker-gateway",
    "area": "workers",
    "priority": 85,
    "path": "tools/scc-gateway/test-worker-gateway.cjs",
    "profile": null
  },
  {
    "id": "mcp-policy",
    "area": "security",
    "priority": 100,
    "path": "tools/scc-gateway/test-mcp-policy.cjs",
    "profile": null
  },
  {
    "id": "oauth-vault",
    "area": "security",
    "priority": 100,
    "path": "tools/scc-gateway/test-oauth-vault.cjs",
    "profile": null
  },
  {
    "id": "oauth-pkce",
    "area": "security",
    "priority": 100,
    "path": "tools/scc-gateway/test-oauth-pkce.cjs",
    "profile": null
  },
  {
    "id": "refresh",
    "area": "security",
    "priority": 95,
    "path": "tools/scc-gateway/test-refresh-coordinator.cjs",
    "profile": null
  },
  {
    "id": "supabase-refresh",
    "area": "crm",
    "priority": 95,
    "path": "tools/scc-gateway/test-supabase-refresh-adapter.cjs",
    "profile": null
  },
  {
    "id": "notion-role",
    "area": "crm",
    "priority": 95,
    "path": "tools/scc-gateway/test-notion-role-runtime.cjs",
    "profile": null
  },
  {
    "id": "dashboard-auth",
    "area": "security",
    "priority": 100,
    "path": "tools/scc-gateway/test-dashboard-auth.cjs",
    "profile": null
  },
  {
    "id": "dashboard-ai-role",
    "area": "dashboard",
    "priority": 90,
    "path": "tools/scc-gateway/test-ai-api-role.cjs",
    "profile": null
  },
  {
    "id": "dashboard-panel",
    "area": "dashboard",
    "priority": 85,
    "path": "tools/scc-gateway/test-ai-panel.cjs",
    "profile": null
  },
  {
    "id": "crm-api",
    "area": "crm",
    "priority": 95,
    "path": "tools/examples/agency-agents/scc-master-dashboard-integration/phase4/api.test.cjs",
    "profile": null
  },
  {
    "id": "capacity-255",
    "area": "crm",
    "priority": 90,
    "path": "tools/tests/phase4-capacity-255-regression.cjs",
    "profile": null
  },
  {
    "id": "factory-map",
    "area": "dashboard",
    "priority": 90,
    "path": "tools/tests/scc-85-plant-dashboard.test.cjs",
    "profile": null
  },
  {
    "id": "map-pins",
    "area": "dashboard",
    "priority": 85,
    "path": "tools/tests/scc-map-safe-11-pins.test.cjs",
    "profile": null
  },
  {
    "id": "browser-guard",
    "area": "security",
    "priority": 95,
    "path": "tools/browser/test-guard.py",
    "profile": "browser-cache"
  },
  {
    "id": "impeccable-browser",
    "area": "dashboard",
    "priority": 75,
    "path": "tools/browser/test-impeccable.py",
    "profile": "design-cache"
  },
  {
    "id": "taste-full",
    "area": "dashboard",
    "priority": 75,
    "path": "tools/browser/test-taste-full.py",
    "profile": "design-cache"
  },
  {
    "id": "taste-layout",
    "area": "dashboard",
    "priority": 75,
    "path": "tools/browser/test-taste.py",
    "profile": "design-cache"
  },
  {
    "id": "three-animation",
    "area": "dashboard",
    "priority": 80,
    "path": "tools/browser/test-three.mjs",
    "profile": "browser-cache"
  },
  {
    "id": "visual-layout",
    "area": "dashboard",
    "priority": 80,
    "path": "tools/browser/test-visual.mjs",
    "profile": "browser-cache"
  },
  {
    "id": "synthetic-dashboard-browser",
    "area": "dashboard",
    "priority": 80,
    "path": "tools/examples/agency-agents/scc-master-dashboard-integration/browser.test.mjs",
    "profile": "browser-cache"
  },
  {
    "id": "domain-reconciliation",
    "area": "crm",
    "priority": 90,
    "path": "tools/examples/agency-agents/scc-master-dashboard-integration/domain.test.mjs",
    "profile": null
  },
  {
    "id": "legacy-phase4-browser",
    "area": "dashboard",
    "priority": 85,
    "path": "tools/examples/agency-agents/scc-master-dashboard-integration/phase4/browser.test.mjs",
    "profile": "browser-cache"
  },
  {
    "id": "current-dashboard-browser",
    "area": "dashboard",
    "priority": 95,
    "path": "tools/scc-gateway/test-dashboard-browser.mjs",
    "profile": "browser-cache"
  },
  {
    "id": "dynamic-engine",
    "area": "workers",
    "priority": 95,
    "path": "tools/scc-worker/dynamic-engine.test.cjs",
    "profile": null
  },
  {
    "id": "coordinator-isolation",
    "area": "security",
    "priority": 100,
    "path": "tools/test_coordination.py",
    "profile": "coordinator-cache"
  },
  {
    "id": "credential-scanner",
    "area": "security",
    "priority": 100,
    "path": "tools/test_precommit_audit.py",
    "profile": null
  },
  {
    "id": "offline-restore",
    "area": "workers",
    "priority": 85,
    "path": "tools/test_restore.py",
    "profile": "coordinator-cache"
  },
  {
    "id": "safety-gates",
    "area": "security",
    "priority": 100,
    "path": "tools/test_safety_gates.py",
    "profile": "scratch"
  },
  {
    "id": "workflow-gates",
    "area": "workers",
    "priority": 90,
    "path": "tools/test_workflow_gates.py",
    "profile": "coordinator-cache"
  }
]);
const taskId="wide-coordinator-pr52-integration", fingerprint="4657d04e6e39e1de76f5be12fa8d77907c496db53f1286f187a4aa24ba5f5941";
function buildPlan(input, observations, revision) {
 const deny=(c,m)=>{if(!c)throw Error(m)};
 deny(/^[a-f0-9]{40}$/.test(revision),"REVISION_DENIED");
 deny(input?.version===1&&input.policy?.production===false&&input.policy?.paidFallback===false&&input.policy?.maxTasksPerRun===1&&input.policy?.maxAttempts===2&&input.tasks&&Array.isArray(input.history),"POLICY_DENIED");
 const l=JSON.parse(JSON.stringify(input)), known=new Map(registry.map(c=>[c.id,c])), seen=new Set(), gaps=[], unknown=[], present=[];
 deny(Array.isArray(observations)&&observations.length<=registry.length,"OBSERVATIONS_DENIED");
 for(const o of observations){
  const c=known.get(o.id);deny(c&&o.path===c.path&&!seen.has(o.id)&&["present","missing","unknown"].includes(o.presence),"OBSERVATION_DENIED");seen.add(o.id);
  if(o.presence==="present")deny(/^[a-f0-9]{40}$/.test(o.blob),"BLOB_DENIED");
  const entry={id:"wide-"+c.id,path:c.path,area:c.area,priority:c.priority,priorState:l.tasks["wide-"+c.id]?.state??null,presence:o.presence};
  if(o.presence==="missing")gaps.push(entry);else if(o.presence==="unknown")unknown.push(entry);else present.push(entry);
 }
 for(const c of registry)if(!seen.has(c.id))unknown.push({id:"wide-"+c.id,path:c.path,area:c.area,priority:c.priority,presence:"unknown"});
 const sort=(a,b)=>b.priority-a.priority||a.id.localeCompare(b.id);
 gaps.sort(sort);unknown.sort(sort);present.sort(sort);
 const prior=l.tasks[taskId];if(prior)deny(prior.fingerprint===fingerprint&&prior.relatedPR===52,"TASK_ID_CONFLICT");
 // One consolidated integration task for the existing PR 52, not 32 duplicated repairs.
 let created=0;
 if(gaps.length&&!prior){
  l.tasks[taskId]={id:taskId,priority:100,worker:"AI Auditor",repairWorker:"Native Codex",reviewer:"AI Auditor",fingerprint,relatedPR:52,relatedIssue:1,state:"coverage_blocked",attempts:0,dispatchMode:"offline_reconciliation_only",description:"Reconcile absent historical wide-discovery coverage into current branch, preserve all prior evidence."};
  l.history.push({id:taskId,event:"coverage_blocked",revision});created=1;
 }
 const active=Object.values(l.tasks).some(x=>x.state==="claimed");
 const task=l.tasks[taskId];
 const next=(!active&&gaps.length&&task?.state==="coverage_blocked"&&task.attempts<l.policy.maxAttempts)?{taskId,relatedPR:52,relatedIssue:1,owner:"AI Auditor",mode:"offline_reconciliation_only",highestPriority:gaps[0].priority,firstGap:gaps[0].id}:null;
 return {ledger:l,report:{revision,scope:"tracked_test_presence_only",registryCount:registry.length,checked:present.length+gaps.length,missing:gaps,present,unknown,created,next,activeClaim:active,modelCalls:0,dispatchAllowed:false,productionWrites:0,approved:false,testsRerun:0}};
}

const path=require('node:path'), {execFileSync}=require('node:child_process'), {createHash}=require('node:crypto');
const {runProtocol}=require('../tools/ecosystem/mcp/result-protocol.cjs');
const {revision:currentRevision}=require('../tools/ecosystem/mcp/maintenance-task.cjs');
const root=path.resolve(__dirname,'..');
function scan(revision){
 if(!/^[a-f0-9]{40}$/.test(revision)||currentRevision()!==revision)throw Error('REVISION_DENIED');
 const raw=execFileSync('git',['ls-tree','-r','-z','--full-tree',revision,'--',...registry.map(c=>c.path)],{cwd:root,encoding:'utf8',timeout:4000,maxBuffer:131072,env:{PATH:'/usr/bin:/bin',HOME:'/nonexistent',LANG:'C',GIT_CONFIG_NOSYSTEM:'1',GIT_CONFIG_GLOBAL:'/dev/null'}});
 const blobs=new Map();
 for(const row of raw.split('\0').filter(Boolean)){const m=/^(100644|100755) blob ([a-f0-9]{40})\t(.+)$/.exec(row);if(m)blobs.set(m[3],m[2]);else throw Error('TRACKED_FILE_TYPE_DENIED');}
 return registry.map(c=>({id:c.id,path:c.path,presence:blobs.has(c.path)?'present':'missing',blob:blobs.get(c.path)||null}));
}
const digest=x=>createHash('sha256').update(JSON.stringify(x)).digest('hex');
async function runSharedDiscovery({coordinator,loadTrusted,commit,permit}){
 const start=loadTrusted(),c={...start.claim},b=permit?.body;
 if(c.taskId!=='shared-discovery-audit'||c.role!=='ai-auditor'||c.revision!==currentRevision()||b?.taskId!==c.taskId)throw Error('TASK_DENIED');
 const initial=digest(start.ledger);
 return runProtocol({coordinator,loadTrusted,permit,role:'ai-auditor',commit:async(claim,preflight)=>{
  const ev=JSON.parse(preflight.toString('utf8'));if(ev.status!=='evidence_received'||ev.modelDispatch!==false||ev.approved!==false)throw Error('PREFLIGHT_DENIED');
  const r=buildPlan(start.ledger,scan(c.revision),c.revision).report;
  const t=loadTrusted(),v=t.ledger?.tasks?.[c.taskId];
  if(['owner','fence','taskId','revision','role'].some(k=>t.claim?.[k]!==c[k])||digest(t.ledger)!==initial||v?.state!=='claimed'||v.run!==b.run||v.fingerprint!==b.fingerprint||v.attempts!==b.attempt)throw Error('STALE_TASK');
  // Receipt only. Caller must reconcile into the existing durable ledger under its own compare-and-swap lease; no live write here.
  const payload=Buffer.from(JSON.stringify({taskId:c.taskId,revision:c.revision,scope:r.scope,missing:r.missing.map(x=>({id:x.id,priority:x.priority,priorState:x.priorState})),present:r.present.length,unknown:r.unknown.length,proposedTask:r.created?taskId:null,next:r.next,ledgerDigest:initial,modelCalls:0,dispatchAllowed:false,productionWrites:0,approved:false,preflightDigest:createHash('sha256').update(preflight).digest('hex')}));
  if(payload.length>4096)throw Error('RESULT_LIMIT');return commit(claim,payload);
 }});
}
module.exports={registry,buildPlan,scan,runSharedDiscovery};
