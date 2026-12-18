'use strict';
const fs=require('node:fs'),path=require('node:path'),{spawnSync}=require('node:child_process');
const allowed=new Set(['inventory','syntax','tests','memory-contract','tool-plan','tool-review-evidence','tool-provider-preflight','tool-freellmapi-runtime','tool-provider-admission','tool-central-provider-metadata','tool-omniroute-identity','tool-chemical-evidence','tool-chemical-reference','tool-chemical-research','tool-chemical-training-readiness']);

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


// Exercise the installed upstream HTTP application, not the normal startup
// (which launches automatic provider probes). Never access the configured DB
// or keys. Mandatory separate Linux network namespace; no unsandboxed fallback.
function freeRuntime(root){
 const held=reason=>({task:'tool-freellmapi-runtime',state:'held',reason,runtimeAccepted:false,dispatchAllowed:false,modelCalls:0,authorityWrites:0,independentAcceptance:false});
 if(root!=='/workspaces/freellmapi')return held('CHECKOUT_SCOPE_DENIED');
 const rev='dd0fb71351746ed7bfcbe061a7aa7c6bdb291e1d';
 const cp=require('node:child_process'),os=require('node:os');
 const ge={PATH:'/usr/bin:/bin',HOME:'/nonexistent',LANG:'C',GIT_CONFIG_NOSYSTEM:'1',GIT_CONFIG_GLOBAL:'/dev/null',GIT_OPTIONAL_LOCKS:'0'};
 const git=args=>cp.spawnSync('git',args,{cwd:root,encoding:'utf8',timeout:5000,env:ge});
 try{
  if(fs.realpathSync(root)!==root)return held('CHECKOUT_SCOPE_DENIED');
  const head=git(['rev-parse','HEAD']);if(head.status!==0||head.stdout.trim()!==rev)return held('SOURCE_REVISION_DENIED');
  // Four dependency files differ from upstream; reconcile the observed exact diff.
  // Reconcile exact semantic changes, never accept arbitrary tracked drift.
  const delta=git(['diff','--no-ext-diff','--no-textconv','--name-status','-z','HEAD','--']);
  if(delta.status!==0)return held('TRACKED_DIFF_UNAVAILABLE');
  const changes=delta.stdout.split('\0').filter(Boolean);
  const allowedFiles=['client/package.json','package-lock.json','package.json','server/package.json'];
  if(changes.length!==8||changes.some((x,i)=>i%2===0?x!=='M':!allowedFiles.includes(x))||new Set(changes.filter((_,i)=>i%2===1)).size!==4)return held('UNEXPECTED_TRACKED_DRIFT');
  const canonical=x=>Array.isArray(x)?x.map(canonical):x&&typeof x==='object'?Object.fromEntries(Object.keys(x).sort().map(k=>[k,canonical(x[k])])):x;
  const equal=(a,b)=>JSON.stringify(canonical(a))===JSON.stringify(canonical(b));
  const approved={
   'package.json':j=>{delete j.allowScripts['better-sqlite3@12.10.0'];j.allowScripts['better-sqlite3@12.11.1']=true;j.overrides??={};j.overrides['@ts-morph/common']??={};j.overrides['@ts-morph/common'].minimatch='11.0.9'},
   'client/package.json':j=>{j.devDependencies['@types/chai']='^5.2.3'},
   'server/package.json':j=>{Object.assign(j.devDependencies,{'@types/chai':'^5.2.3','@vitest/mocker':'^5.0.5','chai':'^6.3.0','es-module-lexer':'^2.3.2','expect-type':'^1.4.0','magic-string':'^1.4.5','obug':'^3.0.0','picomatch':'^4.0.7','std-env':'^4.3.0','tinybench':'^6.2.4','tinyexec':'^1.3.1','tinyglobby':'^0.2.17','why-is-node-running':'^3.2.1'})}
  };
  const manifests={};
  for(const [p,apply] of Object.entries(approved)){
   const original=git(['show',rev+':'+p]);if(original.status!==0)return held('ORIGINAL_MANIFEST_UNAVAILABLE');
   const expected=JSON.parse(original.stdout);apply(expected);
   const current=JSON.parse(fs.readFileSync(path.join(root,p),'utf8'));
   if(!equal(expected,current))return held('DEPENDENCY_MANIFEST_DELTA_DENIED:'+p);
   manifests[p]=current;
  }
  const lockHash=git(['hash-object','--no-filters','package-lock.json']);
  if(lockHash.status!==0||lockHash.stdout.trim()!=='610e4d215511629f4c78812b365a5762862135ea')return held('OBSERVED_LOCKFILE_CHANGED');
  const lock=JSON.parse(fs.readFileSync(path.join(root,'package-lock.json'),'utf8'));
  for(const [file,j] of Object.entries(manifests)){
   const entry=lock.packages?.[file==='package.json'?'':path.dirname(file)];
   if(!entry||!equal(entry.devDependencies||{},j.devDependencies||{})||!equal(entry.dependencies||{},j.dependencies||{}))return held('LOCK_MANIFEST_MISMATCH:'+file);
  }
  // A pinned observed lockfile is an isolated-test baseline, not a new audit.
  // Do not admit untracked source code into the real application import tree.
  const extra=git(['ls-files','--others','--exclude-standard','-z','--','server/src','shared']);
  if(extra.status!==0||extra.stdout.length)return held('UNTRACKED_RUNTIME_SOURCE');
  for(const [p,h] of [['server/src/app.ts','91d10637503485e8c2d351d6946b58fc6b7b58c9'],['server/src/db/index.ts','615d03cc590f514b5fad534db3143f5cd58338ea'],['server/src/routes/status.ts','624f32c4eae5b23a92a6b8d7300ee7609740b695']]){
   const b=git(['hash-object','--no-filters',p]);if(b.status!==0||b.stdout.trim()!==h)return held('RUNTIME_SOURCE_PIN_DENIED');
  }
 }catch{return held('CHECKOUT_UNAVAILABLE')}
 const tmp=fs.mkdtempSync(path.join(os.tmpdir(),'scc-free-runtime-'));
 try{
  const script=[
   "import {randomBytes} from 'node:crypto';",
   "process.env.ENCRYPTION_KEY=randomBytes(32).toString('hex');",
   "const {initDb,getUnifiedApiKey}=await import('./server/src/db/index.ts');",
   "const {createApp}=await import('./server/src/app.ts');",
   "const {loadConfig}=await import('./server/src/lib/config.ts');",
   "const db=initDb(':memory:');",
   "const app=createApp({...loadConfig(),serveStaticAssets:false});",
   "const server=app.listen(0,'127.0.0.1');",
   "await new Promise((resolve,reject)=>{if(server.listening)resolve();else {server.once('listening',resolve);server.once('error',reject)}});",
   "const base='http://127.0.0.1:'+server.address().port;",
   "async function read(p,key){const r=await fetch(base+p,{redirect:'error',signal:AbortSignal.timeout(3000),headers:key?{Authorization:'Bearer '+key}:{}});return {status:r.status,body:await r.json()}}",
   "try{const ping=await read('/api/ping'),live=await read('/livez'),ready=await read('/readyz'),denied=await read('/v1/providers'),providers=await read('/v1/providers',getUnifiedApiKey());",
   "const checks={ping:ping.status===200&&ping.body.status==='ok',live:live.status===200&&live.body.status==='ok',emptyPoolHeld:ready.status===503&&ready.body.reason==='no_upstreams_configured',anonymousDenied:denied.status===401,authorizedEmptyPool:providers.status===200&&Array.isArray(providers.body.providers)&&providers.body.providers.length===0};",
   "if(!Object.values(checks).every(Boolean))throw Error('UPSTREAM_CONTRACT_DENIED');",
   "console.log('SCC_FREELLMAPI_ISOLATED_RUNTIME '+JSON.stringify(checks));",
   "}finally{server.closeAllConnections?.();await new Promise(r=>server.close(r));db.close?.()}",
   "process.exit(0);"
  ].join('\n');
  const shell="set -eu; test \"$(readlink /proc/self/ns/net)\" != \"$SCC_PARENT_NETNS\"; test \"$(ip -o link show | wc -l)\" -eq 1; ip link set lo up; test -z \"$(ip route show default)\"; test -z \"$(ip -6 route show default)\"; exec \"$@\"";
  const env={PATH:'/usr/sbin:/usr/bin:/sbin:/bin',HOME:tmp,TMPDIR:tmp,LANG:'C',NODE_ENV:'production',HOST:'127.0.0.1',FREEAPI_DB_PATH:':memory:',FREEAPI_ENV_PATH:'/dev/null',SCC_PARENT_NETNS:fs.readlinkSync('/proc/self/ns/net')};
  const p=cp.spawnSync('unshare',['--user','--map-root-user','--net','--','/bin/sh','-c',shell,'scc-runtime',process.execPath,'--import','tsx','--input-type=module','-'],{cwd:root,env,input:script,encoding:'utf8',timeout:60000,maxBuffer:1024*1024});
  if(p.status!==0){const err=p.stderr||'';const reason=/unshare:.*(?:Operation not permitted|Permission denied)/i.test(err)?'NETWORK_ISOLATION_UNAVAILABLE':/ERR_MODULE_NOT_FOUND|Cannot find (?:package|module)/i.test(err)?'RUNTIME_MODULE_MISSING':/NODE_MODULE_VERSION|ERR_DLOPEN_FAILED|Could not locate the bindings file/i.test(err)?'NATIVE_DEPENDENCY_LOAD_FAILED':/UPSTREAM_CONTRACT_DENIED/.test(err)?'HTTP_CONTRACT_DENIED':p.error?.code==='ETIMEDOUT'?'ISOLATED_RUNTIME_TIMEOUT':'ISOLATED_RUNTIME_FAILED';return held(reason)}
  const marks=(p.stdout||'').split('\n').filter(x=>x.startsWith('SCC_FREELLMAPI_ISOLATED_RUNTIME '));
  if(marks.length!==1)return held('RUNTIME_RECEIPT_MISSING');
  const checks=JSON.parse(marks[0].slice('SCC_FREELLMAPI_ISOLATED_RUNTIME '.length));
  const keys=['ping','live','emptyPoolHeld','anonymousDenied','authorizedEmptyPool'];
  if(Object.keys(checks).length!==keys.length||!keys.every(k=>checks[k]===true))return held('RUNTIME_RECEIPT_DENIED');
  return {task:'tool-freellmapi-runtime',state:'isolated_http_contract_pass',sourceRevision:rev,checks,networkIsolation:'separate namespace; loopback only',dependencyBaseline:'observed exact dependency delta + observed lockfile pin; not a supply-chain audit',configuredDatabaseUsed:false,runtimeAccepted:false,dispatchAllowed:false,modelCalls:0,authorityWrites:0,independentAcceptance:false};
 }catch{return held('ISOLATED_RUNTIME_FAILED')}finally{fs.rmSync(tmp,{recursive:true,force:true})}
}


