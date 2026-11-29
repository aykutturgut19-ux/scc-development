// Same-storage cutover evidence. Candidate only; no public activation endpoint.
import {LegacyAdmissionFence} from '../cloudflare/legacy-admission-fence.mjs';
import {createCapacity22Runtime} from './runtime.mjs';
import {validateEvidence} from '../capacity2/engine.mjs';
const DAY=86400000,valid=x=>typeof x==='string'&&/^[a-f0-9]{32}$/.test(x),whole=x=>Number.isSafeInteger(x)&&x>=0;
const digest=async s=>Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(s))),b=>b.toString(16).padStart(2,'0')).join('');
export class SameStorageCutover {
 constructor(storage){this.s=storage;this.sql=storage.sql;this.tx=f=>storage.transactionSync(f);this.admission=new LegacyAdmissionFence(this.sql,this.tx);
 this.sql.exec("CREATE TABLE IF NOT EXISTS cap22_reconciliation (id INTEGER PRIMARY KEY CHECK(id=1),raw TEXT NOT NULL,hash TEXT NOT NULL,window_start INTEGER NOT NULL,minimum_requests INTEGER NOT NULL,minimum_neurons INTEGER NOT NULL,minimum_block INTEGER NOT NULL)");}
 rows(q,...a){return [...this.sql.exec(q,...a)]}
 payload(){const p={quota:this.rows('SELECT provider,day,minute,daily,perMinute,blockedUntil FROM quota ORDER BY provider'),requests:this.rows('SELECT id,expires FROM requests ORDER BY id'),native_receipts:this.rows('SELECT id,worker,status,modelCalls,expires,provider FROM native_receipts ORDER BY id')};if(p.quota.length>4||p.requests.length>128||p.native_receipts.length>128||new Set(p.quota.map(x=>x.provider)).size!==p.quota.length||p.quota.some(x=>!['groq','cloudflare/ai','openrouter/free','ovhcloud/test'].includes(x.provider)||![x.day,x.minute,x.daily,x.perMinute,x.blockedUntil].every(whole)||x.daily>20||x.perMinute>1)||p.requests.some(x=>!valid(x.id)||!whole(x.expires))||p.native_receipts.some(x=>!valid(x.id)||!whole(x.expires)||!whole(x.status)||!whole(x.modelCalls)||x.modelCalls>1))throw Error('invalid_legacy_snapshot');return p}
 stored(){return this.rows('SELECT * FROM cap22_reconciliation WHERE id=1')[0]||null}
 consistent(r){if(!r)return false;try{return JSON.stringify(this.payload())===JSON.stringify(JSON.parse(r.raw).payload)}catch{return false}}
 async capture(now){if(!whole(now))throw Error('invalid_time');const p=this.tx(()=>{const a=this.admission.status();if(a.mode!=='frozen'||!a.drained||now<a.frozenAt)throw Error('not_frozen_and_drained');return this.payload()});const raw=JSON.stringify({capturedAt:new Date(now).toISOString(),payload:p});const hash=await digest(raw);return {raw,hash}}
 // Only verified, server-owned evidence may authorize seal. The new capacity window must
 // already exist with an equal-or-higher accounting baseline. All legacy rows remain untouched.
 async reconcile({snapshot,evidence,verify,now}){
 if(!snapshot||typeof snapshot.raw!=='string'||snapshot.raw.length>262144||await digest(snapshot.raw)!==snapshot.hash||typeof verify!=='function'||!await verify({snapshot,evidence,now}))throw Error('trusted_reconciliation_required');
 validateEvidence(evidence,now);if(evidence.provider!=='cloudflare/ai'||evidence.start!==Math.floor(now/DAY)*DAY)throw Error('wrong_window');
 return this.tx(()=>{const a=this.admission.status();if(a.mode!=='frozen'||!a.drained)throw Error('source_not_drained');if(this.stored())throw Error('already_reconciled');
 const snap=JSON.parse(snapshot.raw),captured=Date.parse(snap.capturedAt);if(!whole(captured)||captured<a.frozenAt||captured>now||Math.floor(captured/DAY)*DAY!==evidence.start||JSON.stringify(snap.payload)!==JSON.stringify(this.payload()))throw Error('legacy_changed');
 const legacy=snap.payload.quota.find(x=>x.provider==='cloudflare/ai');if(legacy&&legacy.day>Math.floor(now/DAY))throw Error('future_legacy_day');
 const required=legacy?.day===Math.floor(now/DAY)?legacy.daily:0;
 if(evidence.used.requests<required)throw Error('legacy_count_not_preserved');
 const w=this.rows('SELECT evidence FROM cap2_windows WHERE provider=? AND start=?','cloudflare/ai',evidence.start)[0];if(!w||JSON.stringify(JSON.parse(w.evidence))!==JSON.stringify(evidence))throw Error('installed_evidence_mismatch');
 const u=Object.fromEntries(this.rows('SELECT dim,used FROM cap2_usage WHERE provider=? AND start=?','cloudflare/ai',evidence.start).map(x=>[x.dim,x.used]));
 const block=this.rows('SELECT until FROM cap2_blocks WHERE provider=?','cloudflare/ai')[0]?.until||0;const minBlock=legacy?.blockedUntil||0;
 if(!whole(u.requests)||u.requests<evidence.used.requests||!whole(u.neurons)||u.neurons<evidence.used.neurons||minBlock>now&&block<minBlock)throw Error('target_baseline_missing');
 this.sql.exec('INSERT INTO cap22_reconciliation VALUES (1,?,?,?,?,?,?)',snapshot.raw,snapshot.hash,evidence.start,evidence.used.requests,evidence.used.neurons,minBlock);
 // Same transaction as the reconciled receipt; no interval in which both engines may admit.
 this.sql.exec("UPDATE cap22_legacy_admission SET mode='capacity' WHERE id=1 AND mode='frozen'");
 return {snapshotHash:snapshot.hash,windowStart:evidence.start,legacyDaily:required};});
 }
 readSource(){const r=this.stored(),a=this.admission.status();return {...a,snapshotHash:r?.hash,raw:r?.raw,frozen:a.frozen&&this.consistent(r),drained:a.drained&&this.consistent(r)}}
 readTarget(){const r=this.stored(),a=this.admission.status();if(!r||a.mode!=='capacity'||!this.consistent(r))return {countersReconciled:false,exclusiveAuthority:false};
 const u=Object.fromEntries(this.rows('SELECT dim,used FROM cap2_usage WHERE provider=? AND start=?','cloudflare/ai',r.window_start).map(x=>[x.dim,x.used]));
 const b=this.rows('SELECT until FROM cap2_blocks WHERE provider=?','cloudflare/ai')[0]?.until||0;
 const ok=whole(u.requests)&&u.requests>=r.minimum_requests&&whole(u.neurons)&&u.neurons>=r.minimum_neurons&&b>=r.minimum_block;
 return {countersReconciled:ok,exclusiveAuthority:ok,parallelUnmeteredUse:false,snapshotHash:r.hash,raw:r.raw};}
 assertFreshId(id){if(!valid(id))throw Error('invalid_id');if(this.rows('SELECT id FROM requests WHERE id=?',id).length||this.rows('SELECT id FROM native_receipts WHERE id=?',id).length)throw Error('legacy_request_replay');}
}
// The bridge remains unchanged until an authenticated caller and real account verifier
// are available. No HTTP endpoint is exported. Reader functions cannot be caller supplied.
export function createSameStorageRuntime(opts){
 if(opts.env.SCC_CAP22_ENABLED!=='true')return null;
 const cut=new SameStorageCutover(opts.ctx.storage),runtime=createCapacity22Runtime({...opts,readSource:()=>cut.readSource(),readTarget:()=>cut.readTarget()});
 return Object.freeze({cutover:cut,stage:runtime.stage,promote:runtime.promote,certify:runtime.certify,arm:runtime.arm,alarm:runtime.alarm,active:runtime.active,
 enqueueNative:async(id,worker)=>{cut.assertFreshId(id);return runtime.enqueueNative(id,worker)}});
}
