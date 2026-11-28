'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),os=require('node:os'),path=require('node:path'),{run}=require('./run.cjs');
test('disallows arbitrary commands',()=>assert.throws(()=>run('shell','/tmp'),/TASK_NOT_ALLOWED/));
test('skips symlinks',()=>{const d=fs.mkdtempSync(path.join(os.tmpdir(),'scc-'));try{fs.writeFileSync(path.join(d,'ok.js'),'const x=1;');fs.symlinkSync('/etc/passwd',path.join(d,'bad.js'));assert.deepEqual(run('inventory',d).files,['ok.js'])}finally{fs.rmSync(d,{recursive:true,force:true})}});
test('detects invalid syntax',()=>{const d=fs.mkdtempSync(path.join(os.tmpdir(),'scc-'));try{fs.writeFileSync(path.join(d,'bad.js'),'const = ;');assert.equal(run('syntax',d).checks[0].ok,false)}finally{fs.rmSync(d,{recursive:true,force:true})}});
test('accepts valid syntax',()=>{const d=fs.mkdtempSync(path.join(os.tmpdir(),'scc-'));try{fs.writeFileSync(path.join(d,'ok.js'),'const x=1;');assert.equal(run('syntax',d).checks[0].ok,true)}finally{fs.rmSync(d,{recursive:true,force:true})}});

test('memory-contract remains model-free and does not access a repository',()=>{const r=run('memory-contract','/path-not-read');assert.equal(r.passed,28);assert.equal(r.modelDispatch,0);assert.equal(r.nativeExecution,0)});
