'use strict';
const a=require('node:assert/strict'),handler=require('../examples/agency-agents/scc-master-dashboard-integration/phase4/api/ai.js');
let calls=0;global.fetch=()=>{calls++;throw Error('unexpected network')};
for(const method of ['GET','POST','OPTIONS','DELETE'])for(const authorization of ['', 'Bearer fixture']){
 const r={headers:{},setHeader(k,v){this.headers[k]=v},status(n){this.code=n;return this},json(x){this.body=x;return this}};
 handler({method,headers:{authorization},body:{role:'analyst',question:'fixture'}},r);a.equal(r.code,410);a.deepEqual(r.body,{ok:false,error:'use_protected_context_role'});a.equal(r.headers['Cache-Control'],'private, no-store');
}
a.equal(calls,0);console.log('MR3_LEGACY_API_HOLD_PASS cases=8 outbound=0');
