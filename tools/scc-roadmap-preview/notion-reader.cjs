'use strict';
const {createAuth}=require('./notion-auto-auth.cjs');
const policy=require('../scc-gateway/mcp-registry.json');
function assertRole(role){if(!['analyst','agent'].includes(role)||policy.defaultPolicy!=='deny'||!policy.roles[role]?.includes('notion')||policy.services.notion.scope!=='read-only')throw Error('role_denied');}
function unpack(result){
 if(result?.isError)throw Error('notion_tool_error');
 const candidates=[result?.structuredContent,result];
 for(const item of result?.content||[]){if(item.type==='text'){try{candidates.push(JSON.parse(item.text))}catch{}}}
 for(const v of candidates){if(Array.isArray(v?.results))return v.results;if(Array.isArray(v?.data?.results))return v.data.results;}
 throw Error('notion_result_shape');
}
async function createReadSession({env=process.env,fetcher=fetch,loadToken}={}){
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
async function readFactoryContext({env=process.env,fetcher=fetch,loadToken,logger=()=>{},authFactory=createAuth}={}){
 assertRole('analyst');
 const {views,build}=require('../scc-gateway/factory-context.cjs');
 const auth=loadToken?{initial:()=>loadToken(env,fetcher),on401:async()=>{throw Error('notion_http_401')}}:await authFactory({env,fetcher,logger});
 async function readOnce(access){
 const {rpc,tools}=await createReadSession({env,fetcher,loadToken:async()=>access});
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
 const access=await auth.initial();try{return await readOnce(access)}catch(e){if(e.message!=='notion_http_401')throw e;const fresh=await auth.on401();return readOnce(fresh)}
}
module.exports={readFactoryContext};
