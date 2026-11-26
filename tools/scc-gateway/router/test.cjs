const assert=require('node:assert/strict');
const {config,complete}=require('./index.cjs');
(async()=>{
 assert.equal(config({OPENROUTER_API_KEY:'x'}).model,'openrouter/free');
 assert.equal(config({SCC_FREELLMAPI_URL:'https://gateway.example/v1/chat/completions',SCC_FREELLMAPI_KEY:'x'}).model,'auto:reliable');
 assert.equal(config({SCC_FREELLMAPI_URL:'https://gateway.example/v1/chat/completions',OPENROUTER_API_KEY:'x'}).key,'');
 assert.throws(()=>config({SCC_FREELLMAPI_URL:'http://evil.example/chat'}),/unsafe/);
 assert.throws(()=>config({SCC_FREELLMAPI_URL:'https://user:pass@example.com'}),/unsafe/);
 await assert.rejects(()=>complete({role:'analyst',question:'hello',env:{}}),/not_configured/);
 let seen;
 const r=await complete({role:'developer',question:'Review this',aggregates:{visits:3},env:{SCC_FREELLMAPI_KEY:'test'},fetchImpl:async(url,opts)=>{seen={url,opts};return {ok:true,json:async()=>({choices:[{message:{content:'Test yanıtı'}}]})}}});
 assert.equal(r.answer,'Test yanıtı');assert.equal(JSON.parse(seen.opts.body).messages[0].role,'system');
 assert.equal(seen.opts.headers.Authorization,'Bearer test');
 await assert.rejects(()=>complete({role:'auditor',question:'x',env:{SCC_FREELLMAPI_KEY:'test'},fetchImpl:async()=>({ok:false,status:429})}),/model_http_429/);
 console.log('SCC_SHARED_MODEL_ROUTER_TESTS=PASS');
})().catch(e=>{console.error(e);process.exitCode=1});
