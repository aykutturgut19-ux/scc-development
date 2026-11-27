'use strict';
const {randomBytes,timingSafeEqual}=require('node:crypto');
const {createHandler}=require('../../examples/agency-agents/scc-master-dashboard-integration/phase4/api/ai.js');
const {config}=require('../router/index.cjs');
const productionHost='scc-master-dashboard-integration.vercel.app';
function equal(a,b){const x=Buffer.from(String(a||'')),y=Buffer.from(String(b||''));return x.length===y.length&&x.length>0&&timingSafeEqual(x,y);}
function createPreviewHandler({env=process.env,handlerFactory=createHandler}={}){
 return async(req,res)=>{
  res.setHeader('Cache-Control','private, no-store');res.setHeader('Content-Type','application/json; charset=utf-8');res.setHeader('X-Content-Type-Options','nosniff');res.setHeader('Referrer-Policy','no-referrer');
  // Security perimeter must be Vercel Authentication / All Deployments. No share links on dashboard builds.
  const target=env.VERCEL_ENV,canonical=env.VERCEL_URL,host=req.headers?.host;
  if(!['preview','production'].includes(target)||!/^scc-master-dashboard-integration-[a-z0-9-]+-aykutturgut19-5511\.vercel\.app$/.test(canonical||'')||!(host===canonical||(target==='production'&&host===productionHost)))return res.status(403).json({ok:false,error:'dashboard_host_denied'});
  let configured=false;try{const c=config(env);configured=Boolean(env.SCC_OPENROUTER_API_KEY&&c.key===env.SCC_OPENROUTER_API_KEY&&env.CCI_SUPABASE_SECRET_KEY&&env.SCC_OAUTH_VAULT_KEY?.length>=32&&c.provider==='openrouter'&&c.model==='openrouter/free'&&c.freeConfirmed===true);}catch{}
  if(req.method==='GET'){
   const nonce=randomBytes(32).toString('hex');res.setHeader('Set-Cookie','__Host-sccai='+nonce+'; Secure; HttpOnly; SameSite=Strict; Path=/; Max-Age=900');
   return res.status(200).json({ok:true,configured,session:'vercel_'+target,csrf:nonce});
  }
  if(req.method!=='POST')return res.status(405).json({ok:false,error:'method_not_allowed'});
  if(req.headers?.origin!=='https://'+host||(req.headers['sec-fetch-site']&&req.headers['sec-fetch-site']!=='same-origin'))return res.status(403).json({ok:false,error:'origin_denied'});
  if(!/^application\/json(?:\s*;|$)/i.test(String(req.headers['content-type']||'')))return res.status(415).json({ok:false,error:'json_required'});
  const nonce=(req.headers.cookie||'').match(/(?:^|;\s*)__Host-sccai=([a-f0-9]{64})(?:;|$)/)?.[1];
  if(!nonce||!equal(req.headers['x-scc-csrf'],nonce))return res.status(403).json({ok:false,error:'csrf_denied'});
  if(!['analyst','agent'].includes(req.body?.role))return res.status(400).json({ok:false,error:'invalid_role'});
  if(!configured)return res.status(503).json({ok:false,error:'not_configured'});
  const internal=randomBytes(32).toString('hex');
  return handlerFactory({env:{...env,AI_AGENT_ACCESS_TOKEN:internal}})({...req,headers:{...req.headers,authorization:'Bearer '+internal}},res);
 };
}
module.exports={createPreviewHandler};
