'use strict';
const crypto=require('node:crypto');
const {readFactoryContext}=require('../../../../../scc-gateway/notion-role-runtime.cjs');
const {notionId}=require('../../../../../scc-gateway/factory-context.cjs');
function equal(a,b){const x=Buffer.from(String(a||'')),y=Buffer.from(String(b||''));return x.length===y.length&&x.length>0&&crypto.timingSafeEqual(x,y)}
function createHandler({env=process.env,read=readFactoryContext}={}){
 return async(req,res)=>{
  res.setHeader('Cache-Control','private, no-store');res.setHeader('X-Content-Type-Options','nosniff');res.setHeader('Referrer-Policy','no-referrer');
  // This route is preview-only and must be explicitly enabled AFTER Vercel Authentication / All Deployments is verified.
  const host=req.headers?.host,canonical=env.VERCEL_URL;
  if(env.VERCEL_ENV!=='preview'||env.SCC_FACTORY_PREVIEW_PROTECTION_CONFIRMED!=='true'||!/^scc-master-dashboard-integration-[a-z0-9-]+-aykutturgut19-5511\.vercel\.app$/.test(canonical||'')||host!==canonical)return res.status(403).json({ok:false,error:'preview_denied'});
  if(req.method!=='POST')return res.status(405).json({ok:false,error:'method_not_allowed'});
  if(req.headers.origin!=='https://'+host||req.headers['sec-fetch-site']&&req.headers['sec-fetch-site']!=='same-origin')return res.status(403).json({ok:false,error:'origin_denied'});
  const nonce=String(req.headers.cookie||'').match(/(?:^|;\s*)__Host-sccai=([a-f0-9]{64})(?:;|$)/)?.[1];
  if(!nonce||!equal(req.headers['x-scc-csrf'],nonce))return res.status(403).json({ok:false,error:'csrf_denied'});
  if(!/^application\/json(?:\s*;|$)/i.test(String(req.headers['content-type']||'')))return res.status(415).json({ok:false,error:'json_required'});
  const id=notionId(req.body?.id);if(!id)return res.status(400).json({ok:false,error:'invalid_factory_id'});
  try{const r=await read({env});const factory=r.byId.get(id);if(!factory)return res.status(404).json({ok:false,error:'factory_not_found'});return res.status(200).json({ok:true,source:'notion_exact_relations',asOf:r.asOf,factory})}catch{return res.status(502).json({ok:false,error:'notion_read_unavailable'})}
 }
}
module.exports=createHandler();module.exports.createHandler=createHandler;
