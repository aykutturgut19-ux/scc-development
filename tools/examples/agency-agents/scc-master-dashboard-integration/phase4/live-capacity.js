'use strict';
(function(root){
 function summary(factories,ids,regionFor,year=2025){
  if(!Array.isArray(factories)||!Array.isArray(ids)||!Number.isInteger(year)||new Set(ids).size!==ids.length)throw Error('invalid_capacity_scope');
  const map=new Map(factories.map(f=>[f.id,f]));if(map.size!==factories.length)throw Error('duplicate_factory');
  const regions=new Map(), totals={rows:0,capacityCount:0,productionCount:0,pairedCount:0,capacity:0,production:0,pairedCapacity:0,pairedProduction:0};
  const numeric=n=>typeof n==='number'&&Number.isFinite(n)&&n>=0;
  const periods=new Set();
  for(const id of ids){const f=map.get(id);if(!f)throw Error('factory_missing');const list=(f.capacity||[]).filter(x=>x.year===year);if(list.length!==1)throw Error('capacity_year_not_unique');const y=list[0],r=regionFor(f.city);if(!regions.has(r))regions.set(r,{name:r,count:0,known:0,capacity:0});const z=regions.get(r);z.count++;totals.rows++;
   if(numeric(y.annualCapacity)){totals.capacityCount++;totals.capacity+=y.annualCapacity;z.known++;z.capacity+=y.annualCapacity;}
   if(numeric(y.production)){totals.productionCount++;totals.production+=y.production;}
   if(Number.isInteger(y.periodEndMonth)&&y.periodEndMonth>=1&&y.periodEndMonth<=12)periods.add(y.periodEndMonth);else periods.add(null);
   if(numeric(y.annualCapacity)&&y.annualCapacity>0&&numeric(y.production)&&Number.isInteger(y.periodEndMonth)&&y.periodEndMonth>=1&&y.periodEndMonth<=12){totals.pairedCount++;totals.pairedCapacity+=y.annualCapacity*y.periodEndMonth/12;totals.pairedProduction+=y.production;}
  }
  return {...totals,year,periodEndMonth:periods.size===1?[...periods][0]:null,utilization:totals.pairedCapacity>0&&periods.size===1&&!periods.has(null)?100*totals.pairedProduction/totals.pairedCapacity:null,regions:[...regions.values()].map(r=>({...r,capacity:r.known?r.capacity:null})),capacity:totals.capacityCount?totals.capacity:null,production:totals.productionCount?totals.production:null};
 }
 if(typeof module==='object'&&module.exports)module.exports={summary};else root.SCCCapacity={summary};
})(typeof globalThis==='undefined'?this:globalThis);
