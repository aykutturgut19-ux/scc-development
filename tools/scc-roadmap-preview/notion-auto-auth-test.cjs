'use strict';
const a=require('node:assert/strict'),{createSession,codec}=require('./notion-auto-auth.cjs'),{readFactoryContext}=require('./notion-reader.cjs'),{views}=require('../scc-gateway/factory-context.cjs');
const id='scc:oauth:notion:pilot:synthetic',c=codec('synthetic-test-key-not-a-real-secret-123'),now=()=>Date.parse('2026-11-28T00:00:00Z');
function fixture({status=200,ambiguous=false,expired=false}={}){
 let value=c.encode(id,{access_token:'old',refresh_token:'old-refresh',client_id:'synthetic',token_endpoint:'https://mcp.notion.com/token',created_at:expired?now()-3600000:now(),expires_in:3600}),locked=false,calls=0;
 const store={async get(k){return k===id?value:locked?'locked':null},async withExclusiveLease(_,fn){if(locked)throw Error('supabase_http_409');locked=true;let retain=false;try{return await fn()}catch(e){retain=e.retainLease===true;throw e}finally{if(!retain)locked=false}},async compareAndSwap(_,old,next){a(locked);if(value!==old)return false;value=next;return true}};
 const fetcher=async(url,o)=>{a.equal(url,'https://mcp.notion.com/token');a.equal(o.body.get('refresh_token'),'old-refresh');calls++;if(ambiguous)throw Error('timeout');return new Response(JSON.stringify(status===200?{access_token:'new',refresh_token:'rotated',token_type:'Bearer',expires_in:3600}:{error:'invalid_grant'}),{status})};
 return {session:()=>createSession({id,store,...c,fetcher,now}),calls:()=>calls,locked:()=>locked,token:()=>c.decode(id,value)};
}
async function main(){
 let f=fixture(),s=f.session();a.equal(await s.initial(),'old');a.equal(await s.on401(),'new');a.equal(f.token().refresh_token,'rotated');a.equal(f.calls(),1);await a.rejects(()=>s.on401(),/retry_exhausted/);
 f=fixture({expired:true});a.equal(await f.session().initial(),'new');a.equal(f.calls(),1);
 f=fixture();let s1=f.session(),s2=f.session();await s1.initial();await s2.initial();await s1.on401();a.equal(await s2.on401(),'new');a.equal(f.calls(),1);
 f=fixture({status:400});s=f.session();await s.initial();await a.rejects(()=>s.on401(),/reauthorization_required/);a.equal(f.token().reauth_required,true);await a.rejects(()=>f.session().initial(),/reauthorization_required/);a.equal(f.calls(),1);a.equal(f.locked(),false);
 f=fixture({ambiguous:true});s=f.session();await s.initial();await a.rejects(()=>s.on401(),/refresh_outcome_uncertain/);a.equal(f.locked(),true);await a.rejects(()=>f.session().initial(),/vault_refresh_locked/);a.equal(f.calls(),1);
 f=fixture();let denied=0,reads=0;const fetcher=async(u,o)=>{a.equal(u,'https://mcp.notion.com/mcp');const q=JSON.parse(o.body);if(o.headers.Authorization==='Bearer old'){denied++;return new Response('',{status:401})}a.equal(o.headers.Authorization,'Bearer new');let result={};if(q.method==='initialize')result={protocolVersion:'2025-03-26'};if(q.method==='tools/list')result={tools:[{name:'notion-query-data-sources'}]};if(q.method==='tools/call'){reads++;a(Object.values(views).some(v=>'view://'+v===q.params.arguments.data.view_url));result={structuredContent:{text:JSON.stringify({results:[],has_more:false})}}}return new Response(JSON.stringify({jsonrpc:'2.0',id:q.id,result}))};
 const out=await readFactoryContext({fetcher,authFactory:async()=>f.session()});a.equal(out.byId.size,0);a.equal(denied,1);a.equal(reads,6);a.equal(f.calls(),1);console.log('SCC_OAUTH_AUTO_REFRESH_CONTRACT_PASS');
}
main().catch(e=>{console.error(e.message);process.exitCode=1});
