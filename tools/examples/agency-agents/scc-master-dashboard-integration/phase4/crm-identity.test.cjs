'use strict';
const {test}=require('node:test'),assert=require('node:assert/strict'),handler=require('./api/crm.js');
function res(){return {code:200,setHeader(){},status(n){this.code=n;return this},json(body){this.body=body;return this}}}
test('duplicate Notion pages with different query strings appear once',async t=>{
const old=global.fetch;global.fetch=async()=>({ok:true,json:async()=>({cards:[{key:'visits',items:[
{name:'Visit A',extra:'first',url:'https://app.notion.com/p/0123456789abcdef0123456789abcdef?x=1'},
{name:'Visit A renamed',extra:'second',url:'https://app.notion.com/p/0123456789abcdef0123456789abcdef?x=2'},
{name:'Visit B',extra:'third',url:'https://app.notion.com/p/aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa'}
]}]})});t.after(()=>global.fetch=old);
const r=res();await handler({method:'GET',query:{type:'visits'}},r);assert.equal(r.code,200);assert.equal(r.body.items.length,2);assert.equal(r.body.items[0].sourceId,'0123456789abcdef0123456789abcdef');assert.equal(r.body.items[0].date,null);
});
test('invalid CRM type is rejected without a network call',async t=>{const old=global.fetch;let called=0;global.fetch=async()=>{called++;throw Error('network')};t.after(()=>global.fetch=old);const r=res();await handler({method:'GET',query:{type:'contacts'}},r);assert.equal(r.code,400);assert.equal(called,0);});

test('unsafe and unverified links are not returned as Notion URLs',async t=>{
 const old=global.fetch;global.fetch=async()=>({ok:true,json:async()=>({cards:[{key:'samples',items:[{name:'Sample',extra:'record',url:'https://app.notion.com/p/javascript:alert(1)'},{name:'Other',extra:'record',url:'https://evil.example/p/0123456789abcdef0123456789abcdef'}]}]})});t.after(()=>global.fetch=old);
 const r=res();await handler({method:'GET',query:{type:'samples'}},r);assert.equal(r.code,200);assert.equal(r.body.items.length,2);for(const x of r.body.items){assert.equal(x.url,'');assert.equal(x.sourceId,null);assert.equal(x.date,null);}
});
