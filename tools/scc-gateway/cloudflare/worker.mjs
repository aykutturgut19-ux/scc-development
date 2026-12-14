import {DurableObject,WorkerEntrypoint} from 'cloudflare:workers';
import {auth,internalAuth,json,runRole} from './gateway.mjs';
import {runNative,validNative,workerNames} from './native-fixtures.mjs';
import {reserveState,providers,validRequest,equalToken} from './quota-core.mjs';
import {runOvhTask,validOvhTest} from './ovh-test.mjs';
import {cloudflareLeaseValid,legacyBudget,cloudflareBudget,groqBudget} from './budget-policy.mjs';

// Read the same existing quota ledger without reserving a request, clearing
// expired rows, or contacting a provider. Configured flags are not live proof.
export function providerReadinessView(env,rows,now){
 const gate=env.SCC_FREE_GATEWAY_ENABLED==='true';
 const dateOk=legacyBudget(env,now);
 const configs={
  'groq':gate&&groqBudget(env,now),
  'openrouter/free':gate&&dateOk&&env.SCC_OPENROUTER_FREE_CONFIRMED==='true'&&typeof env.SCC_OPENROUTER_API_KEY==='string'&&env.SCC_OPENROUTER_API_KEY.length>0,
  'cloudflare/ai':gate&&cloudflareBudget(env,now)&&!!env.AI
 };
 return {state:'metadata_only',authority:'single-free-account-pool-v1',providers:Object.entries(configs).map(([id,configured])=>{
  const matches=rows.filter(r=>r.provider===id);
  if(matches.length>1)throw Error('quota_row_conflict');
  const projected=reserveState(matches[0],now);
  return {id,configured,localQuotaWindowAvailable:projected.ok,localRetryAt:projected.ok?null:projected.retryAt,providerQuotaVerified:false,taskGrantVerified:false,operational:false}
 }),aggregators:[{name:'FreeLLMAPI',mode:'metadata_only',quotaBucket:null},{name:'OmniRoute',mode:'metadata_only',quotaBucket:null}],directFallbackAllowed:false,dispatchAllowed:false,modelCalls:0,authorityWrites:0,independentAcceptance:false};
}

