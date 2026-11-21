'use strict';
const assert = require('node:assert/strict');
const { test } = require('node:test');
const { reconcile } = require('./kpi-audit.cjs');
const plantId = '41522dad-c33a-81db-a759-c72806133996';
const row = (id, extra = {}) => ({ id, date: '2026-08-05', plantId, completed: true, physicalConfirmed: true, ...extra });
test('deduplicates by stable plant ID and date without mutating input', () => {
  const records = [row('one'), row('two')];
  const snapshot = JSON.stringify(records);
  const result = reconcile(records);
  assert.equal(result.count, 1);
  assert.equal(result.excluded[0].reason, 'duplicate-date-plant');
  assert.equal(JSON.stringify(records), snapshot);
});
test('excludes future, missing ID and unconfirmed physical trials', () => {
  const result = reconcile([row('future', {date:'2026-11-22'}), row('missing',{plantId:''}),row('unconfirmed',{physicalConfirmed:false})]);
  assert.equal(result.count,0);
  assert.deepEqual(result.excluded.map(x=>x.reason), ['outside-period-or-invalid-date','missing-stable-plant-id','unconfirmed-or-incomplete']);
});
test('distinct dates remain distinct and cutoff is inclusive', () => {
  assert.equal(reconcile([row('a'),row('b',{date:'2026-11-21'})]).count,2);
});
