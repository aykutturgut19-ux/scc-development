'use strict';
const fs=require('node:fs'),path=require('node:path'),{spawnSync}=require('node:child_process');
const allowed=new Set(['inventory','syntax','tests','memory-contract','tool-plan','tool-review-evidence','tool-provider-preflight']);

// Read-only host reconciliation for the existing provider-reconciliation profile.
// Neither a source object nor an installed checkout is a model/authority grant.
function providerPreflight(roots){
 if(!Array.isArray(roots)||roots.length!==2||roots.some(x=>typeof x!=='string'||!path.isAbsolute(x)))throw Error('PROVIDER_ROOTS_REQUIRED');
 const [sccRoot,freeRoot]=roots;
 const pins={revision:'d739850891fb097e00f7473e0d3ce61b5e784794',router:['tools/scc-gateway/router/index.cjs','93262ca0772f64939b1d38c58652ebc90ec3e885'],pool:['tools/scc-gateway/router/free-pool.cjs','60fb4629e2464f823f123e43056750bf0614824f']};
 const cp=require('node:child_process'),crypto=require('node:crypto');
 const git=(root,args)=>{try{return cp.execFileSync('git',args,{cwd:root,encoding:'utf8',timeout:5000,maxBuffer:512*1024,stdio:['ignore','pipe','pipe'],env:{PATH:'/usr/bin:/bin',HOME:'/nonexistent',LANG:'C',GIT_CONFIG_NOSYSTEM:'1',GIT_CONFIG_GLOBAL:'/dev/null',GIT_OPTIONAL_LOCKS:'0'}})}catch{return null}};
 const validSha=s=>typeof s==='string'&&/^[a-f0-9]{40}$/.test(s);
 const object=(root,revision,pin)=>{
  const [p,expected]=pin,key=revision+':'+p,actual=git(root,['rev-parse','--verify',key])?.trim();
  if(actual!==expected)return {state:actual?'source_drift':'source_object_missing',expected};
  const raw=git(root,['cat-file','blob',expected]);
  if(raw===null)return {state:'source_object_missing',expected};
  const data=Buffer.from(raw,'utf8'),sha=crypto.createHash('sha1').update('blob '+data.length+'\0').update(data).digest('hex');
  if(sha!==expected)return {state:'source_bytes_mismatch',expected};
  return {state:'exact_git_source',blob:expected};
 };
 const originIdentity=s=>{
  if(typeof s!=='string')return null;
  const m=s.trim().match(/^(?:https:\/\/github\.com\/|git@github\.com:)([A-Za-z0-9_.-]+)\/([A-Za-z0-9_.-]+?)(?:\.git)?$/);
  return m?m[1]+'/'+m[2]:null;
 };
 function checkout(root){
  let canonical;
  try{canonical=fs.realpathSync(root);if(!fs.statSync(canonical).isDirectory())return {state:'checkout_missing'}}catch{return {state:'checkout_missing'}}
  const top=git(canonical,['rev-parse','--show-toplevel'])?.trim(),revision=git(canonical,['rev-parse','--verify','HEAD'])?.trim();
  if(top!==canonical||!validSha(revision))return {state:'checkout_identity_unverified'};
  const tree=git(canonical,['ls-tree','--name-only',revision]);if(tree===null)return {state:'checkout_tree_unavailable',revision};
  const names=new Set(tree.split(/\r?\n/)),metadata=['package.json','pyproject.toml','requirements.txt','Dockerfile','docker-compose.yml','compose.yml','README.md'].filter(x=>names.has(x));
  let packageName=null,scriptNames=[];
  if(names.has('package.json')){
   const raw=git(canonical,['show',revision+':package.json']);
   try{const j=JSON.parse(raw);if(typeof j.name==='string'&&/^[a-zA-Z0-9@/_.-]{1,120}$/.test(j.name))packageName=j.name;scriptNames=Object.keys(j.scripts||{}).filter(x=>/^[a-zA-Z0-9:_-]{1,80}$/.test(x)).slice(0,40).sort()}catch{}
  }
  const hasDir=n=>{try{return fs.statSync(path.join(canonical,n)).isDirectory()}catch{return false}};
  return {state:'checkout_identity_observed',revision,origin:originIdentity(git(canonical,['remote','get-url','origin'])),metadata,packageName,scriptNames,dependencyDirectories:{nodeModules:hasDir('node_modules'),venv:hasDir('.venv')},runtimeAccepted:false};
 }
 const router=object(sccRoot,pins.revision,pins.router),pool=object(sccRoot,pins.revision,pins.pool);
 // These exact historical adapters have direct provider routes. Never admit them
 // as centrally authorized runtime merely because their Git objects match.
 const free=checkout(freeRoot);
 let omni={state:'checkout_not_identified',runtimeAccepted:false};
 try{const parent=path.dirname(freeRoot),matches=fs.readdirSync(parent,{withFileTypes:true}).filter(x=>x.isDirectory()&&/^omni-?route$/i.test(x.name));if(matches.length===1)omni=checkout(path.join(parent,matches[0].name));else if(matches.length>1)omni={state:'ambiguous_checkout_identity',runtimeAccepted:false}}catch{}
 return {task:'tool-provider-preflight',profile:'provider-reconciliation',sourceRevision:pins.revision,adapters:{router,pool},providers:{FreeLLMAPI:free,OmniRoute:omni,OpenRouter:{state:router.state==='exact_git_source'?'historical_direct_route_held':'source_unverified',runtimeAccepted:false}},centralGateway:{state:'scoped_grant_and_runtime_pending',legacyDirectFallbackAllowed:false},dispatchAllowed:false,modelCalls:0,networkCalls:0,authorityWrites:0,independentAcceptance:false};
}

