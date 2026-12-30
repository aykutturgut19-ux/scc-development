'use strict';
const catalog=require('./agent-catalog.json');
const rawEvidence=require('./gateway-evidence.json');
const evidence=rawEvidence.result?.content?JSON.parse(rawEvidence.result.content):rawEvidence;
const providers=require('./provider-catalog.json');
const byId=new Map(catalog.agents.map(agent=>[agent.id,agent]));
const workerIds=new Set(['aider','codex','pullfrog','auditor']);
function resolveAgent(agentId){
 const agent=byId.get(agentId);
 if(!agent)return {ok:false,status:'unknown_agent',dispatch:false,modelCalls:0};
 const gate=evidence.currentGate;
 if(!gate||gate.dispatchAllowed!==true||catalog.executionContract.modelDispatchEnabled!==true||providers.rules.dispatchAllowed!==true){
  return {ok:false,status:'blocked',agent:agentId,dispatch:false,modelCalls:0,reason:'current_free_gateway_acceptance_missing'};
 }
 const runtime=agent.gatewayExecution||{};
 if(runtime.status!=='live_task_receipt_verified'||!Array.isArray(runtime.workers)||!runtime.workers.length||runtime.workers.some(id=>!workerIds.has(id))){
  return {ok:false,status:'task_contract_missing',agent:agentId,dispatch:false,modelCalls:0};
 }
 return {ok:true,status:'eligible',agent:agentId,dispatch:true,workers:runtime.workers};
}
function canDispatch(agentId){return resolveAgent(agentId).dispatch===true;}
module.exports={resolveAgent,canDispatch};
