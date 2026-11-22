'use strict';
const test=require('node:test');const assert=require('node:assert/strict');const fs=require('node:fs');const cp=require('node:child_process');const path=require('node:path');
const root=path.resolve(__dirname,'../..');
test('20-tool manifest validates with its original order',()=>{const r=cp.spawnSync(process.execPath,['tools/ecosystem/validate-manifest.cjs'],{cwd:root,encoding:'utf8'});assert.equal(r.status,0,r.stderr);assert.match(r.stdout,/20\/20/)});
test('evidence gate rejects false integrated claims',()=>{
 const file='tools/ecosystem/manifest.json',original=fs.readFileSync(path.join(root,file),'utf8'),m=JSON.parse(original);
 const temp=fs.mkdtempSync('/tmp/scc-evidence-test-');try{
 fs.mkdirSync(path.join(temp,'tools/ecosystem'),{recursive:true});
 m.tools[0].status='integrated';m.tools[0].regression_evidence='synthetic';m.tools[0].source_change='synthetic';
 fs.writeFileSync(path.join(temp,file),JSON.stringify(m));
 fs.copyFileSync(path.join(root,'tools/ecosystem/evidence-gate.cjs'),path.join(temp,'tools/ecosystem/evidence-gate.cjs'));
 const r=cp.spawnSync(process.execPath,['tools/ecosystem/evidence-gate.cjs'],{cwd:temp,encoding:'utf8'});assert.notEqual(r.status,0);assert.match(r.stderr,/five independent evidence fields/);
 }finally{fs.rmSync(temp,{recursive:true,force:true})}
});
test('current manifest produces a 20-entry machine-readable report without integration claims',()=>{
 const output='/tmp/scc-evidence-test-report-'+process.pid+'.json';try{
 const r=cp.spawnSync(process.execPath,['tools/ecosystem/evidence-gate.cjs'],{cwd:root,encoding:'utf8',env:{...process.env,SCC_ECOSYSTEM_REPORT:output}});
 assert.equal(r.status,0,r.stderr);const j=JSON.parse(fs.readFileSync(output));assert.equal(j.manifestEntries,20);assert.equal(j.tools.length,20);assert.equal(j.counts.integrated,0);
 }finally{fs.rmSync(output,{force:true})}
});