function run(task,root){
 if(!allowed.has(task))throw Error('TASK_NOT_ALLOWED');
 if(task==='tool-provider-preflight')return providerPreflight(root);
 if(task==='tool-review-evidence'){const g=require('../evidence-gate.cjs'),read=(p,max)=>{const st=fs.statSync(p);if(!st.isFile()||st.size>max)throw Error('REVIEW_INPUT_DENIED');return fs.readFileSync(p,'utf8')};if(!Array.isArray(root)||root.length!==5)throw Error('REVIEW_ARGUMENTS');const [ledgerRoot,sourceRoot,runFile,jobsFile,logFile]=root;return g.verifyHistoricalReview({ledgerRoot,sourceRoot,runRecord:JSON.parse(read(runFile,65536)),jobsRecord:JSON.parse(read(jobsFile,131072)),log:read(logFile,524288)});}
 if(task==='tool-plan'){const g=require('../evidence-gate.cjs');return g.plan(g.load(path.resolve(__dirname,'../manifest.json')),root);}
 if(task==='memory-contract')return {task,...require('../mcp/code-memory-pilot.cjs').selfTest()};
 const dir=path.resolve(root);if(!fs.statSync(dir).isDirectory())throw Error('NOT_DIRECTORY');
 const files=[];function walk(d){for(const ent of fs.readdirSync(d,{withFileTypes:true})){if(ent.isSymbolicLink())continue;const p=path.join(d,ent.name);if(ent.isDirectory()){if(!['.git','node_modules'].includes(ent.name))walk(p)}else if(/\.(js|cjs|mjs|json)$/.test(ent.name))files.push(path.relative(dir,p))}}
 walk(dir);files.sort();if(task==='inventory')return {task,files,count:files.length};
 const selected=files.filter(x=>/\.(js|cjs|mjs)$/.test(x));const tests=selected.filter(x=>/\.test\.(js|cjs|mjs)$/.test(x));
 const checks=(task==='tests'?tests:selected).map(file=>{const args=task==='tests'?['--test',path.join(dir,file)]:['--check',path.join(dir,file)];const p=spawnSync(process.execPath,args,{encoding:'utf8',timeout:20000,env:{PATH:process.env.PATH,HOME:process.env.HOME}});return {file,ok:p.status===0,output:(p.stderr||p.stdout||'').slice(-500)}});
 return {task,checks};
}
if(require.main===module){try{const r=run(process.argv[2],['tool-review-evidence','tool-provider-preflight'].includes(process.argv[2])?process.argv.slice(3):process.argv[3]);console.log(JSON.stringify(r,null,2));if(r.checks?.some(x=>!x.ok))process.exitCode=1}catch(e){console.error(e.message);process.exitCode=2}}
module.exports={run};
