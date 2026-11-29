'use strict';
const manifest=require('./manifest.json');
function plan(ledger){
 if(ledger?.version!==1||ledger.policy?.production!==false||ledger.policy?.paidFallback!==false||ledger.policy?.maxTasksPerRun!==1||ledger.policy?.maxAttempts!==2)throw Error('QUEUE_POLICY_DENIED');
 const task=ledger.tasks?.[manifest.taskId],e=task?.signedOfflineAcceptance;
 if(!task||task.state!=='coverage_blocked'||task.claimCompleted!==true||task.modelDispatch!==false||!e||e.runId!==46279909817||e.workerDigest!=='a13b9c1912397e0da6d7287290a9b2c113647c4caa1bcd9f8f2b37fd5385c47b'||e.modelCalls!==0||e.productionWrites!==0||!manifest.previousControls.every(x=>e.passed?.includes(x)))throw Error('PREVIOUS_EVIDENCE_DENIED');
 if(Object.values(ledger.tasks).some(t=>t.state==='claimed'))return {state:'active_claim',controls:[],modelDispatch:false};
 const later=task.currentContractAcceptance;
 if(later){if(later.sourceCommit!==manifest.sourceCommit||later.modelCalls!==0||later.productionWrites!==0||!manifest.newControls.every(x=>later.passed?.includes(x)))throw Error('EVIDENCE_CONFLICT');return {state:'already_recorded',controls:[],modelDispatch:false};}
 return {state:'ready',taskId:manifest.taskId,sourceCommit:manifest.sourceCommit,controls:[...manifest.newControls],modelDispatch:false,productionWrites:0};
}
module.exports={plan};
