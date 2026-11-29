import assert from 'node:assert/strict';
import {DatabaseSync} from 'node:sqlite';
import {CapacityLedger} from '../capacity2/engine.mjs';
import {StageGate} from './stage.mjs';
import {createCapacity22Runtime} from './runtime.mjs';
const db=new DatabaseSync(':memory:');const sql={exec(q,...args){const s=db.prepare(q);return /^\s*(SELECT|PRAGMA)\b/i.test(q)?s.all(...args):(s.run(...args),[])}};const tx=f=>{db.exec('BEGIN IMMEDIATE');try{const r=f();db.exec('COMMIT');return r}catch(e){db.exec('ROLLBACK');throw e}};
const l=new CapacityLedger(sql,tx),gate=new StageGate(l);let day=Date.parse('2026-11-29T00:00:00Z'),now=day+60000;
db.exec('CREATE TABLE quota(provider TEXT PRIMARY KEY,day INTEGER,daily INTEGER,blockedUntil INTEGER)');db.prepare('INSERT INTO quota VALUES(?,?,?,?)').run('cloudflare/ai',Math.floor(day/86400000),20,0);
const evidence=(stage,used=0)=>({provider:'cloudflare/ai',model:'@cf/ibm-granite/granite-4.0-h-micro',limits:{requests:stage,neurons:9000},used:{requests:used,neurons:used*3},minute:{requests:10},start:day,end:day+86400000,verifiedAt:now-1000,expiresAt:day+86400000,quietUntil:now,minuteQuietVerified:true,freePlanVerified:true,zeroChargeHardStop:true,accountUsageComplete:true,privacyReviewed:true,noParallelUnmeteredUse:true,evidenceHash:'a'.repeat(64)});
const host=()=>({freePlanVerified:true,hardStopVerified:true,noPaidSubscriptions:true,billingUsageComplete:true,exclusiveAuthority:true,sourceCountersRetained:true,snapshotHash:'b'.repeat(64),expiresAt:day+86400000,remainingAlarmBudget:1000,remainingSqlWriteBudget:20000});
const verify=async()=>true;
await assert.rejects(gate.promote({stage:100,evidence:evidence(100),host:host(),verify,now}));await assert.rejects(gate.promote({stage:100,evidence:evidence(100,20),host:{...host(),hardStopVerified:false},verify,now}));await assert.rejects(gate.promote({stage:500,evidence:evidence(500,20),host:host(),verify,now}));console.log('CAP22_PASS unsafe_or_out_of_order_denied');
assert.equal(createCapacity22Runtime({ctx:{},env:{}}),null);assert.throws(()=>createCapacity22Runtime({ctx:{},env:{SCC_CAP22_ENABLED:'true'}}),/server_owned/);console.log('CAP22_PASS runtime_disabled_without_trusted_readers');
let seq=0;
for(const stage of [100,200,500]){
 const baseline=stage===100?20:0;await gate.promote({stage,evidence:evidence(stage,baseline),host:host(),verify,now});
 const start=day,requests=stage-baseline;
 for(let i=0;i<requests;i++){
  const t=now+i*60000,id=(++seq).toString(16).padStart(32,'0');l.enqueue({id,role:'analyst',classification:'synthetic',priority:90,kind:'ranking'},t);
  const r=l.reserveNext(t,{input:512,output:128});assert.equal(r.state,'reserved');assert.equal(r.provider,'cloudflare/ai');l.finish(r,{status:200,verified:true},t);
 }
 const usage=Object.fromEntries(l.rows('SELECT dim,used FROM cap2_usage WHERE provider=? AND start=?','cloudflare/ai',start).map(x=>[x.dim,x.used]));assert.equal(usage.requests,stage);assert(usage.neurons<=9000);
 // One more request cannot exceed the stage.
 const t=now+requests*60000,id=(++seq).toString(16).padStart(32,'0');l.enqueue({id,role:'analyst',classification:'synthetic',priority:90,kind:'ranking'},t);assert.equal(l.reserveNext(t,{input:512,output:128}).state,'deferred');
 db.prepare("UPDATE cap2_jobs SET state='review' WHERE id=?").run(id);
 const report={accountUsageComplete:true,zeroCostVerified:true,noParallelCalls:true,noQuotaViolations:true,allReceiptsVerified:true,requests:stage,neurons:usage.neurons,successfulReceipts:requests};
 await assert.rejects(gate.certifyWindow({stage,windowStart:start,report,verify,now:t}));
 day+=86400000;now=day+60000;await gate.certifyWindow({stage,windowStart:start,report,verify,now});
 console.log('CAP22_STAGE_PASS '+stage+' requests; simulated neuron reservations '+usage.neurons+'; no external calls');
}
assert.equal(db.prepare('SELECT daily FROM quota').get().daily,20);assert.equal(db.prepare('SELECT count(*) n FROM cap22_stages').get().n,3);assert.equal(db.prepare('SELECT count(*) n FROM cap22_stage_checks').get().n,3);console.log('CAP22_PASS all_prior_windows_and_legacy_preserved');
db.close();console.log('CAP22_ALL_PASS 6 contracts; actual SQLite; synthetic evidence; zero real model calls');
