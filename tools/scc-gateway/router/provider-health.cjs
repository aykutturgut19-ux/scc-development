'use strict';
// No secret, response body or account identifiers are logged. No inference on unverified tiers.
async function probe(env=process.env,fetcher=fetch){
 const out={};
 async function check(name,key,url,headers={},inference=false){
  if(!key){out[name]={configured:false};return;}
  try{const r=await fetcher(url,{method:inference?'POST':'GET',headers:{Authorization:'Bearer '+key,...headers,...(inference?{'Content-Type':'application/json'}:{})},...(inference?{body:JSON.stringify({model:'openrouter/free',messages:[{role:'user',content:'Reply OK only.'}],max_tokens:2048})}:{}),redirect:'error',signal:AbortSignal.timeout(25000)});let generated=false;if(inference&&r.ok){const j=await r.json();const content=j.choices?.[0]?.message?.content;generated=typeof content==='string'?Boolean(content.trim()):Array.isArray(content)&&content.some(x=>x?.type==='text'&&typeof x.text==='string'&&Boolean(x.text.trim()));}out[name]={configured:true,status:r.status,generated};}
  catch{out[name]={configured:true,status:'network_error'};}
 }
 const primary=env.SCC_OPENROUTER_API_KEY,alternate=env.OPENROUTER_API_KEY;
 await check('openrouter',primary||alternate,'https://openrouter.ai/api/v1/chat/completions',{},true);
 if(primary&&alternate&&primary!==alternate)await check('openrouter_alternate',alternate,'https://openrouter.ai/api/v1/chat/completions',{},true);
 await check('groq',env.GROQ_API_KEY||env.SCC_GROQ_API_KEY,'https://api.groq.com/openai/v1/models');
 const gemini=env.GEMINI_API_KEY||env.GOOGLE_API_KEY||env.SCC_GEMINI_API_KEY;
 if(gemini){try{const r=await fetcher('https://generativelanguage.googleapis.com/v1beta/models',{headers:{'x-goog-api-key':gemini},redirect:'error',signal:AbortSignal.timeout(15000)});out.gemini={configured:true,status:r.status};}catch{out.gemini={configured:true,status:'network_error'};}}else out.gemini={configured:false};
 out.freellmapi={configured:Boolean(env.SCC_FREELLMAPI_KEY&&env.SCC_FREELLMAPI_URL),endpointConfigured:Boolean(env.SCC_FREELLMAPI_URL),keyConfigured:Boolean(env.SCC_FREELLMAPI_KEY),status:'cost_policy_unverified'};
 return out;
}
if(require.main===module)probe().then(x=>console.log('SCC_PROVIDER_HEALTH='+JSON.stringify(x))).catch(()=>{console.error('provider_health_error');process.exitCode=1});
module.exports={probe};
