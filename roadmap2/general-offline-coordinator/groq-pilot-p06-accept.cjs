'use strict';
// Focused P06 acceptance of the existing gateway patch, not an operational worker.
// The only network phase uses GitHub's workload token service/JWKS; no provider
// credentials, model endpoint, Cloudflare account token or deployment.
const a=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),crypto=require('node:crypto');
const {pathToFileURL}=require('node:url'),{register}=require('node:module');
const core=require('./core.cjs'),m=require('./manifest.json').groqPilotP06;
const gate=require('../../tools/ecosystem/evidence-gate.cjs');
const root=path.resolve(__dirname,'../..');
const read=(dir,name,max=1048576)=>{const fd=fs.openSync(path.join(dir,name),fs.constants.O_RDONLY|fs.constants.O_NOFOLLOW);try{const st=fs.fstatSync(fd);a.ok(st.isFile()&&st.size<=max&&(st.mode&0o077)===0);return fs.readFileSync(fd,'utf8')}finally{fs.closeSync(fd)}};
const write=(dir,name,data)=>fs.writeFileSync(path.join(dir,name),data,{mode:0o600,flag:'wx'});
function buildScope(dir,ledgerRoot,revision,runId){
 const p=gate.verifyP05Candidate({run:JSON.parse(read(dir,'p05.run.json',65536)),jobs:JSON.parse(read(dir,'p05.jobs.json',262144)),log:read(dir,'p05.job.log')},root);
 a.equal(p.task.id,m.taskId);a.equal(p.taskDigest,m.taskDigest);a.equal(p.requestDigest,m.requestDigest);a.equal(p.scopeDigest,m.candidateScopeDigest);a.equal(p.scope.reservationContractDigest,m.reservationContractDigest);a.equal(p.request.id,m.requestId);
 for(const k of ['modelCalls','providerCalls','quotaReservations','authorityWrites','productionWrites'])a.equal(p[k],0);
 for(const k of ['ledgerInserted','dispatchAllowed','ownerGrant','taskClaimed','taskClosed','routeEligible'])a.equal(p[k],false);
 a.equal(core.git(ledgerRoot,['rev-parse','HEAD']),m.ledgerRevision);
 const file='tools/scc-worker/dynamic-ledger.json';
 a.equal(core.git(ledgerRoot,['rev-parse','HEAD:'+file]),m.ledgerBlob);
 a.equal(core.git(ledgerRoot,['hash-object',file]),m.ledgerBlob);
 const l=JSON.parse(core.git(ledgerRoot,['show','HEAD:'+file]));
 a.equal(Object.keys(l.tasks).length,23);a.ok(!l.tasks[m.taskId]);a.equal(l.policy.production,false);a.equal(l.policy.paidFallback,false);
 a.equal(core.git(root,['rev-parse','HEAD']),revision);a.match(runId,/^[1-9]\d{0,20}$/);
 return {version:1,action:'anonymous_groq_pilot_readiness_only',taskId:m.taskId,taskDigest:m.taskDigest,requestDigest:m.requestDigest,candidateScopeDigest:m.candidateScopeDigest,ledgerRevision:m.ledgerRevision,ledgerBlob:m.ledgerBlob,reservationContractDigest:m.reservationContractDigest,requestId:m.requestId,workflowRevision:revision,runId,provider:'groq',model:'openai/gpt-oss-20b',maxCalls:1,maxInputTokens:1024,maxOutputTokens:128,allowRetry:false,allowFallback:false,modelDispatch:false,authorityWrites:false};
}
async function admit(dir,ledgerRoot){
 const scope=buildScope(dir,ledgerRoot,process.env.GITHUB_SHA,process.env.GITHUB_RUN_ID);
 const url=new URL(process.env.ACTIONS_ID_TOKEN_REQUEST_URL);
 a.equal(url.protocol,'https:');a.ok(!url.username&&!url.password&&!url.hash);
 url.searchParams.set('audience','scc-groq-pilot-readiness-v1-'+core.digest(scope));
 const tokenResponse=await fetch(url,{headers:{Authorization:'Bearer '+process.env.ACTIONS_ID_TOKEN_REQUEST_TOKEN},redirect:'error',signal:AbortSignal.timeout(10000)});
 a.ok(tokenResponse.ok);const token=(await tokenResponse.json()).value;a.ok(typeof token==='string'&&token.length<=8192);
 const jwksResponse=await fetch('https://token.actions.githubusercontent.com/.well-known/jwks',{redirect:'error',signal:AbortSignal.timeout(10000)});a.ok(jwksResponse.ok);
 const jwks=await jwksResponse.text();a.ok(jwks.length<=65536);JSON.parse(jwks);
 write(dir,'p06.scope.json',JSON.stringify(scope));write(dir,'p06.jwt',token);write(dir,'p06.jwks.json',jwks);
}
async function accept(dir,ledgerRoot,gatewayRoot){
 const saved=JSON.parse(read(dir,'p06.scope.json',4096)),scope=buildScope(dir,ledgerRoot,saved.workflowRevision,saved.runId);a.deepEqual(saved,scope);
 const raw=JSON.stringify(scope),token=read(dir,'p06.jwt',8192),jwks=read(dir,'p06.jwks.json',65536);
 // Stub only the Cloudflare runtime base classes in the local Node process.
 // The exact patched bridge, entrypoint, DO method, OIDC and quota code execute.
 const stub='data:text/javascript,'+encodeURIComponent('export class DurableObject{};export class WorkerEntrypoint{}');
 const loader='export async function resolve(specifier,context,next){if(specifier==="cloudflare:workers")return {url:'+JSON.stringify(stub)+',shortCircuit:true};return next(specifier,context)}';
 register('data:text/javascript,'+encodeURIComponent(loader),pathToFileURL(__filename).href);
 const imp=n=>import(pathToFileURL(path.join(gatewayRoot,'tools/scc-gateway/cloudflare',n)).href);
 const oi=await imp('github-oidc.mjs'),gw=await imp('gateway.mjs'),wo=await imp('worker.mjs'),br=(await imp('bridge.mjs')).default;
 let networkCalls=0;global.fetch=async()=>{networkCalls++;throw Error('NETWORK_DENIED')};
 const identity=await oi.verifyGroqPilotReadiness(token,scope,raw,{jwks});a.ok(identity);a.equal(identity.scopeDigest,core.digest(scope));a.equal(identity.dispatchAllowed,false);
 const plan=gw.groqPilotPlan(scope,raw);a.equal(plan.provider,'groq');a.equal(plan.payload.model,'openai/gpt-oss-20b');a.equal(plan.payload.max_tokens,128);a.equal(plan.maxModelCalls,1);a.equal(plan.allowFallback,false);a.equal(plan.allowRetry,false);a.equal(core.digest(plan.request),scope.requestDigest);
 a.equal(gw.groqPilotPlan({...scope,model:'openai/gpt-oss-120b'},raw),null);
 a.equal(gw.groqPilotPlan({...scope,allowFallback:true},raw),null);
 a.equal(gw.groqPilotPlan({...scope,allowRetry:true},raw),null);
 a.equal(gw.groqPilotPlan({...scope,modelDispatch:true},raw),null);
 a.equal(gw.validGroqPilotResult({finding:'configuration',next:'manual_review'}),true);
 a.equal(gw.validGroqPilotResult({finding:'configuration',next:'manual_review',command:'no'}),false);
 let tx=0,selects=0,serviceCalls=0,duplicate=false,quotaRow;
 const proof='a'.repeat(64),now=Date.now();
 const env={SCC_GITHUB_OIDC_ENABLED:'true',SCC_BRIDGE_INTERNAL_KEY:proof,SCC_GROQ_PILOT_READINESS_ENABLED:'true',SCC_GROQ_PILOT_READINESS_SCOPE_JSON:raw,SCC_GITHUB_JWKS_JSON:jwks};
 const ledger=Object.create(wo.QuotaLedger.prototype);ledger.env=env;
 ledger.ctx={storage:{transactionSync(fn){tx++;return fn()},sql:{exec(q,...args){a.ok(q.startsWith('SELECT '),'NO_SQL_WRITE');selects++;
  if(q.includes('FROM quota')){a.deepEqual(args,['groq']);return quotaRow?[quotaRow]:[]}
  if(q.includes('WHERE id = ?')){a.deepEqual(args,[scope.requestId]);return duplicate?[{id:scope.requestId,expires:now+86400000}]:[]}
  if(q.includes('count(*)'))return [{n:duplicate?1:0}];
  throw Error('UNEXPECTED_SQL');
 }}}};
 const entry=Object.create(wo.GatewayEntrypoint.prototype);entry.env={...env,QUOTA_LEDGER:{idFromName(name){a.equal(name,'single-free-account-pool-v1');return name},get(name){a.equal(name,'single-free-account-pool-v1');return ledger}}};
 const bridgeEnv={...env,PRIVATE_GATEWAY:{async groqPilotReadiness(s,k){serviceCalls++;return entry.groqPilotReadiness(s,k)}}};
 const call=(body,overrides={})=>br.fetch(new Request('https://private.invalid/v1/task/groq-pilot-readiness',{method:'POST',headers:{'content-type':'application/json',Authorization:'Bearer '+token},body:JSON.stringify(body)}),{...bridgeEnv,...overrides});
 let r=await call(scope);a.equal(r.status,200);let b=await r.json();a.equal(b.scopeDigest,identity.scopeDigest);a.equal(b.readiness.centralWindowAvailable,true);a.equal(b.readiness.budgetConfigured,false);a.equal(b.readiness.accountQuotaVerified,false);a.equal(b.readiness.quotaReserved,false);a.equal(b.readiness.dispatchAllowed,false);a.equal(tx,1);a.equal(selects,3);
 r=await call({...scope,runId:'1'});a.equal(r.status,403);a.equal(serviceCalls,1);
 r=await call(scope,{SCC_GROQ_PILOT_READINESS_ENABLED:'false'});a.equal(r.status,503);a.equal(serviceCalls,1);
 duplicate=true;r=await call(scope);a.equal(r.status,200);b=await r.json();a.equal(b.readiness.duplicateRequest,true);a.equal(b.readiness.centralWindowAvailable,false);
 duplicate=false;quotaRow={provider:'groq',day:Math.floor(now/86400000),minute:Math.floor(now/60000),daily:20,perMinute:1,blockedUntil:now+60000};
 r=await call(scope);a.equal(r.status,200);b=await r.json();a.equal(b.readiness.centralWindowAvailable,false);a.ok(b.readiness.localRetryAt>now);
 a.equal(tx,3);a.equal(selects,9);a.equal(serviceCalls,3);a.equal(networkCalls,0);
 // Synthetic signature fixture tests only the new reviewer contract. No actual
 // independent reviewer signature, execution receipt or closure is minted.
 const kp=crypto.generateKeyPairSync('ed25519'),pin=crypto.createHash('sha256').update(kp.publicKey.export({type:'spki',format:'der'})).digest('hex');
 const receipt={taskId:scope.taskId,taskDigest:scope.taskDigest,candidateScopeDigest:scope.candidateScopeDigest,requestDigest:scope.requestDigest,executionRunId:'1',provider:'groq',model:'openai/gpt-oss-20b',modelCalls:1,reservationDigest:'b'.repeat(64),result:{finding:'configuration',next:'manual_review'}};
 const rs={taskId:scope.taskId,taskDigest:scope.taskDigest,candidateScopeDigest:scope.candidateScopeDigest,executionReceiptDigest:core.digest(receipt),executorRunId:'1',reviewerRunId:'2',reviewerWorkflowRevision:'a'.repeat(40),reviewerNonce:'c'.repeat(32),expiresAt:Date.now()+30000,reviewerKeySha256:pin,writerKeySha256:'d'.repeat(64)};
 const decision='accept_advisory_result',signature=crypto.sign(null,Buffer.from(JSON.stringify([...core.pilotReviewMessage(rs,receipt),decision])),kp.privateKey).toString('hex');
 const review={scope:rs,receipt,approval:{decision,signature},reviewerEnv:{SCC_CLOSURE_INDEPENDENT_REVIEWER_PUBLIC_KEY_PEM:kp.publicKey.export({type:'spki',format:'pem'}),SCC_CLOSURE_INDEPENDENT_REVIEWER_KEY_SHA256:pin,SCC_CLOSURE_HANDOFF_WRITER_KEY_SHA256:rs.writerKeySha256}};
 const rev=core.verifyGroqPilotReviewerEvidence(review);a.equal(rev.reviewEvidenceSignatureVerified,true);a.equal(rev.independentClosureAuthorized,false);
 a.throws(()=>core.verifyGroqPilotReviewerEvidence({...review,approval:{decision,signature:'0'.repeat(128)}}));
 a.throws(()=>core.verifyGroqPilotReviewerEvidence({...review,scope:{...rs,reviewerRunId:'1'}}));
 a.throws(()=>core.verifyGroqPilotReviewerEvidence({...review,receipt:{...receipt,model:'openai/gpt-oss-120b'}}));
 console.log('SCC_P06_GROQ_PILOT_SCOPE_ACCEPTED '+JSON.stringify({contract:'existing_gateway_scoped_groq_readiness_candidate_v1',priorRunId:50358589188,taskId:scope.taskId,taskDigest:scope.taskDigest,candidateScopeDigest:scope.candidateScopeDigest,readinessScopeDigest:identity.scopeDigest,workflowRevision:scope.workflowRevision,runId:scope.runId,githubOidcVerified:true,existingBridgeExecutedInIsolatedNode:true,existingCoreEntrypointExecutedInIsolatedNode:true,existingQuotaLedgerReadMethodExecutedInIsolatedNode:true,syntheticQuotaRows:true,syntheticReviewerSignatureFixtureVerified:true,actualIndependentReviewerApproved:false,provider:'groq',model:'openai/gpt-oss-20b',maxCalls:1,maxInputBytes:1024,maxOutputTokens:128,retry:false,fallback:false,readOnlyTransactions:tx,sqlSelects:selects,sqlWrites:0,invalidModelDenied:true,wrongScopeDenied:true,duplicateDenied:true,quotaExhaustionDenied:true,modelCalls:0,providerCalls:0,networkCalls,quotaReservations:0,authorityWrites:0,productionWrites:0,dispatchAllowed:false,taskClaimed:false,taskClosed:false,liveGatewayModified:false,liveCentralQuotaWindowVerified:false,accountQuotaVerified:false,FreeLLMAPI:'held_until_quota_renews',toolsPreserved:71}));
}
const [mode,dir,ledger,gateway]=process.argv.slice(2);
(mode==='admit'?admit(dir,ledger):mode==='accept'?accept(dir,ledger,gateway):Promise.reject(Error('MODE_DENIED'))).catch(e=>{console.error('SCC_P06_HELD '+String(e.message).slice(0,140));process.exitCode=1});
