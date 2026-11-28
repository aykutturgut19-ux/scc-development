import {cloudflareFetch} from './safe-fetch.mjs';
import {retryUntil,earliestRetry} from './quota-core.mjs';
import {nativeCloudflare} from './native-cloudflare.mjs';
import {eligible as cfEligible} from './workers-ai-fallback.mjs';
import {pullfrogPhase,validateFinding,outputResponse} from './pullfrog-output.mjs';
export const workerNames=Object.freeze(['aider','codex','pullfrog','auditor']);
const model='openai/gpt-oss-120b';
export const fixtures=Object.freeze({
 aider:{marker:'SCC_NATIVE_AIDER_PROBE_V1',protocol:'chat/completions',prompt:'Synthetic Aider connectivity fixture: reply with exactly SCC_NATIVE_AIDER_OK and no Markdown.'},
 codex:{marker:'SCC_NATIVE_CODEX_PROBE_V1',protocol:'responses',prompt:'Synthetic Codex connectivity fixture: reply with exactly SCC_NATIVE_CODEX_OK and no Markdown. Do not call tools.'},
 pullfrog:{marker:'SCC_NATIVE_PULLFROG_PROBE_V1',protocol:'chat/completions',prompt:'Synthetic Pullfrog routing fixture: plain text passed, text parts failed. Return only JSON {"finding":"text_parts"}.'},
 auditor:{marker:'SCC_NATIVE_AUDITOR_PROBE_V1',protocol:'chat/completions',prompt:'Synthetic auditor fixture: a check failed in run 1 and passed in run 2. Return only JSON {"checkStatus":"pass","setRun":true}.'}
});
export function nativePath(path){const m=/^\/v1\/native\/(aider|codex|pullfrog|auditor)\/(chat\/completions|responses|models|receipt)$/.exec(path);return m?{worker:m[1],endpoint:m[2]}:null}
export function validNative(x){return !!x&&typeof x.id==='string'&&/^[a-f0-9]{32}$/.test(x.id)&&workerNames.includes(x.worker)&&typeof x.stream==='boolean'&&(x.worker==='pullfrog'?Object.keys(x).sort().join(',')==='id,phase,stream,worker'&&['output','ack'].includes(x.phase):Object.keys(x).sort().join(',')==='id,stream,worker')}
export async function readNative(req,worker,endpoint){
 if(req.method!=='POST'||fixtures[worker]?.protocol!==endpoint||!/^application\/json(?:;|$)/i.test(req.headers.get('content-type')||''))return null;
 try{
  const reader=req.body.getReader(),decoder=new TextDecoder();let length=0,s='';
  while(true){const {done,value}=await reader.read();if(done)break;length+=value.byteLength;if(length>65536){await reader.cancel();return null}s+=decoder.decode(value,{stream:true})}
  s+=decoder.decode();const x=JSON.parse(s);
  if(!x||typeof x!=='object'||Array.isArray(x)||!['scc-free-native',model].includes(x.model))return null;
  // Do not forward the native payload, messages, tools, file contents, paths or metadata.
  // Only the pre-registered fixture and protocol mode are sent to the private core.
  if(worker==='pullfrog'){const phase=pullfrogPhase(x);return phase==='ack'||(phase==='output'&&s.includes(fixtures[worker].marker))?{worker,stream:x.stream===true,phase}:null}
  if(!s.includes(fixtures[worker].marker))return null;
  return {worker,stream:x.stream===true};
 }catch{return null}
}
const failure=(status,error,modelCalls=0,retryAfter=null)=>({status,contentType:'application/json',body:JSON.stringify({error:{message:error,type:'scc_gateway_error',code:error}}),modelCalls,retryAfter});
export async function runNative(input,{env,ledger,now=Date.now,fetcher=cloudflareFetch}){
 if(!validNative(input))return failure(400,'invalid_native_fixture');
 const t=now(),date=env.SCC_FREE_BUDGET_VALID_UNTIL;
 if(env.SCC_FREE_GATEWAY_ENABLED!=='true'||env.SCC_GROQ_FREE_CONFIRMED!=='true'||typeof env.SCC_GROQ_API_KEY!=='string'||!env.SCC_GROQ_API_KEY.trim()||!/^\d{4}-\d{2}-\d{2}$/.test(date||'')||!Number.isFinite(Date.parse(date+'T00:00:00Z'))||new Date(date+'T00:00:00Z').toISOString().slice(0,10)!==date||date<new Date(t).toISOString().slice(0,10))return failure(503,'free_budget_not_confirmed');
 if(input.worker==='pullfrog'&&input.phase==='ack'){
  const prior=ledger.readNativeReceipt(input.id,'pullfrog',t);if(prior?.status!==200||prior?.modelCalls!==1)return failure(409,'output_not_verified');
  return outputResponse({id:input.id,stream:input.stream,now:t,finding:{finding:'text_parts'},ack:true});
 }
 if(!ledger.claim(input.id,t))return failure(409,'duplicate_request');
 const q=ledger.reserve('groq',t);if(!q.ok){
  if(cfEligible(env)&&env.SCC_CF_NATIVE_FREE_CONFIRMED==='true'){
   const backup=await nativeCloudflare({input,env,ledger,now,fixture:fixtures[input.worker]});
   if(backup.status===200){ledger.recordNative(input.id,input.worker,200,1,t,'cloudflare/ai');return backup;}
   const retryAt=earliestRetry(q.retryAt,backup.retryAt);ledger.recordNative(input.id,input.worker,backup.status,backup.modelCalls,t,'cloudflare/ai');
   return failure(backup.status,backup.error,backup.modelCalls,String(Math.max(1,Math.ceil((retryAt-now())/1000))));
  }
  ledger.recordNative(input.id,input.worker,429,0,t);return failure(429,'free_quota_unavailable',0,String(Math.max(1,Math.ceil((q.retryAt-t)/1000))))}
 const f=fixtures[input.worker],isResponses=f.protocol==='responses';
 const body=isResponses?{model,input:f.prompt,stream:input.stream,max_output_tokens:512,store:false}:{model,messages:[{role:'user',content:f.prompt}],stream:input.worker==='pullfrog'?false:input.stream,max_tokens:512,temperature:0,...(['pullfrog','auditor'].includes(input.worker)?{response_format:{type:'json_object'}}:{})};
 const endpoint='https://api.groq.com/openai/v1/'+f.protocol;
 try{
  const r=await fetcher(endpoint,{method:'POST',redirect:'error',signal:AbortSignal.timeout(25000),headers:{Authorization:'Bearer '+env.SCC_GROQ_API_KEY,'Content-Type':'application/json'},body:JSON.stringify(body)});
  if(r.status===429){const until=retryUntil(r.headers.get('retry-after'),now());ledger.block('groq',until);ledger.recordNative(input.id,input.worker,429,1,t);return failure(429,'free_quota_unavailable',1,String(Math.max(1,Math.ceil((until-now())/1000))))}
  if(!r.ok){ledger.recordNative(input.id,input.worker,502,1,t);return failure(502,'upstream_http_'+r.status,1)}
  const type=r.headers.get('content-type')||'',expected=input.stream&&input.worker!=='pullfrog'?'text/event-stream':'application/json';
  if(!type.toLowerCase().startsWith(expected)||!r.body){ledger.recordNative(input.id,input.worker,502,1,t);return failure(502,'upstream_protocol_invalid',1)}
  const reader=r.body.getReader(),decoder=new TextDecoder();let len=0,out='';
  while(true){const {done,value}=await reader.read();if(done)break;len+=value.byteLength;if(len>131072){await reader.cancel();ledger.recordNative(input.id,input.worker,502,1,t);return failure(502,'upstream_response_limit',1)}out+=decoder.decode(value,{stream:true})}
  out+=decoder.decode();if(!out.trim()){ledger.recordNative(input.id,input.worker,502,1,t);return failure(502,'upstream_empty',1)}
  if(input.worker==='pullfrog'){
   let finding;try{finding=validateFinding(JSON.parse(out).choices?.[0]?.message?.content)}catch{}
   if(!finding){ledger.recordNative(input.id,input.worker,502,1,t);return failure(502,'invalid_structured_output',1)}
   ledger.recordNative(input.id,input.worker,200,1,t);
   return outputResponse({id:input.id,stream:input.stream,now:t,finding});
  }
  ledger.recordNative(input.id,input.worker,200,1,t);
  return {status:200,contentType:expected,body:out,modelCalls:1};
 }catch{ledger.recordNative(input.id,input.worker,502,1,t);return failure(502,'upstream_transport_error',1)}
}
