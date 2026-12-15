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
test('current manifest retains original 20 and reports extended lifecycle without integration claims',()=>{
 const output='/tmp/scc-evidence-test-report-'+process.pid+'.json';try{
 const r=cp.spawnSync(process.execPath,['tools/ecosystem/evidence-gate.cjs'],{cwd:root,encoding:'utf8',env:{...process.env,SCC_ECOSYSTEM_REPORT:output}});
 assert.equal(r.status,0,r.stderr);const j=JSON.parse(fs.readFileSync(output));assert.equal(j.legacyEntries,20);assert.equal(j.manifestEntries,JSON.parse(fs.readFileSync(path.join(root,'tools/ecosystem/manifest.json'))).tools.length);assert.equal(j.tools.length,j.manifestEntries);assert.equal(j.operationalAccepted,0);assert.equal(j.counts.integrated,0);
 }finally{fs.rmSync(output,{force:true})}
});

test('new lifecycle profiles are read-only and fail closed',()=>{const g=require('../ecosystem/evidence-gate.cjs'),m=g.load(path.join(root,'tools/ecosystem/manifest.json'));for(const k of Object.keys(m.lifecycle_policy.profiles)){const p=g.plan(m,k);assert.equal(p.dispatchAllowed,false);assert.equal(p.modelCalls,0);assert.equal(p.authorityWrites,0)}assert.throws(()=>g.plan(m,'__proto__'),/UNKNOWN_TASK_PROFILE/);const bad=JSON.parse(JSON.stringify(m));bad.tools[20].lifecycle.current.task_receipt={success:true};assert.throws(()=>g.validate(bad),/CURRENT_RECEIPT_REQUIRES_TRUSTED_AUTHORITY/);const cross=JSON.parse(JSON.stringify(m));cross.lifecycle_policy.profiles['sales-opportunity'].required.push('Kaggle');assert.throws(()=>g.validate(cross),/TASK_TOOL_SCOPE_DENIED/)});

test('all recorded capabilities route through existing plan without authorizing execution',()=>{
 const g=require('../ecosystem/evidence-gate.cjs'),m=g.load(path.join(root,'tools/ecosystem/manifest.json'));
 const all=new Set();
 for(const k of Object.keys(m.lifecycle_policy.profiles)){
  const p=g.plan(m,k);assert.equal(p.dispatchAllowed,false);
  for(const group of p.capabilityOptions){assert.equal(group.selectedForExecution,null);for(const candidate of group.candidates){all.add(candidate.name);assert.equal(candidate.dispatchAllowed,false)}}
 }
 assert.equal(all.size,m.tools.length);
 const bad=structuredClone(m);bad.lifecycle_policy.selection.groups['coding-worker'].names.push('Superpowers');
 assert.throws(()=>g.validate(bad),/CAPABILITY_DUPLICATE_OR_UNKNOWN/);
 const missing=structuredClone(m);missing.lifecycle_policy.selection.groups.telemetry.names.pop();
 assert.throws(()=>g.validate(missing),/CAPABILITY_COVERAGE_DENIED/);
});

test('recovery preserves reviewer role, uncertain execution and attempt limits',()=>{
 const g=require('../ecosystem/evidence-gate.cjs'),m=g.load(path.join(root,'tools/ecosystem/manifest.json'));
 const task={id:'wide-current-dashboard-browser',state:'coverage_blocked',attempts:0};
 const p=g.recoveryDecision(m,task,'ui-acceptance');assert.equal(p.disposition,'recover_evidence_without_claim');
 assert.deepEqual(p.candidates.map(x=>x.name),['Playwright','AI Auditor']);assert.equal(p.selectedForExecution,null);
 for(const failure of ['quota_unverified','privacy_denied','authorization_denied','execution_uncertain','result_invalid','independent_review_missing']){
  const x=g.recoveryDecision(m,task,'ui-acceptance',failure);assert.equal(x.disposition,'hold_no_fallback');assert.equal(x.retryAllowed,false);
 }
 const r=g.recoveryDecision(m,{...task,state:'review_pending'},'ui-acceptance');assert.equal(r.disposition,'independent_review_only');
 assert(r.candidates.every(t=>t.role==='evidence_only'||t.name==='AI Auditor'));
 assert.equal(g.recoveryDecision(m,{...task,attempts:2},'ui-acceptance').disposition,'attempt_limit_review');
 assert.equal(g.recoveryDecision(m,{...task,state:'claimed'},'ui-acceptance').disposition,'active_claim_no_duplicate');
});
