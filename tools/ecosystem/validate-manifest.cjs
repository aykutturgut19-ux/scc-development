'use strict';
const fs=require('node:fs');const assert=require('node:assert/strict');
const m=JSON.parse(fs.readFileSync(process.argv[2]||'tools/ecosystem/manifest.json','utf8'));
const required=["Agent Canvas","OpenHands","Paperclip","Symphony","Open SWE","Codex SDK","Codex Remote","Codex App Server","MCP","Agency Agents","Taste Skill","Impeccable","img2threejs","Awesome DESIGN.md","Langfuse","OpenLIT","Playwright","GitHub Actions Runner","GitHub Codespaces","Upstash"];
assert.deepEqual(m.tools.map(x=>x.name),required);
assert.equal(new Set(m.tools.map(x=>x.name)).size,20);
for(const t of m.tools){assert.ok(['blocked','planned','verified','integrated'].includes(t.status));assert.ok(t.next_step&&t.evidence);if(t.status==='integrated')assert.ok(t.regression_evidence&&t.source_change)}
assert.equal(m.safety.production_changes,false);assert.equal(m.safety.paid_services_enabled,false);
console.log('ECOSYSTEM_MANIFEST_PASS 20/20 entries; no unverified integrations claimed');
