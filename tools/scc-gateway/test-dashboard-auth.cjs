'use strict';
const assert=require('node:assert/strict');
const {createPreviewHandler}=require('./preview/dashboard-auth.cjs');
const host='scc-master-dashboard-integration-test-aykutturgut19-5511.vercel.app';
let calls=0;
const env={VERCEL_ENV:'preview',VERCEL_URL:host,SCC_OPENROUTER_API_KEY:'synthetic',SCC_OAUTH_VAULT_KEY:'synthetic',CCI_SUPABASE_SECRET_KEY:'synthetic'};
const handler=createPreviewHandler({env,handlerFactory:({env})=>async(req,res)=>{calls++;assert.equal(req.headers.authorization,'Bearer '+env.AI_AGENT_ACCESS_TOKEN);assert.match(env.AI_AGENT_ACCESS_TOKEN,/^[a-f0-9]{64}$/);return res.status(200).json({ok:true,role:req.body.role});}});
async function invoke(method,headers={},body={}){const r={statusCode:200,headers:{},body:null,setHeader(k,v){this.headers[k]=v},status(n){this.statusCode=n;return this},json(v){this.body=v;return this}};await handler({method,headers:{host,...headers},body},r);return r;}
(async()=>{assert.equal((await invoke('GET',{host:'wrong.example'})).statusCode,403);const get=await invoke('GET');assert.equal(get.body.configured,true);assert.equal(get.body.session,'vercel_preview');assert.match(get.headers['Set-Cookie'],/Secure; HttpOnly; SameSite=Strict/);const csrf=get.body.csrf,cookie='__Host-sccai='+csrf,headers={origin:'https://'+host,'sec-fetch-site':'same-origin',cookie,'x-scc-csrf':csrf};
assert.equal((await invoke('POST',{...headers,origin:'https://wrong.example'},{role:'agent'})).statusCode,403);
assert.equal((await invoke('POST',{...headers,'x-scc-csrf':'wrong'},{role:'agent'})).statusCode,403);
assert.equal((await invoke('POST',{...headers,cookie:''},{role:'agent'})).statusCode,403);
assert.equal((await invoke('POST',headers,{role:'developer'})).statusCode,400);assert.equal(calls,0);
for(const role of ['analyst','agent']){const r=await invoke('POST',headers,{role,question:'test'});assert.equal(r.statusCode,200);assert.equal(r.body.role,role);}assert.equal(calls,2);
console.log('SCC_PROTECTED_PREVIEW_AUTH_OK');})().catch(e=>{console.error(e);process.exitCode=1});
