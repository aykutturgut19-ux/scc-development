'use strict';
// Restore exactly the accepted encrypted synthetic archive. No upload or arbitrary object selection.
const fs=require('node:fs'),crypto=require('node:crypto'),assert=require('node:assert/strict');
const {open}=require('./encrypted-index.cjs');
const {snapshotIdentity}=require('./queue-memory-bridge.cjs');
const archiveRevision='6a0c66cd47d7538abd9faba6cdd17eb1bb2ae025';
const expectedHash='7111a75ca90124e1a1abf12ac893b128cd8134168c2b706c41e5fce05b7eda06';
const endpoint='https://tpktrawfnsrstkamcjtr.supabase.co/functions/v1/issue59-coordinator-read';
const files={'example.js':'function cbmFixtureReserve(x) { return x + 1; }\nfunction cbmFixtureRoute(x) { return cbmFixtureReserve(x); }\n'};
async function main(){
 const url=new URL(process.env.ACTIONS_ID_TOKEN_REQUEST_URL);assert.equal(url.protocol,'https:');
 url.searchParams.set('audience','issue59-coordinator-read-v1');
 const res=await fetch(url,{headers:{Authorization:'Bearer '+process.env.ACTIONS_ID_TOKEN_REQUEST_TOKEN},redirect:'error',signal:AbortSignal.timeout(10000)});
 assert.ok(res.ok,'oidc denied');const {value:token}=await res.json();
 const call=op=>fetch(endpoint,{method:'POST',headers:{Authorization:'Bearer '+token,'x-issue59-op':op,'Cache-Control':'no-store'},redirect:'error',signal:AbortSignal.timeout(30000)});
 const denied=await fetch(endpoint,{method:'POST',headers:{'x-issue59-op':'key'},redirect:'error',signal:AbortSignal.timeout(10000)});
 assert.equal(denied.status,401,'unauthenticated access not denied');
 const kr=await call('key');assert.ok(kr.ok,'key HTTP '+kr.status);
 const value=await kr.text();assert.match(value,/^[a-f0-9]{64}$/);const key=Buffer.from(value,'hex');
 try{
  const r=await call('download');assert.ok(r.ok,'download HTTP '+r.status);
  const blob=Buffer.from(await r.arrayBuffer());assert.equal(blob.length,2883616);
  assert.equal(crypto.createHash('sha256').update(blob).digest('hex'),expectedHash);
  const {indexKey}=snapshotIdentity(archiveRevision,files);
  const bytes=open(blob,key,{revision:archiveRevision,indexKey,keyId:'pilot-v1',engine:'0.12.1',scope:'synthetic'});
  assert.equal(bytes.length,2883584);
  fs.writeFileSync(process.argv[2],bytes,{flag:'wx',mode:0o600});
  assert.equal((await call('key')).status,403,'key replay not denied');
  assert.equal((await call('download')).status,403,'download replay not denied');
  console.log('EXISTING_CLOUD_GRAPH_RESTORED hash='+expectedHash+' anonymous_denied=1 replay_denied=2');
 }finally{key.fill(0)}
}
main().catch(e=>{console.error('RESTORE_DENIED '+String(e.message).slice(0,100));process.exitCode=1});
