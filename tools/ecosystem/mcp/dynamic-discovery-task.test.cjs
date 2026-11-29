'use strict';
const a=require('node:assert/strict'),fs=require('node:fs'),os=require('node:os'),path=require('node:path'),crypto=require('node:crypto'),{spawnSync}=require('node:child_process');
const {runProtocol}=require('./result-protocol.cjs');
const {openCoordinator}=require('./offline-coordinator.cjs'),{snapshotIdentity}=require('./queue-memory-bridge.cjs'),{runFencedResult}=require('./result-coordinator.cjs'),queue=require('../../scc-worker/dynamic-engine.cjs');
const {PGHOST,PGBIN}=process.env;
function query(q){const p=spawnSync('sudo',['-u','postgres','env','PGHOST='+PGHOST,'PGUSER=postgres','PGDATABASE=postgres',path.join(PGBIN,'psql'),'-X','-qAt','-v','ON_ERROR_STOP=1','-c',q],{encoding:'utf8',timeout:8000});if(p.status!==0)throw Error('local SQL failed');return p.stdout.trim()}
const lit=s=>"'"+s.replaceAll("'","''")+"'";
const {revision}=require('./maintenance-task.cjs');
const {taskId,runDiscovery}=require('./dynamic-discovery-task.cjs');
const policy=require('../../scc-gateway/groq-worker-policy.cjs');
const rev=revision(),owner='11111111-1111-4111-8111-111111111111',roles=['aider','codex','pullfrog','ai-auditor'];
const files={'src/queue.js':'function reserve(){return 1;}'},symbol='reserve',{indexKey}=snapshotIdentity(rev,files);
const receipt={scope:'synthetic',nativeAcceptanceRun:46194988591,revision:rev,indexKey,engine:'0.12.1',publicArtifact:false,modelCalls:0,search:{cols:['name','label','lines','in','out'],groups:[{file:'src/queue.js',qn_prefix:'fixture',rows:[[symbol,'Function','1',0,0]]}],total:1,count:1,returned:1,has_more:false,truncated:false}};
const dir=fs.mkdtempSync(path.join(os.tmpdir(),'scc-result-')),coordinator=openCoordinator(dir,crypto.randomBytes(32));coordinator.recordTrustedReceipt(rev,files,receipt);
const sqlCommit=(c,b)=>query("SELECT issue59_lease_pilot.commit_result_task("+[lit(c.owner),c.fence,lit(c.taskId),lit(c.revision),lit(c.role),"decode("+lit(b.toString('hex'))+",'hex')"].join(',')+")")==='t';
async function main(){try{
 a.throws(()=>policy.authorized({GROQ_API_KEY:'gsk_fake',SCC_DEV_GROQ_FREE_CONFIRMED:'true'}),/central_gateway_required/);
 await a.rejects(policy.preflight({GROQ_API_KEY:'gsk_fake'}),/central_gateway_required/);
 await a.rejects(policy.preflight({},async()=>({scope:'live',modelCalls:0,data:[]})),/offline_catalog_required/);
 const v=await policy.preflight({},async()=>({scope:'offline_fixture',modelCalls:0,data:[null,{id:'unknown'},{id:'openai/gpt-oss-20b'}]}));
 a.deepEqual(v.models,['groq/openai/gpt-oss-20b']);a.equal(v.dispatchAllowed,false);a.equal(v.modelCalls,0);
 const cli=spawnSync(process.execPath,[require.resolve('../../scc-gateway/groq-worker-policy.cjs'),'--models'],{env:{GROQ_API_KEY:'gsk_fake',SCC_DEV_GROQ_FREE_CONFIRMED:'true'},encoding:'utf8'});a.notEqual(cli.status,0);a.equal(cli.stdout,'');console.log('ISSUE59_CENTRAL_POLICY_PASS offline_catalog_only_no_direct_dispatch');
 const ledger={version:1,tasks:{},history:[],policy:{maxTasksPerRun:1,maxAttempts:2,production:false,paidFallback:false}};
 const task={id:taskId,worker:'Aider',priority:1,fingerprint:'b'.repeat(64)};queue.reconcile(ledger,[task]);queue.claim(ledger,task,'59');
 const role='ai-auditor',fence=Number(query("SELECT issue59_lease_pilot.acquire_result_task("+[lit(owner),60,lit(taskId),lit(rev),lit(role)].join(',')+")"));a(fence>0);
 const claim={owner,fence,taskId,revision:rev,role},permit=coordinator.issue(ledger,{taskId,run:'59',role,revision:rev,indexKey,symbol});
 await runDiscovery({coordinator,loadTrusted:()=>({claim,ledger,files,receipt}),commit:sqlCommit,permit});
 const raw=query("SELECT encode(p.payload,'hex') FROM issue59_lease_pilot.result_payloads p JOIN issue59_lease_pilot.task_receipts r USING(task_id,revision) WHERE p.task_id="+lit(taskId)+" AND r.result_digest=encode(sha256(p.payload),'hex')");
 const result=JSON.parse(Buffer.from(raw,'hex').toString('utf8'));a.deepEqual(result.discovered,[]);a.equal(result.rulesChecked.length,2);a.equal(result.dispatchAllowed,false);a.equal(result.modelCalls,0);a.equal(result.approved,false);
 a.equal(query("SELECT coalesce(issue59_lease_pilot.acquire_result_task("+[lit(owner),60,lit(taskId),lit(rev),lit(role)].join(',')+")::text,'denied')"),'denied');
 console.log('ISSUE59_DYNAMIC_DISCOVERY_RESULT '+JSON.stringify(result));console.log('ISSUE59_CENTRAL_POLICY_PASS actual_policy_discovery_fenced_receipt');
 }finally{coordinator.close();fs.rmSync(dir,{recursive:true,force:true})}}
main().catch(e=>{console.error(e.message);process.exitCode=1});
