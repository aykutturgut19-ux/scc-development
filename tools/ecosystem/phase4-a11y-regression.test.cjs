'use strict';
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { test } = require('node:test');
const html = fs.readFileSync(path.resolve(__dirname, '../examples/agency-agents/scc-master-dashboard-integration/phase4/index.html'), 'utf8');
test('real Phase 4 product exposes keyboard focus and reduced motion safeguards', () => {
  assert.match(html, /:focus-visible\s*\{/);
  assert.match(html, /outline:3px solid #ffe28a/);
  assert.match(html, /prefers-reduced-motion:reduce/);
  assert.match(html, /animation-duration:\.01ms!important/);
  assert.match(html, /scroll-behavior:auto!important/);
  assert.match(html, /<meta name="viewport"/);
  assert.match(html, /<html lang="tr"/);
});
