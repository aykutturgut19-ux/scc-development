'use strict';
const assert=require('node:assert/strict');
const {createHandler}=require('../examples/agency-agents/scc-master-dashboard-integration/phase4/api/ai.js');
(async()=>{
 let metrics=0,roles=[];
 const env={AI_AGENT_ACCESS_TOKEN:'synthetic',OPENROUTER_API_KEY:'synthetic'};
 const fn=createHandler({env,fetcher:async()=>{metrics++;return new Response(JSON.stringify({ok:true,counts:{visits:2,trials:1,samples:3,private:'DO_NOT_SEND'},completed:1,periodVisits:2,monthly:[2,'PRIVATE_TEST']}))},roleRunner:async a=>{roles.push(a.role);assert.deepEqual(a.aggregates.counts,{visits:2,trials:1,samples:3});assert.equal(a.aggregates.monthly[1],null);assert(!JSON.stringify(a.aggregates).includes('PRIVATE'));if(a.role==='agent')throw Error('model_http_401');return {answer:'synthetic',source:'notion_mcp'};}});
 async function invoke(role,auth){const r={statusCode:200,body:null,setHeader(){},status(n){this.statusCode=n;return this;},json(b){this.body=b;return this;}};await fn({method:'POST',headers:{authorization:auth},body:{role,question:'test'}},r);return r;}
 assert.equal((await invoke('analyst','Bearer wrong')).statusCode,401);assert.equal(metrics,0);
 assert.equal((await invoke('developer','Bearer synthetic')).statusCode,400);assert.equal(metrics,0);
 const a=await invoke('analyst','Bearer synthetic');assert.equal(a.statusCode,200);assert.equal(a.body.source,'notion_mcp');
 const b=await invoke('agent','Bearer synthetic');assert.equal(b.statusCode,502);assert.equal(b.body.error,'model_auth_failed');
 assert.deepEqual(roles,['analyst','agent']);assert.equal(metrics,2);console.log('SCC_AI_API_ROLE_REGRESSION_OK');
})().catch(e=>{console.error(e);process.exitCode=1});
