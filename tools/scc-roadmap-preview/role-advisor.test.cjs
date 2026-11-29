'use strict';
const a=require('node:assert/strict'),{createAdvisor,configured}=require('./role-advisor.cjs');
(async()=>{
 let calls=0;const deny=()=>{calls++;throw Error('unexpected network')};global.fetch=deny;
 const env={VERCEL_ENV:'preview',SCC_PREVIEW_FREE_AI_ENABLED:'true',SCC_PREVIEW_CENTRAL_GATEWAY_ENABLED:'true',SCC_OPENROUTER_API_KEY:'fixture',SCC_GROQ_API_KEY:'fixture'};
 const data={mode:'live_notion',metrics:{counts:{visits:987654,samples:2,trials:1},completed:3,periodVisits:3},factories:[{id:'a'.repeat(32),name:'PRIVATE_TEST_MARKER',supplier:null,capacity:[{year:2025,annualCapacity:100,production:50}]}]};
 a.equal(configured(env),true);a.equal(configured({...env,VERCEL_ENV:'production'}),false);a.equal(configured({...env,SCC_PREVIEW_FREE_AI_ENABLED:'false'}),false);
 const advisor=createAdvisor({env,fetcher:deny});
 for(const role of ['analyst','agent']){const x=await advisor(role,data);a.equal(x.reason,'free_account_unverified');a.equal(x.provider,null);a.equal(x.modelCalls,0);a.equal(x.writes,0);a(x.answer.includes('987.654'));a(x.answer.includes('Harici AI yanıtı değildir'));a(!x.answer.includes('PRIVATE_TEST_MARKER'))}
 await a.rejects(()=>advisor('developer',data),/invalid_role/);await a.rejects(()=>advisor('analyst',{...data,mode:'snapshot'}),/notion_read_failed/);await a.rejects(()=>createAdvisor({env:{...env,VERCEL_ENV:'production'}})('agent',data),/model_not_configured/);
 a.equal(calls,0);console.log('MR3_LOCAL_ROLE_HOLD_PASS cases=8 outbound=0');
})().catch(e=>{console.error(e);process.exitCode=1});
