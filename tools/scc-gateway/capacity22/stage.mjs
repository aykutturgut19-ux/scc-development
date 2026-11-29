// Candidate only. All observations and evidence come from authenticated server-owned readers.
// No quota reset, no second provider account, no live deployment.
import {validateEvidence,costFor} from '../capacity2/engine.mjs';
const DAY=86400000,MIN=60000,stages=[100,200,500];
const n=x=>Number.isSafeInteger(x)&&x>=0;
const hash=x=>typeof x==='string'&&/^[a-f0-9]{64}$/.test(x);
export class StageGate {
 constructor(ledger){this.l=ledger;this.l.sql.exec('CREATE TABLE IF NOT EXISTS cap22_stages(stage INTEGER PRIMARY KEY,activated INTEGER NOT NULL,window_start INTEGER NOT NULL,evidence_hash TEXT NOT NULL)');this.l.sql.exec('CREATE TABLE IF NOT EXISTS cap22_stage_checks(stage INTEGER NOT NULL,window_start INTEGER NOT NULL,requests INTEGER NOT NULL,neurons INTEGER NOT NULL,receipt_count INTEGER NOT NULL,PRIMARY KEY(stage,window_start))');}
 current(){return this.l.rows('SELECT * FROM cap22_stages ORDER BY stage DESC LIMIT 1')[0]||null;}
 // No caller may raise limits by providing an unsigned plan object. The runtime must verify live evidence.
 async promote({stage,evidence,host,verify,now}){
  if(!stages.includes(stage)||typeof verify!=='function'||!n(now)||evidence?.provider!=='cloudflare/ai'||!await verify({stage,evidence,host,now}))throw Error('trusted_activation_required');
  validateEvidence(evidence,now);
  if(evidence.start!==Math.floor(now/DAY)*DAY||evidence.end!==evidence.start+DAY)throw Error('utc_window_required');
  if(host?.freePlanVerified!==true||host.hardStopVerified!==true||host.noPaidSubscriptions!==true||host.billingUsageComplete!==true||host.exclusiveAuthority!==true||host.sourceCountersRetained!==true||!hash(host.snapshotHash)||!n(host.expiresAt)||host.expiresAt<evidence.expiresAt||!n(host.remainingAlarmBudget)||host.remainingAlarmBudget<stage||!n(host.remainingSqlWriteBudget)||host.remainingSqlWriteBudget<stage*12)throw Error('host_or_cutover_unverified');
  if(evidence.limits.requests!==stage||evidence.limits.neurons>9000||evidence.used.neurons>evidence.limits.neurons||evidence.used.requests>stage)throw Error('stage_budget_invalid');
  const cost=costFor('cloudflare/ai',{input:512,output:128});
  if(evidence.used.neurons+(stage-evidence.used.requests)*cost.neurons>evidence.limits.neurons)throw Error('stage_neuron_capacity_insufficient');
  const previous=this.current();const expected=previous?stages[stages.indexOf(previous.stage)+1]:100;
  if(stage!==expected)throw Error('stage_order');
  if(previous){
   const done=this.l.rows('SELECT * FROM cap22_stage_checks WHERE stage=? AND window_start<? ORDER BY window_start DESC LIMIT 1',previous.stage,evidence.start)[0];
   if(!done||now<previous.activated+DAY)throw Error('prior_completed_window_required');
  }
  // Install performs monotonic reconciliation against old requests and previous provider accounting.
  this.l.install(evidence,now);
  this.l.sql.exec('INSERT INTO cap22_stages VALUES (?,?,?,?)',stage,now,evidence.start,evidence.evidenceHash);
  return stage;
 }
 async certifyWindow({stage,windowStart,report,verify,now}){
  const current=this.current();if(!current||stage!==current.stage||!n(windowStart)||windowStart!==current.window_start||now<windowStart+DAY||typeof verify!=='function'||!await verify({stage,windowStart,report,now}))throw Error('window_evidence_required');
  const x=this.l.rows('SELECT evidence FROM cap2_windows WHERE provider=? AND start=?','cloudflare/ai',windowStart)[0];if(!x)throw Error('window_missing');
  const e=JSON.parse(x.evidence);const u=Object.fromEntries(this.l.rows('SELECT dim,used FROM cap2_usage WHERE provider=? AND start=?','cloudflare/ai',windowStart).map(y=>[y.dim,y.used]));
  const receipts=this.l.rows("SELECT count(*) n FROM cap2_attempts WHERE provider='cloudflare/ai' AND start=? AND state='done'",windowStart)[0].n;
  if(report?.accountUsageComplete!==true||report.zeroCostVerified!==true||report.noParallelCalls!==true||report.noQuotaViolations!==true||report.allReceiptsVerified!==true||!n(report.requests)||!n(report.neurons)||report.requests!==u.requests||report.neurons>u.neurons||report.neurons>e.limits.neurons||u.requests>stage||report.successfulReceipts!==receipts||receipts<Math.min(20,stage-e.used.requests)||this.l.rows("SELECT count(*) n FROM cap2_attempts WHERE provider='cloudflare/ai' AND start=? AND state='reserved'",windowStart)[0].n!==0)throw Error('window_not_reconciled');
  this.l.sql.exec('INSERT INTO cap22_stage_checks VALUES (?,?,?,?,?)',stage,windowStart,report.requests,report.neurons,receipts);return true;
 }
}
