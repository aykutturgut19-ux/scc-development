'use strict';
const a=require('node:assert/strict');
const {views,build}=require('./factory-context.cjs');
const {readFactoryContext}=require('./notion-role-runtime.cjs');
const {createHandler}=require('../examples/agency-agents/scc-master-dashboard-integration/phase4/api/factory.js');
const id='a'.repeat(32),url='https://app.notion.com/p/'+id,nonce='b'.repeat(64),host='scc-master-dashboard-integration-test-aykutturgut19-5511.vercel.app';
const fixtures={plants:[{url,Firma:'Synthetic', 'Mevcut katkı tedarikçisi':'Synthetic supplier'}],visits:[{url:'https://app.notion.com/p/'+'c'.repeat(32),Fabrika:JSON.stringify([url]),'date:Tarih:start':'2026-01-01',Durum:'Tamamlandı'}],samples:[],trials:[],market:[],capacity:[]};
let calls=[];
const fetcher=async(u,o)=>{a.equal(u,'https://mcp.notion.com/mcp');const q=JSON.parse(o.body);calls.push(q.method);let result={};
 if(q.method==='initialize')result={protocolVersion:'2025-03-26'};
 if(q.method==='tools/list')result={tools:[{name:'notion-query-data-sources'}]};
 if(q.method==='tools/call'){a.equal(q.params.name,'notion-query-data-sources');const key=Object.keys(views).find(k=>q.params.arguments.data.view_url==='view://'+views[k]);a(key);a.equal(q.params.arguments.data.mode,'view');result={structuredContent:{text:JSON.stringify({results:fixtures[key],has_more:false})}}}
 return new Response(JSON.stringify({jsonrpc:'2.0',id:q.id,result}));
};
function response(){return {headers:{},setHeader(k,v){this.headers[k]=v},status(n){this.code=n;return this},json(x){this.body=x;return this}}}
async function main(){
 const r=await readFactoryContext({fetcher,loadToken:async()=> 'synthetic'});a.equal(r.byId.get(id).supplier,'Synthetic supplier');a.equal(r.audit.visits.matched,1);a.equal(calls.filter(x=>x==='tools/call').length,6);
 const env={VERCEL_ENV:'preview',VERCEL_URL:host,SCC_FACTORY_PREVIEW_PROTECTION_CONFIRMED:'true'};
 const req={method:'POST',headers:{host,origin:'https://'+host,'content-type':'application/json','x-scc-csrf':nonce,cookie:'__Host-sccai='+nonce},body:{id}};
 let reads=0;const read=async()=>{reads++;return r};let res=response();
 await createHandler({env:{...env,SCC_FACTORY_PREVIEW_PROTECTION_CONFIRMED:'false'},read})(req,res);a.equal(res.code,403);a.equal(reads,0);
 res=response();await createHandler({env:{...env,VERCEL_ENV:'production'},read})(req,res);a.equal(res.code,403);
 res=response();await createHandler({env,read})({...req,headers:{...req.headers,origin:'https://untrusted.invalid'}},res);a.equal(res.code,403);
 res=response();await createHandler({env,read})({...req,headers:{...req.headers,'x-scc-csrf':'wrong'}},res);a.equal(res.code,403);a.equal(reads,0);
 res=response();await createHandler({env,read})(req,res);a.equal(res.code,200);a.equal(res.body.factory.id,id);a.equal(res.headers['Cache-Control'],'private, no-store');a.equal(reads,1);
 console.log('SCC_FACTORY_MCP_AND_PREVIEW_GATE_OK');
}
main().catch(e=>{console.error(e.message);process.exitCode=1});
