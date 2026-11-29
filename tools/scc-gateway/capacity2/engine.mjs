// Capacity 2.0 isolated acceptance candidate. No credentials, HTTP routes or live deployment.
const HOUR=3600000,DAY=24*HOUR,MIN=60000;
const whole=x=>Number.isSafeInteger(x)&&x>=0;
const validId=x=>typeof x==='string'&&/^[a-f0-9]{32}$/.test(x);
const providers=Object.freeze({
 groq:{model:'openai/gpt-oss-120b',dims:['requests','tokens'],max:{requests:1000,tokens:200000},minute:{requests:30,tokens:8000},native:true},
 'cloudflare/ai':{model:'@cf/ibm-granite/granite-4.0-h-micro',dims:['requests','neurons'],max:{requests:500,neurons:10000},minute:{requests:20},native:true},
 'openrouter/free':{model:'openrouter/free',dims:['requests'],max:{requests:50},minute:{requests:20},native:false},
 gemini:{model:'account_verified_public_text_model',dims:['requests','inputTokens'],max:{requests:500,inputTokens:1000000},minute:{requests:20,inputTokens:100000},native:false}
});
const roles=['aider','codex','pullfrog','auditor','analyst','agent','researcher','formulator','reviewer'];
const critical=r=>['analyst','agent','auditor','reviewer'].includes(r);
const exact=(x,keys)=>x&&typeof x==='object'&&!Array.isArray(x)&&Object.keys(x).sort().join(',')===keys.slice().sort().join(',');
export const catalog=providers;
export function costFor(provider,bounds){
 if(!exact(bounds,['input','output'])||!whole(bounds.input)||!whole(bounds.output)||bounds.input<1||bounds.input>4096||bounds.output<1||bounds.output>1024)throw Error('unverified_bounds');
 if(provider==='groq')return {requests:1,tokens:bounds.input+bounds.output};
 if(provider==='cloudflare/ai')return {requests:1,neurons:Math.ceil((1542*bounds.input+10158*bounds.output)/1000000)};
 if(provider==='openrouter/free')return {requests:1};
 if(provider==='gemini')return {requests:1,inputTokens:bounds.input};
 throw Error('provider_denied');
}
export function validateEvidence(e,now){
 // Only internal trusted account verifier may supply evidence. Public catalogs are not account evidence.
 const p=providers[e?.provider];if(!p||e.freePlanVerified!==true||e.zeroChargeHardStop!==true||e.accountUsageComplete!==true||e.privacyReviewed!==true||e.noParallelUnmeteredUse!==true||!whole(e.verifiedAt)||!whole(e.expiresAt)||e.verifiedAt>now||e.expiresAt<=now||e.expiresAt-e.verifiedAt>DAY||!whole(e.start)||!whole(e.end)||e.start>now||now>=e.end||e.end-e.start>DAY||e.expiresAt>e.end||!/^([a-f0-9]{64})$/.test(e.evidenceHash||''))throw Error('account_evidence_required');
 if(e.provider==='gemini'){if(typeof e.model!=='string'||!/^gemini-[a-z0-9.-]+$/.test(e.model))throw Error('model_unverified');}else if(e.model!==p.model)throw Error('model_denied');
 for(const d of p.dims){if(!whole(e.limits?.[d])||e.limits[d]<1||e.limits[d]>p.max[d]||!whole(e.used?.[d])||e.used[d]>e.limits[d])throw Error('invalid_daily_evidence')}
 for(const d of Object.keys(p.minute)){if(!whole(e.minute?.[d])||e.minute[d]<1||e.minute[d]>p.minute[d])throw Error('invalid_minute_evidence')}
 // Existing upstream minute consumption must be known; wait for a quiet full minute before activation.
 if(e.minuteQuietVerified!==true||!whole(e.quietUntil)||e.quietUntil>now||e.quietUntil<e.verifiedAt)throw Error('minute_baseline_unknown');
 return p;
}
export class CapacityLedger {
 constructor(sql,tx){this.sql=sql;this.tx=tx;for(const q of [
 'CREATE TABLE IF NOT EXISTS cap2_windows(provider TEXT NOT NULL,start INTEGER NOT NULL,end INTEGER NOT NULL, evidence TEXT NOT NULL,PRIMARY KEY(provider,start))',
 'CREATE TABLE IF NOT EXISTS cap2_usage(provider TEXT NOT NULL,start INTEGER NOT NULL,dim TEXT NOT NULL,used INTEGER NOT NULL,PRIMARY KEY(provider,start,dim))',
 'CREATE TABLE IF NOT EXISTS cap2_jobs(id TEXT PRIMARY KEY,role TEXT NOT NULL,classification TEXT NOT NULL,priority INTEGER NOT NULL,kind TEXT NOT NULL,created INTEGER NOT NULL,due INTEGER NOT NULL,state TEXT NOT NULL,attempts INTEGER NOT NULL DEFAULT 0,reason TEXT,provider TEXT)',
 'CREATE TABLE IF NOT EXISTS cap2_attempts(job TEXT NOT NULL,n INTEGER NOT NULL,provider TEXT NOT NULL,start INTEGER NOT NULL,time INTEGER NOT NULL,cost TEXT NOT NULL,state TEXT NOT NULL,PRIMARY KEY(job,n))',
 'CREATE TABLE IF NOT EXISTS cap2_blocks(provider TEXT PRIMARY KEY,until INTEGER NOT NULL)',
 'CREATE INDEX IF NOT EXISTS cap2_ready ON cap2_jobs(state,due,priority,created)',
 'CREATE INDEX IF NOT EXISTS cap2_minute ON cap2_attempts(provider,time)'
 ])this.sql.exec(q);}
 rows(q,...args){return [...this.sql.exec(q,...args)]}
 install(e,now){validateEvidence(e,now);return this.tx(()=>{
 const prev=this.rows('SELECT * FROM cap2_windows WHERE provider=? ORDER BY start DESC LIMIT 1',e.provider)[0];
 if(prev&&prev.start!==e.start&&e.start<prev.end)throw Error('overlapping_window');
 if(prev&&e.start<prev.start)throw Error('stale_window');
 if(prev&&prev.start===e.start){if(prev.end!==e.end)throw Error('window_changed');const old=JSON.parse(prev.evidence);if(old.model!==e.model)throw Error('model_change_in_window');}
 // Legacy counts are never reset or deleted. Unknown token/neuron consumption denies install until baseline is independently reconciled.
 const legacy=this.rows("SELECT name FROM sqlite_master WHERE type='table' AND name='quota'").length?this.rows('SELECT * FROM quota WHERE provider=?',e.provider)[0]:null;
 if(legacy&&legacy.day===Math.floor(now/DAY)&&e.start<=now&&(!whole(e.used.requests)||e.used.requests<legacy.daily))throw Error('legacy_baseline_not_reconciled');
 if(legacy?.blockedUntil>now)this.block(e.provider,legacy.blockedUntil);
 this.sql.exec('INSERT INTO cap2_windows VALUES (?,?,?,?) ON CONFLICT(provider,start) DO UPDATE SET evidence=excluded.evidence',e.provider,e.start,e.end,JSON.stringify(e));
 for(const d of providers[e.provider].dims)this.sql.exec('INSERT INTO cap2_usage VALUES (?,?,?,?) ON CONFLICT(provider,start,dim) DO UPDATE SET used=max(used,excluded.used)',e.provider,e.start,d,e.used[d]);
 return true;});}
 enqueue(job,now){if(!exact(job,['id','role','classification','priority','kind'])||!validId(job.id)||!roles.includes(job.role)||!['synthetic','public','private'].includes(job.classification)||!whole(job.priority)||job.priority>100||!['native','ranking','research','local'].includes(job.kind)||!whole(now))throw Error('invalid_job');
 if(job.kind==='native'&&!['aider','codex','pullfrog','auditor'].includes(job.role))throw Error('native_scope');
 return this.tx(()=>{const old=this.rows('SELECT * FROM cap2_jobs WHERE id=?',job.id)[0];if(old){if(old.role!==job.role||old.classification!==job.classification||old.priority!==job.priority||old.kind!==job.kind)throw Error('id_collision');return false;}
 if(this.rows("SELECT count(*) n FROM cap2_jobs WHERE state IN ('queued','inflight','review')")[0].n>=2000)throw Error('queue_storage_guard');
 this.sql.exec("INSERT INTO cap2_jobs(id,role,classification,priority,kind,created,due,state) VALUES(?,?,?,?,?,?,?,'queued')",job.id,job.role,job.classification,job.priority,job.kind,now,now);return true;});}
 block(provider,until){if(!providers[provider]||!whole(until))throw Error('invalid_block');this.sql.exec('INSERT INTO cap2_blocks VALUES (?,?) ON CONFLICT(provider) DO UPDATE SET until=max(until,excluded.until)',provider,until);}
 // A real transport must enforce these server-selected bounds before invoking any provider.
 reserveNext(now,bounds={input:512,output:256}){return this.tx(()=>{
 const job=this.rows("SELECT * FROM cap2_jobs WHERE state='queued' AND due<=? ORDER BY CASE WHEN role IN ('analyst','agent','auditor','reviewer') THEN 0 ELSE 1 END,priority DESC,created,id LIMIT 1",now)[0];
 if(!job)return {state:'idle'};
 if(job.classification==='private'||job.kind==='local'){this.sql.exec("UPDATE cap2_jobs SET state='review',reason='local_only' WHERE id=?",job.id);return {state:'local_only',id:job.id};}
 if(job.attempts>=3){this.sql.exec("UPDATE cap2_jobs SET state='review',reason='attempt_limit' WHERE id=?",job.id);return {state:'review',id:job.id};}
 const order=job.kind==='native'?['groq','cloudflare/ai']:job.kind==='research'?['gemini','groq','cloudflare/ai','openrouter/free']:['cloudflare/ai','groq','openrouter/free'];
 let due=now+MIN;
 for(const provider of order){
 const p=providers[provider];if(provider==='gemini'&&job.classification!=='public')continue;if(job.kind==='native'&&!p.native)continue;
 const window=this.rows('SELECT * FROM cap2_windows WHERE provider=? AND start<=? AND end>? ORDER BY start DESC LIMIT 1',provider,now,now)[0];if(!window)continue;
 const e=JSON.parse(window.evidence);try{validateEvidence(e,now)}catch{continue}
 const blocked=this.rows('SELECT until FROM cap2_blocks WHERE provider=?',provider)[0]?.until||0;if(blocked>now){due=Math.min(due,blocked);continue}
 const c=costFor(provider,bounds),used=Object.fromEntries(this.rows('SELECT dim,used FROM cap2_usage WHERE provider=? AND start=?',provider,window.start).map(x=>[x.dim,x.used]));
 // Keep 20% of every daily dimension available for interactive and audit work.
 if(p.dims.some(d=>!whole(used[d])||used[d]+c[d]>Math.floor(e.limits[d]*(critical(job.role)?1:0.8))))continue;
 const recent=this.rows('SELECT cost FROM cap2_attempts WHERE provider=? AND time>?',provider,now-MIN).map(x=>JSON.parse(x.cost));
 if(Object.keys(p.minute).some(d=>recent.reduce((s,x)=>s+(x[d]||0),0)+(c[d]||0)>e.minute[d]))continue;
 const n=job.attempts+1;for(const d of p.dims)this.sql.exec('UPDATE cap2_usage SET used=used+? WHERE provider=? AND start=? AND dim=?',c[d],provider,window.start,d);
 this.sql.exec("INSERT INTO cap2_attempts VALUES (?,?,?,?,?,?,'reserved')",job.id,n,provider,window.start,now,JSON.stringify(c));
 this.sql.exec("UPDATE cap2_jobs SET state='inflight',attempts=?,provider=?,reason=NULL WHERE id=?",n,provider,job.id);
 return {state:'reserved',id:job.id,role:job.role,kind:job.kind,classification:job.classification,provider,model:e.model,attempt:n,bounds:{...bounds},reserved:c};
 }
 this.sql.exec("UPDATE cap2_jobs SET due=?,reason='quota_or_evidence' WHERE id=?",due,job.id);return {state:'deferred',id:job.id,due};
 });}
 finish(reservation,result,now){return this.tx(()=>{
 const job=this.rows('SELECT * FROM cap2_jobs WHERE id=?',reservation.id)[0],a=this.rows('SELECT * FROM cap2_attempts WHERE job=? AND n=?',reservation.id,reservation.attempt)[0];if(!job||job.state!=='inflight'||job.attempts!==reservation.attempt||!a||a.state!=='reserved'||a.provider!==reservation.provider)throw Error('receipt_mismatch');
 const cap=JSON.parse(a.cost);let state='review',reason='ambiguous_result',due=now;
 // No refund: charge the conservative reservation even if provider rejected or timed out.
 if(result?.costNonzero===true||result?.usageOverflow===true){this.block(a.provider,now+DAY);reason='cost_or_bound_violation';}
 else if(result?.status===200&&result.verified===true){state='done';reason=null;}
 else if(result?.status===429&&result.definiteRejection===true&&whole(result.retryAt)&&result.retryAt>now){this.block(a.provider,result.retryAt);state=job.attempts<3?'queued':'review';reason='upstream_rate_limit';due=result.retryAt;}
 this.sql.exec('UPDATE cap2_attempts SET state=? WHERE job=? AND n=?',state,job.id,a.n);
 this.sql.exec('UPDATE cap2_jobs SET state=?,reason=?,due=? WHERE id=?',state,reason,due,job.id);
 return {state,reason,reserved:cap};});}
 recover(now){return this.tx(()=>{const old=this.rows("SELECT id,attempts FROM cap2_jobs WHERE state='inflight' AND created<=?",now);for(const j of old){this.sql.exec("UPDATE cap2_jobs SET state='review',reason='unconfirmed_execution' WHERE id=?",j.id);this.sql.exec("UPDATE cap2_attempts SET state='review' WHERE job=? AND n=?",j.id,j.attempts);}return old.length;});}
}
