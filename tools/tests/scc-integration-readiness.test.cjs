'use strict';
const test=require('node:test'),assert=require('node:assert/strict');
const api=require('../examples/agency-agents/scc-master-dashboard-integration/phase4/api/integration-readiness.js');
test('incomplete configuration fails closed and never reveals secret names',()=>{
 let status,payload;const env={...process.env};for(const k of api._test.readiness({}).missing)delete process.env[k];
 try{api({method:'GET'},{setHeader(){},status(n){status=n;return this},json(j){payload=j;return j}});assert.equal(status,503);assert.equal(payload.ready,false);assert.ok(!JSON.stringify(payload).includes('SCC_NOTION_TOKEN'))}finally{Object.assign(process.env,env)}
});
test('configuration presence is not represented as live data validation',()=>{
 const env=Object.fromEntries(api._test.readiness({}).missing.map(k=>[k,'dummy']));
 assert.equal(api._test.readiness(env).ready,true);
});
