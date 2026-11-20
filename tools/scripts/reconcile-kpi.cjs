#!/usr/bin/env node
// SCC read-only KPI reconciliation. Input: exported JSON arrays of Notion saved-view rows.
// Usage: node tools/scripts/reconcile-kpi.cjs visits.json trials.json kpi.json
// No credentials, network calls, or writes to CRM.
const fs = require('node:fs');
const assert = require('node:assert/strict');
function load(path) { const v = JSON.parse(fs.readFileSync(path, 'utf8')); return Array.isArray(v) ? v : v.results; }
function normalize(s) { return String(s ?? '').normalize('NFKC').trim().toLocaleLowerCase('tr-TR'); }
function date(r) { return String(r['date:Tarih:start'] ?? '').slice(0, 10); }
function factory(r) { return r.Fabrika ?? r.Tesis ?? r['Excel fabrika'] ?? ''; }
function unique(rows) {
  const keys = new Set();
  for (const r of rows) {
    const d = date(r), f = normalize(factory(r));
    if (!d || !f) throw new Error('Missing date/factory: cannot safely reconcile');
    keys.add(d + '|' + f);
  }
  return keys.size;
}
function audit(visits, trials, kpis) {
  const complete = visits.filter(r => normalize(r.Durum) === 'tamamlandı');
  const physical = trials.filter(r => normalize(r['Kaynak aksiyon']) === 'end. deneme');
  const visitCount = complete.length;
  const trialCount = physical.length;
  const distinct = unique([...complete, ...physical]);
  const lookup = new Map(kpis.map(r => [normalize(r.Gösterge), r['Gerçekleşen']]));
  const recorded = lookup.get(normalize('Müşteri Ziyaretleri'));
  assert.notEqual(recorded, undefined, 'Missing visit KPI');
  return { visitCount, trialCount, distinctDateFactory: distinct, recordedVisits: recorded,
    visitKpiMatches: recorded === visitCount + trialCount,
    safeToUpdate: false, // never mutate without authoritative schema and full-source reconciliation
    note: 'Read-only diagnostic; counts alone cannot authorize Notion writes' };
}
if (require.main === module) {
  if (process.argv.length !== 5) { console.error('Usage: node reconcile-kpi.cjs visits.json trials.json kpi.json'); process.exit(2); }
  try { console.log(JSON.stringify(audit(...process.argv.slice(2).map(load)), null, 2)); }
  catch (e) { console.error(e.message); process.exit(1); }
}
module.exports = { audit, normalize, unique };
