'use strict';
const test=require('node:test'),assert=require('node:assert/strict');
const api=require('../examples/agency-agents/scc-master-dashboard-integration/phase4/api/data-drift.js');
test('detects missing dashboard records without exposing records',()=>{
 const notion={visits:{count:49},trials:{count:6},samples:{count:51}};
 const feed={visits:{items:Array(48).fill({})},trials:{items:Array(6).fill({})},samples:{items:Array(51).fill({})}};
 const out=api._test.compare(notion,feed);
 assert.equal(out.allMatch,false);assert.deepEqual(out.driftSources,['visits']);assert.equal(out.counts.visits.difference,-1);assert.ok(!JSON.stringify(out).includes('customer'));
});
test('all source totals match',()=>{
 const n={visits:{count:1},trials:{count:0},samples:{count:2}};
 const f={visits:{items:[{}]},trials:{items:[]},samples:{items:[{},{}]}};
 assert.equal(api._test.compare(n,f).allMatch,true);
});
test('missing auth fails closed',()=>{
 assert.equal(api._test.authorized({headers:{}},'secret'),false);
 assert.equal(api._test.authorized({headers:{authorization:'Bearer secret'}},'secret'),true);
});
