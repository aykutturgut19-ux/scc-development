'use strict';
const crypto=require('node:crypto');
const {runRole}=require('../../../../../scc-gateway/notion-role-runtime.cjs');
const {config,complete}=require('../../../../../scc-gateway/router/index.cjs');
function authorized(header,token){
 const a=Buffer.from(String(header||'')),b=Buffer.from('Bearer '+token);
 return a.length===b.length&&crypto.timingSafeEqual(a,b);
}
function publicError(e){
 const x=String(e?.message||'');
 if(/^model_http_(401|403)$/.test(x))return 'model_auth_failed';
 if(/^model_http_429$/.test(x))return 'model_rate_limited';
 if(/^(free_tier_not_confirmed|free_model_not_verified|free_model_not_configured|model_not_configured|freellmapi_endpoint_missing)$/.test(x))return 'model_not_configured';
 if(/^(notion_|vault_)/.test(x))return 'notion_read_failed';
 if(/^metrics_/.test(x))return 'metrics_unavailable';
 return 'analysis_unavailable';
}
function createHandler({env=process.env,fetcher=(...args)=>fetch(...args),roleRunner=runRole,completeModel=complete}={}){
 return async(req,res)=>{
  res.setHeader('Cache-Control','private, no-store');res.setHeader('Content-Type','application/json; charset=utf-8');
  const token=env.AI_AGENT_ACCESS_TOKEN;let configured=false;
  try{const c=config(env);configured=Boolean(c.key&&token&&(c.provider==='litellm'||c.freeConfirmed===true));}catch{}
  if(req.method==='GET')return res.status(200).json({ok:true,configured});
  if(req.method!=='POST')return res.status(405).json({ok:false,error:'method_not_allowed'});
  const role=req.body?.role;
  if(role!==undefined&&!['analyst','agent'].includes(role))return res.status(400).json({ok:false,error:'invalid_role'});
  if(!token||(!role&&!configured))return res.status(503).json({ok:false,error:'not_configured'});
  if(!authorized(req.headers?.authorization,token))return res.status(401).json({ok:false,error:'unauthorized'});
  const question=String(req.body?.question||'').trim();
  if(!question||question.length>600)return res.status(400).json({ok:false,error:'invalid_question'});
  try{
   const source=await fetcher('https://scc-unified-dashboard-v5.vercel.app/api/metrics',{signal:AbortSignal.timeout(18000),cache:'no-store',redirect:'error'});
   if(!source.ok)throw Error('metrics_unavailable');const m=await source.json();if(!m.ok)throw Error('metrics_invalid');
   const number=v=>Number.isSafeInteger(v)&&v>=0?v:null;
   const totals={counts:Object.fromEntries(['visits','trials','samples'].map(k=>[k,number(m.counts?.[k])])),completed:number(m.completed),periodVisits:number(m.periodVisits),monthly:Array.from({length:7},(_,i)=>number(m.monthly?.[i]))};
   const result=role?await roleRunner({role,question,aggregates:totals,env,fetcher}):await completeModel({role:'analyst',question,aggregates:totals,env,fetchImpl:fetcher});
   if(!result?.answer)throw Error('empty_answer');
   return res.status(200).json({ok:true,answer:result.answer,...(role?{source:result.source,role}:{})});
  }catch(e){return res.status(502).json({ok:false,error:publicError(e)});}
 };
}
module.exports=createHandler();
module.exports.createHandler=createHandler;
