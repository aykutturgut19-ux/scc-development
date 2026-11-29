'use strict';
// MR3-01: historical direct-provider health checks must not infer or transmit keys.
async function probe(env=process.env){
 const configured=(...keys)=>keys.some(k=>Boolean(env[k]));
 const held=(present)=>({configured:present,status:'central_account_unverified',generated:false,modelCalls:0});
 const out={openrouter:held(configured('SCC_OPENROUTER_API_KEY','OPENROUTER_API_KEY')),groq:held(configured('GROQ_API_KEY','SCC_GROQ_API_KEY')),gemini:held(configured('GEMINI_API_KEY','GOOGLE_API_KEY','SCC_GEMINI_API_KEY')),freellmapi:{...held(Boolean(env.SCC_FREELLMAPI_KEY&&env.SCC_FREELLMAPI_URL)),endpointConfigured:Boolean(env.SCC_FREELLMAPI_URL),keyConfigured:Boolean(env.SCC_FREELLMAPI_KEY)}};
 if(env.SCC_OPENROUTER_API_KEY&&env.OPENROUTER_API_KEY&&env.SCC_OPENROUTER_API_KEY!==env.OPENROUTER_API_KEY)out.openrouter_alternate=held(true);
 return out;
}
if(require.main===module)probe().then(x=>console.log('SCC_PROVIDER_HEALTH='+JSON.stringify(x))).catch(()=>{console.error('provider_health_error');process.exitCode=1});
module.exports={probe};
