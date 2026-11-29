'use strict';
// Server-owned bridge from the already authenticated offline coordinator to the
// fenced database result sink. Synthetic only. No network, arbitrary worker supplied
// destination, approval, production mutation, archive key, or model execution.
const {createHash}=require('node:crypto');
const roles=['aider','codex','pullfrog','ai-auditor'];
const hex=(x,n)=>typeof x==='string'&&x.length===n&&/^[a-f0-9]+$/.test(x);
const uuid=x=>typeof x==='string'&&/^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$/.test(x);
async function runFencedResult({coordinator,loadTrusted,execute,validate,commit,permit,authenticatedRole,now=Date.now()}){
 if(!roles.includes(authenticatedRole)||[loadTrusted,execute,validate,commit].some(x=>typeof x!=='function'))throw Error('SINK_DENIED');
 const t=loadTrusted(),c=t.claim;
 if(!c||!uuid(c.owner)||!Number.isSafeInteger(c.fence)||c.fence<1||c.role!==authenticatedRole||!hex(c.revision,40)||!c.taskId||!t.ledger)throw Error('CLAIM_DENIED');
 // Existing permit HMAC, nonce, task fingerprint, role and index verification.
 const ctx=coordinator.consume(t.ledger,permit,{files:t.files,receipt:t.receipt},authenticatedRole,now);
 if(ctx.taskId!==c.taskId||ctx.revision!==c.revision||ctx.role!==c.role||ctx.scope!=='synthetic'||ctx.modelDispatch!==false)throw Error('BINDING_DENIED');
 const output=await execute(ctx); // independently controlled local runner, not an HTTP payload
 if(!Buffer.isBuffer(output)||output.length<1||output.length>4096||await validate(ctx,output)!==true)throw Error('RESULT_DENIED');
 // Reload current trusted claim after execution. Database checks expiry/ownership again atomically.
 const current=loadTrusted().claim;
 if(!current||['owner','fence','taskId','revision','role'].some(k=>current[k]!==c[k]))throw Error('STALE_CLAIM');
 const digest=createHash('sha256').update(output).digest('hex');
 const ok=await commit(c,output);
 if(ok!==true)throw Error('FENCED_COMMIT_DENIED');
 return {committed:true,taskId:c.taskId,revision:c.revision,role:c.role,fence:c.fence,digest,bytes:output.length,modelCalls:0,approved:false};
}
module.exports={runFencedResult};
