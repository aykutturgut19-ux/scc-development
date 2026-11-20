'use strict';
const assert = require('node:assert/strict');
const { test } = require('node:test');
const { createSccTelemetry } = require('./scc-ai-telemetry.cjs');
test('telemetry is disabled by default, without dependency or network', () => {
  const telemetry = createSccTelemetry();
  assert.deepEqual(telemetry.record('analysis.start', { notes: 'private CRM data' }), { recorded: false, reason: 'disabled' });
});
test('opt-in SCC analyst records only allowlisted operational metadata', async () => {
  const modulesPath = process.env.SCC_OBSERVABILITY_NODE_MODULES;
  assert.ok(modulesPath, 'isolated dependency installation required');
  const telemetry = createSccTelemetry({ enabled: true, modulesPath });
  assert.deepEqual(telemetry.record('analysis.start', { durationMs: 3, outcome: 'ok', customerName: 'must-not-export', token: 'secret' }), { recorded: true });
  assert.equal(telemetry.count(), 1);
  assert.throws(() => telemetry.record('crm.contact.export'), /NOT_ALLOWED/);
  assert.throws(() => telemetry.record('analysis.error', { durationMs: -1 }), /DURATION_INVALID/);
  await telemetry.close();
});
