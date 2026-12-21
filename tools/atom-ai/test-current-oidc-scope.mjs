import assert from 'node:assert/strict';
import {nativeIdentity} from '../scc-gateway/cloudflare/github-oidc.mjs';

const repo='aykutturgut19-ux/scc-development';
const ref='refs/heads/fix/scc-roadmap06-factory-contract-20261128';
const workflow=repo+'/.github/workflows/scc-central-native-pilot.yml@'+ref;
const issuer='https://token.actions.githubusercontent.com';
const now=Date.now();
const sec=Math.floor(now/1000);
const pair=await crypto.subtle.generateKey(
 {name:'RSASSA-PKCS1-v1_5',modulusLength:2048,publicExponent:new Uint8Array([1,0,1]),hash:'SHA-256'},
 true,['sign','verify']
);
const jwk=await crypto.subtle.exportKey('jwk',pair.publicKey);
Object.assign(jwk,{kid:'atom-oidc-contract',alg:'RS256',use:'sig'});
const encode=x=>Buffer.from(JSON.stringify(x)).toString('base64url');
const claims=(worker='aider',extra={})=>({
 iss:issuer,
 aud:'scc-native-fixture-'+worker+'-v1',
 repository:repo,
 repository_id:'1461712800',
 repository_owner_id:'357939051',
 repository_visibility:'private',
 ref,
 event_name:'push',
 workflow_ref:workflow,
 run_id:'50800000000',
 run_attempt:'1',
 runner_environment:'github-hosted',
 exp:sec+300,
 iat:sec,
 nbf:sec-5,
 ...extra
});
async function sign(x){
 const body=encode({alg:'RS256',kid:'atom-oidc-contract'})+'.'+encode(x);
 const sig=await crypto.subtle.sign('RSASSA-PKCS1-v1_5',pair.privateKey,new TextEncoder().encode(body));
 return body+'.'+Buffer.from(sig).toString('base64url');
}
const opts={now:()=>now,jwks:JSON.stringify({keys:[jwk]})};
const good=await sign(claims());
const id=await nativeIdentity(good,'aider',opts);
assert.match(id,/^[a-f0-9]{32}$/);
assert.equal(await nativeIdentity(good,'aider',opts),id);
assert.equal(await nativeIdentity(good,'codex',opts),null);

for(const bad of [
 claims('aider',{ref:'refs/heads/feature/atom-ai-agents-20261221'}),
 claims('aider',{workflow_ref:repo+'/.github/workflows/scc-free-provider-preflight.yml@refs/heads/feature/atom-ai-agents-20261221'}),
 claims('aider',{aud:'scc-native-fixture-codex-v1'}),
 claims('aider',{event_name:'workflow_dispatch'}),
 claims('aider',{run_attempt:'2'}),
 claims('aider',{runner_environment:'self-hosted'}),
 claims('aider',{repository_id:'0'}),
 claims('aider',{exp:sec-1})
]){
 assert.equal(await nativeIdentity(await sign(bad),'aider',opts),null);
}
const parts=good.split('.');
const brokenSignature=(parts[2][0]==='A'?'B':'A')+parts[2].slice(1);
const tampered=parts[0]+'.'+parts[1]+'.'+brokenSignature;
assert.equal(await nativeIdentity(tampered,'aider',opts),null);
console.log('ATOM_CURRENT_NATIVE_OIDC_SCOPE_CONTRACT_PASS');
