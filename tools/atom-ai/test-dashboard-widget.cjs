'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm'),path=require('node:path');
class E{constructor(tag='div'){this.tagName=tag;this.children=[];this.handlers={};this.attributes={};this.classes=new Set();this.value='';this.textContent='';this.className='';this.id='';this.scrollTop=0;this.disabled=false;}append(...x){this.children.push(...x)}setAttribute(k,v){this.attributes[k]=v}addEventListener(k,f){this.handlers[k]=f}focus(){}get classList(){return{add:x=>this.classes.add(x),remove:x=>this.classes.delete(x),contains:x=>this.classes.has(x),toggle:(x,v)=>{if(v===undefined){this.classes.has(x)?this.classes.delete(x):this.classes.add(x)}else v?this.classes.add(x):this.classes.delete(x)}}}click(){if(!this.disabled)this.handlers.click?.({target:this})}}
function sharedStore(){const tasks=[],records=[],events=[];return{tasks,records,events,append:async t=>{if(tasks.some(x=>x.id===t.id))throw Error('duplicate');tasks.push(t);events.push({type:'task_recorded',taskId:t.id});return t;},appendRecord:async r=>{if(!tasks.some(x=>x.id===r.taskId))throw Error('task_missing');records.push(r);events.push({type:r.type+'_recorded',taskId:r.taskId});return r;},list:async()=>tasks.slice().sort((a,b)=>b.createdAt-a.createdAt),listRecords:async id=>records.filter(x=>!id||x.taskId===id).slice()};}
function boot(shared,embedded=false,search=''){const nodes=[],body=new E('body'),document={body,head:new E('head'),createElement:t=>{const e=new E(t);nodes.push(e);return e},getElementById:id=>nodes.find(x=>x.id===id)||null,addEventListener(k,f){this.handlers??={};this.handlers[k]=f}},window={location:{search,href:'https://preview.invalid/'},SCCAtomTaskLedger:{create:async()=>shared},SCCAtomTaskContracts:require('./task-contracts.js')};window.parent=embedded?{}:window;window.SCCAtomRouting=require('./routing-core.js');window.SCCAtomTaskLifecycle=require('./task-lifecycle.js');vm.runInNewContext(fs.readFileSync(path.join(__dirname,'dashboard-widget.js'),'utf8'),{window,document,URLSearchParams,URL});return{nodes,document,window};}
(async()=>{
 const shared=sharedStore(),s=boot(shared),find=cls=>s.nodes.find(x=>x.className===cls),launcher=find('scc-atom-launcher'),panel=find('scc-atom-panel'),wait=()=>new Promise(resolve=>setImmediate(resolve));
 assert(launcher&&panel);await wait();launcher.click();assert(panel.classList.contains('is-open'));assert.equal(panel.attributes['aria-hidden'],'false');
 const select=s.nodes.find(x=>x.tagName==='select');assert.equal(select.children.length,7);select.value='ana_yonetici';const input=s.nodes.find(x=>x.tagName==='textarea');input.value='CEM II/A-B için TIPA ve DEIPA formülasyonlarını karşılaştır';find('scc-atom-input-row').children[1].click();await wait();
 assert.equal(s.window.SCCAtomWidget.taskCount(),1);assert.equal(Array.from(s.window.SCCAtomWidget.taskStates()).join(','),'held');
 const result=find('scc-atom-result');assert.match(result.children[1].textContent,/Chemical Intelligence Uzmanı/);assert.match(result.children[2].textContent,/Görev \+ Lore \+ contract-only denetim raporu/);
 assert.equal(shared.records.filter(x=>x.taskId===shared.tasks[0].id).length,2);
 assert.equal(shared.records.find(x=>x.type==='audit_review').payload.reviewMode,'contract_only');
 assert.equal(shared.records.find(x=>x.type==='audit_review').payload.independent,false);
 input.value='satın alma sürecini değerlendir';find('scc-atom-input-row').children[1].click();await wait();
 const salesResult=s.nodes.filter(x=>x.className==='scc-atom-result').at(-1);assert.match(salesResult.children[1].textContent,/Cement Sales Uzmanı/);
 input.value='Bilinmeyen bir konuda yardım';find('scc-atom-input-row').children[1].click();await wait();
 const reviewResult=s.nodes.filter(x=>x.className==='scc-atom-result').at(-1);assert.match(reviewResult.children[0].textContent,/incelemesi gerekli/);assert.match(reviewResult.children[2].textContent,/Görev \+ Lore/);
 input.value='<img src=x onerror=alert(1)>';find('scc-atom-input-row').children[1].click();await wait();
 const user=s.nodes.filter(x=>x.className==='scc-atom-message scc-atom-user').at(-1);assert.equal(user.textContent,'<img src=x onerror=alert(1)>');assert.equal(user.children.length,0);
 assert.equal((await shared.list()).length,4);assert.equal((await shared.listRecords()).length,8);
 s.document.handlers.keydown?.({key:'Escape'});assert.equal(panel.classList.contains('is-open'),false);assert.equal(panel.attributes['aria-hidden'],'true');
 assert.equal(boot(shared,true,'?embed=map').nodes.some(x=>x.id==='scc-atom-root'),false);
 console.log('ATOM_WIDGET_CONTRACT_PASS');
})().catch(error=>{console.error(error);process.exitCode=1;});
