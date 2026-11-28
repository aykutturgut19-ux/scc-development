'use strict';
const a=require('node:assert/strict'),{request}=require('./central-gateway-client.cjs');
const env={SCC_CENTRAL_GATEWAY_ENABLED:'true',SCC_CENTRAL_GATEWAY_URL:'https://scc-private-gateway-bridge-test.example.workers.dev/v1/triage',SCC_CENTRAL_GATEWAY_OIDC_TOKEN:'test.synthetic.jwt'};
const input={area:'workers',priority:100};
(async()=>{
 const good={ok:false,error:'free_quota_unavailable',modelCalls:0};
 for(const [body,retry,calls,delay,status=429,ctype='application/json'] of [
 [good,'4',0,4],[{...good,modelCalls:2},'86400',2,86400],[{...good,modelCalls:3},'7776001',null,null],[{...good,modelCalls:-1},'0',null,null],[{...good,modelCalls:'0'},'4.5',null,null],[{...good,error:'other'},'4',null,4],[{...good,ok:true},'4',null,4],[null,'4',null,4],[good,'4',null,null,401],[good,'4',null,4,429,'text/plain'],[{...good,padding:'x'.repeat(3000)},'4',null,4],[good,'1e3',0,null],[good,'999999999999999',0,null],[good,'2879033',0,2879033]]){
 let n=0;const r=await request(input,env,async()=>{n++;return new Response(JSON.stringify(body),{status,headers:{'Content-Type':ctype,'Retry-After':retry}})});a.equal(r.state,'provider_blocked');a.equal(r.modelCalls,calls);a.equal(r.retryAfter??null,delay);a.equal(n,1);
 }
 console.log('SCC_REAL_QUOTA_METADATA_14_CASES_NO_RETRY_PASS');
})().catch(e=>{console.error(e.message);process.exitCode=1});
