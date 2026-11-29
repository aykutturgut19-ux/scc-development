// Server-owned, fixed-template transports. No caller-supplied prompt, endpoint, key or tools.
import {fixtures} from '../cloudflare/native-fixtures.mjs';
import {extractStructured} from '../cloudflare/workers-ai-fallback.mjs';
import {costFor} from '../capacity2/engine.mjs';
const models={groq:'openai/gpt-oss-120b','cloudflare/ai':'@cf/ibm-granite/granite-4.0-h-micro','openrouter/free':'openrouter/free'};
const exact=(v,k)=>v&&typeof v==='object'&&!Array.isArray(v)&&Object.keys(v).sort().join(',')===k.slice().sort().join(',');
const number=x=>Number.isSafeInteger(x)&&x>=0;
const base=Object.freeze({input:512,output:128});
export const bounds=base;
const parse=x=>{if(typeof x!=='string'||x.length>2048)return null;try{return JSON.parse(x)}catch{return null}};
const rank=['coverage','activity','capacity'];
export function template(job){
 if(job.classification==='private'||!['synthetic','public'].includes(job.classification))throw Error('private_scope');
 if(job.kind==='native'&&job.classification==='synthetic'&&Object.hasOwn(fixtures,job.role)){
  const f=fixtures[job.role];const check=x=>job.role==='aider'?x?.trim()==='SCC_NATIVE_AIDER_OK':job.role==='codex'?x?.trim()==='SCC_NATIVE_CODEX_OK':job.role==='pullfrog'?exact(parse(x),['finding'])&&parse(x).finding==='text_parts':exact(parse(x),['checkStatus','setRun'])&&parse(x).checkStatus==='pass'&&parse(x).setRun===true;
  return {prompt:f.prompt,check};
 }
 if(job.kind==='ranking'&&['analyst','agent','reviewer','auditor'].includes(job.role))return {prompt:'Synthetic anonymous ranking. Return only JSON {"order":["coverage","activity","capacity"]} with each label once in your chosen order.',check:x=>{const y=parse(x);return exact(y,['order'])&&Array.isArray(y.order)&&y.order.length===3&&new Set(y.order).size===3&&y.order.every(v=>rank.includes(v))}};
 // Public-only fixed scientific topic; no corpus content, unpublished recipe or free text.
 if(job.kind==='research'&&job.classification==='public'&&['researcher','formulator','reviewer','analyst'].includes(job.role))return {prompt:'Public scientific method exercise. Classify the question: does cement grinding aid performance require controlled laboratory and industrial validation? Return only JSON {"needsValidation":true}.',check:x=>exact(parse(x),['needsValidation'])&&parse(x).needsValidation===true};
 throw Error('unsupported_template');
}
function retry(h,now){const s=h?.get?.('retry-after');if(typeof s==='string'&&/^\d{1,7}$/.test(s))return now+Math.max(1000,Number(s)*1000);const t=Date.parse(s||'');return Number.isFinite(t)&&t>now?t:now+600000}
async function boundedJson(r){if(!r.body)return null;const reader=r.body.getReader();let n=0,s='';const d=new TextDecoder();try{while(true){const v=await reader.read();if(v.done)break;n+=v.value.byteLength;if(n>65536){await reader.cancel();return null}s+=d.decode(v.value,{stream:true})}s+=d.decode();return JSON.parse(s)}catch{return null}}
function measured(usage,b){const i=usage?.prompt_tokens??usage?.input_tokens??usage?.promptTokenCount,o=usage?.completion_tokens??usage?.output_tokens??usage?.candidatesTokenCount;const total=usage?.total_tokens??usage?.totalTokenCount;if(!number(i)||!number(o))return {known:false,overflow:false};return {known:true,overflow:i>b.input||o>b.output||number(total)&&total>b.input+b.output,input:i,output:o};}
function response(job,value,usage,cost){const m=measured(usage,job.bounds);if(cost===false)return {status:502,costNonzero:true};if(!m.known)return {status:502};if(m.overflow)return {status:502,usageOverflow:true};return {status:200,verified:template(job).check(typeof value==='string'?value:JSON.stringify(value)),usage:{input:m.input,output:m.output}};}
export function createTransports({env,fetcher=fetch,authorize,clock=Date.now}){
 if(typeof authorize!=='function')throw Error('activation_gate_required');
 const send=async job=>{
  if(!job||!Object.hasOwn(job,'provider')||!await authorize(job))return {status:503};
  const p=job.provider,b=job.bounds;if(!exact(b,['input','output'])||b.input!==base.input||b.output!==base.output||job.classification==='private')return {status:400};
  if(p==='gemini'&&(job.classification!=='public'||job.kind!=='research'||!/^gemini-[a-z0-9.-]+$/.test(job.model)))return {status:403};
  if(p!=='gemini'&&(!Object.hasOwn(models,p)||job.model!==models[p]))return {status:403};
  const t=template(job);if(new TextEncoder().encode(t.prompt).length+160>b.input)return {status:400}; // conservative bounded envelope; provider usage is checked again
  const start=clock();let r,j;
  try{
   if(p==='cloudflare/ai'){
    if(typeof env.AI?.run!=='function')return {status:503};
    j=await env.AI.run(job.model,{messages:[{role:'user',content:t.prompt}],max_tokens:b.output,temperature:0,stream:false});
    const raw=extractStructured(j,false)??j?.response??j?.choices?.[0]?.message?.content??j?.result?.response;
    return response(job,raw,j?.usage??j?.result?.usage,true);
   }
   let url,key,body,headers;
   if(p==='groq'||p==='openrouter/free'){
    url=p==='groq'?'https://api.groq.com/openai/v1/chat/completions':'https://openrouter.ai/api/v1/chat/completions';
    key=p==='groq'?env.SCC_GROQ_API_KEY:env.SCC_OPENROUTER_API_KEY;if(!key)return {status:503};
    body={model:job.model,messages:[{role:'user',content:t.prompt}],temperature:0,stream:false,max_tokens:b.output};
    if(p==='groq'){body.max_completion_tokens=b.output;delete body.max_tokens;}
    else Object.assign(body,{provider:{max_price:{prompt:0,completion:0},data_collection:'deny',zdr:true,allow_fallbacks:false},usage:{include:true}});
    headers={Authorization:'Bearer '+key,'Content-Type':'application/json'};
   }else if(p==='gemini'){
    if(!env.SCC_GEMINI_API_KEY)return {status:503};
    url='https://generativelanguage.googleapis.com/v1beta/models/'+job.model+':generateContent';
    body={contents:[{parts:[{text:t.prompt}]}],generationConfig:{maxOutputTokens:b.output,temperature:0,responseMimeType:'application/json'}};
    headers={'x-goog-api-key':env.SCC_GEMINI_API_KEY,'Content-Type':'application/json'};
   }else return {status:403};
   r=await fetcher(url,{method:'POST',redirect:'error',headers,body:JSON.stringify(body),signal:AbortSignal.timeout(15000)});
   if(r.status===429)return {status:429,definiteRejection:true,retryAt:retry(r.headers,start)};
   if(!r.ok)return {status:r.status};
   j=await boundedJson(r);if(!j||j.error)return {status:502};
   if(p==='openrouter/free'&&j.usage?.cost!==0)return {status:502,costNonzero:true}; // unknown price is also a stop
   const value=p==='gemini'?j.candidates?.[0]?.content?.parts?.map(x=>x.text||'').join(''):j.choices?.[0]?.message?.content;
   return response(job,value,p==='gemini'?j.usageMetadata:j.usage,true);
  }catch(e){if(p==='cloudflare/ai'&&(Number(e?.code)===3036||Number(e?.status)===429))return {status:429,definiteRejection:true,retryAt:clock()+600000};return {status:0};}
 };
 return send;
}
