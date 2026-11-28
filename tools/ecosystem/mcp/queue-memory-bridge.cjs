'use strict';
// Model-free bridge for an authenticated central coordinator. No network, model,
// index creation, queue mutation or implicit authorization. Never expose directly to clients.
const crypto=require('node:crypto');
const {safePath,planMemoryQuery,selectReferences}=require('./code-memory-pilot.cjs');
const {normalizeNativeSearch}=require('./native-search-contract.cjs');
const sha=s=>crypto.createHash('sha256').update(s).digest('hex');
const hex=(s,n)=>typeof s==='string'&&s.length===n&&/^[a-f0-9]+$/.test(s);
const allowedRoles=['aider','codex','pullfrog','ai-auditor'];
function snapshotIdentity(revision, files){
 if(!hex(revision,40)||!files||Object.getPrototypeOf(files)!==Object.prototype)throw Error('SNAPSHOT_DENIED');
 const paths=Object.keys(files).sort();
 if(!paths.length||paths.length>200||!paths.every(safePath))throw Error('PATH_DENIED');
 let bytes=0;
 const entries=paths.map(p=>{
  const content=files[p];
  if(typeof content!=='string'||content.includes('\0'))throw Error('FILE_DENIED');
  bytes+=Buffer.byteLength(content);
  if(bytes>16*1024*1024)throw Error('SIZE_DENIED');
  return [p,sha(content)];
 });
 return {revision,paths,indexKey:sha(JSON.stringify({engine:'0.12.1',profile:'fast',revision,entries})),bytes};
}
function contextForClaim({ledger,taskId,run,role,revision,files,receipt,symbol}){
 if(!allowedRoles.includes(role)||!ledger||ledger.version!==1||ledger.policy?.production!==false||ledger.policy?.paidFallback!==false||ledger.policy?.maxTasksPerRun!==1||ledger.policy?.maxAttempts!==2)throw Error('QUEUE_DENIED');
 if(!/^\d+$/.test(run)||!Object.hasOwn(ledger.tasks||{},taskId))throw Error('LEASE_DENIED');
 const task=ledger.tasks[taskId];
 if(task.state!=='claimed'||task.run!==run||!hex(task.fingerprint,64)||!Number.isInteger(task.attempts)||task.attempts<1||task.attempts>2)throw Error('LEASE_DENIED');
 if((role==='aider'&&task.worker!=='Aider')||(role==='codex'&&task.worker!=='Native Codex'))throw Error('WRONG_WORKER');
 const snapshot=snapshotIdentity(revision,files);
 if(!receipt||receipt.scope!=='synthetic'||receipt.nativeAcceptanceRun!==46194988591||receipt.revision!==revision||receipt.indexKey!==snapshot.indexKey||receipt.modelCalls!==0||receipt.publicArtifact!==false||receipt.engine!=='0.12.1')throw Error('STALE_OR_UNVERIFIED_INDEX');
 // This receipt is a test-only transport record, not a cryptographic attestation.
 // The coordinator must obtain real results from the isolated native server.
 const plan=planMemoryQuery({operation:'symbol-search',revision,symbol},{mode:'offline-contract-only',worker:role,revision,indexRevision:receipt.revision,reviewedPaths:snapshot.paths});
 const refs=selectReferences(plan,normalizeNativeSearch(receipt.search,plan)).references;
 const snippets=refs.map(r=>{
  const line=files[r.path].split('\n')[r.line-1];
  if(typeof line!=='string'||!line.includes(symbol)||Buffer.byteLength(line)>1024)throw Error('REFERENCE_MISMATCH');
  return {...r,text:line};
 });
 const binding={taskId,run,role,revision,indexKey:snapshot.indexKey,taskFingerprint:task.fingerprint,attempt:task.attempts,modelDispatch:false,nativeExecution:false};
 const result=(role==='aider'||role==='codex')?{...binding,scope:'synthetic',references:refs,snippets}:{...binding,scope:'synthetic',referenceCount:refs.length,referencesDigest:sha(JSON.stringify(refs))};
 if(Buffer.byteLength(JSON.stringify(result))>4096)throw Error('CONTEXT_LIMIT');
 return result;
}
function indexReuse(previous,current){
 if(!previous||!current||!hex(current.indexKey,64)||!hex(current.revision,40))return false;
 return previous.verified===true&&previous.engine==='0.12.1'&&previous.profile==='fast'&&previous.revision===current.revision&&previous.indexKey===current.indexKey;
}
module.exports={snapshotIdentity,contextForClaim,indexReuse};
