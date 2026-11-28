'use strict';
const fs=require('node:fs'),path=require('node:path'),os=require('node:os'),crypto=require('node:crypto'),assert=require('node:assert/strict'),vm=require('node:vm');
const {spawnSync}=require('node:child_process');
const {test}=require('node:test');
const {verifyEvidence}=require('./evidence-consumers.cjs');
const base={taskId:'synthetic-task',run:'59',role:'pullfrog',revision:'a'.repeat(40),indexKey:'b'.repeat(64),taskFingerprint:'c'.repeat(64),attempt:1,referenceCount:1,referencesDigest:'d'.repeat(64),scope:'synthetic',modelDispatch:false,nativeExecution:false};
test('Pullfrog pinned prompt_file reader consumes exact evidence (extracted pure source function, not full action)',()=>{
 const src=fs.readFileSync(process.env.ISSUE59_PULLFROG_PAYLOAD,'utf8');
 const blob=crypto.createHash('sha1').update('blob '+Buffer.byteLength(src)+'\0').update(src).digest('hex');
 assert.equal(blob,'e8d2ccb653d4e1a64deba64407134b65cd42ecec');
 const m=src.match(/function resolvePromptFile\(input: string\): string \{[\s\S]*?\n\}/);assert.ok(m);
 const code=m[0].replace('(input: string): string','(input)');
 const d=fs.mkdtempSync(path.join(os.tmpdir(),'scc-pf-'));
 try{
  const filename=path.join(d,'evidence.json'),payload=JSON.stringify(base);
  fs.writeFileSync(filename,payload,{mode:0o400});
  // Run exact upstream reader body with only fixture file access; vm is not a sandbox.
  const read=vm.runInNewContext(code+'\nresolvePromptFile',{process:{env:{GITHUB_WORKSPACE:d}},isAbsolute:path.isAbsolute,resolve:path.resolve,readFileSync:(p,enc)=>{assert.equal(p,filename);return fs.readFileSync(p,enc)}});
  const readback=read('evidence.json');assert.equal(readback,payload);
  assert.equal(verifyEvidence(JSON.parse(readback),'pullfrog',base).status,'evidence_received');
 }finally{fs.rmSync(d,{recursive:true,force:true})}
});
test('actual new auditor preflight CLI reads evidence without invoking existing model review',()=>{
 const d=fs.mkdtempSync(path.join(os.tmpdir(),'scc-audit-'));
 try{
  const a=path.join(d,'e.json'),b=path.join(d,'expected.json');fs.writeFileSync(a,JSON.stringify({...base,role:'ai-auditor'}));fs.writeFileSync(b,JSON.stringify(base));
  const r=spawnSync(process.execPath,[path.join(__dirname,'evidence-consumers.cjs'),'ai-auditor',a,b],{env:{PATH:'/usr/bin:/bin'},encoding:'utf8',timeout:5000});
  assert.equal(r.status,0,r.stderr);const v=JSON.parse(r.stdout);assert.equal(v.approved,false);assert.equal(v.modelDispatch,false);
 }finally{fs.rmSync(d,{recursive:true,force:true})}
});
for(const [n,x] of Object.entries({wrongRole:{role:'aider'},wrongRevision:{revision:'z'},wrongClaim:{taskId:'other'},wrongRun:{run:'60'},wrongAttempt:{attempt:2},rawCode:{snippets:[]},model:{modelDispatch:true},wrongScope:{scope:'private'},empty:{referenceCount:0}})){
 test('reject '+n,()=>assert.throws(()=>verifyEvidence({...base,...x},'pullfrog',base),/EVIDENCE_DENIED/));
}
