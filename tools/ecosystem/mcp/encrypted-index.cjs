'use strict';
// Candidate encrypted archive codec. No storage access, file writes or model calls.
const crypto=require('node:crypto');
const MAGIC=Buffer.from('CBM2'),MAX=8*1024*1024;
function aad(meta){
 if(!meta||!(/^[a-f0-9]{40}$/.test(meta.revision))||!(/^[a-f0-9]{64}$/.test(meta.indexKey))||!(/^[a-zA-Z0-9_-]{1,32}$/.test(meta.keyId))||meta.engine!=='0.12.1'||meta.scope!=='synthetic')throw Error('META_DENIED');
 return Buffer.from(JSON.stringify(['issue59','CBM2',meta.engine,meta.scope,meta.revision,meta.indexKey,meta.keyId]));
}
function keyCheck(key){if(!Buffer.isBuffer(key)||key.length!==32)throw Error('KEY_DENIED')}
function seal(bytes,key,meta){
 keyCheck(key);if(!Buffer.isBuffer(bytes)||bytes.length<16||bytes.length>MAX||bytes.subarray(0,16).toString('ascii')!=='SQLite format 3\0')throw Error('ARCHIVE_DENIED');
 const iv=crypto.randomBytes(12),c=crypto.createCipheriv('aes-256-gcm',key,iv);c.setAAD(aad(meta));
 return Buffer.concat([MAGIC,iv,c.update(bytes),c.final(),c.getAuthTag()]);
}
function open(blob,key,meta){
 keyCheck(key);if(!Buffer.isBuffer(blob)||blob.length<48||blob.length>MAX+32||!blob.subarray(0,4).equals(MAGIC))throw Error('ENVELOPE_DENIED');
 const d=crypto.createDecipheriv('aes-256-gcm',key,blob.subarray(4,16));d.setAAD(aad(meta));d.setAuthTag(blob.subarray(-16));
 const out=Buffer.concat([d.update(blob.subarray(16,-16)),d.final()]);if(out.subarray(0,16).toString('ascii')!=='SQLite format 3\0')throw Error('ARCHIVE_DENIED');return out;
}
module.exports={seal,open,MAX};
