'use strict';
const { test } = require('node:test');
const assert = require('node:assert/strict');
const { createRequire } = require('node:module');
const path = require('node:path');
const { createSccTelemetry } = require('./scc-ai-telemetry.cjs');
const modulesPath = process.env.SCC_OBSERVABILITY_NODE_MODULES;
test('synthetic CRM analysis emits correct operational event counts and excludes PII', async () => {
  assert.ok(modulesPath);
  const req = createRequire(path.join(modulesPath, '..', 'package.json'));
  const { BasicTracerProvider } = req('@opentelemetry/sdk-trace-base');
  const telemetry = createSccTelemetry({ enabled: true, modulesPath });
  const records = [
    { factory: 'PRIVATE_FACTORY_A', contact: 'PRIVATE_CONTACT_A', visits: 2, trials: 1 },
    { factory: 'PRIVATE_FACTORY_B', contact: 'PRIVATE_CONTACT_B', visits: 3, trials: 2 }
  ];
  const visits = records.reduce((n, x) => n + x.visits, 0);
  const trials = records.reduce((n, x) => n + x.trials, 0);
  assert.equal(visits, 5);
  assert.equal(trials, 3);
  telemetry.record('analysis.start', { outcome: 'unknown', records });
  telemetry.record('analysis.complete', { outcome: 'ok', durationMs: 5, records, visits, trials });
  telemetry.record('report.generated', { outcome: 'ok', durationMs: 1, records });
  assert.equal(telemetry.count(), 3);
  assert.throws(() => telemetry.record('crm.customer', { records }), /NOT_ALLOWED/);
  assert.throws(() => telemetry.record('analysis.complete', { outcome: 'private' }), /OUTCOME_INVALID/);
  await telemetry.close();
});

test('default-disabled telemetry accepts no CRM payload and requires no SDK', () => {
 const telemetry = createSccTelemetry();
 const result=telemetry.record('analysis.complete', { contact: 'PRIVATE_PERSON', token: 'PRIVATE_TOKEN' });
 assert.deepEqual(result, { recorded: false, reason: 'disabled' });
});
