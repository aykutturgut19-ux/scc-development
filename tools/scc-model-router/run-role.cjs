#!/usr/bin/env node
'use strict';
const {complete}=require('./index.cjs');
const role=process.argv[2];
const prompts={
 developer:'Review this SCC change proposal for a safe, minimal code improvement. Return suggested patch guidance, not secrets.',
 analyst:'Summarize the anonymous SCC KPI fixture and flag missing information without guessing.',
 agent:'Suggest the next read-only SCC operational follow-up from the anonymous KPI fixture.',
 auditor:'Audit the proposed SCC change for privacy, safety and missing regression tests.'
};
const aggregates={synthetic:true,visits:3,completed:2,trials:1,samples:1};
(async()=>{
 if(!Object.hasOwn(prompts,role))throw Error('unknown_role');
 const result=await complete({role,question:prompts[role],aggregates});
 if(!result.answer)throw Error('empty');
 console.log('SCC_MODEL_ROLE='+role+' STATUS=PASS PROVIDER='+result.provider+' MODEL='+result.model);
 const fs=require('node:fs');
 if(process.env.GITHUB_STEP_SUMMARY)fs.appendFileSync(process.env.GITHUB_STEP_SUMMARY,'## '+role+'\n'+result.answer.replace(/\r/g,'').slice(0,1800)+'\n');
})().catch(e=>{console.error('SCC_MODEL_ROLE='+role+' STATUS=FAIL ERROR='+e.message);process.exitCode=1});
