import assert from 'node:assert/strict';
import {verifyVercel,inspectVercel} from './vercel-oidc.mjs';
import {runRole} from './gateway.mjs';
import {reserveState} from './quota-core.mjs';
import client from '../../scc-roadmap-preview/central-role-client.cjs';
const t=Date.parse('2026-11-28T00:00:01Z'),sec=Math.floor(t/1000),slug='aykutturgut19-5511',project='scc-master-dashboard-integration',iss='https://oidc.vercel.com/'+slug;
const pair=await crypto.subtle.generateKey({name:'RSASSA-PKCS1-v1_5',modulusLength:2048,publicExponent:new Uint8Array([1,0,1]),hash:'SHA-256'},true,['sign','verify']);
const jwk=await crypto.subtle.exportKey('jwk',pair.publicKey);Object.assign(jwk,{kid:'test',alg:'RS256',use:'sig'});
const claims={iss,aud:'https://vercel.com/'+slug,sub:'owner:'+slug+':project:'+project+':environment:preview',owner:slug,owner_id:'team_6wpSLEAfsRAZkNVrMjYqGpoV',project,project_id:'prj_GzuV4gUW2DfIP6qiDNPGiOEvKGAD',environment:'preview',exp:sec+3600,iat:sec,nbf:sec};
const enc=x=>Buffer.from(JSON.stringify(x)).toString('base64url');
async function sign(extra={}){const b=enc({alg:'RS256',kid:'test'})+'.'+enc({...claims,...extra});return b+'.'+Buffer.from(await crypto.subtle.sign('RSASSA-PKCS1-v1_5',pair.privateKey,new TextEncoder().encode(b))).toString('base64url')}
const verify=token=>verifyVercel(token,{now:()=>t,fetcher:async(url,o)=>{assert.equal(url,iss+'/.well-known/jwks');assert.equal(o.redirect,'error');return new Response(JSON.stringify({keys:[jwk]}))}});
const token=await sign();assert(await verify(token));
for(const x of [{environment:'production'},{environment:'development'},{project_id:'another'},{owner_id:'another'},{aud:'another'},{iss:'https://evil.example'},{exp:sec-1}])assert.equal(await verify(await sign(x)),false);
assert.equal(await verify(token.slice(0,-10)+'AAAAAAAAAA'),false);
const key='b'.repeat(64),env={SCC_GITHUB_OIDC_ENABLED:'true',SCC_BRIDGE_INTERNAL_KEY:key,SCC_FREE_GATEWAY_ENABLED:'true',SCC_FREE_BUDGET_VALID_UNTIL:'2026-11-30',SCC_GROQ_FREE_CONFIRMED:'true',SCC_GROQ_API_KEY:'synthetic'};
let state,ids=new Set(),calls=0;
const ledger={claim(id){if(ids.has(id))return false;ids.add(id);return true},reserve(provider,now){assert.equal(provider,'groq');const r=reserveState(state,now);if(r.ok)state=r.state;return r},block(){throw Error('unexpected')}};
const provider=async(url,o)=>{calls++;assert.equal(url,'https://api.groq.com/openai/v1/chat/completions');const b=JSON.parse(o.body);const triage=b.messages[0].content.includes('Classify');return new Response(JSON.stringify({choices:[{message:{content:triage?'{"finding":"unknown","next":"manual_review"}':'{"order":["coverage","activity","capacity"]}'}}]}))};
const central={VERCEL_ENV:'preview',SCC_PREVIEW_CENTRAL_GATEWAY_URL:'https://scc-private-gateway-bridge-test.example.workers.dev/v1/role-order'};
const r=client.createCentralRole({env:central,fetcher:async(url,o)=>{assert.equal(o.headers.Authorization,'Bearer '+token);assert.equal(new URL(url).pathname,'/v1/role-order');assert.deepEqual(Object.keys(JSON.parse(o.body)).sort(),['id','role']);return runRole({req:new Request('https://private.invalid/v1/role-order',{method:'POST',headers:{'content-type':'application/json','x-scc-bridge-auth':key},body:o.body}),env,ledger,now:()=>t,fetcher:provider})}});
assert.equal((await r('analyst',token)).provider,'groq');assert.equal(calls,1);
const triageReq=new Request('https://private.invalid/v1/triage',{method:'POST',headers:{'content-type':'application/json','x-scc-bridge-auth':key},body:JSON.stringify({id:'3'.repeat(32),role:'triage',area:'security',priority:100})});
let q=await runRole({req:triageReq,env,ledger,now:()=>t,fetcher:provider});assert.equal(q.status,429);assert.equal((await q.json()).modelCalls,0);assert.equal(calls,1);
assert.equal(await r('agent',token),null);assert.equal(calls,1);
const retry=await runRole({req:new Request('https://private.invalid/v1/triage',{method:'POST',headers:{'content-type':'application/json','x-scc-bridge-auth':key},body:JSON.stringify({id:'4'.repeat(32),role:'triage',area:'security',priority:100})}),env,ledger,now:()=>t+61000,fetcher:provider});assert.equal(retry.status,200);assert.equal(calls,2);assert.equal(state.daily,2);
console.log('SCC_VERCEL_OIDC_SHARED_QUOTA_CONTRACT_PASS');

