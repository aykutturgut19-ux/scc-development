// SCC Notion factory-supplier snapshot integrity check. No credentials or CRM writes.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const data = JSON.parse(fs.readFileSync(path.join(__dirname, 'supplier-notion-snapshot.json'), 'utf8'));
assert.equal(data.sourceRows, 96, 'Source row count changed: regenerate snapshot deliberately');
assert.equal(data.plants.length, 73, 'Unique factory count changed: investigate before publishing');
assert.equal(new Set(data.plants.map(p => p.id)).size, data.plants.length, 'Duplicate factory IDs');
assert.equal(data.plants.filter(p => p.scc).length, 12, 'SCC supplier evidence changed');
for (const p of data.plants) {
  assert.ok(p.id && p.firma, 'Missing factory identity');
  assert.ok(Array.isArray(p.suppliers), 'Supplier relation must be an array');
  assert.equal(p.scc, p.suppliers.some(s => s.trim().toUpperCase() === 'SCC'), 'SCC flag disagrees with supplier relation');
  assert.ok(p.records.length > 0, 'Factory without source evidence');
}
assert.equal(data.plants.reduce((n,p) => n + p.records.length, 0), data.sourceRows, 'Lost or duplicated source rows');
console.log('PASS: 96 source rows, 73 unique factory identities, 12 SCC supplier records; customer status not inferred');
