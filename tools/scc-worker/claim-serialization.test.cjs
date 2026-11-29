'use strict';
const assert=require('node:assert/strict'),{test}=require('node:test'),crypto=require('node:crypto');
const q=require('./dynamic-engine.cjs');
function fixture(){const l={version:1,tasks:{},history:[],policy:{production:false,paidFallback:false,maxTasksPerRun:1,maxAttempts:2}};const ts=q.RULES.map(r=>({id:r.id,worker:r.worker,priority:r.priority,fingerprint:crypto.createHash('sha256').update(r.id+'\n'+r.old).digest('hex')}));q.reconcile(l,ts);return {l,ts}}
test('a second claim is denied without changing ledger',()=>{const {l,ts}=fixture();q.claim(l,ts[0],'59');const before=JSON.stringify(l);assert.throws(()=>q.claim(l,ts[1],'60'),/active_claim_exists/);assert.equal(JSON.stringify(l),before)});
test('select returns no task while a claim is active',()=>{const {l,ts}=fixture();q.claim(l,ts[0],'59');assert.equal(q.select(l,ts,ts[1].id),null)});
test('invalid policy cannot claim',()=>{const {l,ts}=fixture();l.policy.paidFallback=true;const before=JSON.stringify(l);assert.throws(()=>q.claim(l,ts[0],'59'));assert.equal(JSON.stringify(l),before)});
test('released claim permits next eligible task',()=>{const {l,ts}=fixture();q.claim(l,ts[0],'59');q.finish(l,ts[0].id,'59',false,'0');assert.equal(q.select(l,ts).id,ts[1].id);q.claim(l,ts[1],'60');assert.equal(Object.values(l.tasks).filter(t=>t.state==='claimed').length,1)});
test('attempt limit and ready state remain enforced',()=>{const {l,ts}=fixture();l.tasks[ts[0].id].attempts=2;assert.throws(()=>q.claim(l,ts[0],'59'));l.tasks[ts[0].id].attempts=0;l.tasks[ts[0].id].state='blocked';assert.throws(()=>q.claim(l,ts[0],'59'))});
