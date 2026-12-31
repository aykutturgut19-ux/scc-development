'use strict';
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const html = fs.readFileSync(path.join(__dirname, '../examples/agency-agents/scc-master-dashboard-integration/phase4/index.html'), 'utf8');
assert.match(html, /<svg id="capacityRegionHit"[^>]*aria-label="Türkiye çimento fabrikaları/);
assert.doesNotMatch(html, /data:image\/gif;base64,R0lGODlhAQABAAD\/ACwAAAAAAQABAAACADs=/, 'Transparent placeholder must not masquerade as the map');
for (let i = 0; i < 7; i++) {
  assert.match(html, new RegExp('data-region="' + i + '"'), 'Missing region ' + i);
}
assert.match(html, /#capacityRegionHit path\{fill:#[0-9a-f]{6}!important/);
assert.match(html, /#capacityRegionHit path:hover[^}]*fill:#[0-9a-f]{6}!important/);
assert.match(html, /#capacityRegionHit path\{pointer-events:visibleFill/);
console.log('PASS: seven regional SVG shapes have visible fill, interaction, and hover styling');
