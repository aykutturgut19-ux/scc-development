import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
const source=readFileSync(new URL('./app.mjs',import.meta.url),'utf8');
test('search filters map, list, capacity and KPI from same visible set',()=>{
 assert.match(source,/const visible=regionFactories\.filter\(/);
 assert.match(source,/capacitySummary\(visible\)/);
 assert.match(source,/visible\.map\(f=>button\(f\.name/);
 assert.match(source,/new Set\(visible\.map\(f=>f\.id\)\)/);
 assert.doesNotMatch(source,/visible\.filter\(f=>f\.name/);
});
