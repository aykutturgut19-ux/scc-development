'use strict';
// GitHub OIDC -> pilot-only broker; key never printed or written to job outputs.
const fs=require('node:fs'),crypto=require('node:crypto'),assert=require('node:assert/strict');
const {seal,open}=require('./encrypted-index.cjs');
const {snapshotIdentity}=require('./queue-memory-bridge.cjs');
const [mode,dbPath]=process.argv.slice(2);
const endpoint='https://tpktrawfnsrstkamcjtr.supabase.co/functions/v1/issue59-archive-transfer-pilot';
const audience='issue59-native-archive-pilot-v1',MAX=8388640;
const files={'example.js':'function cbmFixtureReserve(x) { return x + 1; }\nfunction cbmFixtureRoute(x) { return cbmFixtureReserve(x); }\n'};
async function main(){
 assert.ok(['upload','download'].includes(mode));
 const revision=process.env.GITHUB_SHA,{indexKey}=snapshotIdentity(revision,files);
 const meta={revision,indexKey,keyId:'pilot-v1',engine:'0.12.1',scope:'synthetic'};
 const tokenUrl=new URL(process.env.ACTIONS_ID_TOKEN_REQUEST_URL);
 assert.equal(tokenUrl.protocol,'https:');tokenUrl.searchParams.set('audience',audience);
 const tok=await fetch(tokenUrl,{headers:{Authorization:'Bearer '+process.env.ACTIONS_ID_TOKEN_REQUEST_TOKEN},redirect:'error',signal:AbortSignal.timeout(10000)});
 assert.ok(tok.ok,'OIDC token request denied');
 const {value:token}=await tok.json();assert.equal(typeof token,'string');
 const call=async(op,body)=>fetch(endpoint,{method:'POST',headers:{Authorization:'Bearer '+token,'x-issue59-op':op,'Content-Type':'application/octet-stream','Cache-Control':'no-store'},body,redirect:'error',signal:AbortSignal.timeout(45000)});
 const kr=await call('key');assert.ok(kr.ok,'key broker HTTP '+kr.status);
 const keyText=await kr.text();assert.match(keyText,/^[a-f0-9]{64}$/);const key=Buffer.from(keyText,'hex');
 try{
  if(mode==='upload'){
   const bytes=fs.readFileSync(dbPath),blob=seal(bytes,key,meta);
   assert.ok(blob.length<=MAX);
   const r=await call('upload',blob);assert.ok(r.ok,'upload HTTP '+r.status);
   console.log('PRIVATE_STORAGE_NATIVE_UPLOAD_PASS bytes='+blob.length+' sha256='+crypto.createHash('sha256').update(blob).digest('hex'));
  }else{
   const r=await call('download');assert.ok(r.ok,'download HTTP '+r.status);
   const blob=Buffer.from(await r.arrayBuffer());assert.ok(blob.length<=MAX);
   const bytes=open(blob,key,meta);
   fs.writeFileSync(dbPath,bytes,{flag:'wx',mode:0o600});
   console.log('PRIVATE_STORAGE_NATIVE_DOWNLOAD_PASS bytes='+blob.length+' sha256='+crypto.createHash('sha256').update(blob).digest('hex'));
  }
 }finally{key.fill(0)}
}
main().catch(e=>{console.error('TRANSFER_FAILED '+String(e.message).slice(0,120));process.exitCode=1});
