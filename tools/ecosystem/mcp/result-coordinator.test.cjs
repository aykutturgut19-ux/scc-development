'use strict';
const a=require('node:assert/strict'),fs=require('node:fs'),os=require('node:os'),path=require('node:path'),crypto=require('node:crypto'),{spawnSync}=require('node:child_process');
const {openCoordinator}=require('./offline-coordinator.cjs'),{snapshotIdentity}=require('./queue-memory-bridge.cjs'),{runFencedResult}=require('./result-coordinator.cjs'),queue=require('../../scc-worker/dynamic-engine.cjs');
const {PGHOST,PGBIN}=process.env;
function query(q){const p=spawnSync('sudo',['-u','postgres','env','PGHOST='+PGHOST,'PGUSER=postgres','PGDATABASE=postgres',path.join(PGBIN,'psql'),'-X','-qAt','-v','ON_ERROR_STOP=1','-c',q],{encoding:'utf8',timeout:8000});if(p.status!==0)throw Error('local SQL failed');return p.stdout.trim()}
const lit=s=>"'"+s.replaceAll("'","''")+"'";
const rev='a'.repeat(40),owner='11111111-1111-4111-8111-111111111111',roles=['aider','codex','pullfrog','ai-auditor'];
const files={'src/queue.js':'function reserve(){return 1;}'},symbol='reserve',{indexKey}=snapshotIdentity(rev,files);
const receipt={scope:'synthetic',nativeAcceptanceRun:46194988591,revision:rev,indexKey,engine:'0.12.1',publicArtifact:false,modelCalls:0,search:{cols:['name','label','lines','in','out'],groups:[{file:'src/queue.js',qn_prefix:'fixture',rows:[[symbol,'Function','1',0,0]]}],total:1,count:1,returned:1,has_more:false,truncated:false}};
const dir=fs.mkdtempSync(path.join(os.tmpdir(),'scc-result-')),coordinator=openCoordinator(dir,crypto.randomBytes(32));coordinator.recordTrustedReceipt(rev,files,receipt);
const sqlCommit=(c,b)=>query("SELECT issue59_lease_pilot.commit_result_task("+[lit(c.owner),c.fence,lit(c.taskId),lit(c.revision),lit(c.role),"decode("+lit(b.toString('hex'))+",'hex')"].join(',')+")")==='t';
async function main(){try{
 for(const role of roles){
  const taskId='result-'+role,ledger={version:1,tasks:{},history:[],policy:{maxTasksPerRun:1,maxAttempts:2,production:false,paidFallback:false}};
  const task={id:taskId,worker:role==='codex'?'Native Codex':'Aider',priority:1,fingerprint:'b'.repeat(64)};queue.reconcile(ledger,[task]);queue.claim(ledger,task,'59');
  const fence=Number(query("SELECT issue59_lease_pilot.acquire_result_task("+[lit(owner),30,lit(taskId),lit(rev),lit(role)].join(',')+")"));a(fence>0);
  const claim={owner,fence,taskId,revision:rev,role},permit=coordinator.issue(ledger,{taskId,run:'59',role,revision:rev,indexKey,symbol},1000);
  const loadTrusted=()=>({claim,ledger,files,receipt});
  const expected=Buffer.from(JSON.stringify({role,taskId,referenceCount:1,scope:'synthetic',approved:false}));
  const execute=async ctx=>Buffer.from(JSON.stringify({role:ctx.role,taskId:ctx.taskId,referenceCount:ctx.references?.length??ctx.referenceCount,scope:ctx.scope,approved:false}));
  const validate=async(ctx,b)=>b.equals(expected)&&ctx.modelDispatch===false;
  a.equal(sqlCommit({...claim,role:roles.find(x=>x!==role)},expected),false);
  a.equal(sqlCommit(claim,Buffer.alloc(4097)),false);
  const res=await runFencedResult({coordinator,loadTrusted,execute,validate,commit:sqlCommit,permit,authenticatedRole:role,now:1001});a.equal(res.committed,true);a.equal(res.approved,false);
  a.equal(query("SELECT encode(p.payload,'hex')||':'||r.result_digest FROM issue59_lease_pilot.result_payloads p JOIN issue59_lease_pilot.task_receipts r USING(task_id,revision) WHERE p.task_id="+lit(taskId)),expected.toString('hex')+':'+res.digest);
  a.equal(sqlCommit(claim,expected),false);
  await a.rejects(runFencedResult({coordinator,loadTrusted,execute,validate,commit:sqlCommit,permit,authenticatedRole:role,now:1002}),/REPLAY_DENIED/);
  console.log('ISSUE59_RESULT_PASS '+role+' actual_bytes_digest_atomic_receipt');
 }
 a.equal(query("SELECT count(*) FROM issue59_lease_pilot.result_payloads"),'4');a.equal(query("SELECT count(*) FROM issue59_lease_pilot.task_receipts"),'4');
 a.equal(query("SELECT count(*) FROM pg_roles WHERE rolname IN ('anon','authenticated','service_role') AND has_schema_privilege(oid,'issue59_lease_pilot','USAGE')"),'0');
 console.log('ISSUE59_RESULT_ALL_PASS 4 synthetic worker context outputs stored in disposable PostgreSQL; zero model calls');
 }finally{coordinator.close();fs.rmSync(dir,{recursive:true,force:true})}}
main().catch(e=>{console.error(e.message);process.exitCode=1});
