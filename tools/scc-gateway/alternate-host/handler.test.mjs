import a from 'node:assert/strict';
import {createHandler} from './handler.mjs';
const t=Date.parse('2026-11-28T16:30:00Z'),sec=Math.floor(t/1000);
const pair=await crypto.subtle.generateKey({name:'RSASSA-PKCS1-v1_5',modulusLength:2048,publicExponent:new Uint8Array([1,0,1]),hash:'SHA-256'},true,['sign','verify']);
const jwk=await crypto.subtle.exportKey('jwk',pair.publicKey);Object.assign(jwk,{kid:'test',alg:'RS256',use:'sig'});
const repo='aykutturgut19-ux/scc-development',ref='refs/heads/fix/scc-roadmap06-factory-contract-20261128';
const github={iss:'https://token.actions.githubusercontent.com',aud:'scc-supabase-probe-triage-v1',repository:repo,repository_id:'1461712800',repository_owner_id:'357939051',repository_visibility:'private',ref,event_name:'push',workflow_ref:repo+'/.github/workflows/scc-alternate-live-oidc.yml@'+ref,exp:sec+300,iat:sec,nbf:sec,run_attempt:'1',run_id:'123',runner_environment:'github-hosted'};
const team='aykutturgut19-5511',project='scc-master-dashboard-integration';
const vercel={iss:'https://oidc.vercel.com/'+team,aud:'https://vercel.com/'+team,sub:'owner:'+team+':project:'+project+':environment:preview',owner:team,owner_id:'team_6wpSLEAfsRAZkNVrMjYqGpoV',project,project_id:'prj_GzuV4gUW2DfIP6qiDNPGiOEvKGAD',environment:'preview',exp:sec+7200,iat:sec,nbf:sec};
const sign=async claims=>{const s=Buffer.from(JSON.stringify({alg:'RS256',kid:'test'})).toString('base64url')+'.'+Buffer.from(JSON.stringify(claims)).toString('base64url');return s+'.'+Buffer.from(await crypto.subtle.sign('RSASSA-PKCS1-v1_5',pair.privateKey,new TextEncoder().encode(s))).toString('base64url')};
let jwks=0,statusReads=0;const handler=createHandler({now:()=>t,statusReader:async()=>{statusReads++;return {active:false,sourceFrozen:false,countersReconciled:false,ovhHoldUntil:1798761600680}},fetcher:async(url,o)=>{jwks++;a(['https://token.actions.githubusercontent.com/.well-known/jwks','https://oidc.vercel.com/'+team+'/.well-known/jwks'].includes(url));a.equal(o.redirect,'error');return new Response(JSON.stringify({keys:[jwk]}))}});
const req=(path,token,body)=>new Request('https://isolated.invalid/functions/v1/scc-central-pilot'+path,{method:'POST',headers:{'content-type':'application/json',...(token?{authorization:'Bearer '+token}:{})},body:JSON.stringify(body)});
const triage={id:'1'.repeat(32),role:'triage',area:'security',priority:100},role={id:'2'.repeat(32),role:'analyst'};
a.equal((await handler(req('/v1/triage','',triage))).status,401);a.equal(jwks,0);a.equal(statusReads,0);
const gt=await sign(github),vt=await sign(vercel);
for(const [path,token,body] of [['/v1/triage',gt,triage],['/v1/role-order',vt,role],['/v1/role-order',vt,{...role,role:'agent'}]]){
 const r=await handler(req(path,token,body));a.equal(r.status,503);const j=await r.json();a.equal(j.oidcVerified,true);a.equal(j.databaseVerified,true);a.equal(j.cutoverActive,false);a.equal(j.modelCalls,0);a(j.ovhHoldSeconds>0);
}
a.equal((await handler(req('/v1/triage',vt,triage))).status,401);
a.equal((await handler(req('/v1/role-order',gt,role))).status,401);
a.equal((await handler(req('/v1/role-order',await sign({...vercel,environment:'production'}),role))).status,401);
a.equal((await handler(req('/v1/triage',gt,{...triage,private:'secret'}))).status,400);
for(const worker of ['aider','codex','pullfrog','auditor']){
 const token=await sign({...github,aud:'scc-supabase-probe-'+worker+'-v1',workflow_ref:repo+'/.github/workflows/scc-alternate-live-oidc.yml@'+ref,run_attempt:'1',run_id:'123',runner_environment:'github-hosted'});
 const r=await handler(req('/v1/native/'+worker+'/probe',token,{}));a.equal(r.status,503);a.equal((await r.json()).modelCalls,0);
 const wrong=worker==='aider'?'codex':'aider';a.equal((await handler(req('/v1/native/'+wrong+'/probe',token,{}))).status,401);
 a.equal((await handler(req('/v1/native/'+worker+'/probe',token,{prompt:'private'}))).status,400);
}
for(const prefix of ['','/scc-central-pilot','/functions/v1/scc-central-pilot']){
 const r=await handler(new Request('https://isolated.invalid'+prefix+'/v1/triage',{method:'POST',headers:{'content-type':'application/json',authorization:'Bearer '+gt},body:JSON.stringify(triage)}));a.equal(r.status,503);
}
console.log('SCC_ALTERNATE_EDGE_SIX_ROLE_OIDC_FAIL_CLOSED_PASS');
