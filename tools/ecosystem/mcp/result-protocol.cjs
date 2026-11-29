'use strict';
// Existing native MEMORY PREFLIGHT entrypoints, not live model or publication paths.
// Server-owned invocation, role credentials, trusted DB claim and output validation.
const fs=require('node:fs'),os=require('node:os'),path=require('node:path'),crypto=require('node:crypto'),assert=require('node:assert/strict'),{execFile}=require('node:child_process'),{promisify}=require('node:util');
const {listen}=require('./local-worker-service.cjs'),{verifyEvidence}=require('./evidence-consumers.cjs');
const exec=promisify(execFile),roles=['aider','codex','pullfrog','ai-auditor'];
const entry=role=>['aider','codex'].includes(role)?[path.join(__dirname,'developer-memory-preflight.cjs'),role]:[path.resolve(__dirname,role==='pullfrog'?'../../scc-gateway/queue-integration-task.cjs':'../../scc-worker/queue-review-structured.cjs'),'--memory-preflight'];
async function runProtocol({coordinator,loadTrusted,commit,permit,role}){
 if(!roles.includes(role)||typeof loadTrusted!=='function'||typeof commit!=='function')throw Error('PROTOCOL_DENIED');
 const t=loadTrusted(),c={...t.claim},b=permit?.body;
 if(!b||c.role!==role||c.taskId!==b.taskId||c.revision!==b.revision||!Number.isSafeInteger(c.fence)||c.fence<1)throw Error('CLAIM_DENIED');
 const dir=fs.mkdtempSync(path.join(os.tmpdir(),'scc-result-protocol-'));let server,actual;
 try{
 const keys=Object.fromEntries(roles.map(r=>[r,crypto.randomBytes(32)])),key=path.join(dir,'key'),file=path.join(dir,'permit');
 fs.writeFileSync(key,keys[role],{mode:0o400,flag:'wx'});fs.writeFileSync(file,JSON.stringify(permit),{mode:0o400,flag:'wx'});
 // Capture exactly the server-authenticated context served to this child. Never consume twice.
 server=await listen({dir,keys,allowedRole:role,loadTrusted,coordinator:{consume(...args){if(actual)throw Error('REPLAY_DENIED');actual=coordinator.consume(...args);return actual;}}});
 const out=await exec(process.execPath,[...entry(role),server.socket,key,file],{encoding:'buffer',timeout:8000,maxBuffer:4096,env:{PATH:'/usr/bin:/bin',HOME:'/nonexistent',LANG:'C'},cwd:dir});
 if(!actual||!Buffer.isBuffer(out.stdout)||out.stdout.length<1||out.stdout.length>4096||out.stderr.length)throw Error('RESULT_DENIED');
 if(actual.scope!=='synthetic'||actual.modelDispatch!==false||actual.nativeExecution!==false||actual.role!==role||actual.taskId!==c.taskId||actual.revision!==c.revision)throw Error('CONTEXT_DENIED');
 const expected=['aider','codex'].includes(role)?actual:verifyEvidence(actual,role,{taskId:b.taskId,run:b.run,revision:b.revision,indexKey:b.indexKey,taskFingerprint:b.fingerprint,attempt:b.attempt});
 assert.deepEqual(JSON.parse(out.stdout.toString('utf8')),expected,'PROTOCOL_OUTPUT_DENIED');
 const current=loadTrusted().claim;if(!current||['owner','fence','taskId','revision','role'].some(k=>current[k]!==c[k]))throw Error('STALE_CLAIM');
 if(await commit(c,out.stdout)!==true)throw Error('FENCED_COMMIT_DENIED');
 return {role,taskId:c.taskId,fence:c.fence,digest:crypto.createHash('sha256').update(out.stdout).digest('hex'),bytes:out.stdout.length,modelCalls:0,approved:false};
 }finally{if(server)await server.close();fs.rmSync(dir,{recursive:true,force:true})}
}
module.exports={runProtocol};
