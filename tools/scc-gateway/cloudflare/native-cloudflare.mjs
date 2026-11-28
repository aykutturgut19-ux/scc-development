import {eligible,model} from './workers-ai-fallback.mjs';
import {retryUntil} from './quota-core.mjs';
import {outputResponse,validateFinding} from './pullfrog-output.mjs';
// Only fixed, already approved synthetic fixtures, not arbitrary repository content.
const provider='cloudflare/ai';
const fail=(status,error,modelCalls,retryAt)=>({status,error,modelCalls,retryAt});
function value(r){
 if(!r||typeof r!=='object'||r.error||r.success===false||r.errors?.length)return null;
 const b=r.result??r,c=b?.choices?.[0];if(!b||b.error||c?.finish_reason==='content_filter'||c?.message?.refusal)return null;
 const x=b.response??c?.message?.parsed??c?.message?.content;
 try{return typeof x==='string'&&x.length<=1024?JSON.parse(x):x&&typeof x==='object'&&JSON.stringify(x).length<=1024?x:null}catch{return null}
}
function chat(id,now,text,stream){
 const meta={id:'chatcmpl-scc-'+id,created:Math.floor(now/1000),model:'scc-free-native'};
 const body=stream?[
 {...meta,object:'chat.completion.chunk',choices:[{index:0,delta:{role:'assistant',content:text},finish_reason:null}]},
 {...meta,object:'chat.completion.chunk',choices:[{index:0,delta:{},finish_reason:'stop'}]}
 ].map(x=>'data: '+JSON.stringify(x)+'\n\n').join('')+'data: [DONE]\n\n':JSON.stringify({...meta,object:'chat.completion',choices:[{index:0,message:{role:'assistant',content:text},finish_reason:'stop'}]});
 return {status:200,contentType:stream?'text/event-stream':'application/json',body,modelCalls:1};
}
function responses(id,now,text,stream){
 const itemId='msg_'+id,part={type:'output_text',text,annotations:[]};
 const item={id:itemId,type:'message',role:'assistant',status:'completed',content:[part]};
 const response={id:'resp_'+id,object:'response',created_at:Math.floor(now/1000),status:'completed',model:'scc-free-native',output:[item],parallel_tool_calls:false,tools:[],tool_choice:'none'};
 if(!stream)return {status:200,contentType:'application/json',body:JSON.stringify(response),modelCalls:1};
 const events=[
 ['response.created',{response:{...response,status:'in_progress',output:[]}}],
 ['response.output_item.added',{output_index:0,item:{...item,status:'in_progress',content:[]}}],
 ['response.content_part.added',{item_id:itemId,output_index:0,content_index:0,part:{...part,text:''}}],
 ['response.output_text.delta',{item_id:itemId,output_index:0,content_index:0,delta:text}],
 ['response.output_text.done',{item_id:itemId,output_index:0,content_index:0,text}],
 ['response.content_part.done',{item_id:itemId,output_index:0,content_index:0,part}],
 ['response.output_item.done',{output_index:0,item}],
 ['response.completed',{response}]
 ];
 return {status:200,contentType:'text/event-stream',body:events.map(([type,x],sequence_number)=>'event: '+type+'\ndata: '+JSON.stringify({type,sequence_number,...x})+'\n\n').join(''),modelCalls:1};
}
export async function nativeCloudflare({input,env,ledger,now=Date.now,fixture}){
 if(!eligible(env)||env.SCC_CF_NATIVE_FREE_CONFIRMED!=='true')return fail(503,'free_budget_not_confirmed',0);
 const t=now(),q=ledger.reserve(provider,t);if(!q.ok)return fail(429,'free_quota_unavailable',0,q.retryAt);
 const expected=input.worker==='aider'?'SCC_NATIVE_AIDER_OK':input.worker==='codex'?'SCC_NATIVE_CODEX_OK':input.worker==='pullfrog'?'text_parts':'pass';
 const field=input.worker==='pullfrog'?'finding':input.worker==='auditor'?'checkStatus':'answer';
 // Request a scalar structured result from the real provider, independently validate it before protocol adaptation.
 const schema={type:'object',properties:{[field]:{type:'string',enum:[expected]}},required:[field],additionalProperties:false};
 try{
  const raw=await env.AI.run(model,{messages:[{role:'system',content:'Return only JSON with the requested single field; no tools.'},{role:'user',content:fixture.prompt+' Express the answer as JSON with field '+field+'.'}],response_format:{type:'json_schema',json_schema:schema},max_tokens:128,temperature:0,stream:false});
  const x=value(raw);if(!x||Object.keys(x).join(',')!==field||x[field]!==expected)return fail(502,'invalid_structured_output',1);
  if(input.worker==='pullfrog'){const finding=validateFinding(JSON.stringify(x));if(!finding)return fail(502,'invalid_structured_output',1);return outputResponse({id:input.id,stream:input.stream,now:t,finding});}
  const text=input.worker==='auditor'?JSON.stringify({checkStatus:x.checkStatus,setRun:x.checkStatus==='pass'}):x.answer;
  return input.worker==='codex'?responses(input.id,t,text,input.stream):chat(input.id,t,text,input.stream);
 }catch(e){if(Number(e?.code)===3036||Number(e?.status)===429){const until=retryUntil(null,now());ledger.block(provider,until);return fail(429,'free_quota_unavailable',1,until)}return fail(502,'upstream_transport_error',1)}
}