export class QuotaLedger extends DurableObject {
 constructor(ctx,env){
  super(ctx,env);this.ctx=ctx;this.env=env;const sql=ctx.storage.sql;
  sql.exec('CREATE TABLE IF NOT EXISTS quota (provider TEXT PRIMARY KEY, day INTEGER NOT NULL, minute INTEGER NOT NULL, daily INTEGER NOT NULL, perMinute INTEGER NOT NULL, blockedUntil INTEGER NOT NULL)');
  sql.exec('CREATE TABLE IF NOT EXISTS requests (id TEXT PRIMARY KEY, expires INTEGER NOT NULL)');
  sql.exec('CREATE TABLE IF NOT EXISTS native_receipts (id TEXT PRIMARY KEY, worker TEXT NOT NULL, status INTEGER NOT NULL, modelCalls INTEGER NOT NULL, expires INTEGER NOT NULL)');
  // Additive migration: do not reset any prior provider quotas or receipts.
  if(![...sql.exec('PRAGMA table_info(native_receipts)')].some(c=>c.name==='provider'))sql.exec("ALTER TABLE native_receipts ADD COLUMN provider TEXT NOT NULL DEFAULT 'groq'");
 }
 claim(id,now){return this.ctx.storage.transactionSync(()=>{
  const s=this.ctx.storage.sql;s.exec('DELETE FROM requests WHERE expires <= ?',now);
  if([...s.exec('SELECT id FROM requests WHERE id = ?',id)].length)return false;
  // Cap request IDs per day to bound storage and abusive authenticated requests.
  const count=[...s.exec('SELECT count(*) AS n FROM requests')][0].n;
  if(count>=128)return false;
  s.exec('INSERT INTO requests VALUES (?,?)',id,now+86400000);return true;
 })}
 reserve(provider,now){if(!providers.includes(provider))throw Error('unknown_provider');return this.ctx.storage.transactionSync(()=>{
  const s=this.ctx.storage.sql;const old=[...s.exec('SELECT * FROM quota WHERE provider = ?',provider)][0];const result=reserveState(old,now),v=result.state;
  if(result.ok)s.exec('INSERT OR REPLACE INTO quota VALUES (?,?,?,?,?,?)',provider,v.day,v.minute,v.daily,v.perMinute,v.blockedUntil);
  return result;
 })}
 block(provider,until){if(!providers.includes(provider))throw Error('unknown_provider');this.ctx.storage.transactionSync(()=>{
  this.ctx.storage.sql.exec('UPDATE quota SET blockedUntil = max(blockedUntil, ?) WHERE provider = ?',until,provider);
 })}
 async providerReadiness(proof){
  if(this.env.SCC_GITHUB_OIDC_ENABLED!=='true'||!equalToken(proof,this.env.SCC_BRIDGE_INTERNAL_KEY))return {status:401,body:{ok:false,error:'unauthorized'}};
  return this.ctx.storage.transactionSync(()=>{
   const rows=[...this.ctx.storage.sql.exec("SELECT provider,day,minute,daily,perMinute,blockedUntil FROM quota WHERE provider IN ('groq','openrouter/free','cloudflare/ai')")];
   return {status:200,body:providerReadinessView(this.env,rows,Date.now())};
  });
 }
 async backup(proof){
  if(this.env.SCC_GITHUB_OIDC_ENABLED!=='true'||!equalToken(proof,this.env.SCC_BRIDGE_INTERNAL_KEY))return null;
  // Transactional point-in-time copy. No cleanup, modification, reset, or provider call.
  return this.ctx.storage.transactionSync(()=>{
   const s=this.ctx.storage.sql;
   const payload={quota:[...s.exec('SELECT provider,day,minute,daily,perMinute,blockedUntil FROM quota ORDER BY provider')],requests:[...s.exec('SELECT id,expires FROM requests ORDER BY id')],native_receipts:[...s.exec('SELECT id,worker,status,modelCalls,expires,provider FROM native_receipts ORDER BY id')]};
   if(payload.quota.length>4||payload.requests.length>128||payload.native_receipts.length>128)throw Error('snapshot_limit');
   return {capturedAt:new Date().toISOString(),payload};
  });
 }
 async ovhTest(input,proof){
  if(!equalToken(proof,this.env.SCC_BRIDGE_INTERNAL_KEY)||this.env.SCC_GITHUB_OIDC_ENABLED!=='true')return {status:401,body:{ok:false,error:'unauthorized'}};
  if(!validOvhTest(input))return {status:400,body:{ok:false,error:'invalid_test_scope'}};
  // Host billing proof is separate from keyless provider eligibility.
  if(this.env.SCC_FREE_GATEWAY_ENABLED!=='true'||!cloudflareLeaseValid(this.env.SCC_CF_PLAN_LEASE,Date.now()))return {status:503,body:{ok:false,error:'host_free_plan_unverified',modelCalls:0}};
  return runOvhTask({input,env:this.env,ledger:this});
 }
 async fetch(req){return runRole({req,env:this.env,ledger:this})}
 recordNative(id,worker,status,modelCalls,now,provider='groq'){if(!providers.includes(provider))throw Error('unknown_provider');const s=this.ctx.storage.sql;s.exec('DELETE FROM native_receipts WHERE expires <= ?',now);s.exec('INSERT OR REPLACE INTO native_receipts (id,worker,status,modelCalls,expires,provider) VALUES (?,?,?,?,?,?)',id,worker,status,modelCalls,now+86400000,provider);}
 async native(input,proof){
  if(!equalToken(proof,this.env.SCC_BRIDGE_INTERNAL_KEY)||this.env.SCC_GITHUB_OIDC_ENABLED!=='true')return {status:401,contentType:'application/json',body:'{"error":"unauthorized"}'};
  if(!validNative(input))return {status:400,contentType:'application/json',body:'{"error":"invalid_native_fixture"}'};
  return runNative(input,{env:this.env,ledger:this});
 }
 readNativeReceipt(id,worker,now){const v=[...this.ctx.storage.sql.exec('SELECT worker,status,modelCalls,provider FROM native_receipts WHERE id=? AND worker=? AND expires>?',id,worker,now)][0];return v?{...v}:null;}
 async nativeReceipt(id,worker,proof){
  if(!equalToken(proof,this.env.SCC_BRIDGE_INTERNAL_KEY)||this.env.SCC_GITHUB_OIDC_ENABLED!=='true'||!workerNames.includes(worker)||!/^[a-f0-9]{32}$/.test(id))return null;
  return this.readNativeReceipt(id,worker,Date.now());
 }
 async roleOrder(input,proof){
  if(this.env.SCC_GITHUB_OIDC_ENABLED!=='true'||!equalToken(proof,this.env.SCC_BRIDGE_INTERNAL_KEY))return {status:401,body:{ok:false,error:'unauthorized'},layer:'ledger-rpc'};
  if(!validRequest(input)||!['analyst','agent'].includes(input.role))return {status:400,body:{ok:false,error:'invalid_request'}};
  const req=new Request('https://private-gateway.invalid/v1/role-order',{method:'POST',headers:{'content-type':'application/json','x-scc-bridge-auth':proof},body:JSON.stringify(input)});
  const response=await runRole({req,env:this.env,ledger:this});
  return {status:response.status,body:await response.json(),retryAfter:response.headers.get('retry-after'),layer:response.headers.get('x-scc-auth-layer')};
 }
 async triage(input,proof){
  if(this.env.SCC_GITHUB_OIDC_ENABLED!=='true'||!equalToken(proof,this.env.SCC_BRIDGE_INTERNAL_KEY))return {status:401,body:{ok:false,error:'unauthorized'},layer:'ledger-rpc'};
  if(!validRequest(input)||input.role!=='triage')return {status:400,body:{ok:false,error:'invalid_request'}};
  const req=new Request('https://private-gateway.invalid/v1/triage',{method:'POST',headers:{'content-type':'application/json','x-scc-bridge-auth':proof},body:JSON.stringify(input)});
  const response=await runRole({req,env:this.env,ledger:this});
  return {status:response.status,body:await response.json(),retryAfter:response.headers.get('retry-after'),layer:response.headers.get('x-scc-auth-layer')};
 }
}
export class GatewayEntrypoint extends WorkerEntrypoint {
 async providerReadiness(proof){
  if(this.env.SCC_GITHUB_OIDC_ENABLED!=='true'||!equalToken(proof,this.env.SCC_BRIDGE_INTERNAL_KEY))return {status:401,body:{ok:false,error:'unauthorized'}};
  return this.env.QUOTA_LEDGER.get(this.env.QUOTA_LEDGER.idFromName('single-free-account-pool-v1')).providerReadiness(proof);
 }
 async backup(proof){
  if(this.env.SCC_GITHUB_OIDC_ENABLED!=='true'||!equalToken(proof,this.env.SCC_BRIDGE_INTERNAL_KEY))return null;
  return this.env.QUOTA_LEDGER.get(this.env.QUOTA_LEDGER.idFromName('single-free-account-pool-v1')).backup(proof);
 }
 async ovhTest(input,proof){
  if(!equalToken(proof,this.env.SCC_BRIDGE_INTERNAL_KEY)||this.env.SCC_GITHUB_OIDC_ENABLED!=='true'||!validOvhTest(input))return {status:403,body:{ok:false,error:'scope_denied'}};
  return this.env.QUOTA_LEDGER.get(this.env.QUOTA_LEDGER.idFromName('single-free-account-pool-v1')).ovhTest(input,proof);
 }
 async native(input,proof){
  if(!equalToken(proof,this.env.SCC_BRIDGE_INTERNAL_KEY)||this.env.SCC_GITHUB_OIDC_ENABLED!=='true'||!validNative(input))return {status:403,contentType:'application/json',body:'{"error":"scope_denied"}'};
  return this.env.QUOTA_LEDGER.get(this.env.QUOTA_LEDGER.idFromName('single-free-account-pool-v1')).native(input,proof);
 }
 async nativeReceipt(id,worker,proof){
  if(!equalToken(proof,this.env.SCC_BRIDGE_INTERNAL_KEY)||this.env.SCC_GITHUB_OIDC_ENABLED!=='true'||!workerNames.includes(worker)||!/^[a-f0-9]{32}$/.test(id))return null;
  return this.env.QUOTA_LEDGER.get(this.env.QUOTA_LEDGER.idFromName('single-free-account-pool-v1')).nativeReceipt(id,worker,proof);
 }
 async roleOrder(input,proof){
  if(this.env.SCC_GITHUB_OIDC_ENABLED!=='true'||!equalToken(proof,this.env.SCC_BRIDGE_INTERNAL_KEY))return {status:401,body:{ok:false,error:'unauthorized'},layer:'core-rpc'};
  if(!validRequest(input)||!['analyst','agent'].includes(input.role))return {status:400,body:{ok:false,error:'invalid_request'}};
  return this.env.QUOTA_LEDGER.get(this.env.QUOTA_LEDGER.idFromName('single-free-account-pool-v1')).roleOrder(input,proof);
 }
 async triage(input,proof){
  if(this.env.SCC_GITHUB_OIDC_ENABLED!=='true'||!equalToken(proof,this.env.SCC_BRIDGE_INTERNAL_KEY))return {status:401,body:{ok:false,error:'unauthorized'},layer:'core-rpc'};
  if(!validRequest(input)||input.role!=='triage')return {status:400,body:{ok:false,error:'invalid_request'}};
  return this.env.QUOTA_LEDGER.get(this.env.QUOTA_LEDGER.idFromName('single-free-account-pool-v1')).triage(input,proof);
 }
}
export default {async fetch(req,env){
 const header=req.headers.get('authorization')||'';
 if(!auth(req,env)&&!internalAuth(req,env)&&!(env.SCC_GITHUB_OIDC_ENABLED==='true'&&header.startsWith('Bearer ')&&header.length<=8200&&header.split('.').length===3))return json({ok:false,error:'unauthorized'},401,{'x-scc-auth-layer':'core-entry'});
 if(req.method!=='POST'||!['/v1/role-order','/v1/triage'].includes(new URL(req.url).pathname))return json({ok:false,error:'not_found'},404);
 try{return await env.QUOTA_LEDGER.get(env.QUOTA_LEDGER.idFromName('single-free-account-pool-v1')).fetch(req)}
 catch{return json({ok:false,error:'gateway_unavailable'},503)}
}};
