'use strict';
// Independent deterministic reviewer adapter for the existing Issue #59 coordinator.
// Run only on a separately authorized reviewer host. No reviewer private key is
// generated, uploaded, copied from the human signer, or made available to Actions.
const fs=require('node:fs'),crypto=require('node:crypto'),path=require('node:path');
const {execFileSync}=require('node:child_process');
const core=require('./core.cjs');
const R='aykutturgut19-ux/scc-development',BR='development/issue59-worker-integration-20261129',REF='refs/heads/'+BR,LED='6412536b68f073e8cae5d25f61a2f567b3aa7cc8';
const SCOPE='8615cc65ae3f050388b9fbbc24aa6f9ef175d4c1c1ae8c274a280869f9864925',HUMAN='27b1a65f8176db9f6e47581504834f9442d9fa572b131f7b2bbb92c4f79d5511',WRITER='db4deaac96b130fbbdfad9614f8d00566a9aaad0c5eb3345c39cda1e71cbd3f0';
const deny=(ok,code='INDEPENDENT_MACHINE_REVIEW_DENIED')=>{if(!ok)throw Error(code)};
const hash=x=>crypto.createHash('sha256').update(x).digest('hex'),same=(a,b)=>JSON.stringify(a)===JSON.stringify(b);
const fields=(x,names)=>!!x&&Object.keys(x).sort().join(',')===names;
const validSha=x=>/^[a-f0-9]{40}$/.test(x||''),validPin=x=>/^[a-f0-9]{64}$/.test(x||'');
function readyMessage(g){return JSON.stringify(['scc-machine-closure-ready-v4',g.scopeDigest,g.parentRevision,g.activationRevision,g.reviewerKeySha256,g.writerKeySha256,g.nonce,g.expiresAt])}
function readyAllowed(g,{base,pin,now}){
 return fields(g,'activationRevision,expiresAt,nonce,parentRevision,reviewerKeySha256,scopeDigest,writerKeySha256')&&g.scopeDigest===SCOPE&&g.parentRevision===base&&validSha(g.activationRevision)&&g.activationRevision!==base&&g.reviewerKeySha256===pin&&g.writerKeySha256===WRITER&&/^[a-f0-9]{32}$/.test(g.nonce||'')&&Number.isSafeInteger(g.expiresAt)&&g.expiresAt>now&&g.expiresAt-now<=120000;
}
function grantAllowed(p,ready,pin,now){
 if(!fields(p,'approval,grant,readyNonce')||p.readyNonce!==ready.nonce)return false;
 const g=p.grant,a=p.approval,b=a?.body;
 return fields(g,'expiresAt,nonce,reviewerKeySha256,reviewerRunId,reviewerWorkflowRevision,scopeDigest,writerKeySha256,writerRevision')&&g.scopeDigest===SCOPE&&g.reviewerWorkflowRevision===ready.activationRevision&&g.writerRevision===ready.activationRevision&&g.reviewerKeySha256===pin&&g.writerKeySha256===WRITER&&/^[1-9]\d{0,20}$/.test(g.reviewerRunId||'')&&/^[a-f0-9]{32}$/.test(g.nonce||'')&&g.nonce!==ready.nonce&&Number.isSafeInteger(g.expiresAt)&&g.expiresAt>now&&g.expiresAt-now<=60000&&fields(a,'body,signature')&&fields(b,'approved,decision,modelCalls,nonce,productionWrites,scopeDigest')&&b.approved===true&&b.decision==='resolve_development_observation'&&b.modelCalls===0&&b.productionWrites===0&&b.nonce===g.nonce&&b.scopeDigest===SCOPE&&validPin(a.signature);
}
function select(comments,prefix,validate){
 deny(Array.isArray(comments)&&comments.length<100,'MACHINE_MAILBOX_BOUND_DENIED');const valid=new Map();
 for(const c of comments){if(typeof c.body!=='string'||!c.body.startsWith(prefix)||c.body.length>12000)continue;try{const p=JSON.parse(c.body.slice(prefix.length));if(validate(p))valid.set(hash(JSON.stringify(p)),p)}catch{}}
 deny(valid.size<=1,'AMBIGUOUS_MACHINE_REQUEST');return valid.size===1?valid.values().next().value:null;
}
function runMatches(r,g){
 return r&&String(r.id)===g.reviewerRunId&&r.repository?.full_name===R&&r.head_repository?.full_name===R&&r.head_branch===BR&&r.head_sha===g.reviewerWorkflowRevision&&r.workflow_id===434811228&&r.path==='.github/workflows/issue59-general-offline.yml'&&r.event==='push'&&r.run_attempt===1&&r.status==='in_progress';
}
async function review([ledgerRoot,historicalLedgerRoot,sourceRoot,keyFile]){
 const env=process.env,base=env.SCC_CLOSURE_EXPECTED_DEVELOPMENT_HEAD,pin=env.SCC_CLOSURE_MACHINE_REVIEWER_KEY_SHA256,until=Number(env.SCC_CLOSURE_MACHINE_POLICY_EXPIRES_AT);
 deny(arguments[0].length===4&&env.SCC_CLOSURE_INDEPENDENT_MACHINE_ENABLED==='true'&&env.SCC_CLOSURE_MACHINE_ALLOWED_SCOPE_DIGEST===SCOPE&&env.SCC_CLOSURE_MACHINE_DECISION==='resolve_development_observation'&&env.SCC_ACTIONS_HARD_STOP_CONFIRMED==='true'&&env.SCC_WIDE_DISCOVERY_FREE_BUDGET_CONFIRMED==='true'&&env.SCC_CLOSURE_AUTHORITY_WRITE_ENABLED!=='true'&&!env.GITHUB_ACTIONS&&!env.CODESPACE_NAME&&!env.SCC_CLOSURE_REVIEWER_CHALLENGE_KEY_HEX,'INDEPENDENT_MACHINE_HOST_REQUIRED');
 deny(validSha(base)&&validPin(pin)&&pin!==HUMAN&&pin!==WRITER&&Number.isSafeInteger(until)&&until>Date.now()&&until-Date.now()<=1800000,'INDEPENDENT_MACHINE_POLICY_REQUIRED');
 // Runtime identity must be a separately provisioned non-writer GitHub principal.
 const token=env.SCC_CLOSURE_MACHINE_GH_TOKEN,login=env.SCC_CLOSURE_MACHINE_GH_LOGIN;
 deny(typeof token==='string'&&token.length>0&&typeof login==='string'&&/^[a-zA-Z0-9-]{1,39}$/.test(login)&&login.toLowerCase()!=='aykutturgut19-ux','INDEPENDENT_MACHINE_CREDENTIAL_REQUIRED');
 const git=(root,...args)=>core.git(root,args);
 deny(git(__dirname,'rev-parse','HEAD')===base,'MACHINE_RUNTIME_PIN_DENIED');
 for(const n of ['core.cjs','run.cjs','closure-reviewer-host.cjs'])deny(git(__dirname,'hash-object',n)===git(__dirname,'rev-parse','HEAD:roadmap2/general-offline-coordinator/'+n),'MACHINE_RUNTIME_PIN_DENIED');
 const fd=fs.openSync(keyFile,fs.constants.O_RDONLY|fs.constants.O_NOFOLLOW);let key;
 try{const st=fs.fstatSync(fd);deny(st.isFile()&&st.uid===process.getuid()&&(st.mode&0o077)===0&&st.size<16384,'MACHINE_KEY_DENIED');const bytes=fs.readFileSync(fd);try{key=crypto.createPrivateKey(bytes)}finally{bytes.fill(0)}}finally{fs.closeSync(fd)}
 deny(key.asymmetricKeyType==='ed25519'&&hash(crypto.createPublicKey(key).export({type:'spki',format:'der'}))===pin,'MACHINE_KEY_DENIED');
 const e={PATH:env.PATH||'/usr/bin:/bin',HOME:env.HOME||'/nonexistent',LANG:'C',GH_TOKEN:token,GH_PROMPT_DISABLED:'1',GIT_TERMINAL_PROMPT:'0'};
 const gh=(args,max=1048576)=>execFileSync('gh',args,{env:e,encoding:'utf8',timeout:8000,maxBuffer:max,stdio:['ignore','pipe','pipe']}).trim();
 const api=s=>JSON.parse(gh(['api','repos/'+R+(s?'/'+s:'')]));
 const post=body=>{const id=gh(['api','--method','POST','repos/'+R+'/issues/59/comments','-f','body='+body,'--jq','.id']);deny(/^[1-9]\d{0,20}$/.test(id),'MACHINE_POST_UNCONFIRMED')};
 deny(JSON.parse(gh(['api','user'])).login===login,'MACHINE_PRINCIPAL_DENIED');
 const perms=api('').permissions;deny(perms?.pull===true&&perms.admin===false&&perms.push===false&&perms.maintain!==true,'MACHINE_PRINCIPAL_WRITE_CONFLICT');
 const current=()=>{deny(api('git/ref/heads/scc/dynamic-queue-ledger').object.sha===LED,'MACHINE_LEDGER_DRIFT');return api('git/ref/heads/'+BR).object.sha};
 deny(current()===base,'MACHINE_BASE_DRIFT');
 // Re-read independently sourced historical proof with this principal. A writer
 // challenge and the old evidence-only receipt are never themselves an approval.
 const runRecord=api('actions/runs/48376751335'),jobsRecord=api('actions/runs/48376751335/jobs?per_page=100'),log=gh(['api','--allow-escape-sequences','repos/'+R+'/actions/jobs/148563447172/logs'],524288)+'\n';
 const prepared=core.prepareReviewClosure({ledgerRoot,historicalLedgerRoot,sourceRoot,runRecord,jobsRecord,log});
 deny(prepared.scopeDigest===SCOPE&&prepared.state==='review_pending'&&prepared.taskClosed===false&&prepared.requiresIndependentApproval===true,'MACHINE_EVIDENCE_DENIED');
 // Independently inspect the exact repair: unconditional protected-route rejection.
 const repair=git(sourceRoot,'show','HEAD:tools/examples/agency-agents/scc-master-dashboard-integration/phase4/api/ai.js');
 deny(repair==="'use strict';module.exports=(req,res)=>{res.setHeader('Cache-Control','private, no-store');return res.status(410).json({ok:false,error:'use_protected_context_role'});};",'MACHINE_REPAIR_DENIED');
 const start=Date.now(),since=new Date(start-1000).toISOString(),sleep=n=>new Promise(r=>setTimeout(r,n));
 const mailbox=()=>api('issues/59/comments?per_page=100&since='+encodeURIComponent(since));
 const wait=async(prefix,validate,deadline)=>{while(Date.now()<Math.min(deadline,until)){const p=select(mailbox(),prefix,validate);if(p)return p;await sleep(1000)}throw Error('MACHINE_REQUEST_NOT_RECEIVED')};
 const ready=await wait('SCC_CLOSURE_MACHINE_PREPARE_V4 ',g=>readyAllowed(g,{base,pin,now:Date.now()}),start+90000);
 const activation=api('git/commits/'+ready.activationRevision);
 deny(activation.sha===ready.activationRevision&&activation.parents?.length===1&&activation.parents[0].sha===base&&activation.message==='scc: admit independent closure reviewer','MACHINE_ACTIVATION_DENIED');
 const cmp=api('compare/'+base+'...'+ready.activationRevision);
 deny(cmp.ahead_by===1&&cmp.behind_by===0&&cmp.files?.length===1&&cmp.files[0].filename==='roadmap2/general-offline-coordinator/closure-writer-host.cjs','MACHINE_ACTIVATION_DENIED');
 const before=api('contents/roadmap2/general-offline-coordinator/closure-writer-host.cjs?ref='+base),after=api('contents/roadmap2/general-offline-coordinator/closure-writer-host.cjs?ref='+ready.activationRevision);
 const old=Buffer.from(before.content,'base64').toString('utf8').trimEnd(),next=Buffer.from(after.content,'base64').toString('utf8').trimEnd();
 deny(next.startsWith(old+'\n// machine closure activation ')&&/^\n\/\/ machine closure activation [a-f0-9]{32}$/.test(next.slice(old.length)),'MACHINE_ACTIVATION_CONTENT_DENIED');
 deny(current()===base&&Date.now()<Math.min(until,ready.expiresAt),'MACHINE_READINESS_EXPIRED');
 const sign=m=>crypto.sign(null,Buffer.from(m),key).toString('hex');
 post('SCC_CLOSURE_MACHINE_READY_V4 '+JSON.stringify({ready,signature:sign(readyMessage(ready))}));
 console.log('SCC_INDEPENDENT_MACHINE_EVIDENCE_READY');
 const p=await wait('SCC_CLOSURE_MACHINE_REQUEST_V4 ',p=>grantAllowed(p,ready,pin,Date.now()),Date.now()+240000);
 const g=p.grant,a=p.approval;
 deny(current()===ready.activationRevision&&runMatches(api('actions/runs/'+g.reviewerRunId),g),'MACHINE_RUN_DENIED');
 const jobs=api('actions/runs/'+g.reviewerRunId+'/jobs?per_page=100').jobs||[];
 deny(jobs.some(j=>j.name==='independent-closure-reviewer'&&j.steps?.some(s=>s.name==='Admit independently signed run-bound grant and encrypt reviewer identity'&&s.status==='in_progress')),'MACHINE_RUN_NOT_ADMITTED');
 deny(Date.now()<Math.min(until,g.expiresAt)-12000,'MACHINE_GRANT_TOO_LATE');
 // Grant signature is the result of the independent evidence and scope checks.
 const message=JSON.stringify(['scc-independent-closure-approval-v2',g.scopeDigest,g.reviewerRunId,g.reviewerWorkflowRevision,g.writerRevision,g.nonce,g.expiresAt,g.reviewerKeySha256,g.writerKeySha256,hash(JSON.stringify(a.body)),a.signature]);
 post('SCC_CLOSURE_GRANT_V2 '+JSON.stringify({approval:{...a,reviewerSignature:sign(message)},grant:g}));
 console.log('SCC_INDEPENDENT_MACHINE_REVIEW_SIGNED '+g.reviewerRunId);
}

