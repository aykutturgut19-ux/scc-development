'use strict';const {test}=require('node:test');const assert=require('node:assert/strict');const {summarize}=require('./sales-summary.cjs');
const valid={ok:true,counts:{visits:49,trials:6,samples:12},completed:49,periodVisits:46,monthly:[3,4,5,6,7,8,13]};
test('produces Turkish source-only aggregate without external provider',()=>{const r=summarize(valid);assert.equal(r.ok,true);assert.equal(r.providerCalls,0);assert.equal(r.periodVisits,46);assert.equal(r.monthly.length,7);});
test('rejects unverified upstream payload',()=>assert.equal(summarize({ok:false}).ok,false));
test('rejects impossible completion count',()=>assert.equal(summarize({...valid,completed:50}).ok,false));
test('rejects negative, fractional and missing counts',()=>{for(const visits of [-1,1.2,undefined])assert.equal(summarize({...valid,counts:{...valid.counts,visits}}).ok,false);});
test('rejects malformed monthly values',()=>assert.equal(summarize({...valid,monthly:[1,2]}).ok,false));
test('does not mutate input records',()=>{const copy=JSON.stringify(valid);summarize(valid);assert.equal(JSON.stringify(valid),copy);});
