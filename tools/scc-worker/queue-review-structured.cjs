'use strict';
// #59: explicit offline mode, no fall-through into legacy model paths.
if(process.argv[2]==='--memory-preflight') { require('../ecosystem/mcp/worker-memory-preflight.cjs').main('ai-auditor',process.argv.slice(3)).catch(()=>{console.error('MEMORY_PREFLIGHT_DENIED');process.exitCode=1}); return; }
throw Error('MODEL_AND_LEGACY_DISPATCH_DISABLED_ON_INTEGRATION_BRANCH');
const fs=require('node:fs'),assert=require('node:assert/strict');
(async()=>{
 assert.equal(process.env.SCC_DEV_GROQ_FREE_CONFIRMED,'true');
 assert(process.env.GROQ_API_KEY,'missing_key');
 const checks=JSON.parse(fs.readFileSync(process.argv[2],'utf8'));
 assert.deepEqual(Object.keys(checks).sort(),['existingTests','realRegression','scope']);
 assert(Object.values(checks).every(v=>typeof v==='boolean'));
 const r=await fetch('https://api.groq.com/openai/v1/chat/completions',{method:'POST',redirect:'error',signal:AbortSignal.timeout(30000),headers:{Authorization:'Bearer '+process.env.GROQ_API_KEY,'Content-Type':'application/json'},body:JSON.stringify({model:'openai/gpt-oss-120b',messages:[{role:'system',content:'You are a cautious code auditor. Review only the anonymous test evidence. Approve a draft for human review only if all three checks are true; otherwise reject. Never approve a production deployment.'},{role:'user',content:JSON.stringify(checks)}],reasoning_effort:'low',max_completion_tokens:512,stream:false,response_format:{type:'json_schema',json_schema:{name:'review_decision',strict:true,schema:{type:'object',properties:{approved:{type:'boolean'},reason:{type:'string',enum:['tests_pass','tests_fail','insufficient_evidence']}},required:['approved','reason'],additionalProperties:false}}}})});
 if(!r.ok)throw Error('review_http_'+r.status);
 const data=await r.json(),decision=JSON.parse(data.choices?.[0]?.message?.content||'null');
 assert(decision&&typeof decision.approved==='boolean'&&['tests_pass','tests_fail','insufficient_evidence'].includes(decision.reason));
 console.log('SCC_STRUCTURED_AUDIT_DECISION='+JSON.stringify(decision));
 assert(decision.approved&&decision.reason==='tests_pass'&&Object.values(checks).every(Boolean),'review_rejected');
 fs.writeFileSync(process.argv[3],JSON.stringify(decision));
})().catch(e=>{console.error('SCC_STRUCTURED_AUDIT_FAILED='+String(e.message).slice(0,100));process.exitCode=1});
