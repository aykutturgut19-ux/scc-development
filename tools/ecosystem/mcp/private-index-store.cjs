'use strict';
// Revision-keyed private SQLite archive prototype. Accepts only a CLOSED synthetic DB.
// Not a native engine attestation, production index store, or authorization to index private source.
const fs=require('node:fs'),path=require('node:path'),crypto=require('node:crypto');
const {DatabaseSync}=require('node:sqlite');
const {snapshotIdentity}=require('./queue-memory-bridge.cjs');
const hash=b=>crypto.createHash('sha256').update(b).digest('hex');
const mac=(key,b)=>crypto.createHmac('sha256',key).update(JSON.stringify(b)).digest('hex');
function privateDir(p){const s=fs.lstatSync(p);if(!s.isDirectory()||s.isSymbolicLink()||s.uid!==process.getuid()||(s.mode&0o077)||fs.realpathSync(p)!==path.resolve(p))throw Error('STORE_DIR_DENIED')}
function readFile(p,max){const fd=fs.openSync(p,fs.constants.O_RDONLY|fs.constants.O_NOFOLLOW);try{const s=fs.fstatSync(fd);if(!s.isFile()||s.nlink!==1||s.uid!==process.getuid()||(s.mode&0o077)||s.size<1||s.size>max)throw Error('FILE_DENIED');const b=fs.readFileSync(fd);if(b.length!==s.size)throw Error('FILE_CHANGED');return b}finally{fs.closeSync(fd)}}
function noSidecars(p){for(const suffix of ['-wal','-shm','-journal']){try{fs.lstatSync(p+suffix);throw Error('ACTIVE_DB_DENIED')}catch(e){if(e.code!=='ENOENT')throw e}}}
function write(p,b){const fd=fs.openSync(p,'wx',0o600);try{fs.writeFileSync(fd,b);fs.fsyncSync(fd)}finally{fs.closeSync(fd)}}
function syncDir(p){const fd=fs.openSync(p,'r');try{fs.fsyncSync(fd)}finally{fs.closeSync(fd)}}
function checkDB(p){noSidecars(p);const d=new DatabaseSync(p,{readOnly:true});try{const rows=d.prepare('PRAGMA quick_check').all();if(rows.length!==1||Object.values(rows[0])[0]!=='ok')throw Error('SQLITE_INTEGRITY')}finally{d.close()}}
function openIndexStore(root,key){
 privateDir(root);if(!Buffer.isBuffer(key)||key.length!==32)throw Error('KEY_DENIED');
 function lookup(revision,files){
  const {indexKey}=snapshotIdentity(revision,files),dir=path.join(root,indexKey);
  try{privateDir(dir)}catch(e){if(e.code==='ENOENT')return null;throw e}
  const m=JSON.parse(readFile(path.join(dir,'manifest.json'),4096));
  const sig=mac(key,m.body);
  if(typeof m.signature!=='string'||!(/^[a-f0-9]{64}$/.test(m.signature))||!crypto.timingSafeEqual(Buffer.from(sig,'hex'),Buffer.from(m.signature,'hex')))throw Error('MANIFEST_DENIED');
  if(m.body.scope!=='synthetic'||m.body.revision!==revision||m.body.indexKey!==indexKey||m.body.engine!=='0.12.1'||m.body.profile!=='fast')throw Error('INDEX_IDENTITY_DENIED');
  const db=path.join(dir,'index.sqlite');noSidecars(db);
  const bytes=readFile(db,64*1024*1024);
  if(bytes.length!==m.body.bytes||hash(bytes)!==m.body.sha256)throw Error('INDEX_TAMPERED');
  checkDB(db);
  return {indexKey,db,bytes:bytes.length};
 }
 function seal(revision,files,db,scope){
  if(scope!=='synthetic')throw Error('SCOPE_DENIED');
  const {indexKey}=snapshotIdentity(revision,files),prior=lookup(revision,files);
  if(prior)return {...prior,reused:true};
  noSidecars(db);const bytes=readFile(db,64*1024*1024);
  if(bytes.subarray(0,16).toString('ascii')!=='SQLite format 3\0')throw Error('SQLITE_HEADER');
  const temp=fs.mkdtempSync(path.join(root,'.stage-'));
  try{
   const out=path.join(temp,'index.sqlite');write(out,bytes);checkDB(out);
   const body={scope,revision,indexKey,engine:'0.12.1',profile:'fast',bytes:bytes.length,sha256:hash(bytes)};
   write(path.join(temp,'manifest.json'),JSON.stringify({body,signature:mac(key,body)}));
   syncDir(temp);
   fs.renameSync(temp,path.join(root,indexKey));syncDir(root);
   return {...lookup(revision,files),reused:false};
  }finally{fs.rmSync(temp,{recursive:true,force:true})}
 }
 return {seal,lookup};
}
module.exports={openIndexStore};