// Existing central gateway remains the only dispatch and quota authority.
// Catalog reads never authorize inference, including when a free endpoint exists.
const ZERO_PRICE=v=>(typeof v==='number'&&v===0)||(typeof v==='string'&&/^0(?:\.0+)?$/.test(v));
function openRouterCandidates(rows){
 if(!Array.isArray(rows)||rows.length>30000)throw Error('ZDR_CATALOG_SHAPE_DENIED');
 const out=new Map();
 for(const r of rows){
  if(!r||typeof r.model_id!=='string'||!/^[a-zA-Z0-9_.-]+\/[a-zA-Z0-9_.-]+:free$/.test(r.model_id)||typeof r.tag!=='string'||!/^[a-zA-Z0-9_.\/-]{1,120}$/.test(r.tag))continue;
  const p=r.pricing;
  if(!p||typeof p!=='object'||!['prompt','completion','request','image'].every(k=>Object.hasOwn(p,k)&&ZERO_PRICE(p[k]))||!Object.values(p).every(ZERO_PRICE))continue;
  if(!Array.isArray(r.supported_parameters)||!['max_tokens','temperature'].every(k=>r.supported_parameters.includes(k)))continue;
  const k=r.model_id+'|'+r.tag;
  if(!out.has(k))out.set(k,{model:r.model_id,provider:r.tag,quotaBucket:'openrouter/free',providerPolicy:{only:[r.tag],max_price:{prompt:0,completion:0},data_collection:'deny',zdr:true,allow_fallbacks:false}});
 }
 return [...out.values()].sort((a,b)=>(a.model+'|'+a.provider).localeCompare(b.model+'|'+b.provider));
}
async function providerAdmission(env=process.env,fetcher=fetch){
 const route={authority:'existing_scc_cloudflare_gateway',quotaLedger:'single-free-account-pool-v1',paths:['/v1/role-order','/v1/triage'],directFallbackAllowed:false,additionalQuotaBucketsAllowed:false};
 const base={task:'tool-provider-admission',gateway:route,FreeLLMAPI:{state:'isolated_http_contract_observed',sourceRevision:'dd0fb71351746ed7bfcbe061a7aa7c6bdb291e1d',checksPassed:5,reportedBy:'user_host_output',operational:false,mode:'status_only_until_scoped_grant_and_shared_quota_proof'},OmniRoute:{state:'installed_identity_unverified',operational:false,mode:'status_only_until_exact_host_and_shared_quota_proof'},dispatchAllowed:false,modelCalls:0,authorityWrites:0,independentAcceptance:false};
 const a=env.SCC_OPENROUTER_API_KEY,b=env.OPENROUTER_API_KEY;
 const key=a||b;
 const hold=(reason,metadataReads=0)=>({...base,OpenRouter:{state:'held',reason,metadataReads,quotaBucket:'openrouter/free',operational:false}});
 if(a&&b&&a!==b)return hold('AMBIGUOUS_EXISTING_KEY');
 if(typeof key!=='string'||!/^sk-or-v1-[A-Za-z0-9_-]{16,200}$/.test(key))return hold('EXISTING_OPENROUTER_KEY_NOT_AVAILABLE');
 let metadataReads=0;
 async function get(endpoint){
  // Fixed vendor-origin GET only; no redirects, no prompt, no writes.
  if(!['key','endpoints/zdr'].includes(endpoint))throw Error('ENDPOINT_DENIED');
  metadataReads++;
  const r=await fetcher('https://openrouter.ai/api/v1/'+endpoint,{method:'GET',redirect:'error',headers:{Authorization:'Bearer '+key,Accept:'application/json'},signal:AbortSignal.timeout(12000)});
  if(!r.ok)throw Error('OPENROUTER_METADATA_HTTP_'+r.status);
  const reader=r.body?.getReader();if(!reader)throw Error('METADATA_BODY_MISSING');
  const chunks=[];let size=0;
  try{while(true){const {value,done}=await reader.read();if(done)break;size+=value.byteLength;if(size>8*1024*1024){await reader.cancel();throw Error('METADATA_BODY_LIMIT')}chunks.push(Buffer.from(value))}}finally{reader.releaseLock()}
  return JSON.parse(Buffer.concat(chunks).toString('utf8'));
 }
 try{
  const k=(await get('key')).data;
  if(k?.is_free_tier!==true||k.is_management_key===true||k.is_provisioning_key===true)return hold('FREE_KEY_TIER_NOT_CONFIRMED',metadataReads);
  if(k.expires_at!=null&&(!Number.isFinite(Date.parse(k.expires_at))||Date.parse(k.expires_at)<=Date.now()))return hold('KEY_EXPIRY_DENIED',metadataReads);
  const rows=(await get('endpoints/zdr')).data;
  const candidates=openRouterCandidates(rows);
  return {...base,OpenRouter:{state:candidates.length?'metadata_candidates_only':'no_exact_zero_price_zdr_endpoint',metadataReads,freeKeyTierObserved:true,quotaRemainingVerified:false,quotaBucket:'openrouter/free',candidateCount:candidates.length,candidates:candidates.slice(0,20),catalogComplete:candidates.length<=20,operational:false,requires:['current_request_quota','provider_terms_and_privacy','central_atomic_reservation','task_scoped_grant','independent_receipt']}};
 }catch(e){const m=String(e?.message||'');return hold(/^OPENROUTER_METADATA_HTTP_\d{3}$/.test(m)?m:'METADATA_UNAVAILABLE_OR_INVALID',metadataReads)}
}

