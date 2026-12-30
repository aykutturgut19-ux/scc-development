'use strict';
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const root=__dirname;
const catalog=JSON.parse(fs.readFileSync(path.join(root,'agent-catalog.json'),'utf8'));
const manifest=JSON.parse(fs.readFileSync(path.join(root,'role-manifest.json'),'utf8'));
const source=fs.readFileSync(path.join(root,'atom.js'),'utf8');
assert.equal(catalog.agents.length,6);
assert.deepEqual(manifest.agents.map(x=>x.agent).sort(),catalog.agents.map(x=>x.id).sort());
for(const agent of catalog.agents){
 assert(agent.capabilities.length>0,agent.id+' has no declared capabilities');
 assert(source.includes("id:'"+agent.id+"'"),'UI missing agent '+agent.id);
 assert.equal(agent.dataBoundary.length>0,true,agent.id+' missing data boundary');
 assert.notEqual(agent.gatewayExecution.status,'live_task_receipt_verified',agent.id+' must not be treated as live without fresh receipt');
}
assert(source.includes('Yetkinlikler: '),'UI must expose declared specialist capabilities');
assert(source.includes('Veri sınırı: '),'UI must expose each specialist data boundary');
assert.equal(catalog.executionContract.modelDispatchEnabled,false);
assert.equal(catalog.executionContract.paidFallback,false);
console.log('ATOM_AGENT_CAPABILITY_CONTRACT_PASS');
