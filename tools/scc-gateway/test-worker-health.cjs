'use strict';
const assert=require('node:assert/strict'),{probe}=require('./router/provider-health.cjs'),{config}=require('./router/index.cjs');
(async()=>{
 for(const [content,expected] of [['OK',true],[[{type:'text',text:'OK'}],true],[[{type:'reasoning',text:'hidden'}],false],[' ',false]]){
 const out=await probe({SCC_OPENROUTER_API_KEY:'synthetic'},async(url,opts)=>{
 assert.equal(url,'https://openrouter.ai/api/v1/chat/completions');const b=JSON.parse(opts.body);assert.equal(b.model,'openrouter/free');assert.equal(b.max_tokens,2048);return new Response(JSON.stringify({choices:[{message:{content}}]}));
 });assert.equal(out.openrouter.generated,expected);
 }
 const denied=await probe({SCC_OPENROUTER_API_KEY:'synthetic'},async()=>new Response('{}',{status:401}));assert.equal(denied.openrouter.status,401);assert.equal(denied.openrouter.generated,false);
 for(const suffix of ['?key=synthetic','#fragment'])assert.throws(()=>config({SCC_FREELLMAPI_URL:'https://example.test/v1/chat/completions'+suffix,SCC_FREELLMAPI_FREE_CONFIRMED:'true'}),/unsafe_model_endpoint/);
 assert.equal(config({SCC_OPENROUTER_API_KEY:'synthetic'}).model,'openrouter/free');
 console.log('SCC_WORKER_HEALTH_REGRESSION_OK');
})().catch(e=>{console.error(e);process.exitCode=1});