// The Actions adapter supplies only one key per provider, to avoid counting
// development and central credentials as separate capacity.
// Credential-only metadata check for the existing Gemini/Groq worker candidates.
// No prompts, inference endpoints, paid fallback, response body logs, or new quota buckets.
async function freeWorkerCredentialMetadata(env=process.env,fetcher=fetch){
 const result={task:'tool-central-provider-metadata',contract:'scc_free_worker_credential_metadata_v1',state:'held',dispatchAllowed:false,modelCalls:0,authorityWrites:0,independentAcceptance:false,metadataReads:0,providers:[]};
 const until=env.SCC_WIDE_BUDGET_VALID_UNTIL,today=new Date().toISOString().slice(0,10);
 if(env.SCC_ACTIONS_HARD_STOP_CONFIRMED!=='true'||env.SCC_WIDE_DISCOVERY_FREE_BUDGET_CONFIRMED!=='true'||typeof until!=='string'||!/^\d{4}-\d{2}-\d{2}$/.test(until)||!Number.isFinite(Date.parse(until+'T00:00:00Z'))||new Date(until+'T00:00:00Z').toISOString().slice(0,10)!==until||until!==today)return {...result,reason:'CURRENT_DAY_BUDGET_REQUIRED'};
 const targets=[
  {provider:'groq',key:env.SCC_GROQ_API_KEY,keyOk:/^gsk_[A-Za-z0-9_-]{16,200}$/,url:'https://api.groq.com/openai/v1/models',header:'Authorization',prefix:'Bearer ',bucket:'groq'},
  {provider:'gemini',key:env.SCC_GEMINI_API_KEY,keyOk:/^(?:[A-Za-z0-9_-]{20,256}|AQ\.[A-Za-z0-9_-]{17,253})(?![\s\S])/,url:'https://generativelanguage.googleapis.com/v1beta/models?pageSize=100',header:'x-goog-api-key',prefix:'',bucket:null}
 ];
 for(const t of targets){
  let x={provider:t.provider,metadataReads:0,credentialAuthenticated:false,quotaBucket:t.bucket,quotaRemainingVerified:false,freeTierBindingVerified:false,privacyVerified:false,operational:false,candidates:[],state:'held'};
  if(typeof t.key!=='string'||!t.keyOk.test(t.key)||(t.provider==='groq'&&env.SCC_DEV_GROQ_FREE_CONFIRMED!=='true')){result.providers.push({...x,reason:'KEY_OR_FREE_ACCOUNT_UNVERIFIED'});continue}
  result.metadataReads++;x.metadataReads=1;
  try{
   const r=await fetcher(t.url,{method:'GET',redirect:'error',headers:{[t.header]:t.prefix+t.key,Accept:'application/json'},signal:AbortSignal.timeout(12000)});
   if(!r.ok){result.providers.push({...x,reason:'METADATA_HTTP_'+r.status});continue}
   const reader=r.body.getReader(),chunks=[];let size=0;
   try{while(true){const {value,done}=await reader.read();if(done)break;size+=value.byteLength;if(size>1048576){await reader.cancel();throw Error('LIMIT')}chunks.push(Buffer.from(value))}}finally{reader.releaseLock()}
   const raw=JSON.parse(Buffer.concat(chunks).toString('utf8')),rows=t.provider==='groq'?raw.data:raw.models;
   if(!Array.isArray(rows)||rows.length>5000)throw Error('SHAPE');
   const candidates=t.provider==='groq'?['openai/gpt-oss-120b','openai/gpt-oss-20b'].filter(id=>rows.some(q=>q?.id===id&&q.active!==false)):
    [...new Set(rows.filter(q=>q?.displayName==='Gemini Helium'&&typeof q.name==='string'&&/^models\/[A-Za-z0-9_.-]{1,120}$/.test(q.name)&&Array.isArray(q.supportedGenerationMethods)&&q.supportedGenerationMethods.includes('generateContent')).map(q=>q.name))].slice(0,20);
   x={...x,credentialAuthenticated:true,candidates,state:'metadata_authenticated',catalogPartial:t.provider==='gemini'&&typeof raw.nextPageToken==='string'&&raw.nextPageToken.length>0};
  }catch{x={...x,reason:'METADATA_UNAVAILABLE'}}
  result.providers.push(x);
 }
 result.state=result.providers.every(x=>x.credentialAuthenticated)?'metadata_authenticated':'held';
 return result;
}

