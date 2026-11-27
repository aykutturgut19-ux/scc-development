'use strict';
(async()=>{
 const raw=process.env.OPENROUTER_API_KEY||'',key=raw.trim();
 const format={present:Boolean(raw),expectedPrefix:key.startsWith('sk-or-v1-'),outerWhitespace:raw!==key,embeddedWhitespace:/\s/.test(key),quoted:/^["']|["']$/.test(key)};
 console.log('SCC_OPENROUTER_KEY_FORMAT='+JSON.stringify(format));
 if(!format.present||!format.expectedPrefix||format.embeddedWhitespace||format.quoted){process.exitCode=1;return;}
 const headers={Authorization:'Bearer '+key,'Content-Type':'application/json'};
 const auth=await fetch('https://openrouter.ai/api/v1/key',{headers,redirect:'error',signal:AbortSignal.timeout(15000)});
 console.log('SCC_OPENROUTER_AUTH_HTTP='+auth.status);await auth.body?.cancel();
 if(!auth.ok){const probe=await fetch('https://openrouter.ai/api/v1/chat/completions',{method:'POST',headers,body:JSON.stringify({model:'openrouter/free',messages:[{role:'user',content:'Return OK only.'}],max_tokens:32}),redirect:'error',signal:AbortSignal.timeout(15000)});console.log('SCC_FREE_MODEL_AUTH_HTTP='+probe.status);await probe.body?.cancel();process.exitCode=1;}
 if(format.outerWhitespace){console.log('SCC_KEY_NEEDS_CLEAN_COPY');process.exitCode=1;}
})().catch(()=>{console.error('SCC_OPENROUTER_AUTH_FAILED');process.exitCode=1});
