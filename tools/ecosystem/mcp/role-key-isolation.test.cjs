'use strict';
const fs=require('node:fs'),os=require('node:os'),path=require('node:path'),crypto=require('node:crypto'),assert=require('node:assert/strict');
const {spawn,spawnSync}=require('node:child_process');
const {openCoordinator}=require('./offline-coordinator.cjs');
const {snapshotIdentity}=require('./queue-memory-bridge.cjs');
const {listen}=require('./local-worker-service.cjs');
const queue=require('../../scc-worker/dynamic-engine.cjs');
const roleNames=['aider','codex','pullfrog','ai-auditor'];
async function run(){
 assert.equal(process.getuid(),0);
 const root=fs.mkdtempSync('/tmp/scc-role-');fs.chmodSync(root,0o711);
 const services=[];let coordinator;
 const execute=(uid,entry,args)=>new Promise((resolve,reject)=>{
  const p=spawn('/usr/bin/setpriv',['--reuid',String(uid),'--regid',String(uid),'--clear-groups','--no-new-privs',process.execPath,entry,...args],{env:{PATH:'/usr/bin:/bin',HOME:'/nonexistent',LANG:'C'},cwd:root,stdio:['ignore','pipe','pipe'],timeout:5000});
  let out='',err='';p.stdout.on('data',d=>out+=d);p.stderr.on('data',d=>err+=d);p.once('error',reject);p.once('close',rc=>resolve({rc,out,err}));
 });
 try{
  const db=path.join(root,'registry');fs.mkdirSync(db,{mode:0o700});coordinator=openCoordinator(db,crypto.randomBytes(32));
  const revision='a'.repeat(40),files={'example.js':'function reserve(){return 1;}'},symbol='reserve';
  const {indexKey}=snapshotIdentity(revision,files);
  const receipt={scope:'synthetic',nativeAcceptanceRun:46194988591,revision,indexKey,engine:'0.12.1',publicArtifact:false,modelCalls:0,search:{cols:['name','label','lines','in','out'],groups:[{file:'example.js',qn_prefix:'fixture',rows:[[symbol,'Function','1',0,0]]}],total:1,count:1,returned:1,has_more:false,truncated:false}};
  coordinator.recordTrustedReceipt(revision,files,receipt);
  const keys=Object.fromEntries(roleNames.map(r=>[r,crypto.randomBytes(32)]));
  const provisioned=[];
  for(const [i,role] of roleNames.entries()){
   const uid=61001+i;
   for(const kind of ['passwd','group'])assert.equal(spawnSync('/usr/bin/getent',[kind,String(uid)]).status,2,'uid/gid already used');
   const r=queue.RULES.find(r=>r.worker===(role==='codex'?'Native Codex':'Aider'));
   const task={id:r.id,worker:r.worker,priority:r.priority,fingerprint:crypto.createHash('sha256').update(r.id+'\n'+r.old).digest('hex')};
   const ledger={version:1,tasks:{},history:[],policy:{maxTasksPerRun:1,maxAttempts:2,production:false,paidFallback:false}};
   queue.reconcile(ledger,[task]);queue.claim(ledger,task,'59');
   const dir=path.join(root,role+'-socket');fs.mkdirSync(dir,{mode:0o700});
   const service=await listen({dir,coordinator,keys,allowedRole:role,loadTrusted:()=>({ledger,files,receipt})});services.push(service);
   fs.chownSync(dir,0,uid);fs.chmodSync(dir,0o710);fs.chownSync(service.socket,0,uid);fs.chmodSync(service.socket,0o660);
   const cred=path.join(root,role+'-credential');fs.mkdirSync(cred,{mode:0o700});fs.chownSync(cred,uid,uid);
   const key=path.join(cred,'key'),permit=path.join(cred,'permit');
   fs.writeFileSync(key,keys[role],{mode:0o400,flag:'wx'});fs.chownSync(key,uid,uid);
   fs.writeFileSync(permit,JSON.stringify(coordinator.issue(ledger,{taskId:task.id,run:'59',role,revision,indexKey,symbol})),{mode:0o400,flag:'wx'});fs.chownSync(permit,uid,uid);
   const developer=role==='aider'||role==='codex';
   const entry=developer?path.join(__dirname,'developer-memory-preflight.cjs'):path.resolve(__dirname,role==='pullfrog'?'../../scc-gateway/queue-integration-task.cjs':'../../scc-worker/queue-review-structured.cjs');
   provisioned.push({role,uid,entry,args:[developer?role:'--memory-preflight',service.socket,key,permit],key,socket:service.socket});
  }
  for(const p of provisioned){
   const other=provisioned.find(q=>q.uid!==p.uid);
   const denied=await execute(p.uid,'-e',["const fs=require('node:fs');try{fs.readFileSync(process.argv[1]);process.exit(9)}catch(e){process.exit(e.code==='EACCES'?0:8)}",other.key]);
   assert.equal(denied.rc,0,'cross role key read must fail');
   const wrong=await execute(p.uid,p.entry,[p.args[0],other.socket,p.args[2],p.args[3]]);
   assert.notEqual(wrong.rc,0,'cross role socket must fail');
   const ok=await execute(p.uid,p.entry,p.args);assert.equal(ok.rc,0,ok.err);
   const data=JSON.parse(ok.out);assert.equal(data.role,p.role);assert.equal(data.modelDispatch,false);
   if(p.role==='aider'||p.role==='codex')assert.equal(data.snippets[0].symbol,'reserve');else assert.equal(data.approved,false);
   const replay=await execute(p.uid,p.entry,p.args);assert.notEqual(replay.rc,0);
   console.log('DISTINCT_UID_WORKER_PASS '+p.role);
  }
 }finally{for(const s of services)await s.close();if(coordinator)coordinator.close();fs.rmSync(root,{recursive:true,force:true})}
}
run().catch(e=>{console.error(e.message);process.exitCode=1});
