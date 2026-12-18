'use strict';
// P07 acceptance: actual Git object/CAS and SQLite transactions in strictly
// temporary fixtures, never the authoritative ledger or a provider endpoint.
const a=require('node:assert/strict'),fs=require('node:fs'),os=require('node:os'),path=require('node:path'),crypto=require('node:crypto'),{execFileSync,spawnSync}=require('node:child_process');
const {pathToFileURL}=require('node:url'),{register}=require('node:module');
const core=require('./core.cjs'),m=require('./manifest.json').groqPilotP07,gate=require('../../tools/ecosystem/evidence-gate.cjs');
const root=path.resolve(__dirname,'../..'),file='tools/scc-worker/dynamic-ledger.json',ref='refs/heads/scc/dynamic-queue-ledger';
const read=(d,n,max=1048576)=>{const fd=fs.openSync(path.join(d,n),fs.constants.O_RDONLY|fs.constants.O_NOFOLLOW);try{const st=fs.fstatSync(fd);a.ok(st.isFile()&&st.size<=max&&(st.mode&0o077)===0);return fs.readFileSync(fd,'utf8')}finally{fs.closeSync(fd)}};
async function accept(proofDir,ledgerRoot,gatewayRoot){
 const prior=gate.verifyP06Candidate({run:JSON.parse(read(proofDir,'p06.run.json',65536)),jobs:JSON.parse(read(proofDir,'p06.jobs.json',262144)),log:read(proofDir,'p06.job.log')},root);
 a.equal(prior.contract,'existing_gateway_scoped_groq_readiness_candidate_v1');a.equal(prior.taskId,m.taskId);a.equal(prior.taskDigest,m.taskDigest);a.equal(prior.candidateScopeDigest,m.candidateScopeDigest);a.equal(prior.readinessScopeDigest,m.priorReadinessScopeDigest);a.equal(prior.githubOidcVerified,true);a.equal(prior.dispatchAllowed,false);a.equal(prior.actualIndependentReviewerApproved,false);
 for(const k of ['modelCalls','providerCalls','quotaReservations','authorityWrites','productionWrites'])a.equal(prior[k],0);
 a.equal(core.git(ledgerRoot,['rev-parse','HEAD']),m.ledgerRevision);a.equal(core.git(ledgerRoot,['rev-parse','HEAD:'+file]),m.ledgerBlob);a.equal(core.git(ledgerRoot,['hash-object',file]),m.ledgerBlob);
 const base=JSON.parse(core.git(ledgerRoot,['show','HEAD:'+file]));a.equal(Object.keys(base.tasks).length,23);a.ok(!base.tasks[m.taskId]);a.equal(base.policy.production,false);a.equal(base.policy.paidFallback,false);
 a.equal(core.digest(m.task),m.taskDigest);
 const before=core.digest(base),dir=fs.mkdtempSync(path.join(os.tmpdir(),'scc-p07-fixture-'));let sqliteTransactionCount=0,networkCalls=0;
 try{
  const fixture=path.join(dir,'ledger');fs.mkdirSync(fixture,{mode:0o700});
  const env={PATH:'/usr/bin:/bin',HOME:'/nonexistent',LANG:'C',GIT_CONFIG_NOSYSTEM:'1',GIT_CONFIG_GLOBAL:'/dev/null',GIT_AUTHOR_NAME:'SCC synthetic fixture',GIT_AUTHOR_EMAIL:'fixture@invalid',GIT_COMMITTER_NAME:'SCC synthetic fixture',GIT_COMMITTER_EMAIL:'fixture@invalid'};
  const git=args=>execFileSync('/usr/bin/git',['-c','protocol.allow=never',...args],{cwd:fixture,env,encoding:'utf8',timeout:5000,stdio:['pipe','pipe','pipe']}).trim();
  git(['init','-q']);git(['symbolic-ref','HEAD',ref]);a.equal(git(['remote']),'');
  const synthetic=structuredClone(base);synthetic.tasks[m.taskId]={...m.task,state:'ready',modelDispatch:true};
  fs.mkdirSync(path.dirname(path.join(fixture,file)),{recursive:true});fs.writeFileSync(path.join(fixture,file),JSON.stringify(synthetic,null,2)+'\n');
  git(['add',file]);git(['commit','-qm','synthetic P07 ready candidate only']);
  const parent=git(['rev-parse','HEAD']),blob=git(['rev-parse','HEAD:'+file]),now=Date.now();
  const grant={authority:'owner_control_plane',action:'claim_one_anonymous_groq_pilot',taskId:m.taskId,candidateTaskDigest:m.taskDigest,readyTaskDigest:core.digest(synthetic.tasks[m.taskId]),ledgerRevision:parent,ledgerBlob:blob,requestId:m.requestId,runId:'1',workflowRevision:'a'.repeat(40),accountQuotaEvidenceDigest:'b'.repeat(64),nonce:'c'.repeat(32),issuedAt:now,expiresAt:now+60000,provider:'groq',model:'openai/gpt-oss-20b',maxCalls:1,maxInputTokens:1024,maxOutputTokens:128,allowRetry:false,allowFallback:false};
  const args={ledgerRoot:fixture,expectedParent:parent,expectedLedgerBlob:blob,grant,now};
  a.throws(()=>core.projectGroqPilotClaim({ledger:base,expectedParent:parent,expectedLedgerBlob:blob,grant,now}));
  a.throws(()=>core.stageGroqPilotClaimCommit({...args,grant:{...grant,expiresAt:now}}));
  const first=core.stageGroqPilotClaimCommit(args),second=core.stageGroqPilotClaimCommit({...args,grant:{...grant,runId:'2',nonce:'d'.repeat(32)}});
  a.equal(first.refUpdated,false);a.equal(core.GROQ_PILOT_CENTRAL_WRITE_LOCKED,true);a.equal(git(['rev-parse','HEAD']),parent);
  a.notEqual(first.commit,second.commit);a.equal(first.ledger.tasks[m.taskId].state,'claimed');a.equal(first.ledger.tasks[m.taskId].attempts,1);a.equal(first.ledger.tasks[m.taskId].modelDispatch,false);
  a.equal(Object.keys(first.ledger.tasks).length,24);for(const [id,t] of Object.entries(base.tasks))a.deepEqual(first.ledger.tasks[id],t);
  // This one atomic ref update is in a temporary local repo with no remote.
  git(['update-ref',ref,first.commit,parent]);a.equal(git(['rev-parse',ref]),first.commit);
  const stale=spawnSync('/usr/bin/git',['-c','protocol.allow=never','update-ref',ref,second.commit,parent],{cwd:fixture,env,encoding:'utf8',timeout:5000});
  a.notEqual(stale.status,0);a.equal(git(['rev-parse',ref]),first.commit);
  a.throws(()=>core.projectGroqPilotClaim({ledger:first.ledger,expectedParent:first.commit,expectedLedgerBlob:first.claimedLedgerBlob,grant,now}));
  const scope=core.groqPilotExecutionScopeFromClaim(first),raw=JSON.stringify(scope),sd=core.digest(scope);
  const stub='data:text/javascript,'+encodeURIComponent('export class DurableObject{};export class WorkerEntrypoint{}');
  register('data:text/javascript,'+encodeURIComponent('export async function resolve(specifier,context,next){if(specifier==="cloudflare:workers")return {url:'+JSON.stringify(stub)+',shortCircuit:true};return next(specifier,context)}'),pathToFileURL(__filename).href);
  const imp=n=>import(pathToFileURL(path.join(gatewayRoot,'tools/scc-gateway/cloudflare',n)).href);
  const oi=await imp('github-oidc.mjs'),gw=await imp('gateway.mjs'),wo=await imp('worker.mjs'),br=(await imp('bridge.mjs')).default,{openTestLedger}=await imp('ovh-test-sqlite.mjs');
  global.fetch=async()=>{networkCalls++;throw Error('NETWORK_DENIED')};
  a.deepEqual(oi.boundGroqPilotExecutionScope(scope,raw,now),scope);a.equal(oi.boundGroqPilotExecutionScope({...scope,action:'anonymous_groq_pilot_readiness_only'},raw,now),null);
  a.equal(oi.boundGroqPilotExecutionScope({...scope,claimedLedgerRevision:'e'.repeat(40)},raw,now),null);
  const plan=gw.groqPilotExecutionPlan(scope,raw,now);a.equal(plan.payload.model,'openai/gpt-oss-20b');a.equal(plan.payload.max_tokens,128);a.equal(plan.maxModelCalls,1);a.equal(plan.allowFallback,false);a.equal(plan.allowRetry,false);a.equal(core.digest(plan.request),m.requestDigest);
  a.equal(gw.GROQ_PILOT_EXECUTION_LOCKED,true);
  const stores=[];
  const newDb=()=>{const f=openTestLedger(':memory:');stores.push(f);return f.db};
  function tx(db,fn,failAfterRequest=false){
   sqliteTransactionCount++;db.exec('BEGIN IMMEDIATE');
   const sql={exec(q,...args){const st=db.prepare(q);if(q.startsWith('SELECT '))return st.all(...args);if(failAfterRequest&&q.startsWith('INSERT OR REPLACE INTO quota'))throw Error('SYNTHETIC_ROLLBACK');st.run(...args);return []}};
   try{const v=fn(sql);db.exec('COMMIT');return v}catch(e){db.exec('ROLLBACK');throw e}
  }
  const count=(db,table)=>db.prepare('SELECT count(*) AS n FROM '+table).get().n;
  let reserved;
  try{
   const db=newDb();reserved=tx(db,sql=>gw.reserveGroqPilotSql(sql,scope,raw,sd,now));a.equal(reserved.ok,true);a.equal(count(db,'requests'),1);a.equal(count(db,'quota'),1);a.equal(db.prepare('SELECT daily FROM quota WHERE provider=?').get('groq').daily,1);
   const dupe=tx(db,sql=>gw.reserveGroqPilotSql(sql,scope,raw,sd,now));a.deepEqual(dupe,{ok:false,reason:'duplicate_request'});a.equal(count(db,'requests'),1);a.equal(db.prepare('SELECT daily FROM quota WHERE provider=?').get('groq').daily,1);
   const full=newDb();full.prepare('INSERT INTO quota VALUES (?,?,?,?,?,?)').run('groq',Math.floor(now/86400000),Math.floor(now/60000),20,1,0);
   const blocked=tx(full,sql=>gw.reserveGroqPilotSql(sql,scope,raw,sd,now));a.equal(blocked.ok,false);a.equal(blocked.reason,'quota_unavailable');a.equal(count(full,'requests'),0);
   const rollback=newDb();a.throws(()=>tx(rollback,sql=>gw.reserveGroqPilotSql(sql,scope,raw,sd,now),true));a.equal(count(rollback,'requests'),0);a.equal(count(rollback,'quota'),0);
   const bad=newDb();a.equal(tx(bad,sql=>gw.reserveGroqPilotSql(sql,{...scope,model:'openai/gpt-oss-120b'},raw,sd,now)).ok,false);a.equal(count(bad,'requests'),0);a.equal(count(bad,'quota'),0);
  }finally{for(const f of stores)f.close()}
  // The real bridge, entrypoint, DO and model adapter all refuse dispatch
  // BEFORE any credential use, any real reservation and any network.
  let liveReservationAttempts=0;
  const noLedger={reserveGroqPilotExecution(){liveReservationAttempts++;throw Error('REAL_RESERVATION_DENIED')}};
  const held=await gw.runGroqPilotOnce({scope,raw,env:{SCC_GROQ_PILOT_EXECUTION_ENABLED:'true'},ledger:noLedger,fetcher:global.fetch,now:()=>now});a.equal(held.body.reason,'source_execution_lock');a.equal(held.body.modelCalls,0);
  const live=Object.create(wo.QuotaLedger.prototype);live.ctx={storage:{transactionSync(){liveReservationAttempts++;throw Error('REAL_RESERVATION_DENIED')}}};
  a.equal((await live.reserveGroqPilotExecution(scope,sd)).reason,'source_execution_lock');a.equal((await live.groqPilotExecute(scope,'a'.repeat(64))).body.reason,'source_execution_lock');
  const entry=Object.create(wo.GatewayEntrypoint.prototype);a.equal((await entry.groqPilotExecute(scope,'a'.repeat(64))).body.reason,'source_execution_lock');
  const resp=await br.fetch(new Request('https://private.invalid/v1/task/groq-pilot-execute',{method:'POST',body:raw}),{SCC_GROQ_PILOT_EXECUTION_ENABLED:'true'});a.equal(resp.status,503);a.equal((await resp.json()).reason,'source_execution_lock');
  a.equal(networkCalls,0);a.equal(liveReservationAttempts,0);
  // Synthetic model RESULT enum only, not a call. Bind P07 reservation and
  // exact CAS claim to the existing P06 independent signer message.
  const reservation=reserved.reservation,receipt={taskId:scope.taskId,taskDigest:scope.taskDigest,candidateScopeDigest:scope.candidateScopeDigest,requestDigest:scope.requestDigest,executionRunId:scope.runId,provider:'groq',model:'openai/gpt-oss-20b',modelCalls:1,reservationDigest:core.digest(reservation),result:{finding:'configuration',next:'manual_review'}};
  const kp=crypto.generateKeyPairSync('ed25519'),keyPin=crypto.createHash('sha256').update(kp.publicKey.export({type:'spki',format:'der'})).digest('hex');
  const reviewerScope={taskId:scope.taskId,taskDigest:scope.taskDigest,candidateScopeDigest:scope.candidateScopeDigest,executionReceiptDigest:core.digest(receipt),executorRunId:scope.runId,reviewerRunId:'3',reviewerWorkflowRevision:'a'.repeat(40),reviewerNonce:'d'.repeat(32),expiresAt:now+60000,reviewerKeySha256:keyPin,writerKeySha256:'e'.repeat(64)};
  const decision='accept_advisory_result',signature=crypto.sign(null,Buffer.from(JSON.stringify([...core.pilotReviewMessage(reviewerScope,receipt),decision])),kp.privateKey).toString('hex');
  const review={staged:first,scope,reservation,receipt,reviewerScope,approval:{decision,signature},reviewerEnv:{SCC_CLOSURE_INDEPENDENT_REVIEWER_PUBLIC_KEY_PEM:kp.publicKey.export({type:'spki',format:'pem'}),SCC_CLOSURE_INDEPENDENT_REVIEWER_KEY_SHA256:keyPin,SCC_CLOSURE_HANDOFF_WRITER_KEY_SHA256:reviewerScope.writerKeySha256},now};
  const linked=core.verifyGroqPilotExecutionReview(review);a.equal(linked.exactClaimReservationReceiptLinked,true);a.equal(linked.independentClosureAuthorized,false);a.equal(linked.actualExecutionProvenanceVerified,false);
  a.throws(()=>core.verifyGroqPilotExecutionReview({...review,reservation:{...reservation,claimDigest:'f'.repeat(64)}}));
  a.throws(()=>core.verifyGroqPilotExecutionReview({...review,receipt:{...receipt,reservationDigest:'f'.repeat(64)}}));
  a.equal(core.digest(base),before);a.equal(core.git(ledgerRoot,['rev-parse','HEAD']),m.ledgerRevision);a.equal(core.git(ledgerRoot,['hash-object',file]),m.ledgerBlob);
  console.log('SCC_P07_ATOMIC_PILOT_CANDIDATE_ACCEPTED '+JSON.stringify({contract:'existing_groq_pilot_atomic_execution_candidate_v1',priorRunId:50361531754,taskId:m.taskId,taskDigest:m.taskDigest,candidateScopeDigest:m.candidateScopeDigest,priorReadinessScopeDigest:m.priorReadinessScopeDigest,priorP06OidcEvidencePreserved:true,syntheticFixtureOnly:true,gitCasFirstAccepted:true,gitCasStaleDenied:true,heldTaskDenied:true,expiredGrantDenied:true,sameTaskReclaimDenied:true,existingTasksPreserved:23,syntheticClaimDigest:first.claimDigest,syntheticExecutionScopeDigest:sd,syntheticReservationDigest:core.digest(reservation),syntheticExecutionReceiptDigest:core.digest(receipt),sqliteTransactions:sqliteTransactionCount,sqliteAtomicPair:true,duplicateDenied:true,exhaustedQuotaDenied:true,rollbackVerified:true,wrongModelDenied:true,provider:'groq',model:'openai/gpt-oss-20b',maxCalls:1,maxInputBytes:1024,maxOutputTokens:128,retry:false,fallback:false,distinctExecutionScope:true,claimReservationReceiptLinked:true,syntheticReviewerSignedFixture:true,actualIndependentReviewerApproved:false,actualExecutionProvenanceVerified:false,centralWriteLocked:true,sourceExecutionLocked:true,realReservationLocked:true,realReservationAttempts:liveReservationAttempts,modelCalls:0,providerCalls:0,networkCalls,quotaReservations:0,authorityWrites:0,productionWrites:0,dispatchAllowed:false,taskClaimed:false,taskClosed:false,liveGatewayModified:false,liveQuotaVerified:false,accountQuotaVerified:false,FreeLLMAPI:'held_until_quota_renews',toolsPreserved:71}));
 }finally{fs.rmSync(dir,{recursive:true,force:true})}
}
accept(...process.argv.slice(2)).catch(e=>{console.error('SCC_P07_HELD '+String(e.message).slice(0,160));process.exitCode=1});