async function centralProviderMetadata(env=process.env,fetcher=fetch){
 if(env.SCC_PROVIDER_METADATA_MODE==='free_worker_keys_only')return freeWorkerCredentialMetadata(env,fetcher);
 const held=reason=>({task:'tool-central-provider-metadata',state:'held',reason,metadataReads:0,dispatchAllowed:false,modelCalls:0,authorityWrites:0,independentAcceptance:false});
 const until=env.SCC_WIDE_BUDGET_VALID_UNTIL, today=new Date().toISOString().slice(0,10);
 if(env.SCC_ACTIONS_HARD_STOP_CONFIRMED!=='true'||env.SCC_WIDE_DISCOVERY_FREE_BUDGET_CONFIRMED!=='true'||typeof until!=='string'||!/^\d{4}-\d{2}-\d{2}$/.test(until)||!Number.isFinite(Date.parse(until+'T00:00:00Z'))||new Date(until+'T00:00:00Z').toISOString().slice(0,10)!==until||until<today)return held('CURRENT_BUDGET_EVIDENCE_REQUIRED');
 const open=await providerAdmission({SCC_OPENROUTER_API_KEY:env.SCC_OPENROUTER_API_KEY},fetcher);
 const groqKey=env.SCC_GROQ_API_KEY;
 let groq={state:'held',reason:'GROQ_FREE_ACCOUNT_OR_KEY_UNVERIFIED',quotaBucket:'groq',metadataReads:0,operational:false};
 if(env.SCC_DEV_GROQ_FREE_CONFIRMED==='true'&&typeof groqKey==='string'&&/^gsk_[A-Za-z0-9_-]{16,200}$/.test(groqKey)){
  groq={...groq,metadataReads:1,reason:'GROQ_METADATA_UNAVAILABLE'};
  try{
   const r=await fetcher('https://api.groq.com/openai/v1/models',{method:'GET',redirect:'error',headers:{Authorization:'Bearer '+groqKey,Accept:'application/json'},signal:AbortSignal.timeout(12000)});
   if(!r.ok){groq.reason='GROQ_METADATA_HTTP_'+r.status}
   else{
    const reader=r.body.getReader(),chunks=[];let size=0;
    try{while(true){const {value,done}=await reader.read();if(done)break;size+=value.byteLength;if(size>1048576){await reader.cancel();throw Error('LIMIT')}chunks.push(Buffer.from(value))}}finally{reader.releaseLock()}
    const rows=JSON.parse(Buffer.concat(chunks).toString('utf8')).data;
    if(!Array.isArray(rows)||rows.length>5000)throw Error('SHAPE');
    const candidates=['openai/gpt-oss-120b','openai/gpt-oss-20b','llama-3.1-8b-instant'].filter(id=>rows.some(x=>x?.id===id&&x.active!==false));
    groq={state:candidates.length?'metadata_candidates_only':'no_allowed_catalog_model',quotaBucket:'groq',metadataReads:1,candidates,quotaRemainingVerified:false,freeTierVerified:false,privacyVerified:false,operational:false};
   }
  }catch{}
 }
 return {...open,task:'tool-central-provider-metadata',state:'metadata_only',Groq:groq,metadataReads:open.OpenRouter.metadataReads+groq.metadataReads,dispatchAllowed:false,modelCalls:0,authorityWrites:0,independentAcceptance:false};
}


