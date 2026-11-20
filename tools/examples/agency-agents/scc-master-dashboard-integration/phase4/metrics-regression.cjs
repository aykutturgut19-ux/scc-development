const assert=require('node:assert/strict');
const handler=require('./api/metrics.js');
const today=new Date().toISOString().slice(0,10);
const future='2099-12-31';
global.fetch=async url=>({ok:true,json:async()=>({cards:[{key:new URL(url).searchParams.get('kart'),items:new URL(url).searchParams.get('kart')==='visits'?[
{name:'Visit A',extra:'Tamamlandı 2026-06-18'},
{name:'Visit A',extra:'Tamamlandı 2026-06-18'},
{name:'Future',extra:'Tamamlandı '+future},
{name:'Visit B',extra:'Bekliyor 2026-07-20'}
]:[]}]})});
const headers={};let status;
const res={setHeader:(k,v)=>headers[k]=v,status(n){status=n;return this},json(data){this.body=data;return this}};
handler({method:'GET'},res).then(()=>{
assert.equal(status,200);
assert.equal(res.body.counts.visits,3);
assert.equal(res.body.completed,1);
assert.equal(res.body.periodVisits,1);
assert.equal(res.body.audit.duplicateCount,1);
assert.equal(res.body.monthly[0],1);
assert.equal(res.body.monthly[1],0);
assert.equal(headers['Cache-Control'],'private, no-store');
console.log('SCC_PHASE4_METRICS_REGRESSION_PASS',today);
}).catch(e=>{console.error(e);process.exitCode=1});
