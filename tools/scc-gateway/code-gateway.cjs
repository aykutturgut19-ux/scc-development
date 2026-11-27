'use strict';
const {verifyIdentity}=require('./worker-gateway.cjs');
const {Readable}=require('node:stream');
const endpoints={chat:'https://openrouter.ai/api/v1/chat/completions',responses:'https://openrouter.ai/api/v1/responses'};
function sanitize(kind,b){
 if(!b||typeof b!=='object'||Array.isArray(b)||JSON.stringify(b).length>110000)throw Error('invalid_request');
 if(kind==='chat'){
 if(!Array.isArray(b.messages)||b.messages.length>60||b.messages.some(m=>!['system','user','assistant','developer'].includes(m.role)||typeof m.content!=='string'))throw Error('invalid_messages');
 return {model:'openrouter/free',messages:b.messages.map(m=>({role:m.role,content:m.content})),max_tokens:4096,temperature:0.1,stream:false};
 }
 if(kind==='responses'){
 if(typeof b.input!=='string'&&!Array.isArray(b.input))throw Error('invalid_input');
 if(b.previous_response_id||b.conversation||b.background||b.include?.some?.(x=>x!=='reasoning.encrypted_content'))throw Error('unsupported_request');
 if(Array.isArray(b.tools)&&b.tools.some(t=>!['function','custom','namespace'].includes(t.type)))throw Error('server_tool_denied');
 return {model:'openrouter/free',input:b.input,...(typeof b.instructions==='string'?{instructions:b.instructions}:{}),...(Array.isArray(b.tools)?{tools:b.tools}:{}),...(b.tool_choice==='auto'?{tool_choice:'auto'}:{}),stream:true,store:false,max_output_tokens:4096};
 }
 throw Error('invalid_kind');
}
function handler(kind,{env=process.env,fetcher=fetch,identity=verifyIdentity}={}){
 return async(req,res)=>{
 res.setHeader('Cache-Control','private, no-store');res.setHeader('X-Content-Type-Options','nosniff');
 if(env.VERCEL_ENV!=='preview'||req.headers.host!==env.VERCEL_URL||req.method!=='POST')return res.status(403).json({error:{message:'scope_denied'}});
 try{await identity(String(req.headers.authorization||'').match(/^Bearer ([A-Za-z0-9_.-]+)$/)?.[1],fetcher);}catch{return res.status(401).json({error:{message:'identity_denied'}});}
 if(!env.SCC_OPENROUTER_API_KEY)return res.status(503).json({error:{message:'model_not_configured'}});
 let body;try{body=sanitize(kind,req.body);}catch(e){return res.status(400).json({error:{message:e.message}});}
 try{
 const r=await fetcher(endpoints[kind],{method:'POST',headers:{Authorization:'Bearer '+env.SCC_OPENROUTER_API_KEY,'Content-Type':'application/json'},body:JSON.stringify(body),redirect:'error',signal:AbortSignal.timeout(50000)});
 if(!r.ok){await r.body?.cancel();return res.status(r.status).json({error:{message:'upstream_http_'+r.status}});}
 if(kind==='chat'){const j=await r.json();if(!Array.isArray(j.choices))return res.status(502).json({error:{message:'invalid_model_response'}});return res.status(200).json(j);}
 res.statusCode=200;res.setHeader('Content-Type','text/event-stream');if(!r.body)return res.end();await new Promise((resolve,reject)=>{const stream=Readable.fromWeb(r.body);stream.on('error',reject);res.on('finish',resolve);res.on('close',()=>{stream.destroy();resolve();});stream.pipe(res);});
 }catch{return res.headersSent?res.end():res.status(502).json({error:{message:'model_gateway_failed'}});}
 };
}
module.exports={handler,sanitize};
