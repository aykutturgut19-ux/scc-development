'use strict';
// Fixed, read-only maintenance task. No model execution, archive secret, remote Git,
// arbitrary command or caller-selected path. Its receipt is audit completion, not AI approval.
const fs=require('node:fs'),path=require('node:path'),crypto=require('node:crypto'),{execFileSync,spawnSync}=require('node:child_process');
const {runProtocol}=require('./result-protocol.cjs');
const taskId='worker-entrypoint-readiness-audit';
const repo=path.resolve(__dirname,'../../..');
const targets=[
 'tools/ecosystem/mcp/developer-memory-preflight.cjs',
 'tools/ecosystem/mcp/worker-memory-preflight.cjs',
 'tools/scc-gateway/queue-integration-task.cjs',
 'tools/scc-worker/queue-review-structured.cjs',
 'tools/scc-worker/dynamic-engine.cjs',
 'tools/scc-gateway/groq-worker-policy.cjs'
];
const digest=b=>crypto.createHash('sha256').update(b).digest('hex');
const git=(...args)=>execFileSync('git',args,{cwd:repo,encoding:'buffer',timeout:4000,maxBuffer:131072,env:{PATH:'/usr/bin:/bin',HOME:'/nonexistent',LANG:'C',GIT_CONFIG_NOSYSTEM:'1',GIT_CONFIG_GLOBAL:'/dev/null'}});
const revision=()=>git('rev-parse','HEAD').toString().trim();
function inspect(rev){
 if(!/^[a-f0-9]{40}$/.test(rev)||revision()!==rev)throw Error('REVISION_DENIED');
 const checks=targets.map(file=>{
  let bytes;try{bytes=git('show',rev+':'+file)}catch{return {file,status:'missing_tracked_source'}}
  const absolute=path.join(repo,file),st=fs.lstatSync(absolute);
  if(!st.isFile()||st.isSymbolicLink()||st.size>131072||!fs.readFileSync(absolute).equals(bytes))throw Error('CHECKOUT_MISMATCH');
  const p=spawnSync(process.execPath,['--check',absolute],{cwd:repo,timeout:4000,maxBuffer:4096,env:{PATH:'/usr/bin:/bin',HOME:'/nonexistent',LANG:'C'}});
  return {file,status:p.status===0?'syntax_ok':'syntax_failed',sha256:digest(bytes)};
 });
 return {taskId,revision:rev,checks,readiness:checks.every(x=>x.status==='syntax_ok')?'syntax_only_ready':'blocked',modelCalls:0,approved:false,production:false};
}
async function runMaintenance({coordinator,loadTrusted,commit,permit}){
 const t=loadTrusted(),claim={...t.claim},binding=permit?.body;
 if(claim.taskId!==taskId||claim.role!=='ai-auditor'||claim.revision!==revision()||!binding||binding.taskId!==taskId)throw Error('TASK_DENIED');
 return runProtocol({coordinator,loadTrusted,permit,role:'ai-auditor',commit:async(c,preflight)=>{
  const evidence=JSON.parse(preflight.toString('utf8'));
  if(evidence.status!=='evidence_received'||evidence.approved!==false||evidence.modelDispatch!==false)throw Error('PREFLIGHT_DENIED');
  const result=inspect(c.revision);const current=loadTrusted(),v=current.ledger?.tasks?.[taskId];
  if(['owner','fence','taskId','revision','role'].some(k=>current.claim?.[k]!==claim[k])||v?.state!=='claimed'||v.run!==binding.run||v.fingerprint!==binding.fingerprint||v.attempts!==binding.attempt)throw Error('STALE_TASK');
  const payload=Buffer.from(JSON.stringify({...result,preflightDigest:digest(preflight)}));
  if(payload.length>4096)throw Error('RESULT_LIMIT');
  return commit(c,payload);
 }});
}
module.exports={runMaintenance,revision,taskId,inspect};
