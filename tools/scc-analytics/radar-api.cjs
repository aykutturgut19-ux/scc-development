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
const analytics=load((module,exports,require)=>{'use strict';
// Pure analytics, no network, no model calls, no private data persistence.
// A dataset describes one source population. Never silently merge map and national scopes.
const finite=x=>typeof x==='number'&&Number.isFinite(x);
const positive=x=>finite(x)&&x>0;
const nonnegative=x=>finite(x)&&x>=0;
const div=(a,b)=>nonnegative(a)&&positive(b)?a/b:null;
const count=(x,name)=>{if(!Number.isSafeInteger(x)||x<0)throw Error('invalid '+name);return x};
const metrics=['rows','capacity_known','production_known','estimated_capacity','disclosed_production','paired'];
const sums=['capacity','production','paired_production','paired_period_capacity'];
function capacityPeriod(row,{scope,source,asOf}){
 if(!['notion_source_population','mapped_population'].includes(scope)||typeof source!=='string'||!source||typeof asOf!=='string'||!Number.isFinite(Date.parse(asOf)))throw Error('missing provenance');
 if(!Number.isSafeInteger(row.year)||row.year<1900||row.year>2100||!Number.isInteger(row.months)||row.months<1||row.months>12)throw Error('invalid period');
 for(const k of metrics)count(row[k],k);
 if(row.capacity_known>row.rows||row.production_known>row.rows||row.estimated_capacity>row.capacity_known||row.disclosed_production>row.production_known||row.paired>Math.min(row.capacity_known,row.production_known))throw Error('inconsistent counts');
 for(const k of sums)if(row[k]!==null&&!nonnegative(row[k]))throw Error('invalid '+k);
 for(const [k,n] of [['capacity',row.capacity_known],['production',row.production_known],['paired_production',row.paired],['paired_period_capacity',row.paired]])if((n===0)!==(row[k]===null))throw Error('missingness mismatch '+k);
 const coverage=div(row.production_known,row.rows),utilization=div(row.paired_production,row.paired_period_capacity);
 const signals=[];
 if(row.capacity_known<row.rows)signals.push({type:'missing_capacity',count:row.rows-row.capacity_known});
 if(row.production_known<row.rows)signals.push({type:'missing_production',count:row.rows-row.production_known});
 if(row.disclosed_production<row.production_known)signals.push({type:'non_disclosed_production',count:row.production_known-row.disclosed_production});
 if(row.estimated_capacity>0)signals.push({type:'estimated_capacity',count:row.estimated_capacity});
 if(row.months<12)signals.push({type:'partial_year',months:row.months});
 if(utilization!==null&&utilization>1)signals.push({type:'review_utilization_above_capacity'});
 return {schemaVersion:1,scope,source,asOf,year:row.year,months:row.months,region:row.region??null,facilities:row.rows,knownCapacity:row.capacity_known,knownProduction:row.production_known,disclosedProduction:row.disclosed_production,otherProduction:row.production_known-row.disclosed_production,pairedFacilities:row.paired,annualKnownCapacityT:row.capacity,knownPeriodProductionT:row.production,matchedPeriodCapacityT:row.paired_period_capacity,matchedProductionT:row.paired_production,utilization,productionCoverage:coverage,capacityCoverage:div(row.capacity_known,row.rows),signals};
}
function comparePeriods(a,b){
 if(a.schemaVersion!==1||b.schemaVersion!==1||a.scope!==b.scope||a.source!==b.source||a.region!==b.region||a.months!==b.months)return {comparable:false,reason:'scope_or_period_mismatch'};
 // Aggregate change is NOT same-facility growth unless membership separately reconciled.
 return {comparable:true,kind:'reported_aggregate_change_not_matched_cohort',productionChange:positive(a.knownPeriodProductionT)&&nonnegative(b.knownPeriodProductionT)?b.knownPeriodProductionT/a.knownPeriodProductionT-1:null,utilizationPointChange:finite(a.utilization)&&finite(b.utilization)?100*(b.utilization-a.utilization):null};
}
function capacitySignals(periods){
 return periods.flatMap(p=>p.signals.filter(s=>s.type!=='partial_year').map(s=>({year:p.year,months:p.months,region:p.region,scope:p.scope,...s,recommendation:s.type==='missing_production'?'verify_company_production_disclosure':s.type==='missing_capacity'?'verify_plant_capacity_source':s.type==='non_disclosed_production'?'retain_estimate_label_and_seek_measured_data':s.type==='estimated_capacity'?'verify_clinker_multiplier':'review_source_and_period'})));
}
// Commercial opportunity: scenario only, never a forecast or inferred actual demand.
function commercialScenario({cementProductionT,doseGPerT,reachableShare,pricePerKg}){
 if(!nonnegative(cementProductionT)||!nonnegative(doseGPerT)||!nonnegative(reachableShare)||reachableShare>1||!nonnegative(pricePerKg))return {status:'missing_or_invalid_inputs'};
 const addressableKg=cementProductionT*doseGPerT/1000*reachableShare;
 return {status:'scenario',addressableKg,revenue:addressableKg*pricePerKg};
}
// Technical economics: all cost values in same currency; clinker reduction is percentage points.
function technicalScenario({doseGPerT,additiveCostPerKg,clinkerReductionPoints,clinkerCostPerT,replacementCostPerT,energySavingKWhPerT,electricityCostPerKWh}){
 const xs=[doseGPerT,additiveCostPerKg,clinkerReductionPoints,clinkerCostPerT,replacementCostPerT,energySavingKWhPerT,electricityCostPerKWh];
 if(!xs.every(nonnegative)||clinkerReductionPoints>100)return {status:'missing_or_invalid_inputs'};
 const additiveCostPerT=doseGPerT/1000*additiveCostPerKg,materialSavingPerT=clinkerReductionPoints/100*(clinkerCostPerT-replacementCostPerT),energySavingPerT=energySavingKWhPerT*electricityCostPerKWh;
 return {status:'scenario_requires_lab_and_factory_validation',additiveCostPerT,materialSavingPerT,energySavingPerT,netSavingPerT:materialSavingPerT+energySavingPerT-additiveCostPerT};
}
module.exports={capacityPeriod,comparePeriods,capacitySignals,commercialScenario,technicalScenario};

},native);
const radarEngine=load((module,exports,require)=>{'use strict';
const {notionId,date,build}=require('../scc-gateway/factory-context.cjs');
const {commercialScenario}=require('./analytics.cjs');
const scopes={verified:'Doğrulanmış tesis'};
const stageDefs={
 visits:{date:'date:Tarih:start',ok:x=>x.Durum==='Tamamlandı'},
 samples:{date:'date:Gönderim tarihi:start',ok:x=>['Gönderildi','Teslim edildi','Laboratuvar testi','Olumlu','Olumsuz','Beklemede'].includes(x.Durum)},
 trials:{date:'date:Tarih:start',ok:x=>x.Durum!=='Planlandı'&&(x['Kaynak aksiyon']==='End. Deneme'||['Sürüyor','Analiz bekliyor','Başarılı','Tekrar gerekli','Başarısız'].includes(x.Durum))},
 offers:{date:'date:Teklif tarihi:start',ok:x=>x['Kayıt türü']==='Teklif'},
 sales:{date:'date:Teklif tarihi:start',ok:x=>x['Kayıt türü']==='Satış'&&x.Aşama==='Kazanıldı'}
};
const num=x=>typeof x==='number'&&Number.isFinite(x)&&x>=0?x:null;
const clean=x=>typeof x==='string'&&x.trim()&&!/^(formulaResult|rollupResult):/.test(x)?x.trim().slice(0,200):null;
function exact(row,byId){let a=row.Fabrika;try{if(typeof a==='string')a=JSON.parse(a)}catch{return null}if(!Array.isArray(a)||a.length!==1)return null;const id=notionId(a[0]);return byId.has(id)?id:null}
function paired(x,a,b){const p=num(x[a]),q=num(x[b]);return p!==null&&q!==null?{base:p,trial:q,delta:q-p}:null}
function radar(sets,{asOf=new Date().toISOString().slice(0,10)}={}){
 const f=build(sets,{asOf});if(!Array.isArray(sets.sales))throw Error('sales_incomplete');
 const salesIds=new Set();for(const r of sets.sales){const id=notionId(r.url);if(!id||salesIds.has(id))throw Error('sales_duplicate');salesIds.add(id)}
 const per=new Map([...f.byId.keys()].map(id=>[id,{visits:[],samples:[],trials:[],offers:[],sales:[]}]));
 const stages=[];for(const [key,def] of Object.entries(stageDefs)){
  const rows=sets[key==='offers'?'sales':key],eligible=rows.filter(def.ok);let matched=0,undated=0,excluded=0;
  for(const x of eligible){const id=exact(x,f.byId);if(!id){excluded++;continue}matched++;const d=date(x[def.date]);if(!d){undated++;continue}if(d>asOf)continue;per.get(id)[key].push({row:x,date:d,id:notionId(x.url)})}
  const n=[...per.values()].filter(x=>x[key].length>0).length;stages.push({key,records:eligible.length,matched,excluded,undated,facilities:n});
 }
 function shift(d,n){const t=new Date(d+'T00:00:00Z');t.setUTCDate(t.getUTCDate()+n);return t.toISOString().slice(0,10)}
 const weekday=(new Date(asOf+'T00:00:00Z').getUTCDay()+6)%7,monday=shift(asOf,-weekday);
 function period(start,end,partial){return {start,end,partial,stages:Object.keys(stageDefs).map(key=>{let records=0,facilities=0;for(const x of per.values()){const n=x[key].filter(a=>a.date>=start&&a.date<=end).length;records+=n;if(n)facilities++}return {key,records,facilities}})}}
 const weekly=[period(shift(monday,-7),shift(monday,-1),false),period(monday,asOf,true)];
 const latest=a=>a.slice().sort((x,y)=>y.date.localeCompare(x.date)||y.id.localeCompare(x.id))[0]??null;
 const overlap=(a,b)=>[...per.values()].filter(x=>x[a].length&&x[b].length).length;
 const chronology=(a,b)=>[...per.values()].filter(x=>x[a].some(v=>x[b].some(w=>v.date<=w.date))).length;
 const rows=[];
 for(const [id,plant] of f.byId){const acts=per.get(id),v=latest(acts.visits),s=latest(acts.samples),t=latest(acts.trials),o=latest(acts.offers),sold=latest(acts.sales);
  const quality=[],actions=[],reasons=[];let score=0;
  const valid=plant.scope===scopes.verified;
  const c=plant.capacity.find(x=>x.year===2025&&x.periodEndMonth===12),p=num(c?.production);
  const technical=t?{strength28:paired(t.row,'Baz 28g MPa','Deneme 28g MPa'),energy:paired(t.row,'Baz enerji kWh/t','Deneme enerji kWh/t'),throughput:paired(t.row,'Baz kapasite t/saat','Deneme kapasite t/saat'),dose:num(t.row['Dozaj g/t']),cement:clean(t.row['Çimento tipi']),mill:clean(t.row['Değirmen / Hat']),clinker:num(t.row['Klinker oranı %']),mineralogy:null,doseBasis:null,status:clean(t.row.Durum),source:'https://app.notion.com/p/'+t.id}:null;
  const add=(n,reason)=>{score+=n;reasons.push({points:n,reason})};
  if(t&&['Analiz bekliyor','Sürüyor','Tekrar gerekli'].includes(t.row.Durum)){add(45,'Deneme sonucu veya tekrar takibi');actions.push('Deneme sonuçlarını ve sonraki adımı doğrula')}
  else if(t){add(30,'Deneme kaydı');actions.push('Deneme durumunu doğrula')}
  else if(s&&s.row.Durum!=='Olumsuz'){add(30,'Numune var, ilişkili tesis denemesi yok');actions.push('Numune sonucunu takip et; deneme uygunluğunu değerlendir')}
  else if(v){add(15,'Tamamlanan ziyaret');actions.push('Bir sonraki müşteri temasını planla')}
  else{actions.push('Faaliyet geçmişini doğrula')}
  if(o&&['Teklif','Müzakere','Görüşme','Yeni'].includes(o.row.Aşama)){add(25,'Açık teklif');actions.unshift('Teklif takibini değerlendir')}
  if(sold)actions.unshift('Kayıtlı satış sonrası takibi değerlendir');
  if(technical&&(!technical.strength28||!technical.energy)){add(10,'Eksik karşılaştırmalı teknik sonuç');quality.push('Baz/deneme dayanım veya enerji çifti eksik')}
  if(!plant.supplier){quality.push('Tedarikçi bilgisi eksik');actions.push('Mevcut tedarikçiyi doğrula')}
  if(p===null)quality.push('2025 üretim bilgisi eksik');
  if(!valid)quality.push('Tesis kimliği inceleme gerektiriyor');
  // Unknown values are not scored as zero potential. No predictive probabilities or monetary claims.
  rows.push({id,name:plant.name??'İsimsiz tesis',city:plant.city,scope:plant.scope,score:valid?score:null,reasons,actions,quality,latest:{visit:v?.date??null,sample:s?.date??null,trial:t?.date??null,offer:o?.date??null,sale:sold?.date??null},technical,production2025:p,productionMethod:c?.productionMethod??null,source:'https://app.notion.com/p/'+id});
 }
 rows.sort((a,b)=>(b.score??-1)-(a.score??-1)||a.id.localeCompare(b.id));
 return {schemaVersion:1,mode:'live_notion_radar',asOf,source:'notion_exact_facility_relations',weekly,stages,sourceCounts:{plants:sets.plants.length,visits:sets.visits.length,samples:sets.samples.length,trials:sets.trials.length,sales:sets.sales.length},overlaps:[['visits','samples'],['samples','trials'],['trials','offers'],['offers','sales']].map(([from,to])=>({from,to,overlap:overlap(from,to),chronological:chronology(from,to)})),conversion:null,conversionReason:'Fırsat/ürün bazında ortak dönüşüm kimliği doğrulanmadı; tesis örtüşmesi dönüşüm oranı değildir.',scoring:{version:1,meaning:'Takip önceliği, satış olasılığı değil; yalnız doğrulanmış tesisler puanlanır.'},rows,modelCalls:0,writes:0};
}
module.exports={radar};

},n=>n==='../scc-gateway/factory-context.cjs'?factory:n==='./analytics.cjs'?analytics:native(n));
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
 const {views:baseViews}=require('../scc-gateway/factory-context.cjs');
 const views={...baseViews,sales:'5f6b4107-d1c8-4eeb-af03-c709e4e80959'};const build=radarEngine.radar;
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
const {randomBytes,timingSafeEqual}=native('node:crypto');
function createRadarHandler({env=process.env,read=reader.readFactoryContext,now=Date.now}={}){
 let data=null,expires=0,pending=null;
 return async(req,res)=>{
  for(const [k,v] of Object.entries({'Cache-Control':'private, no-store','X-Content-Type-Options':'nosniff','Referrer-Policy':'no-referrer'}))res.setHeader(k,v);
  const finish=(status,body)=>res.status(status).json(body),host=req.headers.host,canonical=env.VERCEL_URL;
  if(env.VERCEL_ENV!=='preview'||host!==canonical||!/^scc-master-dashboard-integration-[a-z0-9-]+-aykutturgut19-5511\.vercel\.app$/.test(canonical||''))return finish(403,{ok:false,error:'preview_denied'});
  if(req.method==='GET'){const csrf=randomBytes(32).toString('hex');res.setHeader('Set-Cookie','__Host-sccradar='+csrf+'; Secure; HttpOnly; SameSite=Strict; Path=/; Max-Age=900');return finish(200,{csrf});}
  const token=req.headers['x-scc-csrf'],cookie=String(req.headers.cookie||'').match(/(?:^|;\s*)__Host-sccradar=([a-f0-9]{64})(?:;|$)/)?.[1];
  if(req.method!=='POST'||req.headers.origin!=='https://'+host||req.headers['sec-fetch-site']!=='same-origin'||!/^application\/json(?:\s*;|$)/i.test(req.headers['content-type']||'')||typeof token!=='string'||!cookie||!/^[a-f0-9]{64}$/.test(token)||!timingSafeEqual(Buffer.from(token),Buffer.from(cookie))||!req.body||typeof req.body!=='object'||Array.isArray(req.body)||Object.keys(req.body).length)return finish(403,{ok:false,error:'request_denied'});
  try{if(!data||now()>=expires){if(!pending)pending=(async()=>{const x=await read({env,logger:()=>{}});if(x?.mode!=='live_notion_radar'||!Array.isArray(x.rows))throw Error('invalid');data=x;expires=now()+120000;return x})().finally(()=>pending=null);await pending}return finish(200,data)}catch{return finish(502,{ok:false,error:'live_source_unavailable'})}
 };
}
module.exports=createRadarHandler();module.exports.createRadarHandler=createRadarHandler;
