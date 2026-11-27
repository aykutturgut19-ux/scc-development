'use strict';
const assert=require('node:assert/strict');
const {createPreviewHandler}=require('./preview/dashboard-auth.cjs');
const canonical='scc-master-dashboard-integration-test-aykutturgut19-5511.vercel.app',alias='scc-master-dashboard-integration.vercel.app';
let calls=0;
const env={VERCEL_ENV:'preview',VERCEL_URL:canonical,SCC_OPENROUTER_API_KEY:'synthetic',SCC_OAUTH_VAULT_KEY:'a'.repeat(32),CCI_SUPABASE_SECRET_KEY:'synthetic'};
const factory=({env})=>async(req,res)=>{calls++;assert.equal(req.headers.authorization,'Bearer '+env.AI_AGENT_ACCESS_TOKEN);assert.match(env.AI_AGENT_ACCESS_TOKEN,/^[a-f0-9]{64}$/);return res.status(200).json({ok:true,role:req.body.role});};
async function invoke(handler,method,headers={},body={}){const r={statusCode:200,headers:{},body:null,setHeader(k,v){this.headers[k]=v},status(n){this.statusCode=n;return this},json(v){this.body=v;return this}};await handler({method,headers:{host:canonical,...headers},body},r);return r;}
(async()=>{
 for(const target of ['preview','production']){
 const h=createPreviewHandler({env:{...env,VERCEL_ENV:target},handlerFactory:factory});
 assert.equal((await invoke(h,'GET',{host:'wrong.example'})).statusCode,403);
 const hosts=target==='production'?[canonical,alias]:[canonical];
 if(target==='preview')assert.equal((await invoke(h,'GET',{host:alias})).statusCode,403);
 for(const host of hosts){
 const g=await invoke(h,'GET',{host});assert.equal(g.body.configured,true);assert.equal(g.body.session,'vercel_'+target);assert.match(g.headers['Set-Cookie'],/Secure; HttpOnly; SameSite=Strict/);
 const csrf=g.body.csrf,headers={host,origin:'https://'+host,'sec-fetch-site':'same-origin','content-type':'application/json',cookie:'__Host-sccai='+csrf,'x-scc-csrf':csrf};
 const b={role:'agent',question:'test'};
 assert.equal((await invoke(h,'POST',{...headers,origin:'https://wrong.example'},b)).statusCode,403);
 assert.equal((await invoke(h,'POST',{...headers,'x-scc-csrf':'wrong'},b)).statusCode,403);
 assert.equal((await invoke(h,'POST',{...headers,cookie:''},b)).statusCode,403);
 assert.equal((await invoke(h,'POST',{...headers,'content-type':'text/plain'},b)).statusCode,415);
 assert.equal((await invoke(h,'POST',headers,{role:'developer'})).statusCode,400);
 for(const role of ['analyst','agent']){const r=await invoke(h,'POST',headers,{role,question:'test'});assert.equal(r.statusCode,200);assert.equal(r.body.role,role);}
 }}
 assert.equal(calls,6);
 const bad=createPreviewHandler({env:{...env,VERCEL_ENV:'production',SCC_OPENROUTER_API_KEY:'',OPENROUTER_API_KEY:'legacy'},handlerFactory:factory});
 const g=await invoke(bad,'GET',{host:alias});assert.equal(g.body.configured,false);const c=g.body.csrf;
 assert.equal((await invoke(bad,'POST',{host:alias,origin:'https://'+alias,'content-type':'application/json',cookie:'__Host-sccai='+c,'x-scc-csrf':c},{role:'agent'})).statusCode,503);
 assert.equal((await invoke(createPreviewHandler({env:{...env,VERCEL_ENV:'development'},handlerFactory:factory}),'GET')).statusCode,403);
 assert.equal(calls,6);console.log('SCC_PROTECTED_PREVIEW_PRODUCTION_AUTH_OK');
})().catch(e=>{console.error(e);process.exitCode=1});
