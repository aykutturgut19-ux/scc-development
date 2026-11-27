'use strict';
const assert=require('node:assert/strict');
const {readRoleContext,runRole,unpack}=require('./notion-role-runtime.cjs');
(async()=>{
 let calls=[];
 const fetcher=async(url,opts)=>{
  assert.equal(url,'https://mcp.notion.com/mcp');assert.equal(opts.redirect,'error');
  const j=JSON.parse(opts.body);calls.push(j);
  let result;
  if(j.method==='initialize')result={protocolVersion:'2025-03-26'};
  else if(j.method==='notifications/initialized')return new Response(null,{status:202});
  else if(j.method==='tools/list')result={tools:[{name:'notion-search'},{name:'notion-update-page'}]};
  else{assert.equal(j.method,'tools/call');assert.equal(j.params.name,'notion-search');assert.equal(j.params.arguments.query_type,'internal');result={content:[{type:'text',text:JSON.stringify({results:[{title:'PRIVATE_TEST',id:'secret-id'}]})}]};}
  return new Response(JSON.stringify({jsonrpc:'2.0',id:j.id,result}),{status:200});
 };
 const loadToken=async()=>'synthetic-token';
 await assert.rejects(readRoleContext({role:'developer',fetcher,loadToken}),/role_denied/);assert.equal(calls.length,0);
 for(const role of ['analyst','agent']){
  let modelCalled=false;
  const r=await runRole({role,question:'test',env:{OPENROUTER_API_KEY:'synthetic'},fetcher,loadToken,model:async args=>{
   modelCalled=true;assert.equal(args.role,role);const s=JSON.stringify(args.aggregates);assert(!s.includes('PRIVATE_TEST'));assert(!s.includes('secret-id'));assert(!s.includes('synthetic-token'));for(const v of Object.values(args.aggregates.notionSearch.searchEvidence)){assert.equal(v.searchHits,1);assert.equal(v.recordsVerified,false);}return {answer:'mock',provider:'mock',model:'mock'};
  }});
  assert(modelCalled);assert.equal(r.source,'notion_mcp');
 }
 assert.equal(calls.filter(j=>j.method==='tools/call').length,8);
 assert.throws(()=>unpack({isError:true}),/notion_tool_error/);assert.throws(()=>unpack({content:[]}),/notion_result_shape/);
 console.log('SCC_NOTION_ROLE_RUNTIME_MOCK_OK');
})().catch(e=>{console.error(e);process.exitCode=1});
