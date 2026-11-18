'use strict';
const assert=require('node:assert/strict');
// Verification contract: local fallback is valid, but is not evidence of provider connectivity.
function verifyAnalyst(status,data,{requireHybrid=false}={}){
  if(status!==200||data?.ok!==true||!data.insights||typeof data.insights!=='object'||Array.isArray(data.insights)) throw Error('analyst_response_invalid');
  if(data.mode==='local-summary'){
    if(requireHybrid||data.guidance) throw Error('hybrid_not_verified');
    return 'LOCAL_ONLY_PASS';
  }
  if(data.mode==='hybrid-guidance'&&typeof data.guidance==='string'&&data.guidance.trim()) return 'HYBRID_PASS';
  throw Error('analyst_mode_invalid');
}
module.exports=verifyAnalyst;
if(require.main===module){
 const local={ok:true,mode:'local-summary',insights:{completionRate:100}};
 assert.equal(verifyAnalyst(200,local),'LOCAL_ONLY_PASS');
 assert.throws(()=>verifyAnalyst(200,local,{requireHybrid:true}));
 assert.throws(()=>verifyAnalyst(401,local));
 assert.throws(()=>verifyAnalyst(200,{...local,insights:null}));
 assert.throws(()=>verifyAnalyst(200,{...local,guidance:'unexpected'}));
 assert.throws(()=>verifyAnalyst(200,{...local,mode:'hybrid-guidance'}));
 assert.equal(verifyAnalyst(200,{...local,mode:'hybrid-guidance',guidance:'example'}),'HYBRID_PASS');
 console.log('7/7 verification contract assertions passed');
}
