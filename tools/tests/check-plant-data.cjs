'use strict';
const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict');
const file=process.argv[2];
if(!file){console.error('Usage: node check-plant-data.cjs <scc-data.js>');process.exit(2)}
const sandbox={window:{}};
vm.runInNewContext(fs.readFileSync(file,'utf8'),sandbox,{timeout:1000});
const data=sandbox.window.SCC_PLANT_DATA;
assert(data&&Array.isArray(data.plants)&&data.regions,'Plant data missing');
assert.equal(data.plants.length,74,'Expected 74 plants');
assert.equal(Object.keys(data.regions).length,7,'Expected seven regions');
const ids=new Set(),names=new Set(),cities=new Set(Object.values(data.regions).flatMap(s=>s.split(',').map(x=>x.trim())));
for(const p of data.plants){
 assert.equal(typeof p.name,'string');
 assert(p.name.trim()&&p.city&&cities.has(p.city),'Unmapped city: '+p.name);
 assert(!names.has(p.name),'Duplicate plant name: '+p.name);names.add(p.name);
 assert(typeof p.customer==='boolean','Nonboolean customer marker: '+p.name);
 assert(p.capacity===null||(Number.isFinite(p.capacity)&&p.capacity>0),'Invalid capacity: '+p.name);
 const match=String(p.url||'').match(/\/p\/([a-f0-9]{32})(?:\?|$)/i);
 assert(match,'Missing exact Notion plant ID: '+p.name);
 assert(!ids.has(match[1]),'Duplicate Notion plant ID: '+p.name);ids.add(match[1]);
}
const customers=data.plants.filter(p=>p.customer).length;
console.log(JSON.stringify({result:'PASS_STRUCTURAL',plants:data.plants.length,regions:Object.keys(data.regions).length,uniqueNotionIds:ids.size,customerFlagsTrue:customers,unknownCapacity:data.plants.filter(p=>p.capacity===null).length,customerLinkage:customers===0?'BLOCKED_ALL_FALSE_VERIFY_AGAINST_CRM':'REQUIRES_CRM_CONFIRMATION'},null,2));
