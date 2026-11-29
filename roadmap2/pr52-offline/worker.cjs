'use strict';
// Independent deterministic worker, no outbound transport, fixed task and input.
const a=require('node:assert/strict'),fs=require('node:fs'),crypto=require('node:crypto');
const deny=()=>{throw Error('OUTBOUND_DENIED')};global.fetch=deny;
for(const mod of ['node:http','node:https']){const m=require(mod);m.request=deny;m.get=deny}
const {scan,buildPlan}=require('../shared-discovery-coordinator.cjs');
const {begin,consume}=require('./deps/oauth-pkce.cjs'),{vault}=require('./deps/oauth-vault.cjs'),{redisStore}=require('./deps/oauth-redis.cjs'),{renew}=require('./deps/notion-refresh-coordinator.cjs'),{supabaseStore}=require('./deps/oauth-supabase.cjs');
async function controls(){
 const done=[],r=require('./deps/mcp-registry.json');
 a.equal(r.defaultPolicy,'deny');a.equal(r.productionWrites,false);a.equal(r.externalPrivateData,false);a(Object.values(r.services).every(x=>x.scope==='read-only'));a(!r.roles.developer.includes('notion'));done.push('wide-mcp-policy');
 const opts={authorizationEndpoint:'https://mcp.notion.com/authorize',clientId:'fixture',redirectUri:'http://127.0.0.1:8765/callback',resource:'https://mcp.notion.com/mcp'};
 const p=begin(opts),q=begin(opts);a.notEqual(p.session.state,q.session.state);a.throws(()=>consume(p.session,opts.redirectUri+'?state='+q.session.state+'&code=x'),/state_mismatch/);
 a.equal(consume(p.session,opts.redirectUri+'?state='+p.session.state+'&code=fixture').get('code_verifier'),p.session.verifier);done.push('wide-oauth-pkce');
 const map=new Map();const redis=redisStore('https://fixture.upstash.io','fixture',async(_,o)=>{const [cmd,k,v,...flags]=JSON.parse(o.body);let result=null;if(cmd==='SET'){if(!flags.includes('NX')||!map.has(k)){map.set(k,v);result='OK'}}else if(cmd==='GETDEL'){result=map.get(k)??null;map.delete(k)}else if(cmd==='GET')result=map.get(k)??null;else throw Error('bad cmd');return {ok:true,json:async()=>({result})}});
 await a.rejects(redisStore('https://fixture.upstash.io','fixture').get('x'),/OFFLINE_TRANSPORT_REQUIRED/);
 const v=vault(crypto.randomBytes(32),redis);await v.saveSession(q.session.state,q.session);const taken=await v.takeSession(q.session.state);a.equal(taken.verifier,q.session.verifier);await a.rejects(v.takeSession(q.session.state),/session_missing/);done.push('wide-oauth-vault');
 let stored=JSON.stringify({client_id:'fixture',token_endpoint:'https://mcp.notion.com/token',refresh_token:'old'}),exchanges=0,locked=false;
 const store={async withExclusiveLease(_,fn){a(!locked);locked=true;try{return await fn()}finally{locked=false}},async get(){return stored},async compareAndSwap(_,old,next){if(stored!==old)return false;stored=next;return true}};
 const args={id:'fixture',store,decode:(_,x)=>JSON.parse(x),encode:(_,x)=>JSON.stringify(x)};
 a.deepEqual(await renew({...args,fetcher:async()=>{exchanges++;return {ok:true,json:async()=>({access_token:'new',refresh_token:'rotated',token_type:'Bearer'})}}}),{ok:true,refresh_available:true});a.equal(exchanges,1);a.equal(JSON.parse(stored).refresh_token,'rotated');a(!locked);done.push('wide-refresh');
 const db=new Map();const s=supabaseStore('https://fixture.supabase.co','fixture',async(url,o)=>{const u=new URL(url),b=o.body?JSON.parse(o.body):null,id=u.searchParams.get('id')?.slice(3),old=u.searchParams.get('ciphertext')?.slice(3);let status=200,out=[];if(o.method==='POST'){if(db.has(b.id)&&!o.headers.Prefer?.includes('merge'))status=409;else{db.set(b.id,b.ciphertext);status=201}}else if(o.method==='PATCH'&&db.get(id)===old){db.set(id,b.ciphertext);out=[{id}]}else if(o.method==='GET'&&db.has(id))out=[{ciphertext:db.get(id)}];else if(o.method==='DELETE'){if(db.get(id)===old)db.delete(id);status=204}return {ok:status<300,status,json:async()=>out}});
 await a.rejects(supabaseStore('https://fixture.supabase.co','fixture').get('x'),/OFFLINE_TRANSPORT_REQUIRED/);
 await s.put('fixture','old');await s.withExclusiveLease('fixture',async()=>{await a.rejects(s.withExclusiveLease('fixture',async()=>a.fail()),/409/);a.equal(await s.compareAndSwap('fixture','wrong','new'),false);a.equal(await s.compareAndSwap('fixture','old','new'),true)});a.equal(await s.get('fixture'),'new');done.push('wide-supabase-refresh');return done;
}
async function main(){const [requestFile,keyFile]=process.argv.slice(2);const q=JSON.parse(fs.readFileSync(requestFile,'utf8')),key=fs.readFileSync(keyFile);a.equal(key.length,32);a.equal(q.taskId,'wide-coordinator-pr52-integration');a.equal(q.role,'ai-auditor');a.equal(q.ledger.tasks[q.taskId].state,'claimed');a.equal(q.ledger.tasks[q.taskId].run,q.run);const p=buildPlan(q.ledger,scan(q.revision),q.revision);a.equal(p.report.created,0);a.equal(p.report.next,null);const done=await controls();const body={taskId:q.taskId,run:q.run,revision:q.revision,nonce:q.nonce,passed:done,missing:p.report.missing.length,modelCalls:0,approved:false,productionWrites:0};const signature=crypto.createHmac('sha256',key).update(JSON.stringify(body)).digest('hex');console.log(JSON.stringify({body,signature}));}
if(require.main===module)main().catch(e=>{console.error(e.message);process.exitCode=1});
module.exports={controls};
