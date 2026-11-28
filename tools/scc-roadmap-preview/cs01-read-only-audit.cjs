'use strict';
const policy={
  "version": 1,
  "defaultPolicy": "deny",
  "transport": "streamable-http",
  "services": {
    "github": {
      "url": "https://api.githubcopilot.com/mcp/",
      "auth": "SCC_GITHUB_MCP_TOKEN",
      "scope": "read-only"
    },
    "notion": {
      "url": "https://mcp.notion.com/mcp",
      "auth": "oauth",
      "scope": "read-only"
    },
    "supabase": {
      "url": "https://mcp.supabase.com/mcp?read_only=true",
      "auth": "oauth",
      "scope": "read-only",
      "requiresProjectScope": true
    },
    "vercel": {
      "url": "https://mcp.vercel.com",
      "auth": "oauth",
      "scope": "read-only"
    }
  },
  "roles": {
    "developer": [
      "github"
    ],
    "analyst": [
      "notion",
      "supabase"
    ],
    "agent": [
      "notion",
      "supabase"
    ],
    "auditor": [
      "github",
      "notion",
      "supabase",
      "vercel"
    ]
  },
  "productionWrites": false,
  "externalPrivateData": false
};
function load(build,require){const module={exports:{}};build(module,module.exports,require);return module.exports;}
const native=require;
const factory=load((module,exports,require)=>{'use strict';
const assert=require('node:assert/strict');
const ids=Object.freeze({plants:'928e16fb-52aa-4d6a-9938-1664f4d36bda',visits:'9c74a4c3-4097-4331-af42-c693b51d4365',samples:'c19ba00c-8c40-45a4-b31e-fb1f6638445a',trials:'9f7d73c0-955a-4ad9-888a-fa1c403b087f',market:'0562459e-0a55-4744-94a2-8274de9acb7d',capacity:'86528af3-d5d9-46ea-9109-4998111a3089'});
const views=Object.freeze({plants:'41522dad-c33a-8172-9d82-000cf6f92efa',visits:'a3e4c22b-c140-49cb-8090-94878eef40d8',samples:'c395e210-b1cf-41e4-a0e2-2d73ef38cfb6',trials:'559a4830-8e9d-4c85-8f50-78cdb67a6bfc',market:'41722dad-c33a-817c-b31e-000ce4278f49',capacity:'69aa30f1-4454-474d-be1c-fa7f5c370c0d'});
function notionId(value){
 if(typeof value!=='string')return null;
 if(/^[a-f0-9]{32}$/i.test(value))return value.toLowerCase();
 if(/^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/i.test(value))return value.replaceAll('-','').toLowerCase();
 try{const u=new URL(value);if(u.protocol!=='https:'||!['app.notion.com','www.notion.so','notion.so'].includes(u.hostname)||u.username||u.password)return null;return u.pathname.match(/([a-f0-9]{32})\/?$/i)?.[1]?.toLowerCase()||null}catch{return null}
}
function relations(row,key='Fabrika'){let a=row[key];try{if(typeof a==='string')a=JSON.parse(a)}catch{return []}return Array.isArray(a)?a.map(notionId):[]}
function date(x){if(typeof x!=='string'||!/^\d{4}-\d{2}-\d{2}(?:$|T)/.test(x))return null;const d=x.slice(0,10);const t=new Date(d+'T00:00:00Z');return Number.isFinite(t.getTime())&&t.toISOString().slice(0,10)===d?d:null}
const clean=x=>typeof x==='string'&&x.trim()&&!/^(?:rollupResult|formulaResult):/.test(x)?x.trim().slice(0,500):null;
const num=x=>typeof x==='number'&&Number.isFinite(x)&&x>=0?x:null;
const config={
 visits:{date:'date:Tarih:start',title:'Ziyaret',ok:x=>x.Durum==='Tamamlandı'},
 samples:{date:'date:Gönderim tarihi:start',title:'Numune',ok:x=>['Gönderildi','Teslim edildi','Laboratuvar testi','Olumlu','Olumsuz','Beklemede'].includes(x.Durum)},
 trials:{date:'date:Tarih:start',title:'Deneme',ok:x=>x.Durum!=='Planlandı'&&(x['Kaynak aksiyon']==='End. Deneme'||['Sürüyor','Analiz bekliyor','Başarılı','Tekrar gerekli','Başarısız'].includes(x.Durum))}
};
function build(sets,{asOf=new Date().toISOString().slice(0,10)}={}){
 assert(date(asOf)===asOf);const map=new Map(),audit={};
 for(const k of Object.keys(ids)){assert(Array.isArray(sets[k]),'incomplete_'+k);const seen=new Set();for(const row of sets[k]){const id=notionId(row.url);assert(id&&!seen.has(id),'invalid_or_duplicate_'+k);seen.add(id)}}
 for(const x of sets.plants){const id=notionId(x.url);map.set(id,{id,name:clean(x.Firma),city:clean(x['Şehir']),scope:clean(x['Kayıt kapsamı']),supplier:clean(x['Mevcut katkı tedarikçisi']),currentProductDose:clean(x['Mevcut ürün ve dozaj']),grindingDose:num(x['ÖY dozaj g/t']),strengthDose:num(x['DA dozaj g/t']),clinkerCapacity:num(x['Klinker kapasitesi t/yıl']),market:null,capacity:[],marketLinks:relations(x,'Pazar tahmini'),capacityLinks:relations(x,'Kullanılan kapasite kayıtları'),latest:{visits:null,samples:null,trials:null}})}
 for(const [k,c] of Object.entries(config)){
  const a={total:sets[k].length,matched:0,ambiguous:0,unmatched:0,missingDate:0,eligible:0};audit[k]=a;
  for(const x of sets[k]){
   const r=relations(x);if(r.length>1){a.ambiguous++;continue}if(r.length!==1||!map.has(r[0])){a.unmatched++;continue}a.matched++;
   const d=date(x[c.date]);if(!d){a.missingDate++;continue}if(d>asOf||!c.ok(x))continue;a.eligible++;
   const f=map.get(r[0]);const record={id:notionId(x.url),date:d,title:clean(x[c.title]),status:clean(x.Durum)};
   if(k==='samples')Object.assign(record,{product:clean(x['Ürün adı']),kg:num(x['Miktar kg']),targetDose:num(x['Hedef dozaj g/t'])});
   if(k==='trials')Object.assign(record,{dose:num(x['Dozaj g/t']),doseAlternatives:clean(x['Deneme dozajları g/t']),cement:clean(x['Çimento tipi'])});
   const old=f.latest[k];if(!old||d>old.date||(d===old.date&&record.id>old.id))f.latest[k]=record;
  }
 }
 for(const key of ['market','capacity']){
  const stats={total:sets[key].length,matched:0,unmatched:0,conflict:0};audit[key]=stats;
  const seen=new Set();
  for(const x of sets[key]){
   const links=relations(x),id=notionId(x.url),f=links.length===1?map.get(links[0]):null;
   if(!f||!f[key+'Links'].includes(id)){stats.unmatched++;continue}
   const year=key==='capacity'?num(x.Yıl):2025;
   const slot=f.id+':'+year;
   if(!Number.isInteger(year)||seen.has(slot)){stats.conflict++;continue}seen.add(slot);
   if(key==='market')f.market={id,productionYear:2025,reportDate:date(x['date:Rapor tarihi:start']),production:num(x['Üretim 2025 bilinen toplam t']),consumption:num(x['Katkı bilinen toplam t']),supplierDoses:clean(x['Tedarikçiler ve dozlar']),cementTypes:clean(x['Çimento tipleri']),missingProduction:num(x['Eksik üretim satırı']),missingConsumption:num(x['Eksik tüketim satırı'])};
   else f.capacity.push({id,year,periodEndMonth:num(x['Dönem son ay']),annualCapacity:num(x['Esas çimento kapasitesi t/yıl']),production:num(x['Kullanılan kapasite üretim t']),utilization:num(x['Uygulanan KKO yüzde']),capacityMethod:clean(x['Kapasite yöntemi']),productionMethod:clean(x['Üretim yöntemi'])});
   stats.matched++;
  }
  // Fail closed if a view is filtered, a reverse relation is absent, or a year is duplicated.
  const expected=[...map.values()].flatMap(f=>f[key+'Links']);
  assert(new Set(expected).size===expected.length&&expected.length===sets[key].length&&stats.matched===sets[key].length,'incomplete_or_conflicting_'+key);
 }
 for(const f of map.values()){f.capacity.sort((a,b)=>a.year-b.year);delete f.marketLinks;delete f.capacityLinks;}
 const activity={};for(const [k,c] of Object.entries(config))activity[k]=sets[k].map(x=>{const d=date(x[c.date]),ids=relations(x),p=ids.length===1?map.get(ids[0]):null;return {name:clean(x[c.title])||p?.name||'Kaynak kaydı',extra:[d,clean(x.Durum),ids.length!==1?'Tesis ilişkisi incelemede':null].filter(Boolean).join(' · '),url:'https://app.notion.com/p/'+notionId(x.url),date:d,status:clean(x.Durum)}});
 const counts=Object.fromEntries(Object.entries(activity).map(([k,a])=>[k,a.length])),monthly=Array(7).fill(0);let completed=0,periodVisits=0;for(const x of activity.visits){if(x.status==='Tamamlandı')completed++;if(x.date&&x.date.startsWith('2026-')&&+x.date.slice(5,7)>=6){periodVisits++;monthly[+x.date.slice(5,7)-6]++;}}
 const metrics={ok:true,source:'notion_exact_relations',counts,completed,periodVisits,monthly,audit:{duplicateCount:0,sourceRecords:counts,uniqueRecords:counts}};
 return {byId:map,audit,asOf,activity,metrics};
}
function selftest(){
 const id='a'.repeat(32),other='b'.repeat(32),url='https://app.notion.com/p/'+id;
 const mk=(n,fields)=>({url:'https://app.notion.com/p/'+n.repeat(32),...fields});
 const sets={plants:[{url,Firma:'Synthetic', 'Mevcut katkı tedarikçisi':'', 'DA dozaj g/t':0},{url:'https://app.notion.com/p/'+other,Firma:'Other'}],visits:[mk('c',{Fabrika:JSON.stringify([url]),'date:Tarih:start':'2026-11-18',Durum:'Tamamlandı',Ziyaret:'Done'}),mk('d',{Fabrika:JSON.stringify([url]),'date:Tarih:start':'2026-11-28',Durum:'Planlandı',Ziyaret:'Planned'})],samples:[mk('e',{Fabrika:JSON.stringify([url,'https://app.notion.com/p/'+other]),'date:Gönderim tarihi:start':'2026-11-18',Durum:'Gönderildi'})],trials:[mk('f',{Fabrika:JSON.stringify([url]),'date:Tarih:start':'2026-11-18',Durum:'Analiz bekliyor','Dozaj g/t':null,'Deneme dozajları g/t':'750; 500'})]};
 sets.market=[mk('1',{Fabrika:JSON.stringify([url]),'Üretim 2025 bilinen toplam t':0,'Tedarikçiler ve dozlar':'Synthetic 500 g/t'})];sets.capacity=[mk('2',{Fabrika:JSON.stringify([url]),Yıl:2025,'Esas çimento kapasitesi t/yıl':1000})];sets.plants[0]['Pazar tahmini']=JSON.stringify([sets.market[0].url]);sets.plants[0]['Kullanılan kapasite kayıtları']=JSON.stringify([sets.capacity[0].url]);const r=build(sets,{asOf:'2026-11-28'});assert.equal(r.byId.get(id).market.production,0);assert.equal(r.byId.get(id).capacity[0].production,null);assert.throws(()=>build({...sets,capacity:[]}));assert.equal(r.byId.get(id).latest.visits.title,'Done');assert.equal(r.byId.get(id).latest.samples,null);assert.equal(r.audit.samples.ambiguous,1);assert.equal(r.activity.samples.length,1);assert.equal(r.metrics.counts.visits,2);assert.equal(r.metrics.completed,1);assert.equal(r.metrics.periodVisits,2);assert.equal(r.byId.get(id).latest.trials.dose,null);assert.equal(r.byId.get(id).latest.trials.doseAlternatives,'750; 500');assert.equal(r.byId.get(id).supplier,null);assert.equal(r.byId.get(id).strengthDose,0);assert.equal(notionId('https://evil.example/'+id),null);assert.equal(date('2026-02-30'),null);assert.throws(()=>build({...sets,plants:[sets.plants[0],sets.plants[0]]}));console.log('SCC_FACTORY_CONTEXT_SELFTEST_OK');
}
module.exports={ids,views,build,notionId,date};
if(require.main===module)selftest();

},native);
const store=load((module,exports,require)=>{'use strict';
const {randomUUID}=require('node:crypto');
function supabaseStore(url,key,fetcher=fetch){
 const u=new URL(url);if(u.protocol!=='https:'||!u.hostname.endsWith('.supabase.co')||u.username||u.password||u.search||u.hash||u.pathname!=='/')throw Error('invalid_supabase_endpoint');
 if(!key)throw Error('missing_supabase_key');
 async function req(path,method='GET',body,prefer){
 const headers={apikey:key,'Content-Type':'application/json'};if(key.split('.').length===3)headers.Authorization='Bearer '+key;if(prefer)headers.Prefer=prefer;
 const r=await fetcher(u.origin+'/rest/v1/'+path,{method,headers,body:body===undefined?undefined:JSON.stringify(body),redirect:'error',signal:AbortSignal.timeout(10000)});
 if(!r.ok)throw Error('supabase_http_'+r.status);return r.status===204||r.status===201?null:r.json();
 }
 const table='scc_gateway_vault';
 return {
 async withExclusiveLease(id,fn){
 const lock='scc:refresh-lock:'+id,owner=randomUUID();
 // Durable fail-closed lock: no automatic expiry during token rotation.
 await req(table,'POST',{id:lock,ciphertext:owner,expires_at:null},'return=minimal');
 let retain=false;
 try{return await fn();}catch(e){retain=e?.retainLease===true;throw e;}finally{if(!retain)await req(table+'?id=eq.'+encodeURIComponent(lock)+'&ciphertext=eq.'+encodeURIComponent(owner),'DELETE',undefined,'return=minimal');}
 },
 async compareAndSwap(id,old,next){
 const rows=await req(table+'?id=eq.'+encodeURIComponent(id)+'&ciphertext=eq.'+encodeURIComponent(old),'PATCH',{ciphertext:next},'return=representation');
 return Array.isArray(rows)&&rows.length===1;
 },
 async putOnce(id,ciphertext,ttl){await req(table,'POST',{id,ciphertext,expires_at:new Date(Date.now()+ttl*1000).toISOString()},'return=minimal');},
 takeAtomic:id=>req('rpc/scc_gateway_take','POST',{p_id:id}),
 async put(id,ciphertext){await req(table+'?on_conflict=id','POST',{id,ciphertext,expires_at:null},'resolution=merge-duplicates,return=minimal');},
 async get(id){const rows=await req(table+'?select=ciphertext&id=eq.'+encodeURIComponent(id));return rows[0]?.ciphertext??null;}
 };
}
module.exports={supabaseStore};

},native);
const oauth=load((module,exports,require)=>{'use strict';
const origin='https://mcp.notion.com';
async function discover(fetcher=fetch){
 const r=await fetcher(origin+'/.well-known/oauth-authorization-server',{redirect:'error',signal:AbortSignal.timeout(15000)});
 if(!r.ok)throw Error('metadata_http_'+r.status);
 const m=await r.json();
 if(m.issuer!==origin)throw Error('issuer_mismatch');
 for(const k of ['authorization_endpoint','token_endpoint','registration_endpoint']){
  if(!m[k]){if(k==='registration_endpoint')continue;throw Error('missing_'+k);}
  if(new URL(m[k]).origin!==origin)throw Error('untrusted_'+k);
 }
 if(!m.code_challenge_methods_supported?.includes('S256'))throw Error('pkce_unsupported');
 return m;
}
async function tokenExchange(metadata,form,fetcher=fetch){
 if(new URL(metadata.token_endpoint).origin!==origin)throw Error('untrusted_token_endpoint');
 const r=await fetcher(metadata.token_endpoint,{method:'POST',headers:{'Content-Type':'application/x-www-form-urlencoded'},body:form,redirect:'error',signal:AbortSignal.timeout(15000)});
 if(!r.ok)throw Error('token_http_'+r.status);
 const j=await r.json();
 if(typeof j.access_token!=='string'||!j.access_token||String(j.token_type).toLowerCase()!=='bearer')throw Error('invalid_token_response');
 return j;
}
async function refresh(metadata,clientId,previous,fetcher=fetch){
 if(!previous.refresh_token)throw Error('reauthorization_required');
 const next=await tokenExchange(metadata,new URLSearchParams({grant_type:'refresh_token',client_id:clientId,refresh_token:previous.refresh_token}),fetcher);
 return {...next,refresh_token:next.refresh_token||previous.refresh_token};
}
module.exports={discover,tokenExchange,refresh};
if(require.main===module)discover().then(m=>console.log(JSON.stringify({issuer:m.issuer,registrationSupported:!!m.registration_endpoint,refreshAdvertised:m.grant_types_supported?.includes('refresh_token')??null}))).catch(e=>{console.error(e.message);process.exitCode=1});

},native);
const auth=load((module,exports,require)=>{'use strict';
const crypto=require('node:crypto');
const {supabaseStore}=require('../scc-gateway/oauth-supabase.cjs');
const {refresh}=require('../scc-gateway/notion-oauth-client.cjs');
const base='https://ejprvnsbptlrjyitlazl.supabase.co';
function codec(secret){
 if(typeof secret!=='string'||secret.length<32)throw Error('vault_not_configured');
 const key=crypto.createHash('sha256').update(secret).digest();
 return {decode(id,encoded){const b=Buffer.from(encoded,'base64url');if(b.length<29)throw Error('vault_token_invalid');const d=crypto.createDecipheriv('aes-256-gcm',key,b.subarray(0,12));d.setAAD(Buffer.from(id));d.setAuthTag(b.subarray(12,28));return JSON.parse(Buffer.concat([d.update(b.subarray(28)),d.final()]));},encode(id,value){const iv=crypto.randomBytes(12),c=crypto.createCipheriv('aes-256-gcm',key,iv);c.setAAD(Buffer.from(id));const body=Buffer.concat([c.update(JSON.stringify(value)),c.final()]);return Buffer.concat([iv,c.getAuthTag(),body]).toString('base64url');}};
}
function valid(t){if(!t||typeof t.access_token!=='string'||!t.access_token)throw Error('vault_token_invalid');return t}
function expiry(t){const at=typeof t.refreshed_at==='string'?Date.parse(t.refreshed_at):Number(t.created_at);const ttl=Number(t.expires_in);return Number.isFinite(at)&&Number.isFinite(ttl)&&ttl>0?at+ttl*1000:null}
async function createAuth({env=process.env,fetcher=fetch,logger=()=>{},now=Date.now}={}){
 const k=env.CCI_SUPABASE_SECRET_KEY,s=env.SCC_OAUTH_VAULT_KEY;if(!k)throw Error('vault_not_configured');const {decode,encode}=codec(s);
 const h={apikey:k,'Content-Type':'application/json'};if(k.split('.').length===3)h.Authorization='Bearer '+k;
 const response=await fetcher(base+'/rest/v1/scc_gateway_vault?select=id&id=like.scc%3Aoauth%3Anotion%3Apilot%3A*&limit=2',{headers:h,redirect:'error',signal:AbortSignal.timeout(10000)});
 if(!response.ok)throw Error('vault_http_'+response.status);
 const rows=await response.json();if(!Array.isArray(rows)||rows.length!==1||!/^scc:oauth:notion:pilot:[A-Za-z0-9_-]+$/.test(rows[0].id))throw Error('vault_identity_ambiguous');
 const id=rows[0].id,store=supabaseStore(base,k,fetcher);
 return createSession({id,store,decode,encode,fetcher,logger,now});
}
function createSession({id,store,decode,encode,fetcher=fetch,logger=()=>{},now=Date.now}){
 let renewed=false;
 async function read(){if(await store.get('scc:refresh-lock:'+id))throw Error('vault_refresh_locked');const raw=await store.get(id);if(!raw)throw Error('vault_token_missing');const t=valid(await decode(id,raw));if(t.reauth_required===true)throw Error('reauthorization_required');return {raw,t}}
 async function rotate(expected){
  if(renewed)throw Error('notion_refresh_retry_exhausted');renewed=true;
  try{return await store.withExclusiveLease(id,async()=>{
   const old=await store.get(id);if(!old)throw Error('vault_token_missing');const previous=valid(await decode(id,old));
   if(previous.reauth_required===true)throw Error('reauthorization_required');
   if(old!==expected.raw){logger({stage:'refresh_reused_newer',status:200});return previous.access_token;}
   if(!previous.refresh_token||!previous.client_id||!previous.token_endpoint)throw Error('reauthorization_required');
   let started=false;
   async function persist(next){const encrypted=await encode(id,next);for(let i=0;i<3;i++){try{if(await store.compareAndSwap(id,old,encrypted))return;if(await store.get(id)===encrypted)return;throw Error('refresh_persistence_conflict')}catch(e){if(e.message==='refresh_persistence_conflict'||i===2)throw e}}}
   try{
    started=true;logger({stage:'notion_refresh_attempt',status:0});
    const next=await refresh({token_endpoint:previous.token_endpoint},previous.client_id,previous,fetcher);
    const updated={...previous,...next,refreshed_at:new Date(now()).toISOString()};delete updated.reauth_required;
    await persist(updated);logger({stage:'notion_refresh_persisted',status:200});return updated.access_token;
   }catch(e){
    if(/^token_http_(400|401|403)$/.test(e.message)){
     try{await persist({...previous,reauth_required:true,refresh_rejected_at:new Date(now()).toISOString()})}catch{const failure=Error('refresh_outcome_uncertain');failure.retainLease=true;throw failure}
     logger({stage:'notion_refresh_rejected',status:400});throw Error('reauthorization_required');
    }
    if(started){const failure=Error('refresh_outcome_uncertain');failure.retainLease=true;throw failure}throw e;
   }
  })}catch(e){if(e.message==='supabase_http_409')throw Error('vault_refresh_locked');throw e}
 }
 let observed;
 return {async initial(){observed=await read();const until=expiry(observed.t);if(until!==null&&until<=now()+120000)return rotate(observed);return observed.t.access_token},async on401(){if(!observed)throw Error('vault_token_missing');return rotate(observed)}};
}
module.exports={createAuth,createSession,codec,expiry};

},n=>n==='../scc-gateway/oauth-supabase.cjs'?store:n==='../scc-gateway/notion-oauth-client.cjs'?oauth:native(n));
const reader=load((module,exports,require)=>{'use strict';
const {createAuth}=require('./notion-auto-auth.cjs');
const policy=require('../scc-gateway/mcp-registry.json');
function assertRole(role){if(!['analyst','agent'].includes(role)||policy.defaultPolicy!=='deny'||!policy.roles[role]?.includes('notion')||policy.services.notion.scope!=='read-only')throw Error('role_denied');}
function unpack(result){
 if(result?.isError)throw Error('notion_tool_error');
 const candidates=[result?.structuredContent,result];
 for(const item of result?.content||[]){if(item.type==='text'){try{candidates.push(JSON.parse(item.text))}catch{}}}
 for(const v of candidates){if(Array.isArray(v?.results))return v.results;if(Array.isArray(v?.data?.results))return v.data.results;}
 throw Error('notion_result_shape');
}
async function createReadSession({env=process.env,fetcher=fetch,loadToken}={}){
const access=await loadToken(env,fetcher),headers={Authorization:'Bearer '+access,'Content-Type':'application/json',Accept:'application/json, text/event-stream'};
 async function rpc(method,params,id){
  const r=await fetcher(policy.services.notion.url,{method:'POST',headers,body:JSON.stringify({jsonrpc:'2.0',method,params,...(id?{id}:{})}),redirect:'error',signal:AbortSignal.timeout(15000)});
  if(!r.ok)throw Error('notion_http_'+r.status);const session=r.headers.get('mcp-session-id');if(session)headers['Mcp-Session-Id']=session;if(!id)return;
  const body=await r.text();let j;if(body.trim().startsWith('{'))j=JSON.parse(body);else{for(const line of body.split('\n'))if(line.startsWith('data: ')){const candidate=JSON.parse(line.slice(6));if(candidate.id===id){j=candidate;break;}}}
  if(!j||j.error||j.id!==id)throw Error('notion_rpc_error');return j.result;
 }
 const init=await rpc('initialize',{protocolVersion:'2025-03-26',capabilities:{},clientInfo:{name:'SCC central role runtime',version:'1'}},1);headers['MCP-Protocol-Version']=init.protocolVersion;
 await rpc('notifications/initialized',{},null);const list=await rpc('tools/list',{},2);return {rpc,tools:list.tools||[]};
}
async function readFactoryContext({env=process.env,fetcher=fetch,loadToken,logger=()=>{},authFactory=createAuth}={}){
 assertRole('analyst');
 const {views:baseViews,build:baseBuild}=require('../scc-gateway/factory-context.cjs');
 const views={...baseViews,kpi:'41722dad-c33a-818b-9273-000c090dbca1',calendar:'113d9827-f0e4-4670-b3c5-51fdfec225f1',actions:'530bb81a-6f11-4337-bdac-48dc9ad2565c',payments:'4dc651d5-2df0-48d7-ac84-d39a8ad012da',sales:'5f6b4107-d1c8-4eeb-af03-c709e4e80959'};
 const build=sets=>({base:baseBuild(sets),extra:Object.fromEntries(['kpi','calendar','actions','payments','sales'].map(k=>{const a=sets[k];if(!Array.isArray(a)||new Set(a.map(x=>factory.notionId(x.url))).size!==a.length||a.some(x=>!factory.notionId(x.url)))throw Error('extra_identity');return [k,a]}))});
 const auth=loadToken?{initial:()=>loadToken(env,fetcher),on401:async()=>{throw Error('notion_http_401')}}:await authFactory({env,fetcher,logger});
 async function readOnce(access){
 const {rpc,tools}=await createReadSession({env,fetcher,loadToken:async()=>access});
 const name='notion-query-data-sources';
 if(!tools.some(t=>t.name===name))throw Error('notion_rows_tool_unavailable');
 const sets={};let seq=3;
 for(const [key,id] of Object.entries(views)){
  sets[key]=[];let cursor;const cursors=new Set();
  for(let i=0;i<10;i++){
  const result=await rpc('tools/call',{name,arguments:{data:{mode:'view',view_url:'view://'+id,page_size:100,archive_status:'active',...(cursor?{start_cursor:cursor}:{})}}},seq++);
  if(result?.isError)throw Error('notion_rows_error');
  const candidates=[result?.structuredContent,result];
  for(const part of result?.content||[])if(part.type==='text')try{candidates.push(JSON.parse(part.text))}catch{}
  for(const part of [...candidates])if(typeof part?.text==='string')try{candidates.push(JSON.parse(part.text))}catch{}
  const page=candidates.find(x=>Array.isArray(x?.results)&&typeof x.has_more==='boolean');
  if(!page)throw Error('notion_rows_incomplete_'+key);
  sets[key].push(...page.results);
  if(!page.has_more){cursor=null;break;}
  cursor=page.next_cursor;if(typeof cursor!=='string'||!cursor||cursors.has(cursor))throw Error('notion_cursor_invalid');cursors.add(cursor);
  }
  if(cursor)throw Error('notion_page_budget_exhausted');
 }
 return build(sets);
 }
 const access=await auth.initial();try{return await readOnce(access)}catch(e){if(e.message!=='notion_http_401')throw e;const fresh=await auth.on401();return readOnce(fresh)}
}
module.exports={readFactoryContext};

},n=>n==='../scc-gateway/mcp-registry.json'?policy:n==='./notion-auto-auth.cjs'?auth:n==='../scc-gateway/factory-context.cjs'?factory:native(n));

