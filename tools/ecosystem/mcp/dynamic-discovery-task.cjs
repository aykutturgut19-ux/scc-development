'use strict';
// Existing queue discovery and signed auditor protocol, without models or remote writes.
const path=require('node:path'),crypto=require('node:crypto');
const {runProtocol}=require('./result-protocol.cjs'),{revision}=require('./maintenance-task.cjs');
const queue=require('../../scc-worker/dynamic-engine.cjs');
const taskId='central-policy-dynamic-discovery';
const file=path.resolve(__dirname,'../../scc-gateway/groq-worker-policy.cjs');
async function runDiscovery({coordinator,loadTrusted,commit,permit}){
 const start=loadTrusted(),claim={...start.claim},b=permit?.body;
 if(claim.taskId!==taskId||claim.role!=='ai-auditor'||claim.revision!==revision()||!b||b.taskId!==taskId)throw Error('TASK_DENIED');
 return runProtocol({coordinator,loadTrusted,permit,role:'ai-auditor',commit:async(c,preflight)=>{
  const ev=JSON.parse(preflight.toString('utf8'));if(ev.status!=='evidence_received'||ev.modelDispatch!==false||ev.approved!==false)throw Error('PREFLIGHT_DENIED');
  const tasks=await queue.discover(file);
  const current=loadTrusted(),t=current.ledger?.tasks?.[taskId];
  if(['owner','fence','taskId','revision','role'].some(k=>current.claim?.[k]!==claim[k])||t?.state!=='claimed'||t.run!==b.run||t.fingerprint!==b.fingerprint||t.attempts!==b.attempt)throw Error('STALE_TASK');
  // Never claim that a clean finite scan proves full runtime health.
  const payload=Buffer.from(JSON.stringify({taskId,revision:c.revision,discovered:tasks.map(({id,priority,worker,fingerprint})=>({id,priority,worker,fingerprint})),rulesChecked:queue.RULES.map(x=>x.id),scope:'two_known_policy_rules',dispatchAllowed:false,modelCalls:0,approved:false,preflightDigest:crypto.createHash('sha256').update(preflight).digest('hex')}));
  if(payload.length>4096)throw Error('RESULT_LIMIT');return commit(c,payload);
 }});
}
module.exports={taskId,runDiscovery};
