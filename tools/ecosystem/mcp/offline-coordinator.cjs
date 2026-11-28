'use strict';
// Offline coordinator prototype: synthetic only. No HTTP listener, model or native index writes.
// The caller must supply the trusted queue ledger and signing key, never client-supplied.
const crypto=require('node:crypto'),fs=require('node:fs'),path=require('node:path');
const {DatabaseSync}=require('node:sqlite');
const {snapshotIdentity,contextForClaim}=require('./queue-memory-bridge.cjs');
const sha=x=>crypto.createHash('sha256').update(x).digest('hex');
const mac=(key,x)=>crypto.createHmac('sha256',key).update(JSON.stringify(x)).digest('hex');
const equal=(a,b)=>typeof a==='string'&&/^[a-f0-9]{64}$/.test(a)&&crypto.timingSafeEqual(Buffer.from(a,'hex'),Buffer.from(b,'hex'));
const roles=['aider','codex','pullfrog','ai-auditor'];
function signed(key,body){return {body,signature:mac(key,body)}}
function verify(key,token){if(!token||!token.body||!equal(token.signature,mac(key,token.body)))throw Error('SIGNATURE_DENIED');return token.body}
function openCoordinator(dir,key){
 if(!Buffer.isBuffer(key)||key.length<32)throw Error('KEY_DENIED');
 const st=fs.lstatSync(dir);if(!st.isDirectory()||st.isSymbolicLink()||(st.mode&0o077)!==0||st.uid!==process.getuid())throw Error('DIRECTORY_DENIED');
 if(fs.realpathSync(dir)!==path.resolve(dir))throw Error('DIRECTORY_DENIED');
 const dbpath=path.join(dir,'receipts.sqlite');
 try{const s=fs.lstatSync(dbpath);if(!s.isFile()||s.isSymbolicLink()||s.nlink!==1||s.uid!==process.getuid()||(s.mode&0o077)!==0)throw Error('DB_DENIED')}catch(e){if(e.code!=='ENOENT')throw e;const fd=fs.openSync(dbpath,'wx',0o600);fs.closeSync(fd)}
 const db=new DatabaseSync(dbpath);
 db.exec('PRAGMA journal_mode=DELETE; PRAGMA synchronous=FULL; PRAGMA busy_timeout=5000; CREATE TABLE IF NOT EXISTS receipts (k TEXT PRIMARY KEY, body TEXT NOT NULL, sig TEXT NOT NULL); CREATE TABLE IF NOT EXISTS used (nonce TEXT PRIMARY KEY, expires INTEGER NOT NULL)');
 function recordTrustedReceipt(revision,files,receipt){
  const snap=snapshotIdentity(revision,files);
  if(receipt?.scope!=='synthetic'||receipt.engine!=='0.12.1'||receipt.revision!==revision||receipt.indexKey!==snap.indexKey||receipt.modelCalls!==0||receipt.publicArtifact!==false||receipt.nativeAcceptanceRun!==46194988591)throw Error('RECEIPT_DENIED');
  // Store only signed metadata, not source, raw results or native DB.
  const body={scope:'synthetic',revision,indexKey:snap.indexKey,engine:'0.12.1',profile:'fast',searchDigest:sha(JSON.stringify(receipt.search))};
  const v=signed(key,body);
  db.prepare('INSERT INTO receipts VALUES (?,?,?) ON CONFLICT(k) DO UPDATE SET body=excluded.body,sig=excluded.sig').run(snap.indexKey,JSON.stringify(body),v.signature);
  return snap.indexKey;
 }
 function reuse(revision,files,receipt){
  const s=snapshotIdentity(revision,files),r=db.prepare('SELECT body,sig FROM receipts WHERE k=?').get(s.indexKey);
  if(!r)return false;
  const b=verify(key,{body:JSON.parse(r.body),signature:r.sig});
  return b.scope==='synthetic'&&b.revision===revision&&b.indexKey===s.indexKey&&b.engine==='0.12.1'&&b.profile==='fast'&&b.searchDigest===sha(JSON.stringify(receipt.search));
 }
 function issue(trusted,{taskId,run,role,revision,indexKey,symbol},now=Date.now()){
  if(!roles.includes(role)||!Number.isSafeInteger(now)||!trusted?.tasks||!Object.hasOwn(trusted.tasks,taskId))throw Error('LEASE_DENIED');
  const t=trusted.tasks[taskId];
  if(t.state!=='claimed'||t.run!==run||!/^[a-f0-9]{64}$/.test(t.fingerprint)||!Number.isInteger(t.attempts)||t.attempts<1||t.attempts>2)throw Error('LEASE_DENIED');
  if((role==='aider'&&t.worker!=='Aider')||(role==='codex'&&t.worker!=='Native Codex'))throw Error('WRONG_WORKER');
  return signed(key,{taskId,run,role,revision,indexKey,symbol,fingerprint:t.fingerprint,attempt:t.attempts,nonce:crypto.randomBytes(16).toString('hex'),issued:now,expires:now+60000});
 }
 function consume(trusted,token,{files,receipt},authenticatedRole,now=Date.now()){
  const b=verify(key,token);
  if(!roles.includes(authenticatedRole)||b.role!==authenticatedRole||!Number.isSafeInteger(now)||now<b.issued||now>b.expires||!(/^[a-f0-9]{32}$/.test(b.nonce)))throw Error('PERMIT_DENIED');
  const t=Object.hasOwn(trusted.tasks||{},b.taskId)?trusted.tasks[b.taskId]:null;
  if(!t||t.fingerprint!==b.fingerprint||t.attempts!==b.attempt)throw Error('LEASE_DENIED');
  if(snapshotIdentity(b.revision,files).indexKey!==b.indexKey||!reuse(b.revision,files,receipt))throw Error('INDEX_DENIED');
  const ctx=contextForClaim({ledger:trusted,taskId:b.taskId,run:b.run,role:b.role,revision:b.revision,files,receipt,symbol:b.symbol});
  db.exec('BEGIN IMMEDIATE');
  try{
   db.prepare('DELETE FROM used WHERE expires < ?').run(now);
   if(db.prepare('SELECT nonce FROM used WHERE nonce=?').get(b.nonce))throw Error('REPLAY_DENIED');
   db.prepare('INSERT INTO used VALUES (?,?)').run(b.nonce,b.expires);db.exec('COMMIT');
  }catch(e){db.exec('ROLLBACK');throw e}
  return ctx;
 }
 return {recordTrustedReceipt,reuse,issue,consume,close:()=>db.close()};
}
module.exports={openCoordinator};
