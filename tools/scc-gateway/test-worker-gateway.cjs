'use strict';
const assert=require('node:assert/strict'),crypto=require('node:crypto');
const {verifyIdentity,claimsOK,createHandler}=require('./worker-gateway.cjs');
const policy=require('./worker-identity.json');
const now=Math.floor(Date.now()/1000),claims={iss:policy.issuer,aud:policy.audience,repository:policy.repository,repository_id:policy.repositoryId,repository_owner_id:policy.ownerId,ref:policy.ref,workflow_ref:policy.workflowRef,sub:'repo:'+policy.repository+':ref:'+policy.ref,event_name:'push',runner_environment:'github-hosted',exp:now+300,iat:now,nbf:now-10};
const {privateKey,publicKey}=crypto.generateKeyPairSync('rsa',{modulusLength:2048});
const encode=x=>Buffer.from(JSON.stringify(x)).toString('base64url');
const jwt=(c,key=privateKey)=>{const b=encode({alg:'RS256',kid:'synthetic'})+'.'+encode(c);return b+'.'+crypto.sign('RSA-SHA256',Buffer.from(b),key).toString('base64url');};
const fetcher=async url=>{assert.equal(url,policy.issuer+'/.well-known/jwks');return new Response(JSON.stringify({keys:[{...publicKey.export({format:'jwk'}),kid:'synthetic',alg:'RS256'}]}));};
(async()=>{assert(claimsOK(claims));const [owner,repo]=policy.repository.split('/');const immutable={...claims,sub:'repo:'+owner+'@'+policy.ownerId+'/'+repo+'@'+policy.repositoryId+':ref:'+policy.ref};assert(claimsOK(immutable));await verifyIdentity(jwt(immutable),fetcher);assert(!claimsOK({...immutable,sub:immutable.sub.replace('@'+policy.repositoryId,'@wrong')}));assert.equal((await verifyIdentity(jwt(claims),fetcher)).aud,policy.audience);
 for(const c of [{...claims,repository_id:'wrong'},{...claims,ref:'refs/heads/main'},{...claims,aud:'wrong'},{...claims,workflow_ref:'wrong'},{...claims,exp:now-1},{...claims,event_name:'pull_request'}])await assert.rejects(()=>verifyIdentity(jwt(c),fetcher));
 const wrong=crypto.generateKeyPairSync('rsa',{modulusLength:2048}).privateKey;await assert.rejects(()=>verifyIdentity(jwt(claims,wrong),fetcher));
 let calls=0;const env={VERCEL_ENV:'preview',VERCEL_URL:'test.vercel.app',SCC_OPENROUTER_API_KEY:'synthetic'};
 const handler=createHandler({env,identity:async t=>{if(t!=='valid')throw Error('denied')},model:async()=>{calls++;return {answer:'test',provider:'openrouter',model:'openrouter/free'}}});
 async function invoke(token,body,host='test.vercel.app'){const o={statusCode:200,setHeader(){},status(n){this.statusCode=n;return this},json(v){this.body=v;return this}};await handler({method:'POST',headers:{host,authorization:'Bearer '+token},body},o);return o;}
 assert.equal((await invoke('invalid',{role:'developer'})).statusCode,401);assert.equal((await invoke('valid',{role:'developer',question:'arbitrary'})).statusCode,400);assert.equal((await invoke('valid',{role:'developer'},'wrong')).statusCode,403);assert.equal(calls,0);assert.equal((await invoke('valid',{role:'developer'})).statusCode,200);assert.equal(calls,1);console.log('SCC_WORKER_OIDC_POLICY_OK');})().catch(e=>{console.error(e);process.exitCode=1});
