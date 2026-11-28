'use strict';
const a=require('node:assert/strict'),{summary}=require('./live-capacity.js');
const f=[{id:'a',city:'X',capacity:[{year:2025,annualCapacity:120,production:60,periodEndMonth:12}]},{id:'b',city:'X',capacity:[{year:2025,annualCapacity:100,production:null,periodEndMonth:12}]},{id:'c',city:'Y',capacity:[{year:2025,annualCapacity:null,production:null,periodEndMonth:12}]}];
let s=summary(f,['a','b','c'],x=>x);a.equal(s.capacity,220);a.equal(s.production,60);a.equal(s.utilization,50);a.equal(s.pairedCount,1);a.equal(s.regions[1].capacity,null);a.equal(s.capacityCount,2);a.equal(s.productionCount,1);
const partial=[{id:'a',city:'X',capacity:[{year:2026,annualCapacity:120,production:40,periodEndMonth:8}]}];s=summary(partial,['a'],x=>x,2026);a.equal(s.pairedCapacity,80);a.equal(s.utilization,50);a.equal(s.periodEndMonth,8);
a.throws(()=>summary(f,['a','a'],x=>x));a.throws(()=>summary(f,['unknown'],x=>x));a.throws(()=>summary(f,['a'],x=>x,2024));
console.log('SCC_LIVE_CAPACITY_CONTRACT_PASS');
