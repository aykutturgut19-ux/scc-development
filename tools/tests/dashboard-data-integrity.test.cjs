'use strict';
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const path = require('node:path');
const { test } = require('node:test');
const root = path.resolve(__dirname, '../../tools/examples/agency-agents/scc-master-dashboard-integration/phase4');
const file = process.env.SCC_DATA_FILE || path.join(root, 'scc-data.js');
const context = { window: {} };
vm.runInNewContext(fs.readFileSync(file, 'utf8'), context, { filename: file, timeout: 1000 });
const data = context.window.SCC_PLANT_DATA;
const id = url => /\/p\/([a-f0-9]{32})(?:[?#]|$)/i.exec(url || '')?.[1] || null;
test('74 plants and seven regions remain intact', () => {
  assert.equal(data.plants.length, 74);
  assert.equal(Object.keys(data.regions).length, 7);
  assert.equal(new Set(data.plants.map(p => id(p.url))).size, 74);
  assert.ok(data.plants.every(p => p.name && p.city && id(p.url)));
});
test('customer state is explicit, never inferred', () => {
  assert.ok(data.plants.every(p => typeof p.customer === 'boolean'));
  const confirmed = data.plants.filter(p => p.customer).length;
  if (confirmed === 0) console.log('CUSTOMER_DATA_UNVERIFIED: do not present zero as a verified customer count');
  assert.ok(confirmed >= 0 && confirmed <= data.plants.length);
});
test('capacity gaps stay explicit', () => {
  assert.ok(data.plants.every(p => p.capacity === null || (Number.isFinite(p.capacity) && p.capacity >= 0)));
  console.log('CAPACITY_NULL_COUNT=' + data.plants.filter(p => p.capacity === null).length);
});
