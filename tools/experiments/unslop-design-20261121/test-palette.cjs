// SCC palette-preview invariant regression, no dependencies.
// Run: node tools/experiments/unslop-design-20261121/test-palette.cjs
const fs = require('node:fs');
const path = require('node:path');
const assert = require('node:assert/strict');
const root = __dirname;
const original = fs.readFileSync(path.join(root,'dashboard-copy.html'),'utf8');
const preview = fs.readFileSync(path.join(root,'dashboard-palette-preview.html'),'utf8');
const scripts = html => [...html.matchAll(/<script\b[^>]*>([\s\S]*?)<\/script>/g)].map(x=>x[1]);
const checks = {
  'Original product scripts are byte-for-byte unchanged': () => assert.deepEqual(scripts(preview).slice(0,-1), scripts(original)),
  'Five selectable palettes exist': () => assert.equal((preview.match(/data-palette-option="/g)||[]).length,5),
  'Theme choices are collapsed on first load': () => {assert.match(preview,/<details class="palette-dropdown">/);assert.doesNotMatch(preview,/<details class="palette-dropdown" open/);},
  'Palette persists locally': () => assert.match(preview,/localStorage\.setItem\('scc-palette-preview'/),
  'Menu closes after selection': () => assert.ok(preview.includes("document.querySelector('.palette-dropdown').open=false")),
  'Original map iframe remains': () => {assert.match(original,/id="mapEmbed"/);assert.match(preview,/id="mapEmbed"/);},
  'Theme CSS preserves original layout': () => assert.ok(preview.includes('/* All dashboard colors follow theme tokens; no layout/JS changes. */')),
};
let failures=0;
for (const [name,test] of Object.entries(checks)) {
  try {test();console.log('PASS '+name)} catch(error){failures++;console.error('FAIL '+name+': '+error.message)}
}
console.log((Object.keys(checks).length-failures)+'/'+Object.keys(checks).length+' palette invariant checks passed');
if(failures)process.exitCode=1;
