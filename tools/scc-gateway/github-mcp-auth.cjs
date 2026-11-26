'use strict';
const url='https://api.githubcopilot.com/mcp/';
(async()=>{
 const token=process.env.SCC_GITHUB_MCP_TOKEN||process.env.GITHUB_TOKEN;
 if(!token)throw Error('missing_token');
 const headers={Authorization:'Bearer '+token,'Content-Type':'application/json',Accept:'application/json, text/event-stream'};
 const call=async(method,params,id)=>{const r=await fetch(url,{method:'POST',headers,redirect:'error',signal:AbortSignal.timeout(20000),body:JSON.stringify({jsonrpc:'2.0',...(id?{id}:{}),method,params})});console.log(method+' HTTP '+r.status);if(!r.ok)throw Error('mcp_http_'+r.status);const session=r.headers.get('mcp-session-id');if(session)headers['Mcp-Session-Id']=session;const body=await r.text();if(!id)return;const data=body.startsWith('{')?JSON.parse(body):JSON.parse(body.split('\n').find(x=>x.startsWith('data: ')).slice(6));if(data.error)throw Error('mcp_rpc_'+data.error.code);return data.result;};
 const init=await call('initialize',{protocolVersion:'2025-03-26',capabilities:{},clientInfo:{name:'scc-gateway',version:'1.0'}},1);
 headers['MCP-Protocol-Version']=init.protocolVersion;
 await call('notifications/initialized',{},null);
 const tools=await call('tools/list',{},2);
 if(!Array.isArray(tools.tools)||!tools.tools.length)throw Error('no_tools');
 console.log('SCC_GITHUB_MCP_AUTH_OK tool_count='+tools.tools.length);
})().catch(e=>{console.error(e.message);process.exitCode=1});
