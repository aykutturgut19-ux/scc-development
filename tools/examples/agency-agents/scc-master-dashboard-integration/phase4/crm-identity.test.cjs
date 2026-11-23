'use strict';
const {test}=require('node:test'),assert=require('node:assert/strict'),rawHandler=require('./api/crm.js');const handler=(req,res)=>{process.env.SCC_CRM_ACCESS_TOKEN='offline-test-token';return rawHandler({...req,headers:{...req.headers,authorization:'Bearer offline-test-token'}},res)};
function res(){return {code:200,setHeader(){},status(n){this.code=n;return this},json(body){this.body=body;return this}}}
test('duplicate Notion pages with different query strings appear once',async t=>{
const old=global.fetch;global.fetch=async()=>({ok:true,json:async()=>({cards:[{key:'visits',items:[
{name:'Visit A',extra:'first',url:'https://app.notion.com/p/0123456789abcdef0123456789abcdef?x=1'},
{name:'Visit A renamed',extra:'second',url:'https://app.notion.com/p/0123456789abcdef0123456789abcdef?x=2'},
{name:'Visit B',extra:'third',url:'https://app.notion.com/p/aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa'}
]}]})});t.after(()=>global.fetch=old);
const r=res();await handler({method:'GET',query:{type:'visits'}},r);assert.equal(r.code,200);assert.equal(r.body.items.length,2);assert.equal(r.body.items[0].sourceId,'0123456789abcdef0123456789abcdef');assert.equal(r.body.items[0].date,null);assert.equal(r.body.items[0].url,'https://app.notion.com/p/0123456789abcdef0123456789abcdef');
});
test('invalid CRM type is rejected without a network call',async t=>{const old=global.fetch;let called=0;global.fetch=async()=>{called++;throw Error('network')};t.after(()=>global.fetch=old);const r=res();await handler({method:'GET',query:{type:'contacts'}},r);assert.equal(r.code,400);assert.equal(called,0);});

test('unsafe and unverified links are not returned as Notion URLs',async t=>{
 const old=global.fetch;global.fetch=async()=>({ok:true,json:async()=>({cards:[{key:'samples',items:[{name:'Sample',extra:'record',url:'https://app.notion.com/p/javascript:alert(1)'},{name:'Other',extra:'record',url:'https://evil.example/p/0123456789abcdef0123456789abcdef'}]}]})});t.after(()=>global.fetch=old);
 const r=res();await handler({method:'GET',query:{type:'samples'}},r);assert.equal(r.code,200);assert.equal(r.body.items.length,2);for(const x of r.body.items){assert.equal(x.url,'');assert.equal(x.sourceId,null);assert.equal(x.date,null);}
});

test('explicit valid activity date survives CRM API normalization',async t=>{
 const old=global.fetch;global.fetch=async()=>({ok:true,json:async()=>({cards:[{key:'trials',items:[{name:'Trial A',date:'2026-11-22',url:'https://app.notion.com/p/0123456789abcdef0123456789abcdef'},{name:'Trial B',activityDate:'2026-11-21',url:'https://app.notion.com/p/aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa'}]}]})});t.after(()=>global.fetch=old);
 const r=res();await handler({method:'GET',query:{type:'trials'}},r);assert.equal(r.code,200);assert.deepEqual(r.body.items.map(x=>x.date),['2026-11-22','2026-11-21']);
});
test('invalid and inferred dates are not silently accepted',async t=>{
 const old=global.fetch;global.fetch=async()=>({ok:true,json:async()=>({cards:[{key:'visits',items:[{name:'Visit A',date:'2026-02-30'},{name:'Visit B',extra:'Visited on 2026-11-21'},{name:'Visit C',date:'21.11.2026'}]}]})});t.after(()=>global.fetch=old);
 const r=res();await handler({method:'GET',query:{type:'visits'}},r);assert.equal(r.code,200);assert.deepEqual(r.body.items.map(x=>x.date),[null,null,null]);
});

