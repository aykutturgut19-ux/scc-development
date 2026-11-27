#!/usr/bin/env node
'use strict';
const {complete}=require('./index.cjs');
const {runRole}=require('../notion-role-runtime.cjs');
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
 if(process.env.SCC_ROLE_DATA_MODE==='central'){const result=await require('./remote-worker.cjs').runRemote(role);console.log('SCC_REMOTE_WORKER='+JSON.stringify(result));return;}
 const live=process.env.SCC_ROLE_DATA_MODE==='notion';
 if(live&&!['analyst','agent'].includes(role))throw Error('live_role_denied');
 const result=live?await runRole({role,question:role==='analyst'?'Notion arama kanıtını özetle, kayıt toplamı uydurma.':'Notion arama kanıtına göre sonraki salt okunur kontrolü öner.',aggregates:{}}):await complete({role,question:prompts[role],aggregates});
 if(!result.answer)throw Error('empty');
 console.log('SCC_MODEL_ROLE='+role+' STATUS=PASS PROVIDER='+result.provider+' MODEL='+result.model);
 const fs=require('node:fs');
 if(!live&&process.env.GITHUB_STEP_SUMMARY)fs.appendFileSync(process.env.GITHUB_STEP_SUMMARY,'## '+role+'\n'+result.answer.replace(/\r/g,'').slice(0,1800)+'\n');
})().catch(e=>{console.error('SCC_MODEL_ROLE='+role+' STATUS=FAIL ERROR='+e.message);process.exitCode=1});
