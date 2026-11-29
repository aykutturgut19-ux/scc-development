'use strict';
const assert=require('node:assert/strict');
const r=require('./mcp-registry.json');
function authorize(role,service,operation){
 return operation==='read' && Object.hasOwn(r.roles,role) && Object.hasOwn(r.services,service) && r.roles[role].includes(service) && r.services[service].scope==='read-only';
}
assert.equal(r.defaultPolicy,'deny');
assert.equal(r.productionWrites,false);
assert.equal(r.externalPrivateData,false);
for(const [name,s] of Object.entries(r.services)){
 assert.equal(new URL(s.url).protocol,'https:');
 assert.equal(s.scope,'read-only');
 assert.equal(authorize('auditor',name,'read'),true);
 for(const role of Object.keys(r.roles)) assert.equal(authorize(role,name,'write'),false);
}
assert.equal(r.services.supabase.requiresProjectScope,true);
assert.equal(authorize('developer','notion','read'),false);
assert.equal(authorize('analyst','github','read'),false);
assert.equal(authorize('unknown','github','read'),false);
assert.equal(authorize('auditor','unknown','read'),false);
console.log('SCC_MCP_REGISTRY_POLICY_OK (offline only)');
