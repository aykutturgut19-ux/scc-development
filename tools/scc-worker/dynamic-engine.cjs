'use strict';
const fs=require('node:fs'),path=require('node:path'),os=require('node:os'),assert=require('node:assert/strict'),crypto=require('node:crypto');
const {spawnSync}=require('node:child_process');
const FILE='tools/scc-gateway/groq-worker-policy.cjs';
const RULES=Object.freeze([
 {id:'groq-dispatch-available-models',priority:90,worker:'Aider',description:'CLI model selection ignores provider availability',old:"try{authorized(process.env);console.log(MODELS.map(x=>'groq/'+x).join(' '));}catch(e){console.error(e.message);process.exitCode=1;}",next:"preflight().then(r=>console.log(r.models.join(' '))).catch(e=>{console.error(e.message);process.exitCode=1;});",fixture:"function select(allowed,available){return allowed;}\n",answer:"function select(allowed,available){return allowed.filter(x=>available.includes(x));}\n"},
 {id:'groq-null-model-record',priority:60,worker:'Native Codex',description:'Null provider model record aborts preflight',old:".map(x=>x.id)",next:".map(x=>x?.id)",fixture:"function ids(rows){return rows.map(x=>x.id);}\n",answer:"function ids(rows){return rows.map(x=>x?.id);}\n"}
]);
const get=id=>{const r=RULES.find(x=>x.id===id);assert(r,'unknown_rule');return r};
const hash=s=>crypto.createHash('sha256').update(s).digest('hex');
const read=p=>JSON.parse(fs.readFileSync(p,'utf8'));
const save=(p,x)=>fs.writeFileSync(p,JSON.stringify(x,null,2)+'\n');
function checkPolicy(l){assert.equal(l.version,1);assert.equal(l.policy.production,false);assert.equal(l.policy.paidFallback,false);assert.equal(l.policy.maxTasksPerRun,1);assert.equal(l.policy.maxAttempts,2);assert(l.tasks&&Array.isArray(l.history));}
async function probe(file,id){
 const r=get(id),abs=path.resolve(file);
 // New central-only policy is evaluated without network credentials or a usable model dispatch list.
 // Legacy regression rules below remain available for the historical known-source fixtures.
 const source=fs.readFileSync(abs,'utf8');
 if(source.includes('const CENTRAL_ONLY=true;')){
  delete require.cache[abs];
  try{const p=require(abs);if(p.CENTRAL_ONLY!==true)return false;
   const rows=id==='groq-null-model-record'?[null,{id:'openai/gpt-oss-20b'}]:[{id:'openai/gpt-oss-20b'}];
   const v=await p.preflight({},async()=>({scope:'offline_fixture',modelCalls:0,data:rows}));
   if(JSON.stringify(v.models)!=='["groq/openai/gpt-oss-20b"]'||v.dispatchAllowed!==false||v.modelCalls!==0)return false;
   const child=spawnSync(process.execPath,[abs,'--models'],{env:{},encoding:'utf8',timeout:5000});
   return child.status!==0&&!child.stdout.trim()&&child.stderr.includes('central_gateway_required');
  }catch{return false}
 }
 if(id==='groq-dispatch-available-models'){
  const d=fs.mkdtempSync(path.join(os.tmpdir(),'scc-scan-'));
  try{
   const mock=path.join(d,'mock.cjs');
   fs.writeFileSync(mock,"global.fetch=async()=>new Response(JSON.stringify({data:[{id:'openai/gpt-oss-20b'}]}));");
   const child=spawnSync(process.execPath,['--require',mock,abs,'--models'],{env:{SCC_DEV_GROQ_FREE_CONFIRMED:'true',GROQ_API_KEY:'gsk_synthetic'},encoding:'utf8',timeout:5000});
   return child.status===0&&child.stdout.trim()==='groq/openai/gpt-oss-20b';
  }finally{fs.rmSync(d,{recursive:true,force:true})}
 }
 delete require.cache[abs];
 try{const p=require(abs);const v=await p.preflight({SCC_DEV_GROQ_FREE_CONFIRMED:'true',GROQ_API_KEY:'gsk_synthetic'},async()=>new Response(JSON.stringify({data:[null,{id:'openai/gpt-oss-20b'}]})));return JSON.stringify(v.models)==='["groq/openai/gpt-oss-20b"]'}catch{return false}
}
async function discover(file=FILE){
 const src=fs.readFileSync(file,'utf8'),found=[];
 for(const r of RULES){
  const ok=await probe(file,r.id);
  if(!ok&&src.split(r.old).length===2)found.push({id:r.id,priority:r.priority,worker:r.worker,fingerprint:hash(r.id+'\n'+r.old),description:r.description});
  else if(!ok)throw Error('unrecognized_source_change_'+r.id);
 }
 return found.sort((a,b)=>b.priority-a.priority||a.id.localeCompare(b.id));
}
function reconcile(l,found){
 checkPolicy(l);
 for(const t of found){
  const prev=l.tasks[t.id];
  if(!prev)l.tasks[t.id]={...t,state:'ready',attempts:0};
  else assert.equal(prev.fingerprint,t.fingerprint,'fingerprint_mismatch');
 }
 return l;
}
function eligible(l,found){checkPolicy(l);return found.filter(t=>l.tasks[t.id]?.state==='ready'&&l.tasks[t.id].attempts<l.policy.maxAttempts).sort((a,b)=>b.priority-a.priority||a.id.localeCompare(b.id));}
function select(l,found,preferred){
 checkPolicy(l);if(Object.values(l.tasks).some(t=>t.state==='claimed'))return null;
 reconcile(l,found);const a=eligible(l,found);
 if(!a.length)return null;
 const top=a[0].priority;return a.find(x=>x.id===preferred&&x.priority===top)||a[0];
}
function claim(l,t,run){
 checkPolicy(l);assert(!Object.values(l.tasks).some(t=>t.state==='claimed'),'active_claim_exists');
 assert(/^\d+$/.test(run));const old=l.tasks[t.id];assert.equal(old.state,'ready');assert(old.attempts<l.policy.maxAttempts);
 old.state='claimed';old.attempts++;old.run=run;l.history.push({id:t.id,event:'claimed',run,attempt:old.attempts});return l;
}
function finish(l,id,run,success,pr){
 checkPolicy(l);const t=l.tasks[id];assert(t&&t.state==='claimed'&&t.run===run,'lease_mismatch');
 if(success){assert(/^\d+$/.test(pr));t.state='review_pending';t.pr=Number(pr)}else t.state='blocked';
 l.history.push({id,event:t.state,run,pr:success?Number(pr):null});return l;
}
function candidate(id,fixture,original,out){
 const r=get(id),src=fs.readFileSync(original,'utf8');
 assert.equal(fs.readFileSync(fixture,'utf8'),r.answer,'worker_output_rejected');
 assert.equal(src.split(r.old).length,2);fs.writeFileSync(out,src.replace(r.old,r.next));
}
async function validate(id,original,out){
 const r=get(id),a=fs.readFileSync(original,'utf8'),b=fs.readFileSync(out,'utf8');
 assert.equal(a.split(r.old).length,2);assert.equal(b,a.replace(r.old,r.next),'scope_rejected');
 assert.equal(await probe(original,id),false,'expected_real_failure');assert.equal(await probe(out,id),true,'repair_failed');
 console.log('SCC_DYNAMIC_REAL_REGRESSION_PASS='+id);
}
async function main(){
 const [cmd,...a]=process.argv.slice(2);
 if(cmd==='methodology'){assert.equal(a.length,3,'methodology requires trusted ledger, request, output');const policy=require('../ecosystem/mcp/superpowers-policy.cjs');save(a[2],policy.selectMethod(read(a[0]),read(a[1])));return}
 if(cmd==='discover'){const found=await discover();save(a[0],found);console.log('SCC_DYNAMIC_DISCOVERED='+JSON.stringify(found.map(t=>t.id)));return}
 if(cmd==='plan'){const l=read(a[0]),found=await discover();reconcile(l,found);save(a[1],eligible(l,found).map(({id,priority,worker,description})=>({id,priority,worker,description})));return}
 if(cmd==='claim'){
  const l=read(a[0]),found=await discover(),preferred=read(a[1]).preferred,t=select(l,found,preferred);
  if(t){claim(l,t,a[2]);console.log('SCC_DYNAMIC_CLAIMED='+t.id)}
  else console.log('SCC_DYNAMIC_NO_READY_TASK');
  save(a[0],l);save(a[3],t||{});return
 }
 if(cmd==='fixture'){fs.writeFileSync(a[1],get(a[0]).fixture);return}
 if(cmd==='candidate'){candidate(...a);return}
 if(cmd==='validate'){await validate(...a);return}
 if(cmd==='finish'){const l=read(a[0]);finish(l,a[1],a[2],a[3]==='success',a[4]);save(a[0],l);return}
 if(cmd==='dedup'){const l=read(a[0]),found=await discover();reconcile(l,found);const list=eligible(l,found);assert(!list.some(t=>t.id===a[1]));console.log('SCC_DYNAMIC_DUPLICATE_SUPPRESSED='+a[1]);console.log('SCC_DYNAMIC_NEXT_READY='+JSON.stringify(list.map(t=>t.id)));return}
 throw Error('unknown_command')
}
function offlinePolicy(l){if(l?.version!==1||l.policy?.production!==false||l.policy?.paidFallback!==false||l.policy?.maxTasksPerRun!==1||l.policy?.maxAttempts!==2||!l.tasks||!Array.isArray(l.history))throw Error("POLICY_DENIED")}
function offlineLeaseValid(t){const v=t?.offlineLease;return t?.state==="claimed"&&t.dispatchMode==="deterministic_offline_audit"&&t.modelDispatch===false&&typeof t.id==="string"&&t.id.startsWith("general-offline-")&&/^[a-f0-9]{64}$/.test(t.fingerprint)&&v?.fingerprint===t.fingerprint&&/^[a-f0-9]{32}$/.test(v.owner)&&Number.isSafeInteger(v.attempt)&&v.attempt===t.attempts&&v.attempt>=1&&v.attempt<=2&&Number.isSafeInteger(v.until)&&Number.isSafeInteger(Number(t.run))&&String(Number(t.run))===t.run&&v.until===Number(t.run)+60000}
function recoverOffline(l,now){offlinePolicy(l);if(!Number.isSafeInteger(now)||now<0||now>Number.MAX_SAFE_INTEGER-60000)throw Error("CLOCK_DENIED");const n=JSON.parse(JSON.stringify(l));if(Object.values(n.tasks).filter(t=>t.state==='claimed').length>1)throw Error('MULTIPLE_ACTIVE_CLAIMS');for(const t of Object.values(n.tasks)){if(!offlineLeaseValid(t)||now<=t.offlineLease.until)continue;const run=t.run;t.state=t.attempts<n.policy.maxAttempts?"ready":"coverage_blocked";delete t.offlineLease;n.history.push({id:t.id,event:"offline_lease_expired",run,attempt:t.attempts,state:t.state,modelCalls:0})}return n}
function selectOffline(l,findings,now){
 const n=recoverOffline(l,now),seen=new Set();if(!Array.isArray(findings))throw Error('FINDINGS_DENIED');
 for(const f of findings){const t=f&&n.tasks[f.id];if(!t||seen.has(f.id)||t.id!==f.id||t.fingerprint!==f.fingerprint||t.rule!==f.rule||t.priority!==f.priority||t.worker!==f.worker||t.sourceRevision!==f.sourceRevision||JSON.stringify(t.detail)!==JSON.stringify(f.detail)||!Number.isSafeInteger(t.priority)||t.dispatchMode!=='deterministic_offline_audit'||t.modelDispatch!==false||f.modelDispatch!==false)throw Error('FINDING_SCOPE_DENIED');seen.add(f.id);}
 const active=Object.values(n.tasks).some(t=>t.state==='claimed');
 const next=active?null:[...seen].map(id=>n.tasks[id]).filter(t=>t.state==='ready'&&Number.isSafeInteger(t.attempts)&&t.attempts>=0&&t.attempts<n.policy.maxAttempts).sort((a,b)=>b.priority-a.priority||a.id.localeCompare(b.id))[0]||null;
 const task=next?{id:next.id,rule:next.rule,priority:next.priority,worker:next.worker,fingerprint:next.fingerprint,detail:next.detail,sourceRevision:next.sourceRevision,modelDispatch:false}:null;
 return {ledger:n,next:task,active,modelDispatch:false,capacityDispatch:false};
}
function claimOffline(l,findings,now,owner){const p=selectOffline(l,findings,now);if(!p.next||typeof owner!=='string'||!/^[a-f0-9]{32}$/.test(owner))throw Error("CLAIM_DENIED");const t=p.ledger.tasks[p.next.id];t.state="claimed";t.attempts++;t.run=String(now);t.offlineLease={owner,attempt:t.attempts,until:now+60000,fingerprint:t.fingerprint};p.ledger.history.push({id:t.id,event:"claimed",run:t.run,attempt:t.attempts,modelCalls:0});return {ledger:p.ledger,task:p.next,lease:{...t.offlineLease,id:t.id,run:t.run}}}
function assertOfflineLease(l,lease,now){offlinePolicy(l);const t=l.tasks[lease?.id],v=t?.offlineLease;if(!Number.isSafeInteger(now)||!offlineLeaseValid(t)||v.owner!==lease.owner||v.attempt!==lease.attempt||v.fingerprint!==lease.fingerprint||t.run!==lease.run||now>v.until||now<Number(t.run))throw Error("STALE_LEASE");return t}
module.exports={RULES,discover,reconcile,eligible,select,claim,finish,probe,recoverOffline,selectOffline,claimOffline,assertOfflineLease};
if(require.main===module)main().catch(e=>{console.error(String(e.message).slice(0,150));process.exitCode=1});
