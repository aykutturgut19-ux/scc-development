import assert from 'node:assert/strict';
import {mkdtempSync,rmSync} from 'node:fs';import {tmpdir} from 'node:os';import {join} from 'node:path';
import {runOvhTask,ovhProvider,ovhExpected} from './ovh-test.mjs';
import {openTestLedger} from './ovh-test-sqlite.mjs';
import {createSafeFetch} from './safe-fetch.mjs';
import {ovhHoldUntil,ovhHoldRemaining} from './ovh-provider-hold.mjs';
const dir=mkdtempSync(join(tmpdir(),'ovh-test-')),file=join(dir,'ledger.sqlite'),t=Date.parse('2027-01-02T00:00:01Z');let ledger=openTestLedger(file),calls=0;
const env={SCC_OVH_TEST_ENABLED:'true'},input={id:'1'.repeat(32),worker:'aider',task:'quota-metadata-v1'};
const fetcher=async(url,o)=>{calls++;assert.equal(url,'https://oai.endpoints.kepler.ai.cloud.ovh.net/v1/chat/completions');assert(!new Headers(o.headers).has('authorization'));assert.equal(o.redirect,'error');assert.equal(JSON.parse(o.body).max_tokens,64);return new Response(JSON.stringify({choices:[{message:{content:'{"decision":"C"}'},finish_reason:'stop'}]}))};
try{
 const held=await runOvhTask({input,env,ledger,now:()=>ovhHoldUntil-2879033000,fetcher});assert.equal(held.status,429);assert.equal(held.body.modelCalls,0);assert.equal(held.retryAfter,'2879033');assert.equal(calls,0);assert.equal(ledger.db.prepare('SELECT count(*) n FROM requests').get().n,0);console.log('SCC_OVH_PERSISTENT_UPSTREAM_HOLD_PASS');
 let r=await runOvhTask({input,env:{},ledger,now:()=>t,fetcher});assert.equal(r.status,503);assert.equal(calls,0);
 r=await runOvhTask({input:{...input,prompt:'private'},env,ledger,now:()=>t,fetcher});assert.equal(r.status,400);assert.equal(calls,0);
 r=await runOvhTask({input,env,ledger,now:()=>t,fetcher});assert.equal(r.status,200);assert.equal(r.body.decision,ovhExpected('aider'));assert.equal(r.body.provider,ovhProvider);assert.equal(calls,1);
 ledger.close();ledger=openTestLedger(file);
 r=await runOvhTask({input,env,ledger,now:()=>t,fetcher});assert.equal(r.status,409);assert.equal(calls,1);
 r=await runOvhTask({input:{...input,id:'2'.repeat(32),worker:'codex'},env,ledger,now:()=>t,fetcher});assert.equal(r.status,429);assert.equal(r.body.modelCalls,0);assert.equal(r.retryAfter,'65');assert.equal(calls,1);
 assert.equal(ledger.db.prepare('SELECT daily FROM quota WHERE provider=?').get(ovhProvider).daily,1);
 assert.equal(ledger.db.prepare('SELECT provider FROM native_receipts WHERE id=?').get(input.id).provider,ovhProvider);
 await assert.rejects(createSafeFetch(async()=>{throw Error('must not fetch')})('https://oai.endpoints.kepler.ai.cloud.ovh.net/v1/chat/completions',{redirect:'error',headers:{Authorization:'Bearer private'}}),/credentials_denied/);
 const crossed=await runOvhTask({input:{...input,id:'3'.repeat(32)},env,ledger,now:()=>t+60000,fetcher});assert.equal(crossed.status,429);assert.equal(crossed.retryAfter,'5');assert.equal(calls,1);
 const resumed=await runOvhTask({input:{...input,id:'4'.repeat(32)},env,ledger,now:()=>t+65000,fetcher});assert.equal(resumed.status,200);assert.equal(calls,2);
 assert.equal(ledger.reserve('cloudflare/ai',t).ok,true);
 console.log('SCC_OVH_ROLLING_WINDOW_CROSS_MINUTE_PASS');
 console.log('SCC_OVH_SHARED_SQLITE_REOPEN_DEDUP_QUOTA_PASS');
}finally{ledger.close();rmSync(dir,{recursive:true,force:true})}
