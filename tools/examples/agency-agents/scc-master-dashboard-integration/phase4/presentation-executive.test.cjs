// Run: node --test presentation-executive.test.cjs
const test=require('node:test');const assert=require('node:assert/strict');const fs=require('node:fs');const path=require('node:path');
const html=fs.readFileSync(path.join(__dirname,'presentation-executive.html'),'utf8');
test('four navigable presentation sections',()=>{assert.equal((html.match(/class="slide(?: active)?"/g)||[]).length,4);assert.match(html,/ArrowRight/);assert.match(html,/ArrowLeft/)});
test('fullscreen and print controls',()=>{assert.match(html,/requestFullscreen/);assert.match(html,/@media print/)});
test('accessible and reduced motion',()=>{assert.match(html,/aria-live="polite"/);assert.match(html,/prefers-reduced-motion/)});
test('missing metrics fail closed',()=>{assert.match(html,/Rakamlar gizlendi/);assert.match(html,/numeric\(metrics\.visits\?\.actual\)/)});
test('no hardcoded live KPI',()=>{assert.doesNotMatch(html,/55\s*\/\s*60|4\s*\/\s*5/);assert.match(html,/textContent/)});
