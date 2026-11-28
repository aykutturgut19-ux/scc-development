'use strict';
// Offline evidence-only consumers. No approval, publication, model dispatch or queue mutation.
const fs=require('node:fs'),crypto=require('node:crypto'),assert=require('node:assert/strict');
function verifyEvidence(context,role,expected){
 if(!['pullfrog','ai-auditor'].includes(role)||context?.role!==role||context.scope!=='synthetic'||context.modelDispatch!==false||context.nativeExecution!==false||context.taskId!==expected.taskId||context.run!==expected.run||context.revision!==expected.revision||context.indexKey!==expected.indexKey||context.taskFingerprint!==expected.taskFingerprint||context.attempt!==expected.attempt||Object.hasOwn(context,'snippets')||Object.hasOwn(context,'references')||!Number.isSafeInteger(context.referenceCount)||context.referenceCount<1||context.referenceCount>8||!/^[a-f0-9]{64}$/.test(context.referencesDigest))throw Error('EVIDENCE_DENIED');
 return {role,status:'evidence_received',taskId:context.taskId,run:context.run,indexKey:context.indexKey,referenceCount:context.referenceCount,referencesDigest:context.referencesDigest,approved:false,modelDispatch:false,production:false};
}
// This entrypoint is a deterministic preflight, not the AI review itself.
if(require.main===module){
 const [role,input,expected]=process.argv.slice(2);
 const c=JSON.parse(fs.readFileSync(input,'utf8')),e=JSON.parse(fs.readFileSync(expected,'utf8'));
 console.log(JSON.stringify(verifyEvidence(c,role,e)));
}
module.exports={verifyEvidence};
