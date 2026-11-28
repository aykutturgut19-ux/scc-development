'use strict';
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict'),crypto=require('node:crypto');
const {snapshotIdentity,contextForClaim}=require('./queue-memory-bridge.cjs');
const [engine,receiptFile,out,revision,run]=process.argv.slice(2);
const queue=require(path.resolve(engine));
const files={'example.js':'function cbmFixtureReserve(x) { return x + 1; }\nfunction cbmFixtureRoute(x) { return cbmFixtureReserve(x); }\n'};
const symbol='cbmFixtureReserve',search=JSON.parse(fs.readFileSync(receiptFile,'utf8'));
for(const g of search.groups||[]){if(g.file==='/project/fixture/example.js')g.file='example.js';}
const snapshot=snapshotIdentity(revision,files);
const receipt={scope:'synthetic',nativeAcceptanceRun:46194988591,revision,indexKey:snapshot.indexKey,engine:'0.12.1',modelCalls:0,publicArtifact:false,search};
fs.mkdirSync(out,{mode:0o700});
for(const role of ['aider','codex','pullfrog','ai-auditor']){
 const rule=queue.RULES.find(r=>r.worker===(role==='codex'?'Native Codex':'Aider'));
 const t={id:rule.id,worker:rule.worker,priority:rule.priority,description:rule.description,fingerprint:crypto.createHash('sha256').update(rule.id+'\n'+rule.old).digest('hex')};
 const ledger={version:1,tasks:{},history:[],policy:{maxTasksPerRun:1,maxAttempts:2,production:false,paidFallback:false}};
 queue.reconcile(ledger,[t]);queue.claim(ledger,t,run);
 const ctx=contextForClaim({ledger,taskId:t.id,run,role,revision,files,receipt,symbol});
 assert.equal(ctx.modelDispatch,false);
 if(['aider','codex'].includes(role))assert.equal(ctx.snippets[0].text,files['example.js'].split('\n')[0]);
 else assert.equal(ctx.referenceCount,1);
 fs.writeFileSync(path.join(out,role+'.json'),JSON.stringify(ctx),{flag:'wx',mode:0o400});
 console.log('QUEUE_NATIVE_CONTEXT_PASS '+role);
}
