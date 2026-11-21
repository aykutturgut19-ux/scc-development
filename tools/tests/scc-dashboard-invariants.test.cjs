// SCC dashboard static regression guard; run: node --test tools/tests/scc-dashboard-invariants.test.cjs
// No network, CRM writes, secrets, or paid dependencies.
const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const html = fs.readFileSync(path.join(__dirname, '../examples/agency-agents/scc-master-dashboard-integration/phase4/index.html'), 'utf8');
test('accessible mobile viewport and Turkish locale', () => {
  assert.match(html, /<html lang="tr">/);
  assert.match(html, /name="viewport"/);
});
test('reduced-motion preference is respected', () => {
  assert.match(html, /prefers-reduced-motion/);
});
test('seven obsolete map overlays do not return', () => {
  assert.doesNotMatch(html, /scc-map-callout|map-callout-card/);
});
test('CRM calendar and three activity feeds remain present', () => {
  assert.match(html, /crmCalendarEvents/);
  assert.match(html, /calendarStatus/);
  assert.match(html, /activities\(\)/);
});
test('CRM activity links are restricted to Notion pages', () => {
  assert.match(html, /app\\\.notion\\\.com/);
});
test('source contains no explicit insecure iframe relaxation', () => {
  assert.doesNotMatch(html, /document\.domain\s*=|allow-same-origin\s+allow-scripts/);
});
