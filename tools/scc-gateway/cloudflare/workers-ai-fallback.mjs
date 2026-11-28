import {retryUntil} from './quota-core.mjs';
export const providerId='cloudflare/ai',model='@cf/ibm-granite/granite-4.0-h-micro';
export function eligible(env){return env.SCC_CF_AI_FREE_CONFIRMED==='true'&&typeof env.AI?.run==='function';}
const order=['coverage','activity','capacity'];
// Accept only known provider envelope shapes; the exact role schema is checked below.
export function extractStructured(r,triage){
 if(!r||typeof r!=='object'||Array.isArray(r)||r.success===false||r.error||(Array.isArray(r.errors)&&r.errors.length))return null;
 const b=r.success===true?r.result:(r.result&&typeof r.result==='object'?r.result:r);
 if(!b||typeof b!=='object'||Array.isArray(b)||b.error)return null;
 const c=b.choices?.[0];
 if(c?.finish_reason==='content_filter'||c?.message?.refusal)return null;
 const direct=Object.keys(b).sort().join(',')===(triage?'finding,next':'order')?b:null;
 return b.response??c?.message?.parsed??c?.message?.content??direct;
}
// No external request can choose the model, prompt, tools or token ceiling.
export async function workersAi({input,env,ledger,now=Date.now}){
 if(!eligible(env))return {ok:false,calls:0,reason:'disabled'};
 const t=now(),q=ledger.reserve(providerId,t);
 if(!q.ok)return {ok:false,calls:0,reason:'quota',retryAt:q.retryAt};
 const triage=input.role==='triage';
 const messages=[
 {role:'system',content:triage?'Return only JSON with finding (dependency, implementation, configuration, unknown) and next (scoped_fixture_required, manual_review). No commands or code.':'Return only JSON with order, a permutation of coverage, activity, capacity. Do not include any other fields.'},
 {role:'user',content:triage?JSON.stringify({area:input.area,priority:input.priority,regressionFailed:true}):input.role==='analyst'?'Rank generic anonymous dashboard analysis sections.':'Rank generic anonymous dashboard follow-up sections.'}
 ];
 try{
  const schema=triage?{type:'object',properties:{finding:{type:'string',enum:['dependency','implementation','configuration','unknown']},next:{type:'string',enum:['scoped_fixture_required','manual_review']}},required:['finding','next'],additionalProperties:false}:{type:'object',properties:{order:{type:'array',items:{type:'string',enum:order},minItems:3,maxItems:3,uniqueItems:true}},required:['order'],additionalProperties:false};
  const r=await env.AI.run(model,{messages,response_format:{type:'json_schema',json_schema:schema},max_tokens:128,temperature:0.1,stream:false});
  const raw=extractStructured(r,triage);if(raw==null||typeof raw!=='object'&&typeof raw!=='string')return {ok:false,calls:1,reason:'response_missing'};
  let x;try{if(typeof raw==='string'){if(raw.length>1024)return {ok:false,calls:1,reason:'response_limit'};x=JSON.parse(raw.trim().replace(/^\x60\x60\x60(?:json)?\s*([\s\S]*?)\s*\x60\x60\x60$/i,'$1'))}else{x=raw;if(JSON.stringify(x).length>1024)return {ok:false,calls:1,reason:'response_limit'}}}catch{return {ok:false,calls:1,reason:'response_parse'}}

  if(triage){
   if(!x||Object.keys(x).sort().join(',')!=='finding,next'||!['dependency','implementation','configuration','unknown'].includes(x.finding)||!['scoped_fixture_required','manual_review'].includes(x.next))return {ok:false,calls:1,reason:'invalid'};
   return {ok:true,calls:1,value:{finding:x.finding,next:x.next}};
  }
  if(!x||Object.keys(x).join(',')!=='order'||!Array.isArray(x.order)||x.order.length!==3||new Set(x.order).size!==3||!x.order.every(k=>order.includes(k)))return {ok:false,calls:1,reason:'invalid'};
  return {ok:true,calls:1,value:{order:x.order}};
 }catch(e){
  const code=Number(e?.code),status=Number(e?.status);
  if(code===3036||status===429){const until=retryUntil(null,now());ledger.block(providerId,until);return {ok:false,calls:1,reason:'quota',retryAt:until}}
  return {ok:false,calls:1,reason:[400,401,403,404,500,502,503].includes(status)?'http_'+status:'unavailable'};
 }
}
