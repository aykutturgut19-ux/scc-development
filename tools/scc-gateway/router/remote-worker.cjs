'use strict';
const policy=require('../worker-identity.json');
const endpoint='https://scc-master-dashboard-integration-cyssa64sz-aykutturgut19-5511.vercel.app/api/worker';
async function runRemote(role,{env=process.env,fetcher=fetch,url=endpoint}={}){
 if(!['developer','analyst','agent','auditor'].includes(role))throw Error('unknown_role');
 if(env.GITHUB_ACTIONS!=='true'||env.GITHUB_REPOSITORY!==policy.repository||env.GITHUB_REF!==policy.ref)throw Error('runner_scope_denied');
 if(!/^https:\/\/scc-master-dashboard-integration-[a-z0-9]+-aykutturgut19-5511\.vercel\.app\/api\/worker$/.test(url))throw Error('endpoint_denied');
 const request=new URL(env.ACTIONS_ID_TOKEN_REQUEST_URL||'');if(request.protocol!=='https:'||!request.hostname.endsWith('.actions.githubusercontent.com'))throw Error('oidc_endpoint_denied');
 request.searchParams.set('audience',policy.audience);
 const t=await fetcher(request,{headers:{Authorization:'Bearer '+env.ACTIONS_ID_TOKEN_REQUEST_TOKEN},redirect:'error',signal:AbortSignal.timeout(10000)});if(!t.ok)throw Error('oidc_http_'+t.status);
 const token=(await t.json()).value;if(typeof token!=='string'||!token)throw Error('oidc_token_missing');
 const r=await fetcher(url,{method:'POST',headers:{Authorization:'Bearer '+token,'x-vercel-trusted-oidc-idp-token':token,'Content-Type':'application/json'},body:JSON.stringify({role}),redirect:'manual',signal:AbortSignal.timeout(65000)});
 if(!r.ok){let e;try{e=(await r.json()).error}catch{}throw Error('gateway_http_'+r.status+(/^[a-z_0-9]{1,50}$/.test(e||'')?'_'+e:''));}
 const j=await r.json();if(j.ok!==true||j.role!==role||j.model!=='openrouter/free'||j.modelAnswered!==true||j.productionWrites!==false||(['analyst','agent'].includes(role)&&(!j.notionRead||!j.metricsRead)))throw Error('gateway_contract_failed');
 return j;
}
module.exports={runRemote};
