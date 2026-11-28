'use strict';
// Synthetic integration only: no native process, private files, network, or model.
const assert=require('node:assert/strict');
const test=require('node:test');
const {planMemoryQuery,selectReferences}=require('./code-memory-pilot.cjs');
const {normalizeNativeSearch}=require('./native-search-contract.cjs');
const rev='a'.repeat(40);
const files={'src/queue.js':'function reserve(x){return x+1;}\nfunction release(x){return x-1;}\n','src/router.js':'function route(x){return reserve(x);}\n'};
for(let i=0;i<40;i++)files[`src/module${i}.js`]=`function unrelated${i}(x){return x+${i};}\n`;
const truth={reserve:['src/queue.js',1],release:['src/queue.js',2],route:['src/router.js',1]};
const workers=['aider','codex','pullfrog','ai-auditor'];
function mock(symbol){const [file,line]=truth[symbol];return {cols:['name','label','lines','in','out'],groups:[{qn_prefix:'fixture',file,rows:[[symbol,'Function',`${line}-${line}`,0,0]]}],total:1,returned:1,count:1,has_more:false,truncated:false};}
function referenceBaseline(symbol){const matches=[];for(const [path,body] of Object.entries(files)){body.split('\n').forEach((line,i)=>{if(line.startsWith('function '+symbol+'('))matches.push({path,line:i+1,symbol,revision:rev});});}return matches;}
for(const worker of workers){for(const symbol of Object.keys(truth)){test(`${worker} / ${symbol} synthetic pipeline`,()=>{
 const plan=planMemoryQuery({revision:rev,operation:'symbol-search',symbol},{mode:'offline-contract-only',worker,revision:rev,indexRevision:rev,reviewedPaths:Object.keys(files)});
 const result=selectReferences(plan,normalizeNativeSearch(mock(symbol),plan));
 assert.deepEqual(result.references.map(x=>({...x,revision:rev})),referenceBaseline(symbol));
 assert.equal(result.modelDispatch,false);assert.equal(result.nativeExecution,false);
});}}
test('equal snippets in both arms; byte counts only, not token or native performance',()=>{
 const base=JSON.stringify(files);const sizes=[];
 for(const symbol of Object.keys(truth)){
  const refs=referenceBaseline(symbol);const candidate=JSON.stringify({query:symbol,upstreamFixture:mock(symbol),snippets:refs.map(x=>({path:x.path,line:x.line,text:files[x.path].split('\n')[x.line-1]}))});
  assert.ok(candidate.includes(files[refs[0].path].split('\n')[refs[0].line-1]));
  sizes.push({symbol,baselineBytes:Buffer.byteLength(base),fixtureCandidateBytes:Buffer.byteLength(candidate)});
 }
 console.log('SYNTHETIC_CONTEXT_BYTES '+JSON.stringify(sizes));
});