test('different CRM records without Notion IDs are not merged by identical names',async t=>{
 const old=global.fetch;global.fetch=async()=>({ok:true,json:async()=>({cards:[{key:'visits',items:[{name:'Factory A',extra:'Meeting'},{name:'Factory A',extra:'Meeting'}]}]})});t.after(()=>global.fetch=old);
 const r=res();await handler({method:'GET',query:{type:'visits'}},r);assert.equal(r.code,200);assert.equal(r.body.items.length,2);assert.equal(r.body.items[0].sourceId,null);assert.equal(r.body.items[1].sourceId,null);
});

test('one malformed CRM row cannot break the complete activity feed',async t=>{
 const old=global.fetch;global.fetch=async()=>({ok:true,json:async()=>({cards:[{key:'samples',items:[null,42,'bad',[],{name:'Sample A',date:'2026-11-20',url:'https://app.notion.com/p/0123456789abcdef0123456789abcdef'},{name:'Sample B',date:'2026-11-21',url:'https://app.notion.com/p/aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa'}]}]})});t.after(()=>global.fetch=old);
 const r=res();await handler({method:'GET',query:{type:'samples'}},r);assert.equal(r.code,200);assert.deepEqual(r.body.items.map(x=>x.name),['Sample A','Sample B']);
});

test('duplicate Notion page keeps newest valid dated version',async t=>{
 const old=global.fetch;global.fetch=async()=>({ok:true,json:async()=>({cards:[{key:'visits',items:[
 {name:'Factory A old',date:'2026-11-19',url:'https://app.notion.com/p/0123456789abcdef0123456789abcdef'},
 {name:'Factory A new',date:'2026-11-22',url:'https://app.notion.com/p/0123456789abcdef0123456789abcdef?updated=1'},
 {name:'Factory A invalid',date:'2026-02-30',url:'https://app.notion.com/p/0123456789abcdef0123456789abcdef?updated=2'}
 ]}]})});t.after(()=>global.fetch=old);
 const r=res();await handler({method:'GET',query:{type:'visits'}},r);assert.equal(r.code,200);assert.equal(r.body.items.length,1);assert.equal(r.body.items[0].date,'2026-11-22');assert.equal(r.body.items[0].name,'Factory A new');
});

test('CRM quality counters reconcile source rows with retained activities',async t=>{
 const old=global.fetch;global.fetch=async()=>({ok:true,json:async()=>({cards:[{key:'visits',items:[
 null,{name:'Factory A',date:'2026-11-20',url:'https://app.notion.com/p/0123456789abcdef0123456789abcdef'},
 {name:'Factory A updated',date:'2026-11-22',url:'https://app.notion.com/p/0123456789abcdef0123456789abcdef'},
 {name:'Factory B',date:'2026-11-21'}
 ]}]})});t.after(()=>global.fetch=old);
 const r=res();await handler({method:'GET',query:{type:'visits'}},r);assert.equal(r.code,200);
 assert.deepEqual(r.body.quality,{sourceRows:4,returnedRows:2,skippedInvalid:1,mergedDuplicates:1,datedRows:2,undatedRows:0,dateCoveragePercent:100});
 assert.equal(r.body.items[0].name,'Factory A updated');
});

test('CRM date coverage reports missing dates without inventing values',async t=>{
 const old=global.fetch;global.fetch=async()=>({ok:true,json:async()=>({cards:[{key:'trials',items:[
 {name:'Trial A',date:'2026-11-20'},{name:'Trial B',date:'2026-11-21'},{name:'Trial C',extra:'date unknown'}
 ]}]})});t.after(()=>global.fetch=old);
 const r=res();await handler({method:'GET',query:{type:'trials'}},r);assert.equal(r.code,200);
 assert.equal(r.body.quality.datedRows,2);assert.equal(r.body.quality.undatedRows,1);
 assert.equal(r.body.quality.dateCoveragePercent,67);assert.equal(r.body.items[2].date,null);
});

