'use strict';
// One on-demand coordinator, one actual native search result, one claim at a time.
// Synthetic graph only; no live task mutation, no inference or client setup.
const fs=require('node:fs'),path=require('node:path'),crypto=require('node:crypto'),assert=require('node:assert/strict');
const {spawn,spawnSync}=require('node:child_process');
const {openCoordinator}=require('./offline-coordinator.cjs');
const {snapshotIdentity}=require('./queue-memory-bridge.cjs');
const {listen}=require('./local-worker-service.cjs');
const queue=require('../../scc-worker/dynamic-engine.cjs');
const roles=['aider','pullfrog','ai-auditor','codex'];
const revision='6a0c66cd47d7538abd9faba6cdd17eb1bb2ae025';
const files={'example.js':'function cbmFixtureReserve(x) { return x + 1; }\nfunction cbmFixtureRoute(x) { return cbmFixtureReserve(x); }\n'};
const symbol='cbmFixtureReserve',hash=x=>crypto.createHash('sha256').update(x).digest('hex');
async function run(){
 assert.equal(process.getuid(),0);
 const input=process.argv[2],s=fs.lstatSync(input);
 assert.ok(s.isFile()&&!s.isSymbolicLink()&&s.uid===0&&!(s.mode&0o077)&&s.size<=65536);
 const search=JSON.parse(fs.readFileSync(input,'utf8'));
 for(const g of search.groups||[])if(g.file==='/project/fixture/example.js')g.file='example.js';
 const {indexKey}=snapshotIdentity(revision,files);
 const receipt={scope:'synthetic',nativeAcceptanceRun:46194988591,revision,indexKey,engine:'0.12.1',publicArtifact:false,modelCalls:0,search};
 const root=fs.mkdtempSync('/tmp/scc-native-coord-');fs.chmodSync(root,0o711);
 const services=[];let coordinator;
 const exec=(uid,entry,args)=>new Promise((resolve,reject)=>{
  const p=spawn('/usr/bin/setpriv',['--reuid',String(uid),'--regid',String(uid),'--clear-groups','--no-new-privs',process.execPath,entry,...args],{env:{PATH:'/usr/bin:/bin',HOME:'/nonexistent',LANG:'C'},cwd:root,stdio:['ignore','pipe','pipe'],timeout:5000});
  let out='',err='';p.stdout.on('data',d=>out+=d);p.stderr.on('data',d=>err+=d);p.once('error',reject);p.once('close',rc=>resolve({rc,out,err}));
 });
 try{
  const db=path.join(root,'registry');fs.mkdirSync(db,{mode:0o700});coordinator=openCoordinator(db,crypto.randomBytes(32));
  coordinator.recordTrustedReceipt(revision,files,receipt);
  const keys=Object.fromEntries(roles.map(r=>[r,crypto.randomBytes(32)]));
  const ledger={version:1,tasks:{},history:[],policy:{maxTasksPerRun:1,maxAttempts:2,production:false,paidFallback:false}};
  const tasks=queue.RULES.map(r=>({id:r.id,worker:r.worker,priority:r.priority,description:r.description,fingerprint:hash(r.id+'\n'+r.old)}));
  queue.reconcile(ledger,tasks);
  const runId='59';let task=tasks.find(t=>t.worker==='Aider');
  queue.claim(ledger,task,runId);
  const provisioned=[];
  for(const [i,role] of roles.entries()){
   const uid=61001+i;
   for(const kind of ['passwd','group'])assert.equal(spawnSync('/usr/bin/getent',[kind,String(uid)]).status,2);
   const dir=path.join(root,role+'-socket');fs.mkdirSync(dir,{mode:0o700});
   const service=await listen({dir,coordinator,keys,allowedRole:role,loadTrusted:()=>({ledger,files,receipt})});services.push(service);
   fs.chownSync(dir,0,uid);fs.chmodSync(dir,0o710);fs.chownSync(service.socket,0,uid);fs.chmodSync(service.socket,0o660);
   const cred=path.join(root,role+'-credential');fs.mkdirSync(cred,{mode:0o700});fs.chownSync(cred,uid,uid);
   const key=path.join(cred,'key'),permit=path.join(cred,'permit');
   fs.writeFileSync(key,keys[role],{mode:0o400,flag:'wx'});fs.chownSync(key,uid,uid);
   const developer=role==='aider'||role==='codex';
   const entry=developer?path.join(__dirname,'developer-memory-preflight.cjs'):path.resolve(__dirname,role==='pullfrog'?'../../scc-gateway/queue-integration-task.cjs':'../../scc-worker/queue-review-structured.cjs');
   provisioned.push({role,uid,entry,args:[developer?role:'--memory-preflight',service.socket,key,permit],key,permit,socket:service.socket});
  }
  const digests=[];
  for(const p of provisioned){
   if(p.role==='codex'){
    // Release the test claim without publishing or approving anything.
    queue.finish(ledger,task.id,runId,false,'0');
    task=tasks.find(t=>t.worker==='Native Codex');queue.claim(ledger,task,runId);
   }
   assert.equal(Object.values(ledger.tasks).filter(t=>t.state==='claimed').length,1);
   fs.writeFileSync(p.permit,JSON.stringify(coordinator.issue(ledger,{taskId:task.id,run:runId,role:p.role,revision,indexKey,symbol})),{mode:0o400,flag:'wx'});fs.chownSync(p.permit,p.uid,p.uid);
   const other=provisioned.find(q=>q.uid!==p.uid);
   const bad=await exec(p.uid,'-e',["const fs=require('node:fs');try{fs.readFileSync(process.argv[1]);process.exit(9)}catch(e){process.exit(e.code==='EACCES'?0:8)}",other.key]);
   assert.equal(bad.rc,0);
   assert.notEqual((await exec(p.uid,p.entry,[p.args[0],other.socket,p.args[2],p.args[3]])).rc,0);
   const ok=await exec(p.uid,p.entry,p.args);assert.equal(ok.rc,0,ok.err);
   const data=JSON.parse(ok.out);assert.equal(data.role,p.role);assert.equal(data.modelDispatch,false);assert.equal(data.indexKey,indexKey);
   if(p.role==='aider'||p.role==='codex'){
    assert.equal(data.snippets[0].text,files['example.js'].split('\n')[0]);
    assert.equal(data.references.length,1);assert.equal(data.references[0].symbol,symbol);assert.equal(data.references[0].line,1);
    digests.push(hash(JSON.stringify(data.references)));
   }else{
    assert.equal(data.approved,false);assert.equal(data.referenceCount,1);digests.push(data.referencesDigest);
    assert.equal(data.snippets,undefined);
   }
   assert.notEqual((await exec(p.uid,p.entry,p.args)).rc,0);
   console.log('RESTORED_GRAPH_WORKER_PASS '+p.role);
  }
  assert.equal(new Set(digests).size,1);
  queue.finish(ledger,task.id,runId,false,'0');
  assert.equal(Object.values(ledger.tasks).filter(t=>t.state==='claimed').length,0);
  console.log('UNIFIED_NATIVE_CONTEXT_PASS roles=4 search_results=1 reindex=0 model_calls=0 digest='+digests[0]);
 }finally{for(const s of services)await s.close();if(coordinator)coordinator.close();fs.rmSync(root,{recursive:true,force:true})}
}
run().catch(e=>{console.error(e.message);process.exitCode=1});
