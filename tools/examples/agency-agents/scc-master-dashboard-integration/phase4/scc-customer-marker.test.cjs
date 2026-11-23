'use strict';
const {test}=require('node:test');const assert=require('node:assert/strict');
const {markerForFactory}=require('./scc-customer-marker.cjs');
test('verified customer gets SCC cube',()=>assert.deepEqual(markerForFactory({id:'factory-001'},['factory-001']),{kind:'scc-cube',animate:true}));
test('unknown factory is never represented as customer',()=>assert.deepEqual(markerForFactory({id:'factory-002'},['factory-001']),{kind:'factory',animate:false}));
test('empty or ambiguous IDs cannot qualify',()=>{assert.equal(markerForFactory({id:''},['']).kind,'factory');assert.equal(markerForFactory({},['factory-001']).kind,'factory');});
test('stable IDs match case and outer whitespace',()=>assert.equal(markerForFactory({id:' Factory-001 '},new Set(['factory-001'])).kind,'scc-cube'));
test('punctuation differences never imply a customer relationship',()=>assert.equal(markerForFactory({id:'factory-001'},['factory001']).kind,'factory'));
test('reduced motion disables cube animation',t=>{const prior=global.window;t.after(()=>{global.window=prior});global.window={matchMedia:()=>({matches:true})};assert.deepEqual(markerForFactory({id:'factory-001'},['factory-001']),{kind:'scc-cube',animate:false});});
