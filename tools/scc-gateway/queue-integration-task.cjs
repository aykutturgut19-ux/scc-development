'use strict';
// #59: explicit offline mode, no fall-through into legacy model paths.
if(process.argv[2]==='--memory-preflight') { require('../ecosystem/mcp/worker-memory-preflight.cjs').main('pullfrog',process.argv.slice(3)).catch(()=>{console.error('MEMORY_PREFLIGHT_DENIED');process.exitCode=1}); return; }
throw Error('MODEL_AND_LEGACY_DISPATCH_DISABLED_ON_INTEGRATION_BRANCH');
const fs=require('node:fs'),assert=require('node:assert/strict');
const {execFileSync}=require('node:child_process');
const queue=require('../scc-worker/integration-queue.json');
const task=queue.tasks.find(t=>t.id==='SCC-INT-004');
const source='tools/scc-gateway/router/provider-health.cjs';
const before='Boolean(j.choices?.[0]?.message?.content?.trim?.())';
const accepted="typeof content==='string'?Boolean(content.trim()):Array.isArray(content)&&content.some(x=>x?.type==='text'&&typeof x.text==='string'&&Boolean(x.text.trim()))";
const fixture="function hasText(content){return Boolean(content?.trim?.());}\n";
const expected="function hasText(content){return "+accepted+";}\n";
const load=(ref,path)=>execFileSync('git',['show',ref+':'+path],{encoding:'utf8',maxBuffer:100000});
function verifySource(){
 assert.equal(queue.policy.production,false);assert.equal(queue.policy.paidFallback,false);assert.equal(queue.policy.privateSourceExternalTransfer,false);assert.equal(queue.policy.requireTests,true);
 const a=load('0aac98c1a784903806abbcb01566410beedb41a4',source),b=load(task.sourceCommit,source);
 assert.equal(a.split('max_tokens:32').length,2);assert.equal(b,a.replace('max_tokens:32','max_tokens:2048'));
 assert.equal(b.split(before).length,2);
 return b;
}
async function regression(path){
 const {probe}=require(require('node:path').resolve(path));
 const results={};
 for(const [id,content,want] of [['plain','OK',true],['parts',[{type:'text',text:'OK'}],true],['reasoning',[{type:'reasoning',text:'private reasoning'}],false],['empty',' ',false],['mixed',[{type:'reasoning',text:'x'},{type:'text',text:'OK'}],true],['null',null,false]]){
 const result=await probe({SCC_OPENROUTER_API_KEY:'synthetic'},async(url,o)=>{
 assert.equal(url,'https://openrouter.ai/api/v1/chat/completions');const b=JSON.parse(o.body);assert.equal(b.model,'openrouter/free');assert.equal(b.max_tokens,2048);
 return new Response(JSON.stringify({choices:[{message:{content}}]}));
 });results[id]=result.openrouter.generated===want;
 }
 return results;
}
async function main(){
 const [cmd,path,out]=process.argv.slice(2);
 if(cmd==='claim'){verifySource();console.log('SCC_QUEUE_CLAIMED='+task.id);return;}
 if(cmd==='fixture'){fs.writeFileSync(path,fixture);return;}
 if(cmd==='audit'){
 const b=verifySource();fs.writeFileSync(path,b);const results=await regression(path);
 assert.equal(results.parts,false);assert.equal(results.mixed,false);assert.equal(results.plain,true);assert.equal(results.reasoning,true);
 fs.writeFileSync(out,JSON.stringify({task:task.id,stage:'repair_required',category:'text_parts',results,repairWorker:'Native Codex',sourceCommit:task.sourceCommit,maxRepairs:1},null,2));
 console.log('SCC_AUDIT_DETECTED_REAL_REGRESSION='+JSON.stringify(results));return;
 }
 if(cmd==='apply'){
 const b=verifySource(),edit=fs.readFileSync(path,'utf8');assert.equal(edit,expected,'unapproved repair output');
 const replaced=b.replace('generated='+before+';','const content=j.choices?.[0]?.message?.content;generated='+accepted+';');
 assert.notEqual(replaced,b);fs.writeFileSync(out,replaced);console.log('SCC_QUEUE_CODEX_PATCH_ACCEPTED');return;
 }
 if(cmd==='retest'){
 const b=verifySource(),expectedSource=b.replace('generated='+before+';','const content=j.choices?.[0]?.message?.content;generated='+accepted+';');
 assert.equal(fs.readFileSync(path,'utf8'),expectedSource);const results=await regression(path);assert(Object.values(results).every(Boolean));console.log('SCC_QUEUE_REGRESSION_PASS='+JSON.stringify(results));return;
 }
 throw Error('invalid_command');
}
main().catch(e=>{console.error(e.message);process.exitCode=1});