const mapIds=["41522dadc33a81388729f06c2d0ea3d6","41522dadc33a81d58f3fdb4b568617f3","41522dadc33a8179ba5dcfcd13a40b2d","41522dadc33a8156ae05f380976badf9","41522dadc33a8194ab6df14394621660","41522dadc33a814ebbc9cca215ab592c","41522dadc33a81ea8fb2d9d7faf14bc2","41522dadc33a81feb902e3c107a2996d","41522dadc33a8144ae96e9640b5b154b","41522dadc33a81c6bde4c256b591f798","41522dadc33a81e8aa13c1325c4bc268","41522dadc33a81ef9920e74898c6efde","41522dadc33a811bb616f4a4744605da","41522dadc33a817ea64bf63a5e45074d","41522dadc33a8142ab87d32530fe6e83","41522dadc33a81feb8c0cfd0f0c798e7","41522dadc33a81d3ad15c38a362e6a24","41522dadc33a812bba49c573f77f106d","41522dadc33a819a814bfb7705b63b2b","41522dadc33a81829c5bc3a94cddaf48","41522dadc33a81d28bd1c415df61b4af","41522dadc33a81aeaf0ed8f64a5c4c58","41522dadc33a81548580ff47f232eb66","41522dadc33a816ca317ee3aacad06f9","41522dadc33a81d5b4d1ed1653e5d206","41522dadc33a81c0a430c36eabc8486f","41522dadc33a81868e91e66137eb494a","41522dadc33a81bdb56cf6dfb65a65f0","41522dadc33a81fdba0bdcc15179eaa4","41522dadc33a81b7b3f9f27b5f150458","41522dadc33a818d814cc06a07583d7a","41522dadc33a8133aae3ca3488d51eb3","41522dadc33a8143b265c11819b8ce2e","41522dadc33a810f98bdedf8a69b8fe1","41522dadc33a81959c4ee38d1b818a72","41522dadc33a81a788acee051a90881c","41522dadc33a81de88cbdacc0f338581","41522dadc33a81dda53dde915763498a","41522dadc33a81afaadef5b6a6e88278","41522dadc33a813c8cf7d0f9b108af02","41522dadc33a816fa90ef8e66e5eb583","41522dadc33a8136a500cd4d416b6ac0","41522dadc33a817281c1c271d74aedba","41522dadc33a8163b150e1e99d87484e","41522dadc33a81e98251f3d4ba4d066c","41522dadc33a81d583e5db05ac05152c","41522dadc33a81c69877d0d9094e90f2","41522dadc33a81e7b167edc462b701ac","41522dadc33a8155b46bcb4dd82390ee","41522dadc33a8180aff5dcd40ea7c88f","41522dadc33a81fb933cc3fe8c734b7b","41522dadc33a81b585ecf10ff7ae2e70","41522dadc33a811abd4bf08451594b1e","41522dadc33a81079ae5fc4001dfe1be","41522dadc33a812aa3becc615ed698a1","41522dadc33a81cb8ecbe9bd5b9adf5f","41522dadc33a8124b828ebcb45482acd","41522dadc33a81dba759c72806133996","41522dadc33a815baf15fe3eeb9647a5","41522dadc33a8125abacd35f933bc354","41522dadc33a81b4863bddc213bf6f7d","41522dadc33a81cf952ecefb37162f51","41522dadc33a816aa2eae14b10124765","41522dadc33a81e28b43c24f52715894","41522dadc33a81a3a7bae3ab310f3b28","41522dadc33a81d885e1ddcbf8bda0e1","41522dadc33a814cbc93c1407777ea2b","41522dadc33a8106b596e74c159a65fc","41522dadc33a8150a952e1e2e1881875","41522dadc33a8182a8a9fd99f0d0f504","41522dadc33a810c9b5ace7389c1f694","41522dadc33a817bb08de52484830e00","41522dadc33a81c787fbfb8974e27045","41522dadc33a814e9a9fe190bce7cb79"];
module.exports=async(req,res)=>{
 res.setHeader('Cache-Control','private, no-store');res.setHeader('X-Content-Type-Options','nosniff');
 const host=process.env.VERCEL_URL;
 if(req.method!=='GET'||process.env.VERCEL_ENV!=='preview'||req.headers.host!==host||!/^scc-master-dashboard-integration-[a-z0-9-]+-aykutturgut19-5511\.vercel\.app$/.test(host||''))return res.status(403).json({ok:false});
 try{
 const {base,extra}=await reader.readFactoryContext({logger:()=>{}});
 const check={sourceRelations:base.audit.capacity.matched===255&&base.audit.market.matched===73&&base.byId.size===85,referenceMap:mapIds.every(id=>base.byId.has(id)),activity:base.audit.visits.total===49&&base.audit.samples.total===51&&base.audit.trials.total===6,calendar:extra.calendar.length===110,kpi:extra.kpi.length===4,actions:extra.actions.length===20,salesAndPayments:extra.sales.length===0&&extra.payments.length===0};
 return res.status(200).json({ok:Object.values(check).every(Boolean),check,modelCalls:0,rawRecordsReturned:0});
 }catch(e){const m=String(e?.message||'');return res.status(502).json({ok:false,error:/^(notion_http_[0-9]{3}|notion_rows_incomplete_[a-z]+|notion_rpc_error|vault_not_configured|vault_token_missing|vault_http_[0-9]{3}|reauthorization_required|refresh_outcome_uncertain|incomplete_or_conflicting_[a-z]+)$/.test(m)?m:'live_read_unavailable',rawRecordsReturned:0});}
};