import assert from 'node:assert/strict';import {randomBytes} from 'node:crypto';
import {ovhHoldRemaining} from './ovh-provider-hold.mjs';
import {openTestLedger} from './ovh-test-sqlite.mjs';import {runOvhTask,ovhExpected,ovhProvider} from './ovh-test.mjs';
const [role,file]=process.argv.slice(2);assert(ovhExpected(role)&&file);const ledger=openTestLedger(file);
try{
 if(ovhHoldRemaining()>0){console.log('SCC_OVH_PERSISTENT_HOLD_NO_CALL');process.exitCode=1;throw Error('provider_hold_active')}
 const now=Date.now();const row=ledger.db.prepare('SELECT minute,blockedUntil FROM quota WHERE provider=?').get(ovhProvider);
 const wait=row?Math.max(0,row.blockedUntil-now,(row.minute+1)*60000-now):0;
 if(wait>70000){console.log('SCC_OVH_UPSTREAM_COOLDOWN_BLOCKED');process.exitCode=1;}else if(wait>0)await new Promise(r=>setTimeout(r,wait+1000));
 if(process.exitCode)throw Error('provider_cooldown_not_bypassed');
 const input={id:randomBytes(16).toString('hex'),task:'quota-metadata-v1',worker:role};
 const r=await runOvhTask({input,env:{SCC_OVH_TEST_ENABLED:'true'},ledger});
 console.log('SCC_OVH_REAL_TASK '+JSON.stringify({worker:role,http:r.status,provider:r.body.provider??null,modelCalls:r.body.modelCalls,decision:r.body.decision??null,retryAfter:r.retryAfter??null}));
 assert.equal(r.status,200);assert.equal(r.body.decision,ovhExpected(role));assert.equal(r.body.modelCalls,1);
 const receipt=ledger.db.prepare('SELECT status,modelCalls,provider FROM native_receipts WHERE id=?').get(input.id);assert.deepEqual({...receipt},{status:200,modelCalls:1,provider:ovhProvider});
 const duplicate=await runOvhTask({input,env:{SCC_OVH_TEST_ENABLED:'true'},ledger});assert.equal(duplicate.status,409);
 console.log('SCC_OVH_DURABLE_ROLE_RECEIPT_PASS '+role);
}finally{ledger.close()}
