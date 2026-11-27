'use strict';
const {createPublicKey,verify}=require('node:crypto');
const policy=require('./worker-identity.json');
const {complete,config}=require('./router/index.cjs');
const {runRole}=require('./notion-role-runtime.cjs');
const root='https://scc-unified-dashboard-v5.vercel.app';
const roles=['developer','analyst','agent','auditor'];
function validSubject(s){const [owner,repo]=policy.repository.split('/');return s==='repo:'+policy.repository+':ref:'+policy.ref||s==='repo:'+owner+'@'+policy.ownerId+'/'+repo+'@'+policy.repositoryId+':ref:'+policy.ref;}
function claimsOK(c,now=Math.floor(Date.now()/1000)){
 return c.iss===policy.issuer&&c.aud===policy.audience&&c.repository===policy.repository&&c.repository_id===policy.repositoryId&&c.repository_owner_id===policy.ownerId&&c.ref===policy.ref&&c.workflow_ref===policy.workflowRef&&validSubject(c.sub)&&['push','workflow_dispatch'].includes(c.event_name)&&c.runner_environment==='github-hosted'&&Number.isInteger(c.exp)&&Number.isInteger(c.iat)&&Number.isInteger(c.nbf)&&c.exp>now&&c.nbf<=now+30&&c.iat<=now+30&&c.exp-c.iat<=600&&c.iat>=now-600;
}
async function verifyIdentity(token,fetcher=fetch){
 if(typeof token!=='string'||token.length>12000)throw Error('identity_denied');
 const parts=token.split('.');if(parts.length!==3||parts.some(p=>!/^[A-Za-z0-9_-]+$/.test(p)))throw Error('identity_denied');
 const [h,p,s]=parts;const header=JSON.parse(Buffer.from(h,'base64url')),claims=JSON.parse(Buffer.from(p,'base64url'));
 if(header.alg!=='RS256'||typeof header.kid!=='string'||!claimsOK(claims))throw Error('identity_denied');
 const r=await fetcher(policy.issuer+'/.well-known/jwks',{redirect:'error',signal:AbortSignal.timeout(10000)});if(!r.ok)throw Error('identity_unavailable');
 const keys=(await r.json()).keys;if(!Array.isArray(keys))throw Error('identity_unavailable');
 const key=keys.find(k=>k.kid===header.kid&&k.kty==='RSA'&&(!k.alg||k.alg==='RS256'));
 if(!key||!verify('RSA-SHA256',Buffer.from(h+'.'+p),createPublicKey({key,format:'jwk'}),Buffer.from(s,'base64url')))throw Error('identity_denied');
 return claims;
}
function createHandler({env=process.env,fetcher=fetch,identity=verifyIdentity,model=complete,notionRole=runRole}={}){
 return async(req,res)=>{
 res.setHeader('Cache-Control','private, no-store');res.setHeader('X-Content-Type-Options','nosniff');
 if(env.VERCEL_ENV!=='preview'||req.headers?.host!==env.VERCEL_URL||req.method!=='POST')return res.status(403).json({ok:false,error:'scope_denied'});
 const token=String(req.headers['authorization']||'').match(/^Bearer ([A-Za-z0-9_.-]+)$/)?.[1];
 try{await identity(token,fetcher);}catch{return res.status(401).json({ok:false,error:'identity_denied'});}
 const role=req.body?.role;if(!roles.includes(role)||Object.keys(req.body||{}).some(k=>k!=='role'))return res.status(400).json({ok:false,error:'invalid_task'});
 const freeEnv={...env,SCC_MODEL_PROVIDER:'openrouter',SCC_GATEWAY_URL:'',SCC_FREELLMAPI_URL:''};const cfg=config(freeEnv);
 if(!env.SCC_OPENROUTER_API_KEY||cfg.key!==env.SCC_OPENROUTER_API_KEY||cfg.model!=='openrouter/free')return res.status(503).json({ok:false,error:'free_model_not_configured'});
 try{
 let result,notionRead=false,metricsRead=false;
 if(['analyst','agent'].includes(role)){
 const r=await fetcher(root+'/api/metrics',{redirect:'error',cache:'no-store',signal:AbortSignal.timeout(12000)});if(!r.ok)throw Error('metrics_unavailable');const m=await r.json();if(!m.ok)throw Error('metrics_unavailable');
 const n=v=>Number.isSafeInteger(v)&&v>=0?v:null;
 const aggregates={counts:Object.fromEntries(['visits','trials','samples'].map(k=>[k,n(m.counts?.[k])])),completed:n(m.completed),periodVisits:n(m.periodVisits),monthly:Array.from({length:7},(_,i)=>n(m.monthly?.[i]))};metricsRead=true;
 result=await notionRole({role,question:role==='analyst'?'Sayısal CRM özetini değerlendir, eksik veriyi belirt.':'Sayısal CRM özetinden salt okunur sonraki adımları öner.',aggregates,env:freeEnv,fetcher,model:async a=>{notionRead=Object.values(a.aggregates.notionSearch.searchEvidence).some(x=>x.searchHits>0);return model(a);}});
 }else{
 result=await model({role,question:role==='developer'?'Sentetik bir API için eksik sayı değerinin sıfır yerine null olarak tutulması konusunda küçük bir iyileştirme öner.':'Sentetik API için kimlik doğrulama, eksik veri ve regresyon testlerini değerlendir.',aggregates:{synthetic:true,visits:3,completed:2},env:freeEnv,fetchImpl:fetcher});
 }
 if(!result.answer||(['analyst','agent'].includes(role)&&!notionRead))throw Error('incomplete_result');
 return res.status(200).json({ok:true,role,provider:result.provider,model:result.model,modelAnswered:true,metricsRead,notionRead,productionWrites:false,scope:['analyst','agent'].includes(role)?'real_aggregate_read':'synthetic_review'});
 }catch(e){const x=String(e.message);return res.status(502).json({ok:false,role,error:/^(model_http_\d{3}|notion_http_\d{3}|metrics_unavailable|incomplete_result|vault_refresh_locked)$/.test(x)?x:'worker_failed'});}
 };
}
module.exports={createHandler,claimsOK,verifyIdentity,validSubject};
