'use strict';
const a=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),vm=require('node:vm'),crypto=require('node:crypto'),{execFileSync}=require('node:child_process'),{pathToFileURL}=require('node:url');
const m=require('./manifest.json'),root=path.resolve(process.argv[2]),[request,keyFile]=process.argv.slice(3),q=JSON.parse(fs.readFileSync(request,'utf8')),key=fs.readFileSync(keyFile);
const deny=()=>{throw Error('OUTBOUND_DENIED')};global.fetch=deny;
for(const name of ['node:http','node:https']){const x=require(name);x.request=deny;x.get=deny}
const git=(args)=>execFileSync('git',args,{cwd:root,encoding:'utf8',timeout:5000,maxBuffer:1048576,env:{PATH:'/usr/bin:/bin',HOME:'/nonexistent',LANG:'C',GIT_CONFIG_NOSYSTEM:'1',GIT_CONFIG_GLOBAL:'/dev/null'}}).trim();
const load=p=>fs.readFileSync(path.join(root,p),'utf8'),R=p=>require(path.join(root,p));
const D='tools/examples/agency-agents/scc-master-dashboard-integration/phase4/';
const B='tools/scc-roadmap-preview/main-roadmap06-bundle.json',bundle=JSON.parse(load(B)),files=new Map(bundle.files.map(x=>[x.file,x.data])),passed=[];
const json=x=>JSON.parse(JSON.stringify(x));
const res=()=>({headers:{},code:0,data:null,setHeader(k,v){this.headers[k]=v},status(c){this.code=c;return this},json(d){this.data=d;return this}});
async function main(){
 a.equal(q.taskId,m.taskId);a.equal(q.sourceCommit,m.sourceCommit);a.equal(key.length,32);a.deepEqual(q.controls,m.newControls);a.equal(git(['rev-parse','HEAD']),m.sourceCommit);
 for(const [p,sha] of Object.entries(m.sourceBlobs)){a.equal(git(['rev-parse','HEAD:'+p]),sha);a.equal(git(['hash-object','--',p]),sha);}
 // Exact preview bundle factory exposed solely in ephemeral VM; no deployed source mutation.
 const source=files.get('api/context.js'),end="module.exports=context.createHandler({logger:x=>console.log('SCC_PREVIEW_STAGE='+JSON.stringify(x))});";a(source.trimEnd().endsWith(end));
 const box={module:{exports:{}},require:n=>{if(!['node:crypto','node:assert/strict'].includes(n))throw Error('REQUIRE_DENIED '+n);return require(n)},process:{env:{}},Buffer,URL,AbortSignal,Response,Request,TextDecoder,TextEncoder,URLSearchParams,fetch:deny,console:{log(){}},setTimeout,clearTimeout};
 vm.runInNewContext(source.trimEnd().slice(0,-end.length)+'module.exports=context.createHandler;',box,{timeout:5000});
 const host='scc-master-dashboard-integration-test-aykutturgut19-5511.vercel.app',env={VERCEL_ENV:'preview',VERCEL_URL:host,SCC_PREVIEW_CENTRAL_GATEWAY_ENABLED:'true',SCC_PREVIEW_FREE_AI_ENABLED:'false'};let reads=0,model=0;
 const handler=box.module.exports({env,read:async()=>{reads++;throw Error('unplanned_read')},advisor:async()=>{model++;throw Error('unplanned_model')}});
 async function call(method,headers,body){const r=res();await handler({method,headers,body},r);return r}
 const get=await call('GET',{host});a.equal(get.code,200);a.equal(get.data.aiConfigured,false);a.match(get.headers['Set-Cookie'],/Secure; HttpOnly; SameSite=Strict/);a.equal((await call('GET',{host:'untrusted.invalid'})).code,403);
 const h={host,origin:'https://'+host,'sec-fetch-site':'same-origin','content-type':'application/json',cookie:'__Host-sccread='+get.data.csrf,'x-scc-csrf':get.data.csrf};
 a.equal((await call('POST',{...h,'sec-fetch-site':'cross-site'},{role:'agent'})).code,403);a.equal((await call('POST',{...h,'x-scc-csrf':'wrong'},{role:'agent'})).code,403);a.equal(reads,0);passed.push('wide-dashboard-auth');
 a.equal((await call('POST',h,{role:'analyst',question:'private'})).code,400);a.equal((await call('POST',h,{role:'agent'})).code,503);a.equal(reads+model,0);passed.push('wide-dashboard-ai-role');
 const notion=R('tools/scc-gateway/notion-role-runtime.cjs');let rpc=0;
 const mock=async(url,o)=>{a.equal(url,'https://mcp.notion.com/mcp');const x=JSON.parse(o.body);rpc++;if(x.method==='notifications/initialized')return new Response(null,{status:202});const result=x.method==='initialize'?{protocolVersion:'2025-03-26'}:x.method==='tools/list'?{tools:[{name:'notion-search'},{name:'notion-update-page'}]}:(a.equal(x.params.name,'notion-search'),{content:[{type:'text',text:JSON.stringify({results:[{title:'PRIVATE_SENTINEL',id:'PRIVATE_ID'}]})}]});return new Response(JSON.stringify({jsonrpc:'2.0',id:x.id,result}))};
 await a.rejects(notion.readRoleContext({role:'developer',fetcher:mock,loadToken:async()=>{throw Error('unexpected')}}),/role_denied/);a.equal(rpc,0);const c=await notion.readRoleContext({role:'analyst',fetcher:mock,loadToken:async()=>'fixture'});a.equal(Object.keys(c.searchEvidence).length,4);a(!JSON.stringify(c).includes('PRIVATE_'));a(Object.values(c.searchEvidence).every(x=>x.searchHits===1&&x.recordsVerified===false));passed.push('wide-notion-role');
 const sand={window:{},document:{addEventListener(){}}};for(const n of ['scc-data.js','scc-capacity-estimates.js','scc-plant-reconciliation.js']){a.equal(files.get(n),load(D+n));vm.runInNewContext(files.get(n),sand,{timeout:3000})}
 const records=sand.window.SCC_CAPACITY_ESTIMATES.records,plants=sand.window.SCC_PLANT_DATA.plants;
 const years=new Map();for(const row of records){if(!years.has(row.plantId))years.set(row.plantId,new Set());years.get(row.plantId).add(row.year)}
 a.equal(years.size,85);a([...years.values()].every(v=>v.size===3));a.equal(new Set(records.map(x=>x.sourceId)).size,records.length);passed.push('wide-capacity-255');
 const ids=plants.map(p=>p.url.match(/\/p\/([a-f0-9]{32})/)[1]);a(ids.every(id=>years.has(id)));a.equal(new Set(ids).size,plants.length);a.equal(sand.window.SCC_PLANT_RECONCILIATION.sourceRecords-years.size,0);a.equal(sand.window.SCC_PLANT_RECONCILIATION.expected,plants.length);a.equal(sand.window.SCC_PLANT_RECONCILIATION.mapPinsVerified,false);passed.push('wide-factory-map');
 const workspace=load(D+'workspace.html'),offset=workspace.indexOf('const plants=[')+13,endPins=workspace.indexOf('];',offset)+1;a(offset>13&&endPins>offset);const pins=JSON.parse(workspace.slice(offset,endPins));a.equal(pins.length,plants.length);a.equal(new Set(pins.map(x=>x.name)).size,pins.length);a(pins.every(p=>Number.isFinite(p.x)&&Number.isFinite(p.y)));a(workspace.includes('main-live-bridge.js'));passed.push('wide-map-pins');
 const central=R('tools/scc-worker/central-gateway-client.cjs'),role=R('tools/scc-roadmap-preview/central-role-client.cjs');let transport=0;
 await a.rejects(central.request({area:'security',priority:100},{GROQ_API_KEY:'legacy',SCC_DEV_GROQ_FREE_CONFIRMED:'true'},async()=>{transport++;throw Error('unexpected')}),/central_gateway_disabled/);
 a.equal(role.endpoint({SCC_PREVIEW_CENTRAL_GATEWAY_URL:'https://api.groq.com/openai/v1/chat/completions'}),null);
 a.throws(()=>central.config({SCC_CENTRAL_GATEWAY_ENABLED:'true',SCC_CENTRAL_GATEWAY_URL:'https://api.groq.com/openai/v1/chat/completions',SCC_CENTRAL_GATEWAY_OIDC_TOKEN:'fixture.test.jwt'}),/invalid_central_gateway_config/);a.equal(transport,0);passed.push('wide-worker-router');
 // DOM contract from current bundle, not browser claim. No real network.
 const elements=new Map(),buttons=[];class El{constructor(){this.children=[];this.dataset={};this.events={};this.style={};this.textContent='';}append(...x){this.children.push(...x);for(const e of x)if(e.id)elements.set(e.id,e)}replaceChildren(...x){this.children=x}setAttribute(){}addEventListener(n,f){this.events[n]=f;if(n==='click')buttons.push(this)}querySelector(){return card}}
 const card=new El(),hub=new El(),status=new El(),note=new El();elements.set('agentHub',hub);elements.set('agentConnection',status);elements.set('agentConnectionNote',note);
 let post=0;const domFetch=async(url,o)=>{a.equal(url,'/api/context');a.equal(o.credentials,'same-origin');if(o.method!=='POST')return {ok:true,json:async()=>({aiConfigured:true,csrf:'fixture'})};post++;a.equal(o.headers['X-SCC-CSRF'],'fixture');a(!o.headers.Authorization);a.deepEqual(Object.keys(JSON.parse(o.body)),['role']);return {ok:true,json:async()=>({ok:true,role:JSON.parse(o.body).role,mode:'local_quota_fallback',answer:'<img src=x onerror=alert(1)>'})}};
 vm.runInNewContext(files.get('ai-panel.js'),{document:{getElementById:id=>elements.get(id),createElement:()=>new El()},fetch:domFetch},{timeout:3000});a.equal(buttons.length,2);await buttons[0].events.click();a.equal(post,1);a.equal(elements.get('sccAiOutput').textContent,'<img src=x onerror=alert(1)>');a.equal(elements.get('sccAiOutput').children.length,0);a(note.textContent.includes('Harici AI yanıtı değil'));passed.push('wide-dashboard-panel');
 const gateway=await import(pathToFileURL(path.join(root,'tools/scc-gateway/cloudflare/gateway.mjs')).href);let verify=0,claim=0;
 const req=new Request('https://fixture.invalid/v1/triage',{method:'POST',headers:{'content-type':'application/json','authorization':'Bearer invalid'},body:JSON.stringify({id:'a'.repeat(32),role:'triage',area:'security',priority:100})});
 const g=await gateway.runRole({req,env:{SCC_GITHUB_OIDC_ENABLED:'true'},verify:async()=>{verify++;return false},ledger:{claim(){claim++;return false}},fetcher:deny});a.equal(g.status,401);a.equal(verify,1);a.equal(claim,0);passed.push('wide-worker-gateway');
 a.deepEqual([...passed].sort(),[...q.controls].sort());const body={taskId:q.taskId,sourceCommit:m.sourceCommit,run:q.run,nonce:q.nonce,passed,held:m.held.map(x=>x.id),modelCalls:0,productionWrites:0,approved:false};console.log(JSON.stringify({body,signature:crypto.createHmac('sha256',key).update(JSON.stringify(body)).digest('hex')}));
}
main().catch(e=>{console.error(e.stack||e.message);process.exitCode=1});
