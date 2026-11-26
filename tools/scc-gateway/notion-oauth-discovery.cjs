'use strict';
(async()=>{
 const endpoint='https://mcp.notion.com/mcp';
 const r=await fetch(endpoint,{method:'POST',headers:{'Content-Type':'application/json',Accept:'application/json, text/event-stream'},body:JSON.stringify({jsonrpc:'2.0',id:1,method:'initialize',params:{protocolVersion:'2025-03-26',capabilities:{},clientInfo:{name:'scc-gateway',version:'1'}}}),redirect:'error',signal:AbortSignal.timeout(15000)});
 if(r.status!==401)throw Error('expected_auth_challenge_'+r.status);
 const challenge=r.headers.get('www-authenticate')||'';
 const metadata=challenge.match(/resource_metadata="([^"]+)"/)?.[1]||'https://mcp.notion.com/.well-known/oauth-protected-resource/mcp';
 const u=new URL(metadata);if(u.protocol!=='https:'||u.hostname!=='mcp.notion.com')throw Error('unexpected_metadata_origin');
 const m=await fetch(u,{redirect:'error',signal:AbortSignal.timeout(15000)});if(!m.ok)throw Error('metadata_http_'+m.status);
 const j=await m.json();if(!Array.isArray(j.authorization_servers)||!j.authorization_servers.length)throw Error('missing_authorization_server');
 console.log(JSON.stringify({resource:j.resource,authorization_servers:j.authorization_servers,authenticated:false}));
})().catch(e=>{console.error(e.message);process.exitCode=1});
