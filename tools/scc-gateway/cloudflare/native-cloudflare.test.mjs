import a from 'node:assert/strict';
import {nativeCloudflare} from './native-cloudflare.mjs';
import {fixtures} from './native-fixtures.mjs';
import {reserveState} from './quota-core.mjs';
const t=Date.parse('2026-11-28T00:00:01Z');
let state,calls=0,clock=t;
const ledger={reserve(p,now){a.equal(p,'cloudflare/ai');const x=reserveState(state,now);if(x.ok)state=x.state;return x},block(){throw Error('unexpected')}};
const env={SCC_CF_AI_FREE_CONFIRMED:'true',SCC_CF_NATIVE_FREE_CONFIRMED:'true',AI:{async run(model,body){calls++;a.equal(model,'@cf/ibm-granite/granite-4.0-h-micro');a.equal(body.max_tokens,128);a.equal(body.stream,false);const [field]=Object.keys(body.response_format.json_schema.properties);return {response:{[field]:body.response_format.json_schema.properties[field].enum[0]}}}}};
for(const worker of Object.keys(fixtures)){
 const input={id:'a'.repeat(32),worker,stream:worker==='codex',...(worker==='pullfrog'?{phase:'output'}:{})};
 const x=await nativeCloudflare({input,env,ledger,now:()=>clock,fixture:fixtures[worker]});a.equal(x.status,200);a.equal(x.modelCalls,1);
 a(x.body.includes(worker==='codex'?'SCC_NATIVE_CODEX_OK':worker==='aider'?'SCC_NATIVE_AIDER_OK':worker==='pullfrog'?'text_parts':'checkStatus'));
 const denied=await nativeCloudflare({input,env,ledger,now:()=>clock,fixture:fixtures[worker]});a.equal(denied.status,429);a.equal(denied.modelCalls,0);clock+=61000;
}
a.equal(calls,4);
const bad=await nativeCloudflare({input:{id:'a'.repeat(32),worker:'aider',stream:false},env:{...env,AI:{run:async()=>({response:{answer:'wrong'}})}},ledger,now:()=>clock,fixture:fixtures.aider});a.equal(bad.status,502);a.equal(bad.modelCalls,1);
console.log('SCC_CF_NATIVE_FOUR_PROTOCOL_CONTRACT_PASS');
