// Fixed synthetic output adapter. The only executable tool is Pullfrog's local set_output.
export const outputTool='pullfrog_set_output',callId='call_scc_output_v1';
function successContent(x){
 if(typeof x==='string'){try{return successContent(JSON.parse(x))}catch{return false}}
 if(Array.isArray(x))return x.length===1&&x[0]?.type==='text'&&successContent(x[0].text);
 if(x&&typeof x==='object'){
  if(x.success===true&&Object.keys(x).length===1)return true;
  if(x.isError===true)return false;
  if(Array.isArray(x.content))return successContent(x.content);
 }
 return false;
}
export function pullfrogPhase(x){
 if(!Array.isArray(x.messages))return null;
 // Only an actual advertised local set_output tool can receive a model-derived tool call.
 const last=x.messages[x.messages.length-1];
 if(last?.role==='tool'&&last.tool_call_id===callId&&successContent(last.content))return 'ack';
 if(x.tools?.some(t=>t?.type==='function'&&t.function?.name===outputTool)&&!x.messages.some(m=>m?.role==='tool'&&m.tool_call_id===callId))return 'output';
 return null;
}
export function validateFinding(raw){
 try{const x=JSON.parse(raw);return x&&Object.keys(x).join(',')==='finding'&&x.finding==='text_parts'?{finding:x.finding}:null}catch{return null}
}
export function outputResponse({id,stream,now,finding,ack=false}){
 const meta={id:'chatcmpl-scc-'+id,created:Math.floor(now/1000),model:'scc-free-native'};
 const tool={id:callId,type:'function',function:{name:outputTool,arguments:JSON.stringify(finding)}};
 const finish=ack?'stop':'tool_calls',message=ack?{role:'assistant',content:'Structured output submitted.'}:{role:'assistant',content:null,tool_calls:[tool]};
 const body=stream?[
 {...meta,object:'chat.completion.chunk',choices:[{index:0,delta:{role:'assistant',...(ack?{content:message.content}:{tool_calls:[{index:0,...tool}]})},finish_reason:null}]},
 {...meta,object:'chat.completion.chunk',choices:[{index:0,delta:{},finish_reason:finish}]}
 ].map(x=>'data: '+JSON.stringify(x)+'\n\n').join('')+'data: [DONE]\n\n':JSON.stringify({...meta,object:'chat.completion',choices:[{index:0,message,finish_reason:finish}]});
 return {status:200,contentType:stream?'text/event-stream':'application/json',body,modelCalls:ack?0:1};
}