// Recover the existing installation without starting it, importing code,
// reading its .env or enumerating arbitrary home files.
function omniIdentity(){
 const cp=require('node:child_process'),os=require('node:os');
 const home=os.homedir(),roots=[['/workspaces',2],['/opt',1],['/usr/local/lib/node_modules',2],['/usr/lib/node_modules',2],[path.join(home,'.local/share'),1],[path.join(home,'.local/lib/node_modules'),2],[path.join(home,'.npm-global/lib/node_modules'),2]];
 const seen=new Set(),candidates=[];let examined=0,truncated=false;
 const nameOk=n=>/^omni[-_]?route(?:[-_.][a-z0-9_.-]+)?$/i.test(n);
 const git=(root,args)=>{try{return cp.execFileSync('git',args,{cwd:root,encoding:'utf8',timeout:3000,maxBuffer:16384,stdio:['ignore','pipe','pipe'],env:{PATH:'/usr/bin:/bin',HOME:'/nonexistent',LANG:'C',GIT_CONFIG_NOSYSTEM:'1',GIT_CONFIG_GLOBAL:'/dev/null',GIT_OPTIONAL_LOCKS:'0'}}).trim()}catch{return null}};
 function inspect(dir){
  if(candidates.length>=20){truncated=true;return}
  let real;try{real=fs.realpathSync(dir);if(real!==dir||seen.has(real)||!fs.statSync(real).isDirectory())return;seen.add(real)}catch{return}
  let packageName=null,version=null;
  try{const p=path.join(real,'package.json'),st=fs.lstatSync(p);if(st.isFile()&&st.size<=262144){const j=JSON.parse(fs.readFileSync(p,'utf8'));if(typeof j.name==='string'&&/^[a-zA-Z0-9@/_.-]{1,120}$/.test(j.name))packageName=j.name;if(typeof j.version==='string'&&/^[0-9a-zA-Z.+-]{1,80}$/.test(j.version))version=j.version}}catch{}
  const top=git(real,['rev-parse','--show-toplevel']),head=top===real?git(real,['rev-parse','HEAD']):null;
  const raw=top===real?git(real,['config','--local','--get','remote.origin.url']):null;
  const origin=raw?.match(/^(?:https:\/\/github\.com\/|git@github\.com:)([A-Za-z0-9_.-]+)\/([A-Za-z0-9_.-]+?)(?:\.git)?$/);
  candidates.push({path:real,packageName,version,sourceRevision:/^[a-f0-9]{40}$/.test(head||'')?head:null,origin:origin?origin[1]+'/'+origin[2]:null,identityVerified:false,runtimeAccepted:false});
 }
 function walk(dir,depth){
  if(examined>=1200){truncated=true;return}
  let entries;try{const st=fs.lstatSync(dir);if(!st.isDirectory()||st.isSymbolicLink())return;entries=fs.readdirSync(dir,{withFileTypes:true})}catch{return}
  for(const e of entries.sort((a,b)=>a.name.localeCompare(b.name))){
   if(++examined>1200){truncated=true;break}
   if(!e.isDirectory()||e.isSymbolicLink())continue;
   const p=path.join(dir,e.name);
   if(nameOk(e.name)){inspect(p);continue}
   if(depth>1&&!e.name.startsWith('.')&&!['node_modules','vendor','dist','build','data','secrets','credentials'].includes(e.name))walk(p,depth-1);
  }
 }
 for(const [dir,depth] of roots)walk(dir,depth);
 return {task:'tool-omniroute-identity',state:candidates.length===1?'candidate_identity_observed':candidates.length?'ambiguous_candidates':'not_found_in_bounded_paths',candidates,examined,truncated,quotaBucket:null,requires:['exact_upstream_source_review','existing_central_gateway_binding','shared_upstream_quota_proof'],dispatchAllowed:false,modelCalls:0,networkCalls:0,authorityWrites:0,independentAcceptance:false};
}

