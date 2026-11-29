'use strict';
const crypto=require('node:crypto');
function vault(key,store){
 if(!Buffer.isBuffer(key)||key.length!==32)throw Error('invalid_vault_key');
 function seal(id,value){
  const iv=crypto.randomBytes(12),c=crypto.createCipheriv('aes-256-gcm',key,iv);
  c.setAAD(Buffer.from(id));
  const body=Buffer.concat([c.update(JSON.stringify(value),'utf8'),c.final()]);
  return Buffer.concat([iv,c.getAuthTag(),body]).toString('base64url');
 }
 function open(id,encoded){
  const b=Buffer.from(encoded,'base64url');if(b.length<29)throw Error('invalid_ciphertext');
  const d=crypto.createDecipheriv('aes-256-gcm',key,b.subarray(0,12));
  d.setAAD(Buffer.from(id));d.setAuthTag(b.subarray(12,28));
  return JSON.parse(Buffer.concat([d.update(b.subarray(28)),d.final()]).toString('utf8'));
 }
 return {
  async saveSession(state,session){if(!/^[A-Za-z0-9_-]{43}$/.test(state)||session.state!==state)throw Error('invalid_state');const id='scc:oauth:session:'+state;await store.putOnce(id,seal(id,session),300);},
  async takeSession(state){if(!/^[A-Za-z0-9_-]{43}$/.test(state))throw Error('invalid_state');const id='scc:oauth:session:'+state;const v=await store.takeAtomic(id);if(!v)throw Error('session_missing');const s=open(id,v);if(Date.now()>s.expires)throw Error('session_expired');return s;},
  async saveToken(token){const id='scc:oauth:notion:token';await store.put(id,seal(id,token));},
  async readToken(){const id='scc:oauth:notion:token';const v=await store.get(id);return v?open(id,v):null;}
 };
}
module.exports={vault};