import {verifyRoleAccess} from './preview-role-access.mjs';
const secret='c'.repeat(64),digest=Buffer.from(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(secret))).toString('hex'),policy={digest,expiresAt:t+1000};
assert(await verifyRoleAccess('scc-role-v1.'+secret,{now:()=>t,policy}));
for(const value of [secret,'scc-role-v1.'+'d'.repeat(64),'scc-role-v1.'+secret+'x','',token])assert.equal(await verifyRoleAccess(value,{now:()=>t,policy}),false);
assert.equal(await verifyRoleAccess('scc-role-v1.'+secret,{now:()=>t+1000,policy}),false);
let requests=0;
const ok=()=>new Response(JSON.stringify({ok:true,role:'analyst',provider:'groq',order:['coverage','activity','capacity'],modelCalls:1}));
const withFallback={...central,SCC_PREVIEW_CENTRAL_ROLE_ACCESS_KEY:secret};
const recover=client.createCentralRole({env:withFallback,fetcher:async(url,o)=>{
 requests++;assert.equal(url,central.SCC_PREVIEW_CENTRAL_GATEWAY_URL);assert.deepEqual(Object.keys(JSON.parse(o.body)).sort(),['id','role']);
 if(requests===1){assert.equal(o.headers.Authorization,'Bearer '+token);return new Response('{}',{status:401,headers:{'x-scc-auth-layer':'bridge-v4'}})}
 assert.equal(o.headers.Authorization,'Bearer scc-role-v1.'+secret);return ok();
}});
const recovered=await recover('analyst',token);assert.equal(recovered.authMode,'scoped_preview_key');assert.equal(requests,2);
for(const [status,layer] of [[401,'core-rpc'],[403,'bridge-v4'],[502,'bridge-v4']]){
 let count=0;const c=client.createCentralRole({env:withFallback,fetcher:async()=>{count++;return new Response('{}',{status,headers:{'x-scc-auth-layer':layer}})}});
 await assert.rejects(()=>c('analyst',token),new RegExp('model_http_'+status));assert.equal(count,1);
}
let n=0;const quota=client.createCentralRole({env:withFallback,fetcher:async()=>{n++;return new Response('{}',{status:429})}});assert.equal(await quota('analyst',token),null);assert.equal(n,1);
await assert.rejects(()=>client.createCentralRole({env:{...withFallback,VERCEL_ENV:'production'},fetcher:()=>{throw Error('should_not_call')}})('analyst',token),/identity_unavailable/);
console.log('SCC_PREVIEW_SCOPED_AUTH_FALLBACK_CONTRACT_PASS');

const status=async(tok)=>inspectVercel(tok,{now:()=>t,fetcher:async()=>new Response(JSON.stringify({keys:[jwk]}))});
assert.deepEqual(await status(token),{ok:true,stage:'verified'});assert.deepEqual(await status(await sign({environment:'production'})),{ok:false,stage:'environment'});assert.deepEqual(await status(await sign({aud:'wrong'})),{ok:false,stage:'audience'});assert.deepEqual(await status(await sign({exp:sec-1})),{ok:false,stage:'expired'});assert.deepEqual(await status(await sign({nbf:null})),{ok:false,stage:'time_claims'});assert.deepEqual(await inspectVercel(token,{now:()=>t,fetcher:async()=>{throw Error('secret')}}),{ok:false,stage:'jwks_fetch'});console.log('SCC_RUNTIME_OIDC_DIAGNOSTIC_CONTRACT_PASS');

// Observed Vercel Preview lifetime is 7200 seconds. Reject longer lifetimes and stale presentations.
assert(await verify(await sign({exp:sec+7200})));
assert.equal(await verify(await sign({exp:sec+43200})),false);
assert.equal(await verify(await sign({iat:sec-3661,nbf:sec-3661,exp:sec+3539})),false);
assert.equal(await verify(await sign({nbf:sec+20})),false);
console.log('SCC_VERCEL_OBSERVED_7200S_LIFETIME_CONTRACT_PASS');
