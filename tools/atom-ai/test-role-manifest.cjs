'use strict';
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const root=path.resolve(__dirname,'../..');
const core=JSON.parse(fs.readFileSync(path.join(root,'tools/roles/manifest.json'),'utf8'));
const atom=JSON.parse(fs.readFileSync(path.join(root,'tools/atom-ai/role-manifest.json'),'utf8'));
const catalog=JSON.parse(fs.readFileSync(path.join(root,'tools/atom-ai/agent-catalog.json'),'utf8'));
const required=['AGENTS.md','DEVELOPMENT_MEMORY.md','CHANGELOG.md'];
assert.equal(core.length,6,'core SCC role manifest remains six-role contract');
for(const item of core){
 const raw=fs.readFileSync(path.join(root,item.role_file),'utf8');
 const value={name:raw.match(/^name\s*=\s*"([^"]+)"/m)?.[1],sandbox:raw.match(/^sandbox_mode\s*=\s*"([^"]+)"/m)?.[1],instructions:raw.match(/^developer_instructions\s*=\s*"([\s\S]*)"$/m)?.[1]};
 assert.equal(value.name,item.role);assert.equal(value.sandbox,'read-only');
 for(const doc of required)assert(value.instructions?.includes(doc),item.role+' missing '+doc);
}
assert.equal(atom.agents.length,6);
assert.deepEqual(new Set(atom.agents.map(x=>x.agent)),new Set(catalog.agents.map(x=>x.id)));
for(const item of atom.agents){
 const files=item.role_file?[item.role_file]:item.role_files;
 assert(Array.isArray(files)&&files.length>0,item.agent+' missing role files');
 for(const file of files){
  const raw=fs.readFileSync(path.join(root,file),'utf8');
  assert.match(raw,/^sandbox_mode\s*=\s*"read-only"$/m,file+' is not read-only');
  for(const doc of required)assert(raw.includes(doc),file+' missing '+doc);
 }
}
assert.equal(atom.rules.allProfilesReadOnly,true);
assert.equal(atom.rules.coreRoleManifestUntouched,true);
assert.equal(catalog.executionContract.modelDispatchEnabled,false);
assert.equal(catalog.executionContract.paidFallback,false);
console.log('ATOM_ROLE_MANIFEST_TESTS_PASS');