test('latest three activity field sorts real dates while preserving all CRM records',async t=>{
 const old=global.fetch;global.fetch=async()=>({ok:true,json:async()=>({cards:[{key:'visits',items:[
 {name:'Old',date:'2026-11-01'}, {name:'Unknown'}, {name:'Newest',date:'2026-11-20'},
 {name:'Third',date:'2026-11-10'}, {name:'Second',date:'2026-11-18'}
 ]}]})});t.after(()=>global.fetch=old);
 const r=res();await handler({method:'GET',query:{type:'visits'}},r);
 assert.equal(r.code,200);assert.equal(r.body.items.length,5);
 assert.deepEqual(r.body.recent.map(x=>x.name),['Newest','Second','Third']);
 assert.equal(r.body.quality.undatedRows,1);
});

test('dashboard calendar consumes normalized visit date rather than note text',()=>{
 const fs=require('node:fs'),path=require('node:path');
 const html=fs.readFileSync(path.join(__dirname,'index.html'),'utf8');
 assert.match(html,/data\.items\.filter\(x=>typeof x\.date==='string'/);
 assert.match(html,/map\(x=>\(\{date:x\.date,name:/);
 assert.doesNotMatch(html,/String\(x\.extra\|\|''\)\.match/);
});

test('actual Notion direct page URLs normalize and deduplicate with /p/ links',async t=>{
 const old=global.fetch;global.fetch=async()=>({ok:true,json:async()=>({cards:[{key:'visits',items:[
 {name:'Notion direct',date:'2026-11-20',url:'https://app.notion.com/67522dadc33a826f958e81c4a7e784e0'},
 {name:'Notion p link',date:'2026-11-18',url:'https://app.notion.com/p/67522dadc33a826f958e81c4a7e784e0?pvs=204'},
 {name:'Other',date:'2026-11-18',url:'https://app.notion.com/4b722dadc33a8371a0f481454442dee9'}
 ]}]})});t.after(()=>global.fetch=old);
 const r=res();await handler({method:'GET',query:{type:'visits'}},r);
 assert.equal(r.code,200);assert.equal(r.body.items.length,2);
 assert.equal(r.body.items[0].sourceId,'67522dadc33a826f958e81c4a7e784e0');
 assert.equal(r.body.items[0].url,'https://app.notion.com/p/67522dadc33a826f958e81c4a7e784e0');
 assert.equal(r.body.items[0].date,'2026-11-20');
 assert.equal(r.body.quality.mergedDuplicates,1);
 assert.equal(r.body.items[1].sourceId,'4b722dadc33a8371a0f481454442dee9');
});

test('dashboard displays three cross-module CRM activities with safe Notion links',()=>{
 const fs=require('node:fs'),path=require('node:path');
 const html=fs.readFileSync(path.join(__dirname,'index.html'),'utf8');
 assert.match(html,/id="sccRecentActivities"/);
 assert.match(html,/id="sccRecentList"/);
 assert.match(html,/good\.flatMap\(x=>x\.value\)/);
 assert.match(html,/slice\(0,3\)/);
 assert.match(html,/link\.rel='noopener noreferrer'/);
 assert.match(html,/status\.textContent='CRM aktiviteleri yüklenemedi/);
});

test('monthly calendar includes visits, samples and industrial trials with labeled entries',()=>{
 const fs=require('node:fs'),path=require('node:path');
 const html=fs.readFileSync(path.join(__dirname,'index.html'),'utf8');
 assert.match(html,/Çalışma Takvimim · Tüm CRM Aktiviteleri/);
 assert.match(html,/const sources=\[\['visits','Ziyaret'\],\['samples','Numune'\],\['trials','Deneme'\]\]/);
 assert.match(html,/events=good\.flatMap\(x=>x\.value\);render\(\)/);
 assert.match(html,/box\.textContent=item\.label\+' · '\+item\.name/);
});

test('all inline dashboard JavaScript blocks compile without syntax errors',()=>{
 const fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
 const html=fs.readFileSync(path.join(__dirname,'index.html'),'utf8');
 const scripts=[...html.matchAll(/<script(?:\s[^>]*)?>([\s\S]*?)<\/script>/gi)];
 assert.ok(scripts.length>0,'dashboard should have inline scripts');
 for(let i=0;i<scripts.length;i++)assert.doesNotThrow(()=>new vm.Script(scripts[i][1],{filename:'dashboard-script-'+i+'.js'}));
});
test('latest-three widget calls all modules and never injects CRM text as HTML',()=>{
 const fs=require('node:fs'),path=require('node:path');
 const html=fs.readFileSync(path.join(__dirname,'index.html'),'utf8');
 const start=html.indexOf('<section id="sccRecentActivities"'),end=html.indexOf('<section id="crmWorkspace"');
 assert.ok(start>=0&&end>start,'recent widget must precede CRM workspace');
 const widget=html.slice(start,end);
 for(const type of ['visits','samples','trials'])assert.ok(widget.includes("'"+type+"'"));
 assert.match(widget,/name\.textContent=item\.name\|\|item\.label/);
 assert.match(widget,/link\.rel='noopener noreferrer'/);
 assert.doesNotMatch(widget,/innerHTML\s*=/);
 assert.match(widget,/button\.addEventListener\('click',load\)/);
});
test('CRM calendar has explicit failure fallback and valid date-only filtering',()=>{
 const fs=require('node:fs'),path=require('node:path');
 const html=fs.readFileSync(path.join(__dirname,'index.html'),'utf8');
 assert.match(html,/CRM takvimi yüklenemedi/);
 assert.match(html,/typeof x\.date==='string'/);
 assert.match(html,/events=good\.flatMap\(x=>x\.value\)/);
});

test('one failing CRM module does not hide other calendar or recent records',()=>{
 const fs=require('node:fs'),path=require('node:path');
 const html=fs.readFileSync(path.join(__dirname,'index.html'),'utf8');
 const widget=html.slice(html.indexOf('<section id="sccRecentActivities"'),html.indexOf('<section id="crmWorkspace"'));
 const calendar=html.slice(html.indexOf('async function loadEvents(){'));
 assert.match(widget,/Promise\.allSettled\(types\.map/);
 assert.match(widget,/good\.flatMap\(x=>x\.value\)/);
 assert.match(widget,/Eksik kaynak:/);
 assert.match(calendar,/Promise\.allSettled\(sources\.map/);
 assert.match(calendar,/events=good\.flatMap\(x=>x\.value\)/);
 assert.match(calendar,/if\(!good\.length\)throw Error/);
});

test('calendar day opens only validated Notion page links with safe target',()=>{
 const fs=require('node:fs'),path=require('node:path');
 const html=fs.readFileSync(path.join(__dirname,'index.html'),'utf8');
 const calendar=html.slice(html.indexOf('const months=['),html.indexOf('render();loadEvents()})();'));
 assert.match(calendar,/url:x\.url\|\|''/);
 assert.match(calendar,/if\(item\.url&&\/\^https:/);
 assert.match(calendar,/link\.href=item\.url/);
 assert.match(calendar,/link\.rel='noopener noreferrer'/);
 assert.match(calendar,/link\.textContent='Notion kaydını aç'/);
});

test('calendar reload refreshes live CRM data while preserving month and day selection',()=>{
 const fs=require('node:fs'),path=require('node:path');
 const html=fs.readFileSync(path.join(__dirname,'index.html'),'utf8');
 const calendar=html.slice(html.indexOf('id="calendarWorkspace"'),html.indexOf('</section></main>'));
 assert.match(calendar,/id="sccCalReload"/);
 assert.match(html,/getElementById\('sccCalReload'\)\.addEventListener\('click',loadEvents\)/);
 assert.match(html,/reload\.disabled=true/);
 assert.match(html,/reload\.disabled=false/);
 assert.match(html,/reload\.textContent='Yükleniyor…'/);
 assert.doesNotMatch(html,/async function loadEvents\(\)\{[^}]*shown=new Date/);
});

test('calendar activity filters update both daily details and month counters',()=>{
 const fs=require('node:fs'),path=require('node:path');
 const html=fs.readFileSync(path.join(__dirname,'index.html'),'utf8');
 for(const filter of ['all','visits','samples','trials'])assert.match(html,new RegExp('data-filter="'+filter+'"'));
 assert.match(html,/activeFilter="all"/);
 assert.match(html,/e\.date===iso\(selected\)&&\(activeFilter==="all"\|\|e\.type===activeFilter\)/);
 assert.match(html,/events\.filter\(e=>activeFilter==="all"\|\|e\.type===activeFilter\)/);
 assert.match(html,/button\.setAttribute\('aria-pressed',String\(button===b\)\)/);
 assert.match(html,/label,type,url:x\.url\|\|''/);
});

test('calendar exposes persistent per-module synchronization health',()=>{
 const fs=require('node:fs'),path=require('node:path');
 const html=fs.readFileSync(path.join(__dirname,'index.html'),'utf8');
 assert.match(html,/id="sccCalSyncStatus" role="status" aria-live="polite"/);
 assert.match(html,/sync\.textContent=\(missing\.length\?'⚠ Kısmi senkronizasyon':'✓ Senkronizasyon başarılı'\)/);
 assert.match(html,/all\[i\]\.status==='fulfilled'\?all\[i\]\.value\.length:'erişilemedi'/);
 assert.match(html,/Son kontrol:/);
 assert.match(html,/sync\.textContent='⚠ CRM kaynaklarına erişilemedi/);
 assert.doesNotMatch(html,/detail\.prepend\(note\)/);
});

test('calendar total CRM outage preserves previous records and marks them stale',()=>{
 const fs=require('node:fs'),path=require('node:path');
 const html=fs.readFileSync(path.join(__dirname,'index.html'),'utf8');
 assert.match(html,/if\(events\.length\)\{render\(\);sync\.textContent\+=' · Önceki kayıtlar gösteriliyor \(güncel değil\)'\}/);
 assert.match(html,/else\{detail\.textContent='CRM takvimi yüklenemedi\. Notion bağlantısını kullanabilirsiniz\.'\}/);
});

test('CRM endpoint rejects unauthenticated and wrong-token requests before fetching Atlas',async t=>{
 const old=global.fetch,prior=process.env.SCC_CRM_ACCESS_TOKEN;let called=0;
 global.fetch=async()=>{called++;throw Error('must not fetch')};
 process.env.SCC_CRM_ACCESS_TOKEN='offline-test-token';
 t.after(()=>{global.fetch=old;if(prior===undefined)delete process.env.SCC_CRM_ACCESS_TOKEN;else process.env.SCC_CRM_ACCESS_TOKEN=prior});
 for(const headers of [{},{authorization:'Bearer wrong-token'}]){
  const r=res();await rawHandler({method:'GET',query:{type:'visits'},headers},r);
  assert.equal(r.code,401);assert.equal(r.body.error,'unauthorized');
 }
 assert.equal(called,0);
});
test('CRM endpoint fails closed when secret is not configured',async t=>{
 const prior=process.env.SCC_CRM_ACCESS_TOKEN;delete process.env.SCC_CRM_ACCESS_TOKEN;
 t.after(()=>{if(prior===undefined)delete process.env.SCC_CRM_ACCESS_TOKEN;else process.env.SCC_CRM_ACCESS_TOKEN=prior});
 const r=res();await rawHandler({method:'GET',query:{type:'visits'},headers:{authorization:'Bearer any'}},r);
 assert.equal(r.code,401);
});
test('dashboard never embeds CRM access token in source and sends bearer header',()=>{
 const fs=require('node:fs'),path=require('node:path');
 const html=fs.readFileSync(path.join(__dirname,'index.html'),'utf8');
 assert.match(html,/window\.sccCrmAuthHeaders=function/);
 assert.match(html,/headers:window\.sccCrmAuthHeaders\(\)/);
 assert.match(html,/window\.prompt\('SCC CRM erişim anahtarını girin/);
 assert.doesNotMatch(html,/offline-test-token/);
});
