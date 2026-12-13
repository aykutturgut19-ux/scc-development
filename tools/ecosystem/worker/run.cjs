'use strict';
const fs=require('node:fs'),path=require('node:path'),{spawnSync}=require('node:child_process');
const allowed=new Set(['inventory','syntax','tests','memory-contract','tool-plan']);
function run(task,root){
 if(!allowed.has(task))throw Error('TASK_NOT_ALLOWED');
 if(task==='tool-plan'){const g=require('../evidence-gate.cjs');return g.plan(g.load(path.resolve(__dirname,'../manifest.json')),root);}
 if(task==='memory-contract')return {task,...require('../mcp/code-memory-pilot.cjs').selfTest()};
 const dir=path.resolve(root);if(!fs.statSync(dir).isDirectory())throw Error('NOT_DIRECTORY');
 const files=[];function walk(d){for(const ent of fs.readdirSync(d,{withFileTypes:true})){if(ent.isSymbolicLink())continue;const p=path.join(d,ent.name);if(ent.isDirectory()){if(!['.git','node_modules'].includes(ent.name))walk(p)}else if(/\.(js|cjs|mjs|json)$/.test(ent.name))files.push(path.relative(dir,p))}}
 walk(dir);files.sort();if(task==='inventory')return {task,files,count:files.length};
 const selected=files.filter(x=>/\.(js|cjs|mjs)$/.test(x));const tests=selected.filter(x=>/\.test\.(js|cjs|mjs)$/.test(x));
 const checks=(task==='tests'?tests:selected).map(file=>{const args=task==='tests'?['--test',path.join(dir,file)]:['--check',path.join(dir,file)];const p=spawnSync(process.execPath,args,{encoding:'utf8',timeout:20000,env:{PATH:process.env.PATH,HOME:process.env.HOME}});return {file,ok:p.status===0,output:(p.stderr||p.stdout||'').slice(-500)}});
 return {task,checks};
}
if(require.main===module){try{const r=run(process.argv[2],process.argv[3]);console.log(JSON.stringify(r,null,2));if(r.checks?.some(x=>!x.ok))process.exitCode=1}catch(e){console.error(e.message);process.exitCode=2}}
module.exports={run};
