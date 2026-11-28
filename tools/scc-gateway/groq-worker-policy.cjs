'use strict';
const MODELS=Object.freeze(['openai/gpt-oss-120b','openai/gpt-oss-20b']);
function authorized(env){
 if(env.SCC_DEV_GROQ_FREE_CONFIRMED!=='true')throw Error('free_plan_not_confirmed');
 const key=env.GROQ_API_KEY||'';
 if(!/^gsk_[A-Za-z0-9_-]+$/.test(key))throw Error('groq_secret_missing_or_invalid');
 return key;
}
async function preflight(env=process.env,fetcher=fetch){
 const key=authorized(env);
 const r=await fetcher('https://api.groq.com/openai/v1/models',{headers:{Authorization:'Bearer '+key},redirect:'error',signal:AbortSignal.timeout(15000)});
 if(!r.ok)throw Error('groq_auth_http_'+r.status);
 const data=await r.json();
 const ids=new Set((data.data||[]).map(x=>x?.id));
 const available=MODELS.filter(x=>ids.has(x));
 if(!available.length)throw Error('groq_allowed_models_unavailable');
 return {models:available.map(x=>'groq/'+x)};
}
if(require.main===module){
 if(process.argv[2]==='--models'){
  try{authorized(process.env);console.log(MODELS.map(x=>'groq/'+x).join(' '));}catch(e){console.error(e.message);process.exitCode=1;}
 }else preflight().then(r=>console.log('SCC_GROQ_AUTH_OK='+JSON.stringify(r))).catch(e=>{console.error('SCC_GROQ_PREFLIGHT_FAILED='+e.message);process.exitCode=1;});
}
module.exports={MODELS,authorized,preflight};
