#!/usr/bin/env node
// SCC isolated KPI source reconciliation guard. No network, credentials or CRM writes.
// Usage: node tools/tests/kpi-source-guard.cjs snapshot.json
// Input: {visits:[{id,date,status,factoryId}],trials:[{id,date,factoryId,physicalConfirmed}],kpi:{visits,physicalTrials},asOf:"YYYY-MM-DD"}
// Only canonical IDs count; no name-only joins or inferred physical participation.
const fs = require('node:fs');
const assert = require('node:assert/strict');
function reconcile(s) {
  assert.match(s.asOf, /^\d{4}-\d{2}-\d{2}$/);
  const issues = [];
  function unique(rows, valid, label) {
    const seen = new Set();
    let count = 0;
    for (const row of rows) {
      if (!row.id || !row.factoryId || !/^\d{4}-\d{2}-\d{2}$/.test(row.date || '')) {
        issues.push(label + ':missing-canonical-id-or-date:' + (row.id || '?')); continue;
      }
      if (row.date > s.asOf || !valid(row)) continue;
      const key = row.date + '|' + row.factoryId;
      if (seen.has(key)) { issues.push(label + ':duplicate-date-factory:' + key); continue; }
      seen.add(key); count++;
    }
    return count;
  }
  const visits = unique(s.visits, r => r.status === 'Tamamlandı', 'visits');
  const trials = unique(s.trials, r => r.physicalConfirmed === true, 'trials');
  const differences = { visits: visits - s.kpi.visits, physicalTrials: trials - s.kpi.physicalTrials };
  return { calculated: { visits, physicalTrials: trials }, differences, issues,
    safeToWrite: issues.length === 0 && Object.values(differences).some(Boolean) };
}
if (require.main === module) {
  if (process.argv.includes('--self-test')) {
    const base = {asOf:'2026-11-22',visits:[{id:'v1',date:'2026-11-20',status:'Tamamlandı',factoryId:'f1'},
      {id:'v2',date:'2026-11-20',status:'Tamamlandı',factoryId:'f1'},
      {id:'v3',date:'2026-11-23',status:'Tamamlandı',factoryId:'f2'}],
      trials:[{id:'t1',date:'2026-11-19',factoryId:'f1',physicalConfirmed:true},
        {id:'t2',date:'2026-11-19',factoryId:'f2',physicalConfirmed:false}],
      kpi:{visits:2,physicalTrials:1}};
    const a=reconcile(base); assert.equal(a.calculated.visits,1); assert.equal(a.calculated.physicalTrials,1);
    assert.equal(a.safeToWrite,false); assert.equal(a.differences.visits,-1);
    const b=reconcile({...base,visits:base.visits.slice(0,1)});
    assert.equal(b.safeToWrite,true);
    const c=reconcile({...base,visits:[{id:'x',date:'2026-11-20',status:'Tamamlandı'}]});
    assert.equal(c.safeToWrite,false);
    console.log('PASS: dedupe, future exclusion, physical confirmation, missing ID, write gate');
  } else {
    if (!process.argv[2]) throw new Error('Snapshot path required');
    console.log(JSON.stringify(reconcile(JSON.parse(fs.readFileSync(process.argv[2],'utf8'))),null,2));
  }
}
module.exports = { reconcile };
