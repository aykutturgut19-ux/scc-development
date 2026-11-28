// Fixed synthetic output adapter. The only executable tool is Pullfrog's local set_output.
export const outputTool='pullfrog_set_output',callId='call_scc_output_v1';
// An ack never invokes a provider, and the durable receipt must prove a validated
// output was generated. The client itself independently validates the action output.
// Tool-result envelopes vary by SDK. Do not inspect/store their contents.
export function pullfrogPhase(x){
 if(!Array.isArray(x.messages))return null;
 if(x.messages.some(m=>m?.role==='tool'||m?.role==='assistant'&&m.tool_calls?.some?.(c=>c?.id===callId&&c?.function?.name===outputTool)))return 'ack';
 if(x.tools?.some(t=>t?.type==='function'&&t.function?.name===outputTool))return 'output';
 return null;
}
export function validateFinding(raw){
 try{const x=JSON.parse(raw);return x&&Object.keys(x).join(',')==='finding'&&x.finding==='text_parts'?{finding:x.finding}:null}catch{return null}
}
export function outputResponse({id,stream,now,finding,ack=false}){
 const meta={id:'chatcmpl-scc-'+id,created:Math.floor(now/1000),model:'scc-free-native'};
 const tool={id:callId,type:'function',function:{name:outputTool,arguments:JSON.stringify(finding)}};
 const finish=ack?'stop':'tool_calls',message=ack?{role:'assistant',content:'Model result delivered to output tool. No additional model call.'}:{role:'assistant',content:null,tool_calls:[tool]};
 const body=stream?[
 {...meta,object:'chat.completion.chunk',choices:[{index:0,delta:{role:'assistant',...(ack?{content:message.content}:{tool_calls:[{index:0,...tool}]})},finish_reason:null}]},
 {...meta,object:'chat.completion.chunk',choices:[{index:0,delta:{},finish_reason:finish}]}
 ].map(x=>'data: '+JSON.stringify(x)+'\n\n').join('')+'data: [DONE]\n\n':JSON.stringify({...meta,object:'chat.completion',choices:[{index:0,message,finish_reason:finish}]});
 return {status:200,contentType:stream?'text/event-stream':'application/json',body,modelCalls:ack?0:1};
}
