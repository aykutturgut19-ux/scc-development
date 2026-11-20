const assert=require('node:assert/strict');
const handler=require('./api/metrics.js');
const fixtures={
visits:[
{name:'Valid completed',extra:'2026-06-15 Tamamlandı',url:'a'},
{name:'Missing date',extra:'Tamamlandı',url:'b'},
{name:'Invalid date',extra:'2026-02-30 Tamamlandı',url:'c'},
{name:'Pending',extra:'2026-06-16 Planlandı',url:'d'},
{name:'Future completed',extra:'2099-06-16 Tamamlandı',url:'e'},
{name:'Valid duplicate',extra:'2026-06-15 Tamamlandı',url:'a'}
],trials:[],samples:[]};
global.fetch=async()=>new Response(JSON.stringify({cards:Object.entries(fixtures).map(([key,items])=>({key,items}))}),{status:200}));
const res={setHeader(){},status(n){this.code=n;return this},json(body){this.body=body;return this}};
handler({method:'GET'},res).then(()=>{
assert.equal(res.code,200);
assert.equal(res.body.completed,1);
assert.equal(res.body.periodVisits,1);
assert.equal(res.body.monthly[0],1);
assert.equal(res.body.audit.duplicateCount,1);
console.log('PASS: malformed/undated/future/pending visits excluded from realized KPI; duplicate audited');
}).catch(e=>{console.error(e);process.exitCode=1});
