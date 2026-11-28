'use strict';
const fs=require('node:fs'),assert=require('node:assert/strict'),crypto=require('node:crypto'),path=require('node:path');
const target='tools/scc-worker/wide-worker-adapter.cjs';
const marker=" const date=now.toISOString().slice(0,10),until=env.SCC_WIDE_BUDGET_VALID_UNTIL||'';";
const fix=marker+"\n if(!/^\\d{4}-\\d{2}-\\d{2}$/.test(until))return false;\n const parsed=new Date(until+'T00:00:00Z');\n if(!Number.isFinite(parsed.getTime())||parsed.toISOString().slice(0,10)!==until)return false;";
const rules=Object.freeze([
 {id:'scoped-budget-calendar-validation',priority:100,worker:'AI Auditor',repairWorker:'Native Codex',target,old:marker,next:fix,
 fixture:"function validDate(s){return /^\\d{4}-\\d{2}-\\d{2}$/.test(s);}",
 prompt:"Return ONLY the exact single line function validDate(s){if(!/^\\d{4}-\\d{2}-\\d{2}$/.test(s))return false;const d=new Date(s+'T00:00:00Z');return Number.isFinite(d.getTime())&&d.toISOString().slice(0,10)===s;} with no Markdown.",
 answer:"function validDate(s){if(!/^\\d{4}-\\d{2}-\\d{2}$/.test(s))return false;const d=new Date(s+'T00:00:00Z');return Number.isFinite(d.getTime())&&d.toISOString().slice(0,10)===s;}"}
]);
const hash=x=>crypto.createHash('sha256').update(x).digest('hex');
function probe(file){
 const abs=path.resolve(file);delete require.cache[abs];const {quota}=require(abs);
 const now=new Date('2026-11-28T00:00:00Z'),env={SCC_WIDE_DISCOVERY_FREE_BUDGET_CONFIRMED:'true',SCC_DEV_GROQ_FREE_CONFIRMED:'true'};
 const q=s=>quota({...env,SCC_WIDE_BUDGET_VALID_UNTIL:s},now);
 return q('2026-12-01')===true&&q('2026-99-99')===false&&q('2027-02-29')===false&&q('2028-02-29')===true&&q('2026-11-27')===false;
}
function discover(ledger){
 assert.equal(ledger.policy.production,false);assert.equal(ledger.policy.paidFallback,false);assert.equal(ledger.policy.maxTasksPerRun,1);
 return rules.filter(r=>!ledger.tasks[r.id]&&!probe(r.target)&&fs.readFileSync(r.target,'utf8').split(r.old).length===2).sort((a,b)=>b.priority-a.priority)[0]||null;
}
function select(ledger,out){const r=discover(ledger);const t=r?{id:r.id,worker:r.worker,repairWorker:r.repairWorker,fingerprint:hash(r.id+'\n'+r.old),target:r.target}:{};fs.writeFileSync(out,JSON.stringify(t));console.log('SCC_SCOPED_SELECTED='+String(t.id||'none'));}
function rule(id){const r=rules.find(x=>x.id===id);assert(r);return r;}
function validateTask(t,r){assert.equal(t.id,r.id);assert.equal(t.target,r.target);assert.equal(t.fingerprint,hash(r.id+'\n'+r.old));assert.equal(t.worker,r.worker);assert.equal(t.repairWorker,r.repairWorker);}
async function generate(t,out,env){
 const r=rule(t.id);validateTask(t,r);
 assert.equal(env.SCC_ACTIONS_HARD_STOP_CONFIRMED,'true');assert.equal(env.SCC_DEV_GROQ_FREE_CONFIRMED,'true');assert(env.GROQ_API_KEY);
 const controller=new AbortController(),timer=setTimeout(()=>controller.abort(),40000);
 try{
  const res=await fetch('https://api.groq.com/openai/v1/chat/completions',{method:'POST',redirect:'error',signal:controller.signal,headers:{Authorization:'Bearer '+env.GROQ_API_KEY,'Content-Type':'application/json'},body:JSON.stringify({model:'openai/gpt-oss-120b',max_tokens:512,temperature:0,messages:[{role:'system',content:'Edit only the anonymous JavaScript fixture; no tools or commands. Follow exact output contract.'},{role:'user',content:r.fixture+'\n'+r.prompt}]})});
  if(!res.ok)throw Error('provider_http_'+res.status);
  const response=await res.json(),answer=response.choices?.[0]?.message?.content?.trim();
  assert.equal(answer,r.answer,'model_output_rejected');
  fs.writeFileSync(out,JSON.stringify({task:t.id,fingerprint:t.fingerprint,answer,modelCalls:1,provider:'groq'}));console.log('SCC_SCOPED_MODEL_CANDIDATE_OK');
 }finally{clearTimeout(timer)}
}
function apply(t,candidate){
 const r=rule(t.id);validateTask(t,r);assert.equal(candidate.task,t.id);assert.equal(candidate.fingerprint,t.fingerprint);assert.equal(candidate.answer,r.answer);assert.equal(candidate.modelCalls,1);assert.equal(candidate.provider,'groq');
 const src=fs.readFileSync(r.target,'utf8');assert.equal(src.split(r.old).length,2);assert.equal(probe(r.target),false,'expected real failure');const result=src.replace(r.old,r.next);fs.writeFileSync(r.target,result);
 try{assert.equal(probe(r.target),true,'repair failed');}catch(e){fs.writeFileSync(r.target,src);throw e}
 console.log('SCC_SCOPED_BEFORE_AFTER_PASS='+t.id);
}
async function main(){const [cmd,a,b]=process.argv.slice(2);const read=f=>JSON.parse(fs.readFileSync(f,'utf8'));
 if(cmd==='select')return select(read(a),b);
 if(cmd==='generate')return generate(read(a),b,process.env);
 if(cmd==='apply')return apply(read(a),read(b));
 throw Error('unknown_command');
}
if(require.main===module)main().catch(e=>{console.error('SCC_SCOPED_BLOCKED='+(/^(provider_http_\d+|model_output_rejected)$/.test(e.message)?e.message:'validation_or_runtime'));process.exitCode=1});
