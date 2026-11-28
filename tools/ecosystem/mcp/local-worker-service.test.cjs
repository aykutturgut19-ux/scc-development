'use strict';
const fs=require('node:fs'),os=require('node:os'),path=require('node:path'),crypto=require('node:crypto'),assert=require('node:assert/strict');
const {test}=require('node:test'),{spawn}=require('node:child_process');
const {openCoordinator}=require('./offline-coordinator.cjs');
const {snapshotIdentity}=require('./queue-memory-bridge.cjs');
const {listen,get}=require('./local-worker-service.cjs');
const queue=require(process.env.ISSUE59_QUEUE_ENGINE);
const checkout=process.env.ISSUE59_WORKER_CHECKOUT;
test('real worker boundaries over role-authenticated local socket; signed grants survive replay check',async()=>{
 const dir=fs.mkdtempSync(path.join(os.tmpdir(),'scc-service-'));let service,c;
 try{
  const root=path.join(dir,'registry');fs.mkdirSync(root,{mode:0o700});
  c=openCoordinator(root,crypto.randomBytes(32));
  const revision='a'.repeat(40),files={'example.js':'function reserve(){return 1;}'},symbol='reserve';
  const {indexKey}=snapshotIdentity(revision,files);
  const receipt={scope:'synthetic',nativeAcceptanceRun:46194988591,revision,indexKey,engine:'0.12.1',publicArtifact:false,modelCalls:0,search:{cols:['name','label','lines','in','out'],groups:[{file:'example.js',qn_prefix:'fixture',rows:[[symbol,'Function','1',0,0]]}],total:1,count:1,returned:1,has_more:false,truncated:false}};
  c.recordTrustedReceipt(revision,files,receipt);
  const roles=['aider','codex','pullfrog','ai-auditor'],keys=Object.fromEntries(roles.map(r=>[r,crypto.randomBytes(32)]));
  const ledgers={};
  for(const r of queue.RULES){const l={version:1,tasks:{},history:[],policy:{maxTasksPerRun:1,maxAttempts:2,production:false,paidFallback:false}};const t={id:r.id,worker:r.worker,priority:r.priority,fingerprint:crypto.createHash('sha256').update(r.id+'\n'+r.old).digest('hex')};queue.reconcile(l,[t]);queue.claim(l,t,'59');ledgers[r.worker]=l;}
  let ledger=ledgers.Aider;
  const permit=role=>{const worker=role==='codex'?'Native Codex':'Aider';ledger=ledgers[worker];return c.issue(ledger,{taskId:queue.RULES.find(r=>r.worker===worker).id,run:'59',role,revision,indexKey,symbol})};
  service=await listen({dir,coordinator:c,keys,loadTrusted:()=>({ledger,files,receipt})});
  assert.equal(fs.statSync(service.socket).mode&0o777,0o600);
  await assert.rejects(get(service.socket,keys.codex,'aider',permit('aider')),/DENIED/);
  await assert.rejects(get(service.socket,keys.pullfrog,'pullfrog',permit('aider')),/DENIED/);
  for(const role of ['aider','codex']){
   const p=permit(role),ctx=await get(service.socket,keys[role],role,p);
   assert.equal(ctx.role,role);assert.equal(ctx.snippets[0].symbol,'reserve');
   await assert.rejects(get(service.socket,keys[role],role,p),/DENIED/);
  }
  for(const [role,entry] of [['pullfrog','tools/scc-gateway/queue-integration-task.cjs'],['ai-auditor','tools/scc-worker/queue-review-structured.cjs']]){
   const p=permit(role),kf=path.join(dir,role+'.key'),pf=path.join(dir,role+'.permit');
   fs.writeFileSync(kf,keys[role],{mode:0o400});fs.writeFileSync(pf,JSON.stringify(p),{mode:0o400});
   const out=await new Promise((resolve,reject)=>{
    const child=spawn(process.execPath,[path.join(checkout,entry),'--memory-preflight',service.socket,kf,pf],{env:{PATH:'/usr/bin:/bin'},stdio:['ignore','pipe','pipe'],timeout:5000});
    let data='',err='';child.stdout.on('data',b=>data+=b);child.stderr.on('data',b=>err+=b);child.on('error',reject);child.on('close',rc=>rc===0?resolve(JSON.parse(data)):reject(Error('CLI failed '+rc+' '+err)));
   });
   assert.equal(out.role,role);assert.equal(out.status,'evidence_received');assert.equal(out.approved,false);assert.equal(out.modelDispatch,false);
   await assert.rejects(get(service.socket,keys[role],role,p),/DENIED/);
   console.log('ACTUAL_WORKER_OFFLINE_BOUNDARY_PASS '+role);
  }
  const stale=permit('aider');ledger.tasks[stale.body.taskId].state='blocked';
  await assert.rejects(get(service.socket,keys.aider,'aider',stale),/DENIED/);
  console.log('LOCAL_ROLE_AUTH_REPLAY_STALE_PASS');
 }finally{if(service)await service.close();if(c)c.close();fs.rmSync(dir,{recursive:true,force:true})}
});
