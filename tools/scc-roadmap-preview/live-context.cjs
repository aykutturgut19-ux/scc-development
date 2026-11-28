'use strict';
const {randomBytes,timingSafeEqual}=require('node:crypto');
const {readFactoryContext}=require('./notion-reader.cjs');
const equal=(a,b)=>{const x=Buffer.from(String(a||'')),y=Buffer.from(String(b||''));return x.length===y.length&&x.length>0&&timingSafeEqual(x,y)};
function createHandler({env=process.env,read=readFactoryContext,research={'Kaynak':35,'Bilimsel bulgu':355,'Saha denemesi':7,'Laboratuvar denemesi':4,'Sayısal sonuç':46,'Formülasyon':4}}={}){
 let cache=null,expires=0,pending=null;
 async function get(){if(cache&&Date.now()<expires)return {data:cache,cached:true};if(!pending)pending=(async()=>{const r=await read({env});const factories=[...r.byId.values()].map(f=>({id:f.id,name:f.name,city:f.city||'',supplier:f.supplier,currentProductDose:f.currentProductDose,latest:{visits:f.latest.visits?.date??null,samples:f.latest.samples?[f.latest.samples.date,f.latest.samples.product,f.latest.samples.kg!=null?f.latest.samples.kg+' kg':null].filter(Boolean).join(' · '):null,trials:f.latest.trials?[f.latest.trials.date,f.latest.trials.dose!=null?f.latest.trials.dose+' g/t':f.latest.trials.doseAlternatives].filter(Boolean).join(' · '):null},market:f.market,capacity:f.capacity}));const a=r.audit;cache={mode:'live_notion',asOf:new Date().toISOString(),crm:{'Tesis kaydı':factories.length,'Pazar kaydı':a.market.matched,'Kapasite kaydı':a.capacity.matched,'Ziyaret ilişkisi':a.visits.matched,'Numune ilişkisi':a.samples.matched,'Deneme ilişkisi':a.trials.matched,'Çoklu tesis numunesi':a.samples.ambiguous},research,researchAsOf:'2026-11-28',factories};expires=Date.now()+120000;return cache})().finally(()=>pending=null);return {data:await pending,cached:false}}
 return async(req,res)=>{
 res.setHeader('Cache-Control','private, no-store');res.setHeader('X-Content-Type-Options','nosniff');res.setHeader('Referrer-Policy','no-referrer');
 const host=req.headers.host,canonical=env.VERCEL_URL;
 if(env.VERCEL_ENV!=='preview'||host!==canonical||!/^scc-master-dashboard-integration-[a-z0-9-]+-aykutturgut19-5511\.vercel\.app$/.test(canonical||''))return res.status(403).json({ok:false,error:'preview_denied'});
 if(req.method==='GET'){const nonce=randomBytes(32).toString('hex');res.setHeader('Set-Cookie','__Host-sccread='+nonce+'; Secure; HttpOnly; SameSite=Strict; Path=/; Max-Age=900');return res.status(200).json({csrf:nonce});}
 if(req.method!=='POST'||req.headers.origin!=='https://'+host||req.headers['sec-fetch-site']!=='same-origin'||!/^application\/json(?:\s*;|$)/i.test(req.headers['content-type']||''))return res.status(403).json({ok:false,error:'request_denied'});
 const nonce=String(req.headers.cookie||'').match(/(?:^|;\s*)__Host-sccread=([a-f0-9]{64})(?:;|$)/)?.[1];if(!nonce||!equal(req.headers['x-scc-csrf'],nonce))return res.status(403).json({ok:false,error:'csrf_denied'});
 try{const r=await get();return res.status(200).json({...r.data,cached:r.cached});}catch(e){const m=String(e?.message||'');const error=/^(vault_not_configured|vault_identity_ambiguous|vault_refresh_locked|vault_token_missing|vault_token_invalid|notion_http_[0-9]{3}|vault_http_[0-9]{3}|notion_rows_tool_unavailable|notion_rows_error|notion_rpc_error|notion_rows_incomplete_[a-z]+|notion_page_budget_exhausted|notion_cursor_invalid|incomplete_or_conflicting_[a-z]+)$/.test(m)?m:'notion_read_unavailable';return res.status(502).json({ok:false,error});}
 };
}
module.exports={createHandler};
