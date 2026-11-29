'use strict';
// Selected Superpowers v7.0.2 methodology, adapted for one model-disabled queue.
// No execution, network, agent spawn, model call, or permission escalation.
const pin='22f0b463e7a5e579904dd6211a520321035526f7';
const profiles=Object.freeze({
 plan:{skill:'writing-plans',blob:'4cf0275d88d67aa4ef09f4bbca9970ed6ff74a00',checks:['scope','file-map','acceptance-test']},
 implement:{skill:'test-driven-development',blob:'46838cc9e893c06259e3bdad0fc2425b36242f15',checks:['observed-red','minimal-change','observed-green']},
 debug:{skill:'systematic-debugging',blob:'62fc752aaef59a8bbed5d305f4cadc60f8ae07ed',checks:['reproduce','boundary-evidence','root-cause','regression']},
 review:{skill:'requesting-code-review',blob:'68d338a58ecdd8b77bfbb519b781ef223dbbb842',checks:['bounded-diff','independent-review','blocking-findings-resolved']},
 verify:{skill:'verification-before-completion',blob:'7d45333cc4a49c57a80df6c1fe2fa777a207afbc',checks:['fresh-command','exit-code','scope-evidence']}
});
const workers={aider:'Aider',codex:'Native Codex',pullfrog:null,'ai-auditor':null};
const phases={aider:['plan','implement','debug','verify'],codex:['plan','implement','debug','verify'],pullfrog:['plan','verify'],'ai-auditor':['review','verify']};
function selectMethod(ledger,request){
 const {taskId,run,role,phase,revision}=request||{};
 if(!Object.hasOwn(workers,role)||!phases[role].includes(phase)||!/^[a-f0-9]{40}$/.test(revision)||!/^\d+$/.test(run)||ledger?.version!==1||ledger.policy?.production!==false||ledger.policy?.paidFallback!==false||ledger.policy?.maxTasksPerRun!==1||ledger.policy?.maxAttempts!==2)throw Error('METHOD_DENIED');
 const tasks=ledger.tasks||{},t=Object.hasOwn(tasks,taskId)?tasks[taskId]:null;
 if(!t||t.state!=='claimed'||t.run!==run||Object.values(tasks).filter(x=>x.state==='claimed').length!==1||!Number.isInteger(t.attempts)||t.attempts<1||t.attempts>2||!/^[a-f0-9]{64}$/.test(t.fingerprint)||!['Aider','Native Codex'].includes(t.worker)||(workers[role]&&workers[role]!==t.worker))throw Error('CLAIM_DENIED');
 const p=profiles[phase];
 return {taskId,run,role,phase,revision,attempt:t.attempts,fingerprint:t.fingerprint,upstreamCommit:pin,skill:p.skill,skillBlob:p.blob,checks:[...p.checks],dispatch:false,modelCalls:0,production:false,approval:false};
}
function checkEvidence(method,evidence){
 if(!method||!Object.hasOwn(profiles,method.phase)||method.skill!==profiles[method.phase].skill||method.upstreamCommit!==pin||method.dispatch!==false||method.modelCalls!==0||method.production!==false||method.approval!==false||!evidence||evidence.taskId!==method.taskId||evidence.run!==method.run||evidence.revision!==method.revision||evidence.attempt!==method.attempt||evidence.fingerprint!==method.fingerprint||evidence.exitCode!==0||!Array.isArray(evidence.passed)||!profiles[method.phase].checks.every(x=>evidence.passed.includes(x)))throw Error('EVIDENCE_DENIED');
 // The trusted coordinator must obtain evidence from the test runner. This function is not an attestation.
 return {status:'method_evidence_received',approval:false,dispatch:false,modelCalls:0,production:false};
}
module.exports={selectMethod,checkEvidence};
