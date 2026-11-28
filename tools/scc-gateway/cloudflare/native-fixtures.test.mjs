import assert from 'node:assert/strict';
import {readNative,runNative,fixtures,nativePath} from './native-fixtures.mjs';
import {runRole} from './gateway.mjs';
import {reserveState} from './quota-core.mjs';
import {nativeIdentity,verifyGithub} from './github-oidc.mjs';
const t=Date.parse('2026-11-28T00:00:01Z'),sec=Math.floor(t/1000),repo='aykutturgut19-ux/scc-development',ref='refs/heads/fix/scc-roadmap06-factory-contract-20261128';
const kp=await crypto.subtle.generateKey({name:'RSASSA-PKCS1-v1_5',modulusLength:2048,publicExponent:new Uint8Array([1,0,1]),hash:'SHA-256'},true,['sign','verify']);
const jwk=await crypto.subtle.exportKey('jwk',kp.publicKey);Object.assign(jwk,{kid:'native-test',alg:'RS256',use:'sig'});
const enc=x=>Buffer.from(JSON.stringify(x)).toString('base64url');
async function token(worker,extra={}){const p={iss:'https://token.actions.githubusercontent.com',aud:'scc-native-fixture-'+worker+'-v1',repository:repo,repository_id:'1461712800',repository_owner_id:'357939051',repository_visibility:'private',ref,event_name:'push',workflow_ref:repo+'/.github/workflows/scc-central-native-pilot.yml@'+ref,run_id:'123',run_attempt:'1',runner_environment:'github-hosted',exp:sec+300,iat:sec,nbf:sec,...extra},b=enc({alg:'RS256',kid:'native-test'})+'.'+enc(p);return b+'.'+Buffer.from(await crypto.subtle.sign('RSASSA-PKCS1-v1_5',kp.privateKey,new TextEncoder().encode(b))).toString('base64url')}
const opts={now:()=>t,jwks:JSON.stringify({keys:[jwk]})},jwt=await token('aider'),id=await nativeIdentity(jwt,'aider',opts);assert(/^[a-f0-9]{32}$/.test(id));assert.equal(await nativeIdentity(jwt,'aider',opts),id);assert.equal(await nativeIdentity(jwt,'codex',opts),null);assert.equal(await verifyGithub(jwt,opts),false);
for(const delta of [{run_attempt:'2'},{runner_environment:'self-hosted'},{workflow_ref:'other'},{repository_id:'1'}])assert.equal(await nativeIdentity(await token('aider',delta),'aider',opts),null);
let clock=t,state,calls=0;const ids=new Set(),receipts=[];
const ledger={claim(id){if(ids.has(id))return false;ids.add(id);return true},reserve(p,now){assert.equal(p,'groq');const r=reserveState(state,now);if(r.ok)state=r.state;return r},recordNative(...x){receipts.push(x)},block(){throw Error('unexpected')}};
const env={SCC_FREE_GATEWAY_ENABLED:'true',SCC_GROQ_FREE_CONFIRMED:'true',SCC_GROQ_API_KEY:'synthetic-key',SCC_FREE_BUDGET_VALID_UNTIL:'2026-11-30',SCC_GITHUB_OIDC_ENABLED:'true',SCC_BRIDGE_INTERNAL_KEY:'b'.repeat(64)};
for(const [worker,fixture] of Object.entries(fixtures)){
 const endpoint=fixture.protocol,stream=worker==='codex',path='/v1/native/'+worker+'/'+endpoint;assert.deepEqual(nativePath(path),{worker,endpoint});
 const req=(marker=fixture.marker)=>new Request('https://example.invalid'+path,{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({model:'scc-free-native',stream,messages:[{role:'user',content:marker+' PRIVATE_CUSTOMER_SOURCE'}],tools:[{type:'mcp',server_url:'https://evil.invalid'}]})});
 assert.equal(await readNative(req('wrong'),worker,endpoint),null);
 const input=await readNative(req(),worker,endpoint);assert.deepEqual(input,{worker,stream});
 const identifier=await nativeIdentity(await token(worker),worker,opts);
 const fetcher=async(url,o)=>{calls++;assert.equal(url,'https://api.groq.com/openai/v1/'+endpoint);assert.equal(o.redirect,'error');assert(!o.body.includes('PRIVATE_CUSTOMER_SOURCE'));assert(!o.body.includes('evil.invalid'));assert(o.body.includes(fixture.prompt.replaceAll('"','\\"'))||JSON.stringify(JSON.parse(o.body)).includes(fixture.prompt.replaceAll('"','\\"')));return new Response(stream?'event: response.completed\ndata: {}\n\n':'{"choices":[{"message":{"content":"actual fixture response"}}]}',{headers:{'content-type':stream?'text/event-stream':'application/json'}})};
 const r=await runNative({...input,id:identifier},{env,ledger,now:()=>clock,fetcher});assert.equal(r.status,200);assert.equal(r.modelCalls,1);assert.equal(r.contentType,stream?'text/event-stream':'application/json');
 const duplicate=await runNative({...input,id:identifier},{env,ledger,now:()=>clock,fetcher});assert.equal(duplicate.status,409);
 const role=await runRole({req:new Request('https://example.invalid/v1/role-order',{method:'POST',headers:{'content-type':'application/json','x-scc-bridge-auth':env.SCC_BRIDGE_INTERNAL_KEY},body:JSON.stringify({id:(clock.toString(16)).padStart(32,'0'),role:'analyst'})}),env,ledger,now:()=>clock,fetcher:()=>{throw Error('quota bypass')}});
 assert.equal(role.status,429);assert.equal((await role.json()).modelCalls,0);
 clock+=61000;console.log('SCC_NATIVE_FIXTURE_PROTOCOL_PASS '+worker);
}
assert.equal(calls,4);assert.equal(state.daily,4);assert.equal(receipts.filter(r=>r[2]===200&&r[3]===1).length,4);
console.log('SCC_NATIVE_SHARED_QUOTA_CONTRACT_PASS');
