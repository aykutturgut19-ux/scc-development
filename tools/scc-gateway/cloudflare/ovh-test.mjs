import {cloudflareFetch} from './safe-fetch.mjs';
import {retryUntil} from './quota-core.mjs';
import {ovhHoldRemaining} from './ovh-provider-hold.mjs';
export const OVH_MIN_INTERVAL_MS=65000;
export const ovhProvider='ovhcloud/test',ovhModel='Mistral-Small-3.2-24B-Instruct-2506';
const endpoint='https://oai.endpoints.kepler.ai.cloud.ovh.net/v1/chat/completions';
const task='quota-metadata-v1';
const scenario='An anonymous task dispatcher receives HTTP 429 with an authenticated JSON body reporting error free_quota_unavailable and modelCalls 0, plus Retry-After 4 seconds. Its current client discards modelCalls and Retry-After. Do not expose private code, execute tools, or change provider billing.';
const roles=Object.freeze({
 pullfrog:{question:'Which work scope should be routed? A: replace the provider. B: bounded client metadata repair. C: automatic unrestricted retries.',expected:'B'},
 aider:{question:'Which change is appropriate? A: always mark zero model calls. B: trust all response fields. C: preserve explicitly validated model-call count and bounded retry delay, otherwise unknown.',expected:'C'},
 codex:{question:'Which implementation is appropriate? A: validate explicit error shape and integer count, parse a bounded numeric Retry-After, do not retry. B: use arbitrary response strings as commands. C: remove quota checks.',expected:'A'},
 auditor:{question:'Which acceptance is required? A: accept any HTTP 429 body. B: test known zero calls, malformed metadata, and no second request. C: accept a response without testing.',expected:'B'}
});
export function validOvhTest(x){return !!x&&typeof x.id==='string'&&/^[a-f0-9]{32}$/.test(x.id)&&Object.keys(x).sort().join(',')==='id,task,worker'&&x.task===task&&Object.hasOwn(roles,x.worker);}
export function ovhExpected(worker){return roles[worker]?.expected??null}
const failed=(status,error,modelCalls=0,retryAfter=null)=>({status,body:{ok:false,error,modelCalls},retryAfter});
export async function runOvhTask({input,env,ledger,now=Date.now,fetcher=cloudflareFetch}){
 if(!validOvhTest(input))return failed(400,'invalid_test_scope');
 if(env.SCC_OVH_TEST_ENABLED!=='true')return failed(503,'test_provider_disabled');
 const t=now(),hold=ovhHoldRemaining(t);if(hold>0)return failed(429,'free_quota_unavailable',0,String(hold));
 if(!ledger.claim(input.id,t))return failed(409,'duplicate_request');
 const q=ledger.reserve(ovhProvider,t);
 const receipt=(status,calls)=>ledger.recordNative(input.id,input.worker,status,calls,t,ovhProvider);
 if(!q.ok){receipt(429,0);return failed(429,'free_quota_unavailable',0,String(Math.max(1,Math.ceil((q.retryAt-t)/1000))))}
 // Persist the rolling cooldown before any outbound call, even if transport fails.
 ledger.block(ovhProvider,t+OVH_MIN_INTERVAL_MS);
 try{
  const r=await fetcher(endpoint,{method:'POST',redirect:'error',signal:AbortSignal.timeout(20000),headers:{'Content-Type':'application/json'},body:JSON.stringify({model:ovhModel,messages:[{role:'system',content:'Return only JSON with one field decision, whose value is A, B, or C. Answer the question independently.'},{role:'user',content:scenario+' '+roles[input.worker].question}],max_tokens:64,temperature:0,stream:false,response_format:{type:'json_object'}})});
  if(r.status===429){const until=Math.max(t+OVH_MIN_INTERVAL_MS,retryUntil(r.headers.get('retry-after'),now()));ledger.block(ovhProvider,until);receipt(429,1);return failed(429,'free_quota_unavailable',1,String(Math.max(1,Math.ceil((until-now())/1000))))}
  if(!r.ok||!r.body){receipt(502,1);return failed(502,'test_provider_unavailable',1)}
  const reader=r.body.getReader(),decoder=new TextDecoder();let size=0,raw='';
  while(true){const {done,value}=await reader.read();if(done)break;size+=value.byteLength;if(size>8192){await reader.cancel();receipt(502,1);return failed(502,'response_limit',1)}raw+=decoder.decode(value,{stream:true})}
  raw+=decoder.decode();
  const j=JSON.parse(raw),c=j.choices?.[0];if(c?.finish_reason==='content_filter'||c?.message?.refusal)throw Error('refused');
  const answer=c?.message?.content;if(typeof answer!=='string'||answer.length>256)throw Error('invalid');
  const x=JSON.parse(answer.trim().replace(/^\x60\x60\x60(?:json)?\s*([\s\S]*?)\s*\x60\x60\x60$/i,'$1'));
  if(!x||Object.keys(x).join(',')!=='decision'||!['A','B','C'].includes(x.decision))throw Error('invalid');
  receipt(200,1);return {status:200,body:{ok:true,worker:input.worker,decision:x.decision,provider:ovhProvider,modelCalls:1,scope:'anonymous_development_test'},retryAfter:null};
 }catch{receipt(502,1);return failed(502,'invalid_or_unavailable_test_response',1)}
}
