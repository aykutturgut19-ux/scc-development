'use strict';
// No real provider, no repeated two-rule probe, no known defect reintroduced.
const a=require('node:assert/strict'),q=require('./dynamic-engine.cjs');
const l={version:1,tasks:{},history:[],policy:{maxTasksPerRun:1,maxAttempts:2,production:false,paidFallback:false}};
const found=[{id:'fixture-a',priority:100,worker:'AI Auditor',fingerprint:'a'.repeat(64)},{id:'fixture-b',priority:90,worker:'Aider',fingerprint:'b'.repeat(64)}];
q.reconcile(l,found);const t=q.select(l,found,'fixture-b');a.equal(t.id,'fixture-a');
q.claim(l,t,'1');a.equal(q.select(l,found),null);a.throws(()=>q.finish(l,t.id,'2',true,'4'),/lease_mismatch/);
q.finish(l,t.id,'1',true,'4');q.reconcile(l,found);a.equal(q.select(l,found).id,'fixture-b');
a.equal(Object.keys(l.tasks).length,2);a.equal(l.tasks[t.id].attempts,1);a.equal(l.tasks[t.id].state,'review_pending');
console.log('DYNAMIC_LEDGER_PR52_ADAPTED_PASS');
