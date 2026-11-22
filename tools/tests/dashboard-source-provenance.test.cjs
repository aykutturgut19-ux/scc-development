// SCC source provenance gate — 2026-11-22. Read-only, dependency-free.
// Run: node --test tools/tests/dashboard-source-provenance.test.cjs
const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const root=path.resolve(__dirname,'../examples/agency-agents/scc-master-dashboard-integration');
const candidate=fs.readFileSync(path.join(root,'index.html'),'utf8');
const phase4=fs.readFileSync(path.join(root,'phase4/index.html'),'utf8');
test('main candidate explicitly identifies its synthetic geography',()=>{
  assert.match(candidate,/sentetiktir; gerçek Türkiye haritası/);
});
test('synthetic geography must not be promoted as verified production map',()=>{
  const certified=!/sentetiktir; gerçek Türkiye haritası/.test(candidate);
  assert.equal(certified,false,'main candidate is NOT production-ready');
});
test('Phase4 candidate exists but cannot certify CRM or authorization by source inspection',()=>{
  assert.ok(phase4.length>0);
  assert.ok(!candidate.includes('SCC_PRODUCTION_DATA_VERIFIED_20261122'));
});
