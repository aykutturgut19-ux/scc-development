'use strict';
// Candidate contract only; not wired into deployed Cloudflare Worker.
// Vercel: https://vercel.com/docs/oidc/reference
// Cloudflare: https://developers.cloudflare.com/workers-ai/configuration/open-ai-compatibility/
function assertVercelLifetime(claims, now = Math.floor(Date.now()/1000)) {
  // Only call AFTER signature and pinned issuer/audience/subject/project/environment verification.
  const {iat,exp,nbf}=claims||{};
  if(!Number.isSafeInteger(iat)||!Number.isSafeInteger(exp)||!Number.isSafeInteger(now)||exp<=iat||exp-iat>3600||iat>now+30||exp<=now||(nbf!==undefined&&(!Number.isSafeInteger(nbf)||nbf>now+30||nbf>=exp))) throw new Error('lifetime');
  return true;
}
function extractWorkersText(payload) {
  if(!payload||typeof payload!=='object'||Array.isArray(payload)||payload.success===false||payload.error||(Array.isArray(payload.errors)&&payload.errors.length)) throw new Error('provider_error');
  const body=payload.success===true?payload.result:payload;
  if(!body||typeof body!=='object'||Array.isArray(body)||body.error) throw new Error('response_missing');
  const choice=body.choices?.[0];
  if(choice?.finish_reason==='content_filter') throw new Error('provider_filtered');
  const content=body.response??choice?.message?.content;
  if(typeof content!=='string'||!content.trim()) throw new Error('response_missing');
  return content.trim();
}
function contractTests(assertVercelLifetime,extractWorkersText){
 const now=100000;let passed=0;
 function check(name,fn){if(!fn())throw Error(name);passed++;}
 function rejects(fn,err){try{fn();return false}catch(e){return e.message===err}}
 check('preview 1h',()=>assertVercelLifetime({iat:now-20,exp:now+3580},now));
 check('old but unexpired',()=>assertVercelLifetime({iat:now-1800,exp:now+1800},now));
 check('12h dev rejected',()=>rejects(()=>assertVercelLifetime({iat:now-1,exp:now+43199},now),'lifetime'));
 check('expired rejected',()=>rejects(()=>assertVercelLifetime({iat:now-3600,exp:now},now),'lifetime'));
 check('future issuance rejected',()=>rejects(()=>assertVercelLifetime({iat:now+31,exp:now+3631},now),'lifetime'));
 check('future nbf rejected',()=>rejects(()=>assertVercelLifetime({iat:now-10,exp:now+3590,nbf:now+31},now),'lifetime'));
 check('missing expiry rejected',()=>rejects(()=>assertVercelLifetime({iat:now},now),'lifetime'));
 check('inverted expiry rejected',()=>rejects(()=>assertVercelLifetime({iat:now+1,exp:now},now),'lifetime'));
 check('binding response',()=>extractWorkersText({response:' model text '})==='model text');
 check('REST envelope',()=>extractWorkersText({success:true,result:{response:'model text'},errors:[]})==='model text');
 check('chat completion',()=>extractWorkersText({choices:[{message:{content:'model text'},finish_reason:'stop'}]})==='model text');
 check('empty rejected',()=>rejects(()=>extractWorkersText({response:'  '}),'response_missing'));
 check('tool-only rejected',()=>rejects(()=>extractWorkersText({choices:[{message:{tool_calls:[{}]}}]}),'response_missing'));
 check('provider error rejected',()=>rejects(()=>extractWorkersText({success:false,result:{response:'fake'}}),'provider_error'));
 check('filtered rejected',()=>rejects(()=>extractWorkersText({choices:[{message:{content:'partial'},finish_reason:'content_filter'}]}),'provider_filtered'));
 check('structured not text rejected',()=>rejects(()=>extractWorkersText({response:{order:['coverage']}}),'response_missing'));
 return passed;
}
module.exports={assertVercelLifetime,extractWorkersText};
if(require.main===module) console.log('Contract fixture checks passed: '+contractTests(assertVercelLifetime,extractWorkersText));
