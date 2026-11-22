'use strict';
const test=require('node:test'),assert=require('node:assert/strict');
const api=require('../examples/agency-agents/scc-master-dashboard-integration/phase4/api/notion-health.js');
test('full pagination counts more than first page',async()=>{
 let calls=0;const fetcher=async(url,opts)=>{calls++;assert.equal(opts.method,'POST');assert.match(opts.headers.Authorization,/Bearer test/);return {ok:true,json:async()=>calls===1?{results:Array(100).fill({}),has_more:true,next_cursor:'next'}:{results:Array(9).fill({}),has_more:false}}};
 assert.deepEqual(await api._test.countSource('abc','test',fetcher),{count:109,pages:2});
});
test('broken pagination fails closed',async()=>{
 await assert.rejects(api._test.countSource('abc','test',async()=>({ok:true,json:async()=>({results:[],has_more:true})})),/cursor/);
});
test('auth rejects missing or incorrect token',()=>{assert.equal(api._test.auth({headers:{}},'expected'),false);assert.equal(api._test.auth({headers:{authorization:'Bearer wrong'}},'expected'),false);assert.equal(api._test.auth({headers:{authorization:'Bearer expected'}},'expected'),true)});
test('health endpoint refuses missing credentials and never accesses Notion',async()=>{
 const old=process.env.SCC_NOTION_TOKEN;delete process.env.SCC_NOTION_TOKEN;
 let status,body;try{await api({method:'GET',headers:{}},{setHeader(){},status(n){status=n;return this},json(v){body=v;return v}});assert.equal(status,503);assert.equal(body.error,'not_configured')}finally{if(old!==undefined)process.env.SCC_NOTION_TOKEN=old}
});
