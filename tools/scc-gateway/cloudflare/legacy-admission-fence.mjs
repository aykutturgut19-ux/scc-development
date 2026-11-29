// Additive same-DO fence. Candidate only: no public freeze or activation endpoint.
// A crashed invocation leaves its marker intact; do not infer drain from a timeout.
const valid=x=>typeof x==='string'&&/^[a-f0-9]{32}$/.test(x);
export class LegacyAdmissionFence {
 constructor(sql,transaction){this.sql=sql;this.tx=transaction;sql.exec("CREATE TABLE IF NOT EXISTS cap22_legacy_admission (id INTEGER PRIMARY KEY CHECK(id=1),mode TEXT NOT NULL CHECK(mode IN ('legacy','frozen','capacity')),frozen_at INTEGER)");sql.exec("INSERT OR IGNORE INTO cap22_legacy_admission VALUES(1,'legacy',NULL)");sql.exec("CREATE TABLE IF NOT EXISTS cap22_legacy_inflight (id TEXT PRIMARY KEY,started INTEGER NOT NULL)");}
 state(){return [...this.sql.exec('SELECT mode,frozen_at FROM cap22_legacy_admission WHERE id=1')][0]}
 legacyAllowed(){return this.state()?.mode==='legacy'}
 begin(id,now){if(!valid(id)||!Number.isSafeInteger(now)||now<0)throw Error('invalid_admission');return this.tx(()=>{if(!this.legacyAllowed())return false;if([...this.sql.exec('SELECT id FROM cap22_legacy_inflight WHERE id=?',id)].length)return false;this.sql.exec('INSERT INTO cap22_legacy_inflight VALUES (?,?)',id,now);return true})}
 end(id){if(!valid(id))throw Error('invalid_admission');return this.tx(()=>{this.sql.exec('DELETE FROM cap22_legacy_inflight WHERE id=?',id)})}
 async run(fn,denied){const id=crypto.randomUUID().replaceAll('-','');if(!this.begin(id,Date.now()))return denied();try{return await fn()}finally{this.end(id)}}
 freeze(now){if(!Number.isSafeInteger(now)||now<0)throw Error('invalid_time');return this.tx(()=>{const s=this.state();if(s.mode==='capacity')throw Error('capacity_already_active');if(s.mode==='legacy')this.sql.exec("UPDATE cap22_legacy_admission SET mode='frozen',frozen_at=? WHERE id=1",now);return this.status()})}
 status(){const s=this.state(),inflight=[...this.sql.exec('SELECT count(*) n FROM cap22_legacy_inflight')][0].n;return {mode:s.mode,frozen:s.mode!=='legacy',frozenAt:s.frozen_at,inflight,drained:s.mode!=='legacy'&&inflight===0,legacyCallsDenied:s.mode!=='legacy'}}
 // Once capacity is active, never reopen legacy admission without a separately reconciled reverse migration.
 // Do not call this method based on a user or model supplied boolean.
 sealAfterVerifiedDrain(){return this.tx(()=>{const s=this.status();if(s.mode!=='frozen'||!s.drained)throw Error('source_not_drained');this.sql.exec("UPDATE cap22_legacy_admission SET mode='capacity' WHERE id=1");return this.status()})}
}
