'use strict';
// Compatibility policy for the offline discovery branch. It does NOT grant model access.
// The live central gateway owns provider entitlement, credentials, quotas and inference.
const MODELS=Object.freeze(['openai/gpt-oss-120b','openai/gpt-oss-20b']);
const CENTRAL_ONLY=true;
function authorized(){throw Error('central_gateway_required')}
function selectAvailable(rows){
 if(!Array.isArray(rows)||rows.length>4096)throw Error('invalid_catalog');
 const ids=new Set(rows.filter(x=>x&&typeof x==='object'&&typeof x.id==='string').map(x=>x.id));
 return MODELS.filter(x=>ids.has(x)).map(x=>'groq/'+x);
}
async function preflight(env,readOfflineCatalog){
 if(typeof readOfflineCatalog!=='function')throw Error('central_gateway_required');
 // No URL, secret, fetch or automatic provider call. Fixture metadata is not account evidence.
 const x=await readOfflineCatalog();
 if(x?.scope!=='offline_fixture'||x.modelCalls!==0||!Array.isArray(x.data))throw Error('offline_catalog_required');
 const models=selectAvailable(x.data);if(!models.length)throw Error('groq_allowed_models_unavailable');
 return {models,scope:'offline_fixture',dispatchAllowed:false,modelCalls:0};
}
if(require.main===module){console.error('central_gateway_required');process.exitCode=1}
module.exports={MODELS,CENTRAL_ONLY,authorized,selectAvailable,preflight};
