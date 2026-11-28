import assert from 'node:assert/strict';
import {DatabaseSync} from 'node:sqlite';
import {mkdtempSync,rmSync} from 'node:fs';import {tmpdir} from 'node:os';import {join} from 'node:path';
import {CapacityLedger,costFor} from './engine.mjs';import {dispatchOne,nativeJob} from './adapter.mjs';
const dir=mkdtempSync(join(tmpdir(),'cap2-')),file=join(dir,'test.sqlite');let db,ledger;
const open=()=>{db=new DatabaseSync(file);const sql={exec(q,...args){const st=db.prepare(q);return /^\s*(SELECT|PRAGMA)\b/i.test(q)?st.all(...args):(st.run(...args),[])}};const tx=f=>{db.exec('BEGIN IMMEDIATE');try{const r=f();db.exec('COMMIT');return r}catch(e){db.exec('ROLLBACK');throw e}};ledger=new CapacityLedger(sql,tx)};
const day=Date.parse('2026-11-29T00:00:00Z'),now=day+60000,end=day+86400000,id=i=>i.toString(16).padStart(32,'0');
const ev=(provider,model,limits,used,minute)=>({provider,model,limits,used,minute,start:day,end,verifiedAt:now-1000,expiresAt:end,quietUntil:now,minuteQuietVerified:true,freePlanVerified:true,zeroChargeHardStop:true,accountUsageComplete:true,privacyReviewed:true,noParallelUnmeteredUse:true,evidenceHash:'a'.repeat(64)});
const cf=ev('cloudflare/ai','@cf/ibm-granite/granite-4.0-h-micro',{requests:500,neurons:9000},{requests:20,neurons:100},{requests:10});
const g=ev('groq','openai/gpt-oss-120b',{requests:500,tokens:180000},{requests:20,tokens:10000},{requests:10,tokens:6000});
const job=(i,role='aider',classification='synthetic',kind='native',priority=50)=>({id:id(i),role,classification,kind,priority});
const tests=[];const pass=n=>{tests.push(n);console.log('CAP2_PASS '+n)};
try{
 open();db.exec('CREATE TABLE quota(provider TEXT PRIMARY KEY,day INTEGER,daily INTEGER,blockedUntil INTEGER)');db.prepare('INSERT INTO quota VALUES (?,?,?,?)').run('groq',Math.floor(day/86400000),20,0);
 assert.throws(()=>ledger.install({...g,freePlanVerified:false},now));assert.throws(()=>ledger.install({...g,used:{requests:0,tokens:0}},now));assert.throws(()=>ledger.install({...g,accountUsageComplete:false},now));pass('unverified_and_legacy_baseline_denied');
 ledger.install(g,now);ledger.install(cf,now);assert.equal(db.prepare('SELECT daily FROM quota').get().daily,20);assert.equal(costFor('cloudflare/ai',{input:512,output:256}).neurons,4);pass('legacy_retained_and_neuron_rounding');
 for(const [i,w] of ['aider','codex','pullfrog','auditor'].entries()){ledger.enqueue(nativeJob(id(i+1),w),now);const r=await dispatchOne(ledger,{groq:async x=>{assert.equal(x.role,w);assert(x.fixture.includes('Synthetic'));return {status:200,verified:true}}},now+60000*i,{input:256,output:128});assert.equal(r.state,'done');}pass('four_existing_worker_identities_synthetic_transport');
 ledger.enqueue(job(10,'researcher','private','research'),now);assert.equal((await dispatchOne(ledger,{},now)).state,'local_only');pass('private_data_never_routed');
 ledger.enqueue(job(11),now);let x=ledger.reserveNext(now+300000,{input:256,output:128});assert.equal(x.provider,'groq');ledger.finish(x,{status:429,definiteRejection:true,retryAt:now+360000},now+300000);assert.equal(ledger.reserveNext(now+300001).state,'idle');ledger.enqueue(job(12),now+300001);assert.equal(ledger.reserveNext(now+300001).provider,'cloudflare/ai');pass('429_persisted_fallback_independent_provider');
 db.close();open();assert.equal(ledger.recover(now+300002),1);assert.equal(db.prepare('SELECT state FROM cap2_jobs WHERE id=?').get(id(12)).state,'review');assert.equal(ledger.enqueue(job(12),now),false);assert.throws(()=>ledger.enqueue(job(12,'codex'),now));pass('durable_restart_no_duplicate_or_ambiguous_replay');
 // Simulate many low-cost anonymous requests over different minutes without any provider calls.
 let successes=0;for(let i=0;i<460;i++){const t=now+600000+i*60000;ledger.enqueue(job(1000+i,'analyst','synthetic','ranking',90),t);const z=ledger.reserveNext(t,{input:128,output:64});if(z.state==='reserved'){ledger.finish(z,{status:200,verified:true},t);successes++;}}
 assert(successes>=400);assert(successes<=460);assert(db.prepare('SELECT max(used) n FROM cap2_usage WHERE dim=?').get('requests').n<=500);assert.equal(db.prepare('SELECT daily FROM quota').get().daily,20);pass('capacity_simulation_'+successes+'_no_network');
 // A refresh cannot lower counts.
 const before=db.prepare("SELECT used FROM cap2_usage WHERE provider='cloudflare/ai' AND dim='requests'").get().used;
 ledger.install(cf,now+600000);assert.equal(db.prepare("SELECT used FROM cap2_usage WHERE provider='cloudflare/ai' AND dim='requests'").get().used,before);pass('monotonic_refresh');
 assert.throws(()=>ledger.install({...cf,start:day+1},now+600000));assert.throws(()=>ledger.install({...cf,limits:{requests:501,neurons:10000}},now));pass('overlap_and_public_ceiling_denied');
 // Isolate a fresh provider budget in a new verified window.
 const t=end+60000;const fresh={...cf,start:end,end:end+86400000,verifiedAt:t-1000,quietUntil:t,expiresAt:end+86400000,limits:{requests:5,neurons:100},used:{requests:0,neurons:0},minute:{requests:5}};
 ledger.install(fresh,t);
 for(let i=0;i<4;i++){ledger.enqueue(job(2000+i,'aider'),t);const z=ledger.reserveNext(t,{input:128,output:64});assert.equal(z.state,'reserved');ledger.finish(z,{status:200,verified:true},t);}
 ledger.enqueue(job(2010,'aider'),t);assert.equal(ledger.reserveNext(t,{input:128,output:64}).state,'deferred');ledger.enqueue(job(2011,'auditor'),t);const z=ledger.reserveNext(t,{input:128,output:64});assert.equal(z.state,'reserved');ledger.finish(z,{status:200,verified:true},t);pass('critical_twenty_percent_reservation');
 assert.equal(db.prepare("SELECT count(*) n FROM cap2_windows WHERE provider='cloudflare/ai'").get().n,2);pass('rollover_preserves_prior_window');
 console.log('CAP2_ALL_PASS '+tests.length+' (isolated SQLite; simulated evidence and transport; zero model calls)');
}finally{db?.close();rmSync(dir,{recursive:true,force:true})}
