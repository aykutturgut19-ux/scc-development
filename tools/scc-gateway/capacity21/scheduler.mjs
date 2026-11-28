// Candidate Durable Object alarm controller. Deploy only in the authoritative ledger after freeze/drain.
import {bounds,template} from './transports.mjs';
import {validateEvidence} from '../capacity2/engine.mjs';
const hash=s=>typeof s==='string'&&/^[a-f0-9]{64}$/.test(s);
const n=x=>Number.isSafeInteger(x)&&x>=0;
const MIN=60000;
export class Scheduler {
 constructor({ledger,storage,clock=Date.now,verifyFence,transport}){this.l=ledger;this.storage=storage;this.clock=clock;this.verifyFence=verifyFence;this.transport=transport;this.running=false;this.l.sql.exec("CREATE TABLE IF NOT EXISTS cap21_fence(id INTEGER PRIMARY KEY CHECK(id=1),snapshot_hash TEXT NOT NULL,expires INTEGER NOT NULL,verified INTEGER NOT NULL)");this.l.sql.exec("CREATE TABLE IF NOT EXISTS cap21_receipts(job TEXT NOT NULL,attempt INTEGER NOT NULL,provider TEXT NOT NULL,status INTEGER NOT NULL,usage_input INTEGER,usage_output INTEGER,PRIMARY KEY(job,attempt))");}
 async arm(fence){
  const now=this.clock();if(!fence||!hash(fence.snapshotHash)||!n(fence.expires)||fence.expires<=now||fence.expires-now>86400000||!await this.verifyFence(fence))throw Error('exclusive_cutover_unverified');
  // The verifier must independently prove the old gateway is frozen/drained, identical legacy snapshot,
  // valid zero-charge plan and no parallel unmetered calls. There is no public activation endpoint.
  this.l.sql.exec("INSERT INTO cap21_fence VALUES (1,?,?,1) ON CONFLICT(id) DO UPDATE SET snapshot_hash=excluded.snapshot_hash,expires=excluded.expires,verified=1",fence.snapshotHash,fence.expires);
  await this.schedule();return true;
 }
 async active(){const f=this.l.rows('SELECT * FROM cap21_fence WHERE id=1')[0];return !!f&&f.verified===1&&f.expires>this.clock()&&await this.verifyFence({snapshotHash:f.snapshot_hash,expires:f.expires});}
 async enqueue(job){template(job);const r=this.l.enqueue(job,this.clock());await this.schedule();return r;}
 async schedule(){
  if(!await this.active()){if(typeof this.storage.deleteAlarm==='function')await this.storage.deleteAlarm();return null}
  const next=this.l.rows("SELECT min(due) due FROM cap2_jobs WHERE state='queued'")[0]?.due;if(!n(next)){await this.storage.deleteAlarm();return null;}
  // A stalled/unverified account must not cause an infinite timer loop: wake only while evidence is valid.
  const now=this.clock(),windows=this.l.rows('SELECT evidence FROM cap2_windows WHERE start<=? AND end>?',now,now);
  if(!windows.some(w=>{try{validateEvidence(JSON.parse(w.evidence),now);return true}catch{return false}})){await this.storage.deleteAlarm();return null;}
  const when=Math.max(now+MIN,next);await this.storage.setAlarm(when);return when;
 }
 async alarm(){
  if(this.running)return {state:'busy'};this.running=true;
  try{
   if(!await this.active()){await this.storage.deleteAlarm();return {state:'paused'};}
   const now=this.clock();
   // Alarm retries are at-least-once. A lost receipt must not replay a possibly billed call.
   this.l.recover(now);
   const r=this.l.reserveNext(now,bounds);
   if(r.state!=='reserved')return r;
   let result;
   try{if(!await this.active())result={status:503};else result=await this.transport(r)}catch{result={status:0}}
   // A failed request still consumes its reservation. Store only aggregate usage, never text.
   const finished=this.l.finish(r,result,this.clock());
   this.l.sql.exec("INSERT OR IGNORE INTO cap21_receipts VALUES (?,?,?,?,?,?)",r.id,r.attempt,r.provider,n(result?.status)?result.status:0,n(result?.usage?.input)?result.usage.input:null,n(result?.usage?.output)?result.usage.output:null);
   return finished;
  }finally{try{await this.schedule()}finally{this.running=false}}
 }
}
