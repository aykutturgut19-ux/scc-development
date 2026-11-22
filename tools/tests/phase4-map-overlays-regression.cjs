'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const html=fs.readFileSync(path.join(__dirname,'../examples/agency-agents/scc-master-dashboard-integration/phase4/index.html'),'utf8');
test('seven redundant region overlays are not rendered on the map',()=>{
 assert.ok(!html.includes('id="mapCallouts"'));
 assert.ok(!html.includes('const calloutPositions='));
 assert.ok(!html.includes('callouts.append(label)'));
});
test('existing map, regional charts, capacity estimate and navigation remain',()=>{
 for(const expected of ['id="mapEmbed"','id="capacityBars"','id="regionLegend"','src="./scc-capacity-estimates.js"','2025 tahmini • Notion KKO modeli','const navItems='])assert.ok(html.includes(expected),expected);
});
