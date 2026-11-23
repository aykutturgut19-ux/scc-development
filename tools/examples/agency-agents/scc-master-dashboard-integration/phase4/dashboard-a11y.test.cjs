'use strict';
const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const html=fs.readFileSync(path.join(__dirname,'index.html'),'utf8');
test('reduced motion disables card, chart, active pin animations and bar transitions',()=>{
 assert.match(html,/@media\(prefers-reduced-motion:reduce\)\{\.card,\.line,\.pin\.active\{animation:none!important\}\.fill\{transition:none!important\}/);
});
test('keyboard users get a visible focus ring',()=>assert.match(html,/:focus-visible\{outline:3px solid #65e8c9!important/));
test('existing dashboard chart and map elements remain present',()=>{for(const id of ['trend','doneBar','periodBar','donut'])assert.ok(html.includes('id="'+id+'"'));});
test('source retains SVG map activation and mobile menu',()=>{assert.ok(html.includes('scc-inline-map'));assert.ok(html.includes('navMobileToggle'));});
