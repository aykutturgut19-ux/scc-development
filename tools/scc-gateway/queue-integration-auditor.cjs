'use strict';
const fs=require('node:fs'),assert=require('node:assert/strict');
const {complete}=require('./router/index.cjs');
(async()=>{
 const audit=JSON.parse(fs.readFileSync(process.argv[2],'utf8'));
 assert.equal(audit.task,'SCC-INT-004');assert.equal(audit.category,'text_parts');assert.equal(audit.results.parts,false);
 assert.equal(process.env.SCC_DEV_GROQ_FREE_CONFIRMED,'true');
 const result=await complete({role:'auditor',question:'Model sağlık kontrolünde gerçek regresyon testi düz metin için geçiyor, metin parçaları ve karma parçalar için başarısız. Yalnızca bu anonim test sonuçlarına dayanarak onarım gerekliliğini ve yeniden test koşullarını açıkla.',aggregates:{checks:audit.results},env:{SCC_MODEL_PROVIDER:'groq',SCC_GROQ_FREE_CONFIRMED:'true',SCC_GROQ_MODEL:'openai/gpt-oss-120b',GROQ_API_KEY:process.env.GROQ_API_KEY}});
 assert(result.answer);assert.equal(result.provider,'groq');assert.equal(result.model,'openai/gpt-oss-120b');
 fs.writeFileSync(process.argv[3],JSON.stringify({role:'auditor',provider:result.provider,model:result.model,answer:result.answer,decision:'repair_required',decisionBasis:'trusted regression'},null,2));console.log('SCC_QUEUE_AI_AUDITOR_OK');
})().catch(e=>{console.error('SCC_QUEUE_AUDITOR_FAILED='+String(e.message).slice(0,100));process.exitCode=1});
