'use strict';
const fs=require('node:fs'),assert=require('node:assert/strict');
const {complete}=require('../scc-gateway/router/index.cjs');
const [mode,inp,out]=process.argv.slice(2);
(async()=>{
 assert.equal(process.env.SCC_DEV_GROQ_FREE_CONFIRMED,'true');
 const x=JSON.parse(fs.readFileSync(inp,'utf8'));
 if(mode==='plan'&&!x.length){fs.writeFileSync(out,JSON.stringify({preferred:null,source:'no_ready_task'}));return}
 const question=mode==='plan'?'Choose the highest priority task from the provided fixed list. Reply with only its id, no Markdown.':'Review the anonymous regression result. If scope and regression pass, reply only APPROVE; otherwise REJECT.';
 const r=await complete({role:mode==='plan'?'developer':'auditor',question,aggregates:x,env:{SCC_MODEL_PROVIDER:'groq',SCC_GROQ_FREE_CONFIRMED:'true',SCC_GROQ_MODEL:'openai/gpt-oss-120b',GROQ_API_KEY:process.env.GROQ_API_KEY}});
 if(mode==='plan'){const id=x.find(t=>r.answer.trim().replace(/^[`"']|[`"']$/g,'')===t.id);assert(id,'invalid_ai_priority');fs.writeFileSync(out,JSON.stringify({preferred:id.id,source:'groq'}));console.log('SCC_DYNAMIC_AI_PRIORITY_OK='+id.id)}
 else{assert.equal(r.answer.trim().toUpperCase().replace(/[.!]$/,''),'APPROVE','ai_review_rejected');fs.writeFileSync(out,JSON.stringify({approved:true,model:r.model}));console.log('SCC_DYNAMIC_AI_AUDIT_OK')}
})().catch(e=>{console.error('SCC_DYNAMIC_AI_FAILED='+String(e.message).slice(0,100));process.exitCode=1});
