'use strict';
const fs=require('node:fs');const assert=require('node:assert/strict');
const manifest=JSON.parse(fs.readFileSync('tools/ecosystem/manifest.json','utf8'));
const allowed=new Set(['blocked','planned','verified','integrated']);
const records=manifest.tools.map(t=>({
 name:t.name,status:t.status,
 installEvidence:t.install_evidence||null,
 integrationEvidence:t.integration_evidence||null,
 testEvidence:t.test_evidence||null,
 costEvidence:t.cost_evidence||null,
 privacyEvidence:t.privacy_evidence||null,
 issue59Audit:t.issue59_audit||null,
 blocker:t.status==='blocked'?t.next_step:null
}));
for(const r of records){
 assert.ok(allowed.has(r.status));
 if(r.status==='integrated'){
  assert.ok(r.installEvidence&&r.integrationEvidence&&r.testEvidence&&r.costEvidence&&r.privacyEvidence,
   r.name+': integrated requires five independent evidence fields');
 }
}
if(manifest.issue59){
 assert.equal(records.length,20);
 assert.equal(new Set(records.map(r=>r.name)).size,20);
 assert.equal(manifest.issue59.model_dispatch,false);
 assert.equal(manifest.issue59.production,false);
 assert.equal(manifest.issue59.paid_services,false);
 assert.equal(manifest.issue59.pilot.native_executed,false);
 assert.equal(manifest.issue59.pilot.live_connected,false);
 for(const r of records){
  const a=r.issue59Audit;
  assert.ok(a&&a.level&&a.mode&&a.owner&&a.use&&a.evidence_url&&a.scope);
  assert.equal(a.live_connected,'unverified');
  assert.equal(a.real_task_proven,'unverified');
 }
}
const counts=Object.fromEntries([...allowed].map(k=>[k,records.filter(r=>r.status===k).length]));
const summary={generatedAt:new Date().toISOString(),manifestEntries:records.length,counts,issue59:manifest.issue59||null,tools:records};
const path=process.env.SCC_ECOSYSTEM_REPORT||'/tmp/scc-ecosystem-evidence.json';
fs.writeFileSync(path,JSON.stringify(summary,null,2)+'\n');
console.log(JSON.stringify({manifestEntries:records.length,counts,report:path}));
