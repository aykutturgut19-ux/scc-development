'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
const vm=require('node:vm');
const fs=require('node:fs');
const path=require('node:path');
const source=fs.readFileSync(path.join(__dirname,'scc-customer-marker.cjs'),'utf8');
test('browser global exposes safe customer marker without Node module',()=>{
 const sandbox={window:{matchMedia:()=>({matches:false})}};sandbox.globalThis=sandbox;
 vm.runInNewContext(source,sandbox,{timeout:1000});
 assert.equal(typeof sandbox.SCCCustomerMarker.markerForFactory,'function');
 assert.equal(sandbox.SCCCustomerMarker.markerForFactory({id:'plant-1'},['plant-1']).kind,'scc-cube');
 assert.equal(sandbox.SCCCustomerMarker.markerForFactory({id:'plant-1'},['plant1']).kind,'factory');
 assert.equal(sandbox.SCCCustomerMarker.markerForFactory({id:'plant-2'},['plant-1']).animate,false);
});
test('browser reduced-motion preference suppresses animation',()=>{
 const sandbox={window:{matchMedia:()=>({matches:true})}};sandbox.globalThis=sandbox;
 vm.runInNewContext(source,sandbox,{timeout:1000});
 assert.equal(sandbox.SCCCustomerMarker.markerForFactory({id:'plant-1'},['plant-1']).animate,false);
});
