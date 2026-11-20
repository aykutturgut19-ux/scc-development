'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs'),os=require('node:os'),path=require('node:path'),{spawnSync}=require('node:child_process');
const root=__dirname;
function execute(file,args=[]){const p=spawnSync(process.execPath,[path.join(root,file),...args],{encoding:'utf8',timeout:10000});assert.equal(p.status,0,file+' '+p.stderr+' '+p.stdout);return p.stdout.trim()}
const dir=fs.mkdtempSync(path.join(os.tmpdir(),'scc-ecosystem-'));
try{
 const good=path.join(dir,'good.html');
 fs.writeFileSync(good,'<!doctype html><html lang="tr"><head><meta name="viewport" content="width=device-width"></head><body><main><h1>SCC</h1><button aria-label="Open"></button></main></body></html>');
 assert.match(execute('agency-agents/validate.cjs'),/6/);
 assert.match(execute('taste-skill/audit.cjs',[good]),/PASS/);
 assert.match(execute('impeccable/audit.cjs',[good]),/"viewport":true/);
 assert.match(execute('img2threejs/geometry.cjs'),/PASS/);
 const bad=path.join(dir,'bad.html');fs.writeFileSync(bad,'<button></button>');
 const neg=spawnSync(process.execPath,[path.join(root,'taste-skill/audit.cjs'),bad],{encoding:'utf8'});
 assert.notEqual(neg.status,0);
 console.log('SCC_FOUR_TOOL_SCAFFOLD_TESTS_PASS 5/5');
}finally{fs.rmSync(dir,{recursive:true,force:true})}
