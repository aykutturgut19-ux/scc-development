// SCC isolated KPI reconciliation guard. No Notion writes, no network, no secrets.
// Run: node --test tools/tests/kpi-source-id-guard.test.cjs
const { test } = require('node:test');
const assert = require('node:assert/strict');

function normalizeId(value) {
  if (typeof value !== 'string') return null;
  const id = value.replace(/-/g, '').toLowerCase();
  return /^[0-9a-f]{32}$/.test(id) ? id : null;
}
function reconcile(rows, storedActual, today = '2026-11-23', sourceComplete = false) {
  if (!sourceComplete) throw Error('pagination-unverified');
  if (!Array.isArray(rows) || !rows.every(r => r && typeof r === 'object')) throw Error('incomplete-source');
  const seen = new Set();
  let eligible = 0;
  const blocked = [];
  for (const row of rows) {
    if (row.status !== 'Tamamlandı' || !row.date || row.date > today) continue;
    const id = normalizeId(row.sourceId);
    if (!id || !row.factoryId || !row.date) { blocked.push('missing-stable-identity'); continue; }
    const factoryId = normalizeId(row.factoryId);
    if (!factoryId) { blocked.push('invalid-factory-id'); continue; }
    const key = row.date + '|' + factoryId;
    if (seen.has(key)) continue;
    seen.add(key);
    eligible++;
  }
  return { eligible, storedActual, canWrite: blocked.length === 0 && eligible !== storedActual, blocked };
}
test('missing stable factory identity blocks KPI write', () => {
  assert.deepEqual(reconcile([{status:'Tamamlandı',date:'2026-11-20',sourceId:'a'.repeat(32)}],55,'2026-11-23',true).canWrite,false);
});
test('date and factory de-duplication is deterministic', () => {
  const row={status:'Tamamlandı',date:'2026-11-20',sourceId:'a'.repeat(32),factoryId:'b'.repeat(32)};
  assert.equal(reconcile([row,{...row,sourceId:'c'.repeat(32)}],2,'2026-11-23',true).eligible,1);
});
test('future and unfinished visits never count', () => {
  const row={status:'Tamamlandı',date:'2026-11-24',sourceId:'a'.repeat(32),factoryId:'b'.repeat(32)};
  assert.equal(reconcile([row,{...row,date:'2026-11-20',status:'Planlandı'}],0,'2026-11-23',true).eligible,0);
});
test('valid verified discrepancy permits derived-only update', () => {
  const row={status:'Tamamlandı',date:'2026-11-20',sourceId:'a'.repeat(32),factoryId:'b'.repeat(32)};
  assert.equal(reconcile([row],55,'2026-11-23',true).canWrite,true);
});
test('incomplete pagination fails closed even when rows look valid', () => {
  const row={status:'Tamamlandı',date:'2026-11-20',sourceId:'a'.repeat(32),factoryId:'b'.repeat(32)};
  assert.throws(() => reconcile([row],55), /pagination-unverified/);
});
module.exports={normalizeId,reconcile};
