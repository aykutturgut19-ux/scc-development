'use strict';
/* Non-sensitive integration readiness: configuration presence only. No secrets, IDs or customer data. */
const REQUIRED=['SCC_DASHBOARD_API_TOKEN','SCC_NOTION_TOKEN','SCC_NOTION_VISITS_DATA_SOURCE_ID','SCC_NOTION_TRIALS_DATA_SOURCE_ID','SCC_NOTION_SAMPLES_DATA_SOURCE_ID','SCC_NOTION_CALENDAR_DATA_SOURCE_ID'];
function readiness(env){
 const missing=REQUIRED.filter(k=>!env[k]);
 return {ready:missing.length===0,configured:REQUIRED.length-missing.length,required:REQUIRED.length,missing};
}
module.exports=(req,res)=>{
 res.setHeader('Cache-Control','private, no-store');res.setHeader('X-Content-Type-Options','nosniff');
 if(req.method!=='GET')return res.status(405).json({ok:false,error:'method_not_allowed'});
 const state=readiness(process.env);
 /* Never expose names of secrets or presence details to unauthenticated clients. */
 if(!state.ready)return res.status(503).json({ok:false,ready:false,reason:'integration_not_configured'});
 return res.status(200).json({ok:true,ready:true,reason:'configuration_present_only',liveDataVerified:false});
};
module.exports._test={readiness};
