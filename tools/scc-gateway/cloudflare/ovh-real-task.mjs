import assert from 'node:assert/strict';import {randomBytes} from 'node:crypto';
import {openTestLedger} from './ovh-test-sqlite.mjs';import {runOvhTask,ovhExpected,ovhProvider} from './ovh-test.mjs';
const [role,file]=process.argv.slice(2);assert(ovhExpected(role)&&file);const ledger=openTestLedger(file);
try{
 const now=Date.now();const row=ledger.db.prepare('SELECT minute FROM quota WHERE provider=?').get(ovhProvider);
 if(row&&row.minute===Math.floor(now/60000))await new Promise(r=>setTimeout(r,60000-now%60000+1000));
 const input={id:randomBytes(16).toString('hex'),task:'quota-metadata-v1',worker:role};
 const r=await runOvhTask({input,env:{SCC_OVH_TEST_ENABLED:'true'},ledger});
 console.log('SCC_OVH_REAL_TASK '+JSON.stringify({worker:role,http:r.status,provider:r.body.provider??null,modelCalls:r.body.modelCalls,decision:r.body.decision??null}));
 assert.equal(r.status,200);assert.equal(r.body.decision,ovhExpected(role));assert.equal(r.body.modelCalls,1);
 const receipt=ledger.db.prepare('SELECT status,modelCalls,provider FROM native_receipts WHERE id=?').get(input.id);assert.deepEqual({...receipt},{status:200,modelCalls:1,provider:ovhProvider});
 const duplicate=await runOvhTask({input,env:{SCC_OVH_TEST_ENABLED:'true'},ledger});assert.equal(duplicate.status,409);
 console.log('SCC_OVH_DURABLE_ROLE_RECEIPT_PASS '+role);
}finally{ledger.close()}
