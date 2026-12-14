#!/usr/bin/env node
'use strict';
// One-shot existing Issue #59 closure host driver. Never a model worker.
const fs=require('node:fs'),os=require('node:os'),path=require('node:path'),crypto=require('node:crypto');
const {execFileSync}=require('node:child_process');
const {createInterface}=require('node:readline/promises');
const R='aykutturgut19-ux/scc-development',URL='https://github.com/'+R+'.git',BR='development/issue59-worker-integration-20261129',REF='refs/heads/'+BR,LED='refs/heads/scc/dynamic-queue-ledger';
const BASE='733f0549fa03cd0e57e20bc80caa43b6b13278de',L='6412536b68f073e8cae5d25f61a2f567b3aa7cc8',H='6547e9a0d708e436455c67b35587317b29919577',S='32fa8b40d3822f487f788fae40bc8d7f0317a44d';
const scope='8615cc65ae3f050388b9fbbc24aa6f9ef175d4c1c1ae8c274a280869f9864925',rp='27b1a65f8176db9f6e47581504834f9442d9fa572b131f7b2bbb92c4f79d5511',wp='db4deaac96b130fbbdfad9614f8d00566a9aaad0c5eb3345c39cda1e71cbd3f0';
const rev=process.argv[2],root=process.cwd(),auth=path.join(os.homedir(),'.local/state/scc-mr32/closure-authority');
const env={...process.env,GIT_TERMINAL_PROMPT:'0'};for(const k of ['GH_TOKEN','GITHUB_TOKEN','GITHUB_RUN_ID','GIT_TRACE','GIT_CURL_VERBOSE','GIT_TRACE_CURL','GH_DEBUG'])delete env[k];
const assert=(x,msg)=>{if(!x)throw Error(msg)}, hash=x=>crypto.createHash('sha256').update(x).digest('hex'), pin=p=>hash(crypto.createPublicKey(p).export({type:'spki',format:'der'}));
const ex=(cmd,args,opt={})=>execFileSync(cmd,args,{cwd:root,env,encoding:'utf8',timeout:30000,maxBuffer:8*1024*1024,stdio:['ignore','pipe','pipe'],...opt}).trim();
const gh=(...a)=>ex('gh',a),api=p=>JSON.parse(gh('api','repos/'+R+(p?'/'+p:''))), git=(...a)=>ex('git',a), v=n=>gh('variable','get',n,'-R',R), setv=(n,x)=>gh('variable','set',n,'-R',R,'--body',x), sleep=n=>new Promise(r=>setTimeout(r,n));
const remote=ref=>git('ls-remote','--exit-code','--refs',URL,ref).split('\t')[0];
const post=body=>gh('api','--method','POST','repos/'+R+'/issues/59/comments','-f','body='+body,'--jq','.id');
const vf='SCC_CLOSURE_REVIEWER_ENABLED',cf='SCC_CLOSURE_INDEPENDENT_REVIEWER_CONFIRMED';
let stage='preflight',runId=null,changed=[],work=[],d=null,budget,attemptStarted=false,rl=null;
const inputAbort=new AbortController();
for(const sig of ['SIGINT','SIGTERM'])process.once(sig,()=>inputAbort.abort());
const alive=()=>assert(!inputAbort.signal.aborted,'USER_STOPPED');
async function ask(prompt,ms){alive();assert(Number.isSafeInteger(ms)&&ms>0,'INPUT_DEADLINE');return (await rl.question(prompt,{signal:AbortSignal.any([inputAbort.signal,AbortSignal.timeout(ms)])})).trim()}
function parseReady(line,now){
 const m=/^SCC_REVIEWER_READY_V3 ([a-f0-9]{32}) ([0-9]{13}) ([a-f0-9]{128})$/.exec(line);assert(m,'LOCAL_READY_FORMAT_DENIED');
 const at=Number(m[2]);assert(Number.isSafeInteger(at)&&at<=now+30000&&now-at<=180000,'LOCAL_READY_EXPIRED');return {nonce:m[1],at,signature:m[3]};
}
function parseSignature(line){const m=/^SCC_REVIEWER_SIGNATURE_V3 ([a-f0-9]{128})$/.exec(line);assert(m,'LOCAL_SIGNATURE_FORMAT_DENIED');return m[1]}
function validSignature(publicPem,message,sig){return crypto.verify(null,Buffer.from(message),crypto.createPublicKey(publicPem),Buffer.from(sig,'hex'))}
function privateRead(n){const f=path.join(auth,n),st=fs.lstatSync(f);assert(st.isFile()&&!st.isSymbolicLink()&&(st.mode&0o077)===0&&st.uid===process.getuid(),'PRIVATE_FILE_DENIED');return fs.readFileSync(f,'utf8')}
function checkout(name,sha){
 try{git('cat-file','-e',sha+'^{commit}')}catch{git('fetch','--no-tags','--no-write-fetch-head',URL,sha)}
 const p=path.join(d,name);git('worktree','add','--detach',p,sha);work.push(p);assert(git('-C',p,'rev-parse','HEAD')===sha,'CHECKOUT_DENIED');return p;
}
async function main(){
 assert(process.env.CODESPACE_NAME==='fluffy-doodle-gxpvj7rgxqpg2rwg'&&/^[a-f0-9]{40}$/.test(rev||''),'WRITER_HOST_DENIED');
 assert(gh('api','user','--jq','.login')==='aykutturgut19-ux'&&api('').permissions?.admin===true,'WRITER_AUTH_DENIED');
 assert(remote(REF)===BASE&&remote(LED)===L,'AUTHORITY_CHANGED');
 const workflow=api('actions/workflows/issue59-general-offline.yml');assert(workflow.state==='active'&&Number.isSafeInteger(workflow.id),'WORKFLOW_NOT_ACTIVE');
 assert(process.stdin.isTTY&&process.stdout.isTTY&&typeof AbortSignal.any==='function','INTERACTIVE_NODE_REQUIRED');
 assert(v('SCC_ACTIONS_HARD_STOP_CONFIRMED')==='true'&&v('SCC_WIDE_DISCOVERY_FREE_BUDGET_CONFIRMED')==='true'&&v('SCC_CLOSURE_BUDGET_SCOPE_DIGEST')===scope,'BUDGET_SCOPE_DENIED');
 const reviewer=fs.readFileSync(path.join(auth,'reviewer-public.pem'),'utf8'),writerPub=fs.readFileSync(path.join(auth,'writer-public.pem'),'utf8'),secret=privateRead('closure-challenge.hex').trim();
 assert(pin(reviewer)===rp&&pin(writerPub)===wp&&pin(privateRead('writer-rsa.pem'))===wp&&/^[a-f0-9]{64}$/.test(secret),'AUTHORITY_KEYS_DENIED');
 assert(pin(v('SCC_CLOSURE_INDEPENDENT_REVIEWER_PUBLIC_KEY_PEM'))===rp&&pin(v('SCC_CLOSURE_HANDOFF_WRITER_PUBLIC_KEY_PEM'))===wp&&v('SCC_CLOSURE_INDEPENDENT_REVIEWER_KEY_SHA256')===rp&&v('SCC_CLOSURE_HANDOFF_WRITER_KEY_SHA256')===wp,'REPO_KEYS_DENIED');
 assert(git('config','user.name')&&git('config','user.email'),'GIT_IDENTITY_REQUIRED');
 process.umask(0o077);d=fs.mkdtempSync(path.join(auth,'closure-attempt-'));
 stage='prepare_exact_worktrees';
 const runtime=checkout('runtime',rev),ledger=checkout('ledger',L),historical=checkout('historical',H),source=checkout('source',S);
 assert(git('-C',runtime,'rev-parse',rev+'^')===BASE&&git('-C',runtime,'log','-1','--format=%s')==='scc: admit independent closure reviewer','ACTIVATION_COMMIT_DENIED');
 const expected=['roadmap2/general-offline-coordinator/closure-human-reviewer.sh','roadmap2/general-offline-coordinator/closure-writer-host.cjs'].sort().join('\n');
 assert(git('-C',runtime,'diff','--name-only',BASE,rev).split('\n').sort().join('\n')===expected,'ACTIVATION_PATH_DENIED');
 assert(git('-C',runtime,'rev-parse','HEAD:roadmap2/general-offline-coordinator/core.cjs')==='67079dd00522bc58607c084ee88528bc4d55ffd5'&&git('-C',runtime,'rev-parse','HEAD:.github/workflows/issue59-general-offline.yml')==='ebc46840e0c1a4c6ebd66ed414a5e71a7973cefd','RUNTIME_PIN_DENIED');
 const runFile=path.join(d,'review-run.json'),jobsFile=path.join(d,'review-jobs.json'),logFile=path.join(d,'review.log');
 fs.writeFileSync(runFile,gh('api','repos/'+R+'/actions/runs/48376751335'),{mode:0o600});
 fs.writeFileSync(jobsFile,gh('api','repos/'+R+'/actions/runs/48376751335/jobs?per_page=100'),{mode:0o600});
 fs.writeFileSync(logFile,gh('api','--allow-escape-sequences','repos/'+R+'/actions/jobs/148563447172/logs')+'\n',{mode:0o600});
 stage='wait_local_reviewer';
 const scriptPath='roadmap2/general-offline-coordinator/closure-human-reviewer.sh';
 assert(git('-C',runtime,'rev-parse','HEAD:'+scriptPath)==='9475e71014677d5bb1bfa9732bd6de10c093773e'&&git('-C',runtime,'hash-object',scriptPath)==='9475e71014677d5bb1bfa9732bd6de10c093773e','OFFLINE_SIGNER_PIN_DENIED');
 rl=createInterface({input:process.stdin,output:process.stdout,terminal:true});
 console.log('SCC_LOCAL_REVIEWER_READY_REQUIRED (use verified offline signer on Windows; no network required)');
 const ready=parseReady(await ask('Paste SCC_REVIEWER_READY_V3 line: ',180000),Date.now());
 const readyMessage=JSON.stringify(['scc-closure-local-ready-v3',scope,rev,rp,wp,ready.nonce,ready.at]);
 assert(validSignature(reviewer,readyMessage,ready.signature),'LOCAL_READY_SIGNATURE_DENIED');
 console.log('SCC_LOCAL_READY_SIGNATURE_VERIFIED');
 alive();
 const names=new Set(JSON.parse(gh('variable','list','-R',R,'--json','name')).map(x=>x.name));
 const prior=[cf,vf].map(n=>[n,names.has(n)?v(n):null]);for(const [,prev] of prior)assert(prev===null||prev==='false','REVIEWER_ALREADY_ENABLED');
 budget=Number(v('SCC_CLOSURE_BUDGET_EXPIRES_AT'));assert(Number.isSafeInteger(budget)&&budget-Date.now()<=1800000,'BUDGET_EXPIRY_DENIED');
 if(budget-Date.now()<360000){budget=Date.now()+1800000;setv('SCC_CLOSURE_BUDGET_EXPIRES_AT',String(budget));assert(v('SCC_CLOSURE_BUDGET_EXPIRES_AT')===String(budget),'BUDGET_RENEWAL_DENIED')}
 assert(remote(REF)===BASE&&remote(LED)===L,'AUTHORITY_CHANGED');alive();
 stage='activate_one_reviewer';
 for(const [n,prev] of prior){changed.push([n,prev]);setv(n,'true')}
 assert(v(cf)==='true'&&v(vf)==='true','REVIEWER_FLAG_DENIED');
 attemptStarted=true;
 git('push','--force-with-lease='+REF+':'+BASE,URL,rev+':'+REF);
 assert(remote(REF)===rev,'ACTIVATION_READBACK_DENIED');
 console.log('SCC_REVIEWER_RUN_REQUESTED');
 stage='wait_exact_run';const runUntil=Date.now()+150000;
 while(Date.now()<runUntil){alive();
  const q=api('actions/workflows/issue59-general-offline.yml/runs?head_sha='+rev+'&event=push&per_page=10').workflow_runs||[];
  const a=q.filter(x=>x.head_sha===rev&&x.event==='push'&&x.run_attempt===1&&x.head_branch===BR);
  assert(a.length<=1,'AMBIGUOUS_RUN');if(a.length){runId=String(a[0].id);assert(a[0].status!=='completed','RUN_ALREADY_COMPLETED');break}await sleep(2000);
 }
 assert(runId&&/^[1-9]\d{0,20}$/.test(runId),'RUN_NOT_FOUND');
 stage='wait_admission_step';const stepUntil=Date.now()+110000;
 while(Date.now()<stepUntil){alive();
  const jobs=api('actions/runs/'+runId+'/jobs?per_page=100').jobs||[],j=jobs.find(x=>x.name==='independent-closure-reviewer');
  assert(!jobs.some(x=>x.name!=='independent-closure-reviewer'&&x.status!=='queued'&&x.conclusion!=='skipped'),'UNEXPECTED_JOB');
  if(j?.status==='completed')throw Error('REVIEWER_JOB_COMPLETED_BEFORE_GRANT');
  if(j?.steps?.some(s=>s.name==='Admit independently signed run-bound grant and encrypt reviewer identity'&&s.status==='in_progress'))break;
  await sleep(1200);
 }
 const jobs=api('actions/runs/'+runId+'/jobs?per_page=100').jobs||[];
 assert(jobs.some(j=>j.name==='independent-closure-reviewer'&&j.steps?.some(s=>s.name==='Admit independently signed run-bound grant and encrypt reviewer identity'&&s.status==='in_progress')),'ADMISSION_STEP_NOT_READY');
 const checkRun=()=>{const r=api('actions/runs/'+runId);assert(String(r.id)===runId&&r.head_sha===rev&&r.head_branch===BR&&r.repository?.full_name===R&&r.workflow_id===workflow.id&&r.path==='.github/workflows/issue59-general-offline.yml'&&r.event==='push'&&r.run_attempt===1&&r.status==='in_progress','EXACT_REVIEWER_RUN_DENIED')};
 checkRun();assert(remote(LED)===L&&Date.now()+60000<=budget,'AUTHORITY_OR_BUDGET_CHANGED');alive();
 // The HMAC is a coordinator challenge only; it is NOT human approval.
 // Only the separate local Ed25519 signature can authorize this exact grant.
 stage='issue_challenge';
 const nonce=crypto.randomBytes(16).toString('hex'),expiresAt=Date.now()+60000;
 const grant={expiresAt,nonce,reviewerKeySha256:rp,reviewerRunId:runId,reviewerWorkflowRevision:rev,scopeDigest:scope,writerKeySha256:wp,writerRevision:rev};
 const body={approved:true,decision:'resolve_development_observation',modelCalls:0,nonce,productionWrites:0,scopeDigest:scope};
 const signature=crypto.createHmac('sha256',Buffer.from(secret,'hex')).update(JSON.stringify(body)).digest('hex');
 // Only public challenge metadata crosses the clipboard. The HMAC key stays here.
 console.log('SCC_REQUEST_V3 '+[rev,runId,nonce,expiresAt,signature].join(' '));
 const reviewerSignature=parseSignature(await ask('Paste SCC_REVIEWER_SIGNATURE_V3 line: ',Math.min(30000,expiresAt-Date.now()-20000)));
 const approval={body,signature,reviewerSignature};
 const message=JSON.stringify(['scc-independent-closure-approval-v2',scope,runId,rev,rev,nonce,expiresAt,rp,wp,hash(JSON.stringify(body)),signature]);
 assert(validSignature(reviewer,message,reviewerSignature),'LOCAL_TASK_SIGNATURE_DENIED');
 alive();checkRun();
 assert(Date.now()<expiresAt-15000,'LOCAL_SIGNATURE_TOO_LATE');
 const comment=post('SCC_CLOSURE_GRANT_V2 '+JSON.stringify({approval,grant}));assert(/^[1-9]\d{0,20}$/.test(comment),'GRANT_POST_UNCONFIRMED');
 console.log('SCC_RUN_BOUND_SIGNATURE_POSTED '+runId);
 rl.close();rl=null;
 stage='await_sealed_handoff';
 const artifactName='scc-closure-handoff-'+runId;
 let artifact;while(Date.now()<expiresAt-12000){alive();
  const a=(api('actions/runs/'+runId+'/artifacts?per_page=100').artifacts||[]).filter(x=>x.name===artifactName&&!x.expired);
  assert(a.length<=1,'AMBIGUOUS_ARTIFACT');if(a.length){artifact=a[0];break}await sleep(900);
 }
 assert(artifact&&artifact.size_in_bytes<=100000,'HANDOFF_NOT_RECEIVED_IN_TIME');
 const out=path.join(d,'handoff');fs.mkdirSync(out,{mode:0o700});
 ex('gh',['run','download',runId,'-R',R,'-n',artifactName,'-D',out],{timeout:12000});
 const envelope=path.join(out,'scc-closure-handoff.json');
 assert(fs.lstatSync(envelope).isFile()&&fs.statSync(envelope).size<=65536&&Date.now()<expiresAt,'HANDOFF_EXPIRED');
 fs.chmodSync(envelope,0o600);
 alive();
 stage='atomic_closure';
 const runtimeEnv={...env,SCC_CLOSURE_AUTHORITY_WRITE_ENABLED:'true',SCC_CLOSURE_REVIEWER_ENABLED:'false',SCC_ACTIONS_HARD_STOP_CONFIRMED:'true',SCC_WIDE_DISCOVERY_FREE_BUDGET_CONFIRMED:'true',SCC_CLOSURE_BUDGET_SCOPE_DIGEST:scope,SCC_CLOSURE_BUDGET_EXPIRES_AT:String(budget),SCC_CLOSURE_REVIEWER_GRANT_JSON:JSON.stringify(grant),SCC_CLOSURE_REVIEWER_CHALLENGE_KEY_HEX:secret,SCC_CLOSURE_INDEPENDENT_REVIEWER_PUBLIC_KEY_PEM:reviewer,SCC_CLOSURE_INDEPENDENT_REVIEWER_KEY_SHA256:rp,SCC_CLOSURE_HANDOFF_WRITER_KEY_SHA256:wp};
 const output=ex('node',[path.join(runtime,'roadmap2/general-offline-coordinator/run.cjs'),'--commit-sealed-closure',ledger,historical,source,runFile,jobsFile,logFile,envelope,path.join(auth,'writer-rsa.pem')],{cwd:runtime,env:runtimeEnv,timeout:90000});
 const line=output.split('\n').find(x=>x.startsWith('SCC_CENTRAL_CLOSURE_RESULT '));assert(line,'NO_CLOSURE_RECEIPT');
 fs.writeFileSync(path.join(d,'closure-result.json'),line.slice('SCC_CENTRAL_CLOSURE_RESULT '.length),{mode:0o600});
 console.log(line);
}
main().catch(e=>{if(stage==='atomic_closure'){const line=String(e.stdout||'').split('\n').find(x=>x.startsWith('SCC_CENTRAL_CLOSURE_RESULT '));if(line)console.log(line);else console.log('SCC_CLOSURE_HELD '+stage+'; CHECK_CENTRAL_READBACK_BEFORE_ANY_RETRY')}else console.log('SCC_CLOSURE_HELD '+stage+' '+(/^[A-Z_]+$/.test(e.message)?e.message:'COMMAND_DENIED'));process.exitCode=1}).finally(()=>{
 if(rl)rl.close();
 for(const [n,prev] of changed.reverse()){try{if(prev===null){const ns=JSON.parse(gh('variable','list','-R',R,'--json','name'));if(ns.some(x=>x.name===n))gh('api','--method','DELETE','repos/'+R+'/actions/variables/'+n)}else setv(n,prev)}catch{console.log('SCC_FLAG_RESTORE_REQUIRED '+n);process.exitCode=1}}
 if(attemptStarted){try{setv('SCC_CLOSURE_BUDGET_EXPIRES_AT',String(Date.now()))}catch{console.log('SCC_BUDGET_EXPIRY_RESTORE_REQUIRED');process.exitCode=1}}
 for(const p of work.reverse()){try{git('worktree','remove','--force',p)}catch{console.log('SCC_TEMP_WORKTREE_RETAINED')}}
 if(d)console.log('SCC_CLOSURE_LOCAL_EVIDENCE '+d);
 console.log('SCC_NO_AUTOMATIC_RETRY');
});