function resultExitCode(r){
 if(r?.contract==='scc_free_worker_credential_metadata_v1')return r.state==='metadata_authenticated'?0:1;
 if(Array.isArray(r?.checks))return r.checks.some(x=>x?.ok!==true)?1:0;
 if(r?.checks&&typeof r.checks==='object')return Object.values(r.checks).some(x=>x!==true)?1:0;
 return 0;
}

function run(task,root){
 if(!allowed.has(task))throw Error('TASK_NOT_ALLOWED');
 if(task==='tool-provider-preflight')return providerPreflight(root);
 if(task==='tool-freellmapi-runtime')return freeRuntime(root);
 if(task==='tool-provider-admission')return providerAdmission();
 if(task==='tool-central-provider-metadata')return centralProviderMetadata();
 if(task==='tool-omniroute-identity')return omniIdentity();
 if(task==='tool-review-evidence'){
  // Existing AI Auditor entry point: choose the exact historical contract,
  // never reinterpret a model transport receipt as independent approval.
  if(!Array.isArray(root)||root.length!==5)throw Error('REVIEW_ARGUMENTS');
  const read=(p,max)=>{const fd=fs.openSync(p,fs.constants.O_RDONLY|fs.constants.O_NOFOLLOW);try{const st=fs.fstatSync(fd);if(!st.isFile()||st.size>max)throw Error('REVIEW_INPUT_DENIED');return fs.readFileSync(fd,'utf8')}finally{fs.closeSync(fd)}};
  const [ledgerRoot,sourceRoot,runFile,jobsFile,logFile]=root;
  const input={ledgerRoot,sourceRoot,runRecord:JSON.parse(read(runFile,65536)),jobsRecord:JSON.parse(read(jobsFile,131072)),log:read(logFile,524288)};
  if(input.runRecord?.id===49399813677){
   const e=require('../../../roadmap2/general-offline-coordinator/core.cjs').inspectExistingCloudflareTaskReview(input);
   if(e.contract!=='existing_cloudflare_model_review_evidence_v1'||e.executionRunId!=='49399813677'||e.executionJobId!=='152046236476'||e.modelCalls!==0||e.authorityWrites!==0||e.taskClosed!==false||e.independentAcceptance!==false||e.closureAllowed!==false)throw Error('AUDITOR_EVIDENCE_BOUNDARY_DENIED');
   return {...e,task:'tool-review-evidence',role:'AI Auditor',state:e.reviewDisposition,dispatchAllowed:false,operational:false,requiresIndependentReviewer:true};
  }
  return require('../evidence-gate.cjs').verifyHistoricalReview(input);
 }
 if(task==='tool-chemical-training-readiness'){
  if(typeof root!=='string'||!path.isAbsolute(root))throw Error('CCI_NUMERIC_PATH_REQUIRED');
  const fd=fs.openSync(root,fs.constants.O_RDONLY|fs.constants.O_NOFOLLOW);
  let input;try{const st=fs.fstatSync(fd);if(!st.isFile()||st.size>16384)throw Error('CCI_NUMERIC_FILE_DENIED');input=fs.readFileSync(fd)}finally{fs.closeSync(fd)}
  const py=spawnSync('python3',['-I',path.join(__dirname,'chemical-training-readiness.py')],{input,encoding:'utf8',timeout:45000,maxBuffer:65536,env:{PATH:process.env.PATH||'/usr/bin:/bin',LANG:'C',OPENBLAS_NUM_THREADS:'1',OMP_NUM_THREADS:'1',MKL_NUM_THREADS:'1'}});
  if(py.error||py.status!==0)throw Error('CCI_NUMERIC_DEPENDENCIES_OR_INPUT_DENIED');
  const x=JSON.parse(py.stdout);
  if(x.contract!=='cci_numeric_readiness_v1'||x.fitCalls!==0||x.modelCalls!==0||x.authorityWrites!==0||x.productionWrites!==0||x.trainingAllowed!==false||x.dispatchAllowed!==false||x.independentAcceptance!==false||x.releaseAllowed!==false)throw Error('CCI_NUMERIC_BOUNDARY_DENIED');
  return {...x,task,role:'Chemical Intelligence analyst',provenance:'supplied_snapshot_not_live_session_attestation'};
 }
 if(task==='tool-chemical-research'){
  if(typeof root!=='string'||!path.isAbsolute(root))throw Error('CCI_RESEARCH_PATH_REQUIRED');
  const fd=fs.openSync(root,fs.constants.O_RDONLY|fs.constants.O_NOFOLLOW);
  try{const st=fs.fstatSync(fd);if(!st.isFile()||st.size>1048576)throw Error('CCI_RESEARCH_FILE_DENIED');
   const input=JSON.parse(fs.readFileSync(fd,'utf8')),research=require('./chemical-research.cjs');
   const x=input?.contract==='cci_28d_context_projection_v1'?research.normalizeDoseContext(input.rows):input?.contract==='cci_patent_context_projection_v1'?research.reviewPatentContext(input.rows):input?.contract==='cci_28d_remaining_projection_v1'?research.reviewRemaining28d(input.rows):research.reconcile(input);
   return {...x,task,role:'Chemical Intelligence researcher',provenance:'supplied_snapshot_not_live_session_attestation'};
  }finally{fs.closeSync(fd)}
 }
 if(task==='tool-chemical-reference'){
  if(typeof root!=='string'||!path.isAbsolute(root))throw Error('CCI_REFERENCE_PATH_REQUIRED');
  const fd=fs.openSync(root,fs.constants.O_RDONLY|fs.constants.O_NOFOLLOW);
  let input;try{const st=fs.fstatSync(fd);if(!st.isFile()||st.size>16384)throw Error('CCI_REFERENCE_FILE_DENIED');input=fs.readFileSync(fd)}finally{fs.closeSync(fd)}
  const py=spawnSync('python3',['-I',path.join(__dirname,'chemical-reference.py')],{input,encoding:'utf8',timeout:15000,maxBuffer:32768,env:{PATH:process.env.PATH||'/usr/bin:/bin',LANG:'C',OPENBLAS_NUM_THREADS:'1',OMP_NUM_THREADS:'1'}});
  if(py.error||py.status!==0)throw Error('CCI_RDKIT_UNAVAILABLE_OR_INPUT_DENIED');
  const x=JSON.parse(py.stdout);
  if(x.contract!=='cci_deipa_reference_v1'||x.releaseAllowed!==false||x.activeFractionVerified!==false||x.modelCalls!==0||x.authorityWrites!==0||x.productionWrites!==0)throw Error('CCI_REFERENCE_BOUNDARY_DENIED');
  return {...x,task,role:'Chemical Intelligence analyst',dispatchAllowed:false,independentAcceptance:false,provenance:'supplied_snapshot_not_live_session_attestation'};
 }
 if(task==='tool-chemical-evidence'){
  if(typeof root!=='string'||!path.isAbsolute(root))throw Error('CCI_EVIDENCE_PATH_REQUIRED');
  const fd=fs.openSync(root,fs.constants.O_RDONLY|fs.constants.O_NOFOLLOW);
  try{const st=fs.fstatSync(fd);if(!st.isFile()||st.size>4*1024*1024)throw Error('CCI_EVIDENCE_FILE_DENIED');
   const evidence=require('./chemical-evidence.cjs').analyze(JSON.parse(fs.readFileSync(fd,'utf8')));
   return {...evidence,task,role:'Chemical Intelligence analyst',provenance:'supplied_snapshot_not_live_session_attestation'};
  }finally{fs.closeSync(fd)}
 }
 if(task==='tool-plan'){const g=require('../evidence-gate.cjs');return g.plan(g.load(path.resolve(__dirname,'../manifest.json')),root);}
 if(task==='memory-contract')return {task,...require('../mcp/code-memory-pilot.cjs').selfTest()};
 const dir=path.resolve(root);if(!fs.statSync(dir).isDirectory())throw Error('NOT_DIRECTORY');
 const files=[];function walk(d){for(const ent of fs.readdirSync(d,{withFileTypes:true})){if(ent.isSymbolicLink())continue;const p=path.join(d,ent.name);if(ent.isDirectory()){if(!['.git','node_modules'].includes(ent.name))walk(p)}else if(/\.(js|cjs|mjs|json)$/.test(ent.name))files.push(path.relative(dir,p))}}
 walk(dir);files.sort();if(task==='inventory')return {task,files,count:files.length};
 const selected=files.filter(x=>/\.(js|cjs|mjs)$/.test(x));const tests=selected.filter(x=>/\.test\.(js|cjs|mjs)$/.test(x));
 const checks=(task==='tests'?tests:selected).map(file=>{const args=task==='tests'?['--test',path.join(dir,file)]:['--check',path.join(dir,file)];const p=spawnSync(process.execPath,args,{encoding:'utf8',timeout:20000,env:{PATH:process.env.PATH,HOME:process.env.HOME}});return {file,ok:p.status===0,output:(p.stderr||p.stdout||'').slice(-500)}});
 return {task,checks};
}
if(require.main===module){(async()=>{try{const r=await run(process.argv[2],['tool-review-evidence','tool-provider-preflight'].includes(process.argv[2])?process.argv.slice(3):process.argv[3]);console.log(JSON.stringify(r,null,2));process.exitCode=resultExitCode(r)}catch(e){console.error(e.message);process.exitCode=2}})()}
module.exports={run,resultExitCode,openRouterCandidates,providerAdmission,centralProviderMetadata,omniIdentity};
