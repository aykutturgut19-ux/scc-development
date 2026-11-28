import a from 'node:assert/strict';import {createHandler} from './handler.mjs';
let calls=0;const h=createHandler({verify:async(t,o)=>t==='token-'+o.nativeWorker,read:async(role,topic)=>{calls++;return {domain:'chemical_intelligence',role,topic,source:'live_cci',modelCalls:0,writes:0,data:[]}}});
const req=(role,token,body,extra={})=>new Request('https://unit.invalid/functions/v1/cci-science-read/v1/'+role,{method:'POST',headers:{'content-type':'application/json',...(token?{authorization:'Bearer '+token}:{}),...extra},body:JSON.stringify(body)});
for(const role of ['researcher','analyst','formulator','reviewer']){const topic=role==='reviewer'?'mineralogy':'pce';a.equal((await h(req(role,'token-'+role,{topic}))).status,200)}
a.equal((await h(req('analyst','token-researcher',{topic:'pce'}))).status,401);
a.equal((await h(req('researcher',null,{topic:'pce'}))).status,401);
a.equal((await h(req('researcher','token-researcher',{topic:'crm'}))).status,400);
a.equal((await h(req('reviewer','token-reviewer',{topic:'pce'}))).status,400);
a.equal((await h(req('formulator','token-formulator',{topic:'pce',query:'SELECT * FROM cci.sources'}))).status,400);
a.equal((await h(req('researcher','token-researcher',{topic:'x'.repeat(200)}))).status,400);
a.equal((await h(req('researcher','token-researcher',{topic:'pce'},{origin:'https://example.invalid'}))).status,403);
a.equal((await h(req('sales','token-sales',{topic:'pce'}))).status,404);a.equal(calls,4);console.log('CCI_READ_ROLE_SCOPE_OFFLINE_PASS');