async function appEvidencePreflight(keyFile,fetcher=fetch,readOnlyToken=null){
 const fs=require('node:fs'),crypto=require('node:crypto');
 const R='aykutturgut19-ux/scc-development',appId=6221655,installationId=192985746,repoId=1461712800,runId=49399813677,jobId=152046236476;
 const need=(v,c)=>{if(!v)throw Error(c)};
 const installed={actions:'read',contents:'read',issues:'write',metadata:'read'},requested={...installed,issues:'read'};
 const exact=(a,b)=>a&&Object.keys(a).length===Object.keys(b).length&&Object.entries(b).every(([k,v])=>a[k]===v);
 let jwt;
 if(readOnlyToken===null){
 const st=fs.lstatSync(keyFile);need(st.isFile()&&!st.isSymbolicLink()&&st.size>0&&st.size<16384,'APP_KEY_FILE_DENIED');
 const fd=fs.openSync(keyFile,fs.constants.O_RDONLY|(fs.constants.O_NOFOLLOW||0));let key;
 try{const s=fs.fstatSync(fd);need(s.isFile()&&s.size===st.size,'APP_KEY_FILE_DENIED');const bytes=fs.readFileSync(fd);try{key=crypto.createPrivateKey(bytes)}finally{bytes.fill(0)}}finally{fs.closeSync(fd)}
 need(key.asymmetricKeyType==='rsa'&&(key.asymmetricKeyDetails?.modulusLength||0)>=2048,'APP_KEY_TYPE_DENIED');
 const enc=x=>Buffer.from(JSON.stringify(x)).toString('base64url'),now=Math.floor(Date.now()/1000);
 const unsigned=enc({alg:'RS256',typ:'JWT'})+'.'+enc({iat:now-60,exp:now+540,iss:String(appId)});
 jwt=unsigned+'.'+crypto.sign('RSA-SHA256',Buffer.from(unsigned),key).toString('base64url');
 }else{
  need(keyFile===null&&typeof readOnlyToken==='string'&&/^ghs_[A-Za-z0-9_]+$/.test(readOnlyToken)&&readOnlyToken.length<=4096,'APP_READONLY_TOKEN_DENIED');
 }
 const api=(path,auth,method='GET',body)=>fetcher('https://api.github.com'+path,{method,headers:{Authorization:'Bearer '+auth,Accept:'application/vnd.github+json','X-GitHub-Api-Version':'2022-11-28',...(body?{'Content-Type':'application/json'}:{})},...(body?{body:JSON.stringify(body)}:{}),redirect:'manual',signal:AbortSignal.timeout(15000)});
 async function bounded(resp,max){
  const reader=resp.body?.getReader();need(reader,'APP_EMPTY_RESPONSE');const a=[];let n=0;
  try{while(true){const x=await reader.read();if(x.done)break;n+=x.value.byteLength;need(n<=max,'APP_RESPONSE_TOO_LARGE');a.push(Buffer.from(x.value))}}finally{await reader.cancel().catch(()=>{})}
  return Buffer.concat(a).toString('utf8');
 }
 async function json(path,auth,method='GET',body){
  const resp=await api(path,auth,method,body);need(resp.ok,'APP_API_HTTP_'+resp.status);return JSON.parse(await bounded(resp,4*1024*1024));
 }
 let token=readOnlyToken;
 try{
  if(token===null){
   const app=await json('/app',jwt);need(app.id===appId&&app.owner?.login==='aykutturgut19-ux'&&exact(app.permissions,installed),'APP_ID_OR_PERMISSION_DENIED');
   const ins=await json('/app/installations/'+installationId,jwt);
   need(ins.id===installationId&&ins.app_id===appId&&ins.account?.login==='aykutturgut19-ux'&&ins.repository_selection==='selected'&&ins.suspended_at===null&&exact(ins.permissions,installed),'APP_INSTALLATION_DENIED');
   const issued=await json('/app/installations/'+installationId+'/access_tokens',jwt,'POST',{repository_ids:[repoId],permissions:requested});
   token=issued.token;need(typeof token==='string'&&token.length>20&&exact(issued.permissions,requested)&&Date.parse(issued.expires_at)>Date.now(),'APP_TOKEN_SCOPE_DENIED');
  }
  const repos=await json('/installation/repositories?per_page=100',token);
  need(repos.total_count===1&&repos.repositories?.length===1&&repos.repositories[0].id===repoId&&repos.repositories[0].full_name===R&&repos.repositories[0].private===true,'APP_REPOSITORY_SCOPE_DENIED');
  const root='/repos/'+R;
  const head=await json(root+'/git/ref/heads/scc/dynamic-queue-ledger',token);
  const ledgerRevision='6412536b68f073e8cae5d25f61a2f567b3aa7cc8',sourceRevision='5d4c5e412cabf967de768d98e379d31cc0368b54';
  need(head.object?.sha===ledgerRevision,'APP_LEDGER_DRIFT');
  async function blob(path,rev,pin){
   const x=await json(root+'/contents/'+path+'?ref='+rev,token);
   need(x.sha===pin&&x.encoding==='base64'&&typeof x.content==='string','APP_SOURCE_PIN_DENIED');
   const data=Buffer.from(x.content,'base64');need(crypto.createHash('sha1').update('blob '+data.length+'\0').update(data).digest('hex')===pin,'APP_SOURCE_BYTES_DENIED');return data.toString('utf8');
  }
  const ledger=JSON.parse(await blob('tools/scc-worker/dynamic-ledger.json',ledgerRevision,'f1b1985446f3bce875e3506e9a7050795eacbf8c'));
  const t=ledger.tasks?.['scoped-budget-calendar-validation'];need(t?.state==='review_pending'&&t.worker==='AI Auditor'&&t.fingerprint==='ca34bd862cf2c0b418d0df8f25a5621f9969389544ca9b79c1528c0bdc2d173c','APP_TASK_DRIFT');
  const source=await blob('tools/scc-worker/wide-worker-adapter.cjs',sourceRevision,'0eea9b5b9905ca72436ce081dbfdf390fe39c010');
  need(source.includes('budget_expiry_invalid_calendar')&&source.includes('budget_expired')&&source.includes('parsed.toISOString().slice(0,10)!==until'),'APP_SOURCE_EVIDENCE_DENIED');
  const run=await json(root+'/actions/runs/'+runId,token),jobs=await json(root+'/actions/runs/'+runId+'/jobs?per_page=100',token);
  need(run.id===runId&&run.repository?.full_name===R&&run.head_repository?.full_name===R&&run.head_sha==='7565fb5db23401d4e8808172f21dde4420fb0539'&&run.workflow_id===434811228&&run.path==='.github/workflows/issue59-general-offline.yml'&&run.event==='push'&&run.run_attempt===1&&run.status==='completed'&&run.conclusion==='success','APP_RUN_EVIDENCE_DENIED');
  const j=jobs.jobs?.filter(x=>x.id===jobId);need(j?.length===1&&j[0].run_id===runId&&j[0].name==='task-model-review'&&j[0].status==='completed'&&j[0].conclusion==='success'&&['Verify exact current task and existing repair','Execute one owner-granted model review through private gateway','Preserve central ledger after review'].every(n=>j[0].steps?.filter(s=>s.name===n&&s.status==='completed'&&s.conclusion==='success').length===1),'APP_JOB_EVIDENCE_DENIED');
  let lr=await api(root+'/actions/jobs/'+jobId+'/logs',token);
  if(lr.status===302||lr.status===307){const u=new URL(lr.headers.get('location'));need(u.protocol==='https:'&&!u.username&&!u.password,'APP_LOG_REDIRECT_DENIED');lr=await fetcher(u,{redirect:'error',signal:AbortSignal.timeout(15000)});}
  need(lr.ok,'APP_LOG_HTTP_'+lr.status);
  const log=await bounded(lr,524288),rows=log.split(/\r?\n/).filter(x=>/^\d{4}-\d\d-\d\dT\S+ SCC_TASK_MODEL_REVIEW_RECEIPT \{/.test(x));
  need(rows.length===1,'APP_LOG_RECEIPT_DENIED');
  const m=JSON.parse(rows[0].slice(rows[0].indexOf('SCC_TASK_MODEL_REVIEW_RECEIPT ')+'SCC_TASK_MODEL_REVIEW_RECEIPT '.length));
  need(m.state==='model_review_candidate'&&m.runId===String(runId)&&m.taskId==='scoped-budget-calendar-validation'&&m.scopeDigest==='6847e08c20ced24d70cbe9b8a9c976d383fc38e7194bcbfcc7647e35fd249245'&&m.grantId===m.scopeDigest&&m.modelCalls===1&&m.authorityWrites===0&&m.taskClosed===false&&m.independentAcceptance===false&&exact(m.finding,{decision:'pass',reason:'calendar_validation_gap'}),'APP_RECEIPT_EVIDENCE_DENIED');
  const end=await json(root+'/git/ref/heads/scc/dynamic-queue-ledger',token);need(end.object?.sha===ledgerRevision,'APP_LEDGER_DRIFT');
  return {state:readOnlyToken===null?'app_evidence_access_verified':'delegated_readonly_evidence_verified',appId,installationId,repoId,runId,jobId,ledgerRevision,sourceRevision,identityVerifiedOnHost:readOnlyToken===null,...(readOnlyToken===null?{installedPermissions:installed,tokenPermissions:requested}:{permissionAttestation:'external_issuer_not_verified_on_host'}),finding:m.finding,reviewDisposition:'hold_decision_reason_conflict',modelCalls:0,authorityWrites:0,taskClosed:false,independentAcceptance:false,closureAllowed:false};
 }finally{
  if(token){try{const revoked=await api('/installation/token',token,'DELETE');need(revoked.status===204,'APP_TOKEN_REVOCATION_UNCONFIRMED')}catch{console.error('APP_TOKEN_REVOCATION_UNCONFIRMED; token expires automatically');}}
 }
}

module.exports={review,readyAllowed,grantAllowed,runMatches,appEvidencePreflight};
