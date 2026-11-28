import assert from 'node:assert/strict';
import {verifyGithub,audience} from './github-oidc.mjs';
import {runRole} from './gateway.mjs';
import client from '../../scc-worker/central-gateway-client.cjs';
import bridge from './bridge.mjs';
const t=Date.parse('2026-11-28T00:00:01Z'),sec=Math.floor(t/1000);
const pair=await crypto.subtle.generateKey({name:'RSASSA-PKCS1-v1_5',modulusLength:2048,publicExponent:new Uint8Array([1,0,1]),hash:'SHA-256'},true,['sign','verify']);
const jwk=await crypto.subtle.exportKey('jwk',pair.publicKey);Object.assign(jwk,{kid:'test',alg:'RS256',use:'sig'});
const claims={iss:'https://token.actions.githubusercontent.com',aud:audience,repository:'aykutturgut19-ux/scc-development',repository_id:'1461712800',repository_owner_id:'357939051',repository_visibility:'private',ref:'refs/heads/fix/scc-roadmap06-factory-contract-20261128',event_name:'push',workflow_ref:'aykutturgut19-ux/scc-development/.github/workflows/scc-cloudflare-gateway-live.yml@refs/heads/fix/scc-roadmap06-factory-contract-20261128',exp:sec+300,iat:sec,nbf:sec};
const enc=x=>Buffer.from(JSON.stringify(x)).toString('base64url');
const sign=async(extra={})=>{const body=enc({alg:'RS256',kid:'test'})+'.'+enc({...claims,...extra});const s=await crypto.subtle.sign('RSASSA-PKCS1-v1_5',pair.privateKey,new TextEncoder().encode(body));return body+'.'+Buffer.from(s).toString('base64url')};
let jwks=0;
const verify=token=>verifyGithub(token,{now:()=>t,fetcher:async(url,o)=>{jwks++;assert.equal(url,'https://token.actions.githubusercontent.com/.well-known/jwks');assert.equal(o.redirect,'error');return new Response(JSON.stringify({keys:[jwk]}))}});
const token=await sign();assert(await verify(token));
assert(await verifyGithub(token,{now:()=>t,jwks:JSON.stringify({keys:[jwk]}),fetcher:()=>{throw Error('must_not_fetch')}}));assert.equal(await verifyGithub(token,{now:()=>t,jwks:'{"keys":[]}'}),false);
for(const extra of [{aud:'other'},{repository_id:'1'},{repository_owner_id:'1'},{ref:'refs/heads/main'},{event_name:'pull_request_target'},{workflow_ref:'other'},{exp:sec-1}])assert.equal(await verify(await sign(extra)),false);
assert.equal(await verify(token.slice(0,-10)+'AAAAAAAAAA'),false);
const env={SCC_GITHUB_OIDC_ENABLED:'true',SCC_FREE_GATEWAY_ENABLED:'true',SCC_FREE_BUDGET_VALID_UNTIL:'2026-11-30',SCC_GROQ_FREE_CONFIRMED:'true',SCC_GROQ_API_KEY:'synthetic-groq'};
let claimed=0,calls=0;
const ledger={claim(){claimed++;return true},reserve(){return {ok:true}},block(){throw Error('unexpected quota')}};
const provider=async(url,o)=>{calls++;assert.equal(url,'https://api.groq.com/openai/v1/chat/completions');const b=JSON.parse(o.body);assert.deepEqual(JSON.parse(b.messages[1].content),{area:'security',priority:100,regressionFailed:true});assert(!o.body.includes('PRIVATE'));return new Response(JSON.stringify({choices:[{message:{content:'{"finding":"configuration","next":"manual_review"}'}}]}))};
const gateway=(url,o)=>runRole({req:new Request(url,o),env,ledger,verify,fetcher:provider,now:()=>t});
const ce={SCC_CENTRAL_GATEWAY_ENABLED:'true',SCC_CENTRAL_GATEWAY_URL:'https://scc-private-gateway-bridge-test.example.workers.dev/v1/triage',SCC_CENTRAL_GATEWAY_OIDC_TOKEN:token};
const r=await client.request({area:'security',priority:100,id:'PRIVATE'},ce,gateway);assert.equal(r.state,'triaged');assert.equal(r.provider,'groq');assert.equal(r.modelCalls,1);assert.equal(r.transport,'central_gateway');assert.equal(calls,1);
const bad=await gateway(ce.SCC_CENTRAL_GATEWAY_URL,{method:'POST',headers:{authorization:'Bearer invalid','content-type':'application/json'},body:'{}'});assert.equal(bad.status,401);assert.equal(claimed,1);
const role=await gateway('https://example.invalid/v1/role-order',{method:'POST',headers:{authorization:'Bearer '+token,'content-type':'application/json'},body:JSON.stringify({id:'1'.repeat(32),role:'analyst'})});assert.equal(role.status,403);assert.equal(calls,1);
assert.throws(()=>client.config({...ce,SCC_CENTRAL_GATEWAY_URL:'https://evil.example/v1/triage'}));
const liveSec=Math.floor(Date.now()/1000),fresh=await sign({iat:liveSec,nbf:liveSec,exp:liveSec+300}),internal='b'.repeat(64);
const benv={...env,SCC_BRIDGE_INTERNAL_KEY:internal,SCC_GITHUB_JWKS_JSON:JSON.stringify({keys:[jwk]}),PRIVATE_GATEWAY:{triage:async(input,proof)=>{assert.equal(proof,internal);assert.equal(Object.keys(input).sort().join(','),'area,id,priority,role');const req=new Request('https://private-gateway.invalid/v1/triage',{method:'POST',headers:{'content-type':'application/json','x-scc-bridge-auth':proof},body:JSON.stringify(input)});const response=await runRole({req,env:{...env,SCC_BRIDGE_INTERNAL_KEY:internal},ledger,verify:()=>{throw Error('no repeated OIDC verification')},fetcher:provider,now:()=>t});return {status:response.status,body:await response.json()}}}};
const payload=JSON.stringify({id:'3'.repeat(32),role:'triage',area:'security',priority:100});
const breq=headers=>new Request(ce.SCC_CENTRAL_GATEWAY_URL,{method:'POST',headers:{'content-type':'application/json',...headers},body:payload});
const denied=await bridge.fetch(breq({'x-scc-bridge-auth':internal}),benv);assert.equal(denied.status,401);
const success=await bridge.fetch(breq({authorization:'Bearer '+fresh,'x-scc-bridge-auth':'fake'}),benv);assert.equal(success.status,200);assert.equal((await success.json()).provider,'groq');assert.equal(calls,2);
console.log('SCC_PRIVATE_BRIDGE_INTERNAL_AUTH_PASS');
const diagnosticRequest=()=>new Request(ce.SCC_CENTRAL_GATEWAY_URL,{method:'POST',headers:{authorization:'Bearer '+token,'content-type':'application/json'},body:JSON.stringify({id:'4'.repeat(32),role:'triage',area:'security',priority:100})});
for(const [fetcher,stage,expected] of [
 [async()=>new Response(JSON.stringify({error:{code:'invalid_api_key',message:'PRIVATE_SECRET'}}),{status:401}),'upstream_http',401],
 [async()=>{throw new TypeError('PRIVATE_SECRET')},'network',undefined],
 [async()=>new Response(JSON.stringify({choices:[{finish_reason:'length',message:{content:''}}]})),'response_parse',undefined]
]){const r=await runRole({req:diagnosticRequest(),env,ledger,verify,fetcher,now:()=>t});assert.equal(r.status,502);const j=await r.json();assert.equal(j.diagnostic.stage,stage);assert.equal(j.diagnostic.status,expected);assert(!JSON.stringify(j).includes('PRIVATE_SECRET'));assert.equal(j.modelCalls,1);}
console.log('SCC_PROVIDER_DIAGNOSTIC_PASS');
console.log('SCC_CENTRAL_OIDC_TRIAGE_CONTRACT_PASS');
