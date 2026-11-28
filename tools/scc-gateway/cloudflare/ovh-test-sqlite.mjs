import {DatabaseSync} from 'node:sqlite';
import {providers,reserveState} from './quota-core.mjs';
export function openTestLedger(path){
 const db=new DatabaseSync(path);
 db.exec('CREATE TABLE IF NOT EXISTS quota(provider TEXT PRIMARY KEY, day INTEGER, minute INTEGER, daily INTEGER, perMinute INTEGER, blockedUntil INTEGER);CREATE TABLE IF NOT EXISTS requests(id TEXT PRIMARY KEY,expires INTEGER);CREATE TABLE IF NOT EXISTS native_receipts(id TEXT PRIMARY KEY, worker TEXT, status INTEGER, modelCalls INTEGER, expires INTEGER, provider TEXT)');
 const tx=f=>{db.exec('BEGIN IMMEDIATE');try{const x=f();db.exec('COMMIT');return x}catch(e){db.exec('ROLLBACK');throw e}};
 return {db,close:()=>db.close(),claim(id,now){return tx(()=>{db.prepare('DELETE FROM requests WHERE expires <= ?').run(now);if(db.prepare('SELECT id FROM requests WHERE id=?').get(id)||db.prepare('SELECT COUNT(*) AS n FROM requests').get().n>=128)return false;db.prepare('INSERT INTO requests VALUES(?,?)').run(id,now+86400000);return true})},
 reserve(provider,now){if(!providers.includes(provider))throw Error('unknown_provider');return tx(()=>{const x=reserveState(db.prepare('SELECT * FROM quota WHERE provider=?').get(provider),now),v=x.state;if(x.ok)db.prepare('INSERT OR REPLACE INTO quota VALUES(?,?,?,?,?,?)').run(provider,v.day,v.minute,v.daily,v.perMinute,v.blockedUntil);return x})},
 block(provider,until){db.prepare('UPDATE quota SET blockedUntil=max(blockedUntil,?) WHERE provider=?').run(until,provider)},
 recordNative(id,worker,status,modelCalls,now,provider){db.prepare('INSERT OR REPLACE INTO native_receipts VALUES(?,?,?,?,?,?)').run(id,worker,status,modelCalls,now+86400000,provider)}};
}
