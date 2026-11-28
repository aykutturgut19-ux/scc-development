'use strict';
const crypto=require('node:crypto');
const policy=require('./mcp-registry.json');
const {supabaseStore}=require('./oauth-supabase.cjs');
const {complete,config}=require('./router/index.cjs');
const base='https://ejprvnsbptlrjyitlazl.supabase.co';
const terms=Object.freeze({visits:'Ziyaret',samples:'Numune',trials:'Endüstriyel Deneme',kpi:'KPI'});
function assertRole(role){if(!['analyst','agent'].includes(role)||policy.defaultPolicy!=='deny'||!policy.roles[role]?.includes('notion')||policy.services.notion.scope!=='read-only')throw Error('role_denied');}
async function token(env,fetcher){
 const k=env.CCI_SUPABASE_SECRET_KEY,s=env.SCC_OAUTH_VAULT_KEY;if(!k||!s||s.length<32)throw Error('vault_not_configured');
 const h={apikey:k,'Content-Type':'application/json'};if(k.split('.').length===3)h.Authorization='Bearer '+k;
 const r=await fetcher(base+'/rest/v1/scc_gateway_vault?select=id&id=like.scc%3Aoauth%3Anotion%3Apilot%3A*&limit=2',{headers:h,redirect:'error',signal:AbortSignal.timeout(10000)});
 if(!r.ok)throw Error('vault_http_'+r.status);const rows=await r.json();if(rows.length!==1)throw Error('vault_identity_ambiguous');
 const id=rows[0].id,store=supabaseStore(base,k,fetcher);if(await store.get('scc:refresh-lock:'+id))throw Error('vault_refresh_locked');
 const v=await store.get(id);if(!v)throw Error('vault_token_missing');const b=Buffer.from(v,'base64url'),d=crypto.createDecipheriv('aes-256-gcm',crypto.createHash('sha256').update(s).digest(),b.subarray(0,12));d.setAAD(Buffer.from(id));d.setAuthTag(b.subarray(12,28));const t=JSON.parse(Buffer.concat([d.update(b.subarray(28)),d.final()]));if(!t.access_token)throw Error('vault_token_invalid');return t.access_token;
}
function unpack(result){
 if(result?.isError)throw Error('notion_tool_error');
 const candidates=[result?.structuredContent,result];
 for(const item of result?.content||[]){if(item.type==='text'){try{candidates.push(JSON.parse(item.text))}catch{}}}
 for(const v of candidates){if(Array.isArray(v?.results))return v.results;if(Array.isArray(v?.data?.results))return v.data.results;}
 throw Error('notion_result_shape');
}
async function createReadSession({env=process.env,fetcher=fetch,loadToken=token}={}){
const access=await loadToken(env,fetcher),headers={Authorization:'Bearer '+access,'Content-Type':'application/json',Accept:'application/json, text/event-stream'};
 async function rpc(method,params,id){
  const r=await fetcher(policy.services.notion.url,{method:'POST',headers,body:JSON.stringify({jsonrpc:'2.0',method,params,...(id?{id}:{})}),redirect:'error',signal:AbortSignal.timeout(15000)});
  if(!r.ok)throw Error('notion_http_'+r.status);const session=r.headers.get('mcp-session-id');if(session)headers['Mcp-Session-Id']=session;if(!id)return;
  const body=await r.text();let j;if(body.trim().startsWith('{'))j=JSON.parse(body);else{for(const line of body.split('\n'))if(line.startsWith('data: ')){const candidate=JSON.parse(line.slice(6));if(candidate.id===id){j=candidate;break;}}}
  if(!j||j.error||j.id!==id)throw Error('notion_rpc_error');return j.result;
 }
 const init=await rpc('initialize',{protocolVersion:'2025-03-26',capabilities:{},clientInfo:{name:'SCC central role runtime',version:'1'}},1);headers['MCP-Protocol-Version']=init.protocolVersion;
 await rpc('notifications/initialized',{},null);const list=await rpc('tools/list',{},2);return {rpc,tools:list.tools||[]};
}
async function readRoleContext({role,env=process.env,fetcher=fetch,loadToken=token}){
 assertRole(role);const {rpc,tools}=await createReadSession({env,fetcher,loadToken});if(!tools.some(t=>t.name==='notion-search'))throw Error('notion_search_missing');
 const evidence={};let seq=3;
 for(const [category,query] of Object.entries(terms)){
  const result=await rpc('tools/call',{name:'notion-search',arguments:{query,query_type:'internal'}},seq++);
  const rows=unpack(result);evidence[category]={searchHits:rows.length,recordsVerified:false};
 }
 return {source:'notion_mcp',role,searchEvidence:evidence,notice:'Search hits are not CRM record totals or KPI values; no raw text, identifiers or credentials are forwarded.'};
}
async function runRole({role,question,aggregates={},env=process.env,fetcher=fetch,loadToken=token,model=complete}){
 const context=await readRoleContext({role,env,fetcher,loadToken});const cfg=config(env);if(!(cfg.provider==='litellm'&&cfg.model==='scc-free')&&cfg.freeConfirmed!==true)throw Error('free_model_not_verified');
 const result=await model({role,question,aggregates:{...aggregates,notionSearch:context},env,fetchImpl:fetcher});return {...result,source:context.source};
}
async function readFactoryContext({env=process.env,fetcher=fetch,loadToken=token}={}){
 assertRole('analyst');
 const {views,build}=require('./factory-context.cjs');
 const {rpc,tools}=await createReadSession({env,fetcher,loadToken});
 const name='notion-query-data-sources';
 if(!tools.some(t=>t.name===name))throw Error('notion_rows_tool_unavailable');
 const sets={};let seq=3;
 for(const [key,id] of Object.entries(views)){
  sets[key]=[];let cursor;const cursors=new Set();
  for(let i=0;i<10;i++){
  const result=await rpc('tools/call',{name,arguments:{data:{mode:'view',view_url:'view://'+id,page_size:100,archive_status:'active',...(cursor?{start_cursor:cursor}:{})}}},seq++);
  if(result?.isError)throw Error('notion_rows_error');
  const candidates=[result?.structuredContent,result];
  for(const part of result?.content||[])if(part.type==='text')try{candidates.push(JSON.parse(part.text))}catch{}
  for(const part of [...candidates])if(typeof part?.text==='string')try{candidates.push(JSON.parse(part.text))}catch{}
  const page=candidates.find(x=>Array.isArray(x?.results)&&typeof x.has_more==='boolean');
  if(!page)throw Error('notion_rows_incomplete_'+key);
  sets[key].push(...page.results);
  if(!page.has_more){cursor=null;break;}
  cursor=page.next_cursor;if(typeof cursor!=='string'||!cursor||cursors.has(cursor))throw Error('notion_cursor_invalid');cursors.add(cursor);
  }
  if(cursor)throw Error('notion_page_budget_exhausted');
 }
 return build(sets);
}
module.exports={readRoleContext,runRole,unpack,assertRole,readFactoryContext};
