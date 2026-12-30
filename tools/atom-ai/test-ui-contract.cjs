'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm'),path=require('node:path');
class Element{
 constructor(tag='div'){this.tagName=tag;this.children=[];this.dataset={};this.handlers={};this.attributes={};this.value='';this.textContent='';this.className='';this.scrollHeight=10;this.scrollTop=0;this.classes=new Set();this.disabled=false;}
 append(...items){this.children.push(...items)}replaceChildren(...items){this.children=[...items]}addEventListener(name,fn){this.handlers[name]=fn}setAttribute(k,v){this.attributes[k]=v}focus(){this.focused=true}
 get classList(){return{add:x=>this.classes.add(x),remove:x=>this.classes.delete(x),contains:x=>this.classes.has(x),toggle:(x,v)=>{if(v===undefined){this.classes.has(x)?this.classes.delete(x):this.classes.add(x)}else v?this.classes.add(x):this.classes.delete(x)}}}
 click(){if(!this.disabled)this.handlers.click?.({target:this})}
}
(async()=>{
 const ids=['agent-preview','agent-grid','provider-grid','task-count','task-list','chat-feed','prompt','mascot','chat','backdrop','open-chat-main','close-chat','expand-chat','send','agent-select','clear-tasks','view-title','overview','agents','providers','tasks','development','audit'];
 const nodes=Object.fromEntries(ids.map(id=>[id,new Element()]));
 const navs=['overview','agents','providers','tasks','development','audit'].map(view=>{const e=new Element('button');e.dataset.view=view;return e;});
 const goto=new Element('button');goto.dataset.goto='agents';const suggestion=new Element('button');suggestion.dataset.prompt='CEM II/A-B TIPA DEIPA formülasyon incele';
 const listeners={};
 const document={body:new Element('body'),getElementById:id=>nodes[id]||null,createElement:tag=>new Element(tag),querySelectorAll:q=>q==='.view'?['overview','agents','providers','tasks','development','audit'].map(id=>nodes[id]):q==='.nav'?navs:q==='[data-goto]'?[goto]:q==='[data-prompt]'?[suggestion]:[],addEventListener:(name,fn)=>{listeners[name]=fn;}};
 const shared={tasks:[],records:[],eventLog:[],append:async task=>{if(shared.tasks.some(x=>x.id===task.id))throw Error('duplicate');shared.tasks.push(task);shared.eventLog.push({type:'task_recorded',taskId:task.id});return task;},appendRecord:async record=>{if(!shared.tasks.some(x=>x.id===record.taskId))throw Error('task_missing');shared.records.push(record);shared.eventLog.push({type:record.type+'_recorded',taskId:record.taskId});return record;},list:async()=>shared.tasks.slice().sort((a,b)=>b.createdAt-a.createdAt),listRecords:async()=>shared.records.slice()};
 const ledger={create:async()=>shared};
 const source=fs.readFileSync(path.join(__dirname,'atom.js'),'utf8');
 const phase4Html=fs.readFileSync(path.join(__dirname,'../examples/agency-agents/scc-master-dashboard-integration/phase4/atom/index.html'),'utf8');
 assert(phase4Html.includes('<strong>11</strong>'),'Phase 4 provider count must match inventory');
 const SCCAtomRouting=require('./routing-core.js'),SCCAtomTaskLifecycle=require('./task-lifecycle.js'),SCCAtomTaskContracts=require('./task-contracts.js');
 const phase4Routing=require('../examples/agency-agents/scc-master-dashboard-integration/phase4/atom/routing-core.js');
 assert.equal(SCCAtomRouting.routeTask('Bugün hava nasıl').status,'manager_review');
 assert.equal(SCCAtomRouting.routeTask('Bug düzelt').agents[0],'software_developer');
 assert.equal(SCCAtomRouting.routeTask('TIPA').agents[0],'chemical_expert');
 assert.equal(SCCAtomRouting.routeTask('SATIŞ').agents[0],'cement_sales');
 assert.equal(SCCAtomRouting.containsKeyword('bugün hava nasıl','bug'),false);
 assert.equal(SCCAtomRouting.containsKeyword('bug düzelt','bug'),true);
 assert.equal(phase4Routing.routeTask('Bugün hava nasıl').status,'manager_review');
 assert.equal(phase4Routing.routeTask('Bug düzelt').agents[0],'software_developer');
 assert.equal(fs.readFileSync(path.join(__dirname,'routing-core.js'),'utf8'),fs.readFileSync(path.join(__dirname,'../examples/agency-agents/scc-master-dashboard-integration/phase4/atom/routing-core.js'),'utf8'));
 vm.runInNewContext(source,{document,SCCAtomRouting,SCCAtomTaskLifecycle,SCCAtomTaskContracts,SCCAtomTaskLedger:ledger,setTimeout:fn=>fn()});
 const wait=()=>new Promise(resolve=>setImmediate(resolve));
 await wait();
 assert.equal(nodes['agent-grid'].children.length,6);assert.equal(nodes['provider-grid'].children.length,11);
 nodes.mascot.click();assert(document.body.classList.contains('chat-open'));assert.equal(nodes.chat.attributes['aria-hidden'],'false');
 nodes['agent-select'].value='ana_yonetici';nodes['agent-select'].handlers.change({target:{value:'ana_yonetici'}});
 nodes.prompt.value='CEM II/A-B için TIPA ve DEIPA formülasyonlarını karşılaştır';nodes.send.click();await wait();
 assert.equal(nodes['task-count'].textContent,'1');assert.match(nodes['task-list'].children[0].children[0].textContent,/güvenlik beklemesinde/);
 assert.equal(nodes['task-list'].children.length,1);
 const rendered=nodes['chat-feed'].children.at(-1).children.map(x=>x.textContent).join(' ');
 assert.match(rendered,/Chemical Intelligence Uzmanı/);assert.match(rendered,/Görev, Lore aktarım kaydı/);
 assert.equal(shared.records.filter(x=>x.taskId===shared.tasks[0].id).length,2);
 assert.equal(shared.records.find(x=>x.type==='audit_review').payload.reviewMode,'contract_only');
 assert.equal(shared.records.find(x=>x.type==='audit_review').payload.independent,false);
 nodes.prompt.value='satın alma sürecini değerlendir';nodes.send.click();await wait();
 const salesResult=nodes['chat-feed'].children.at(-1).children.map(x=>x.textContent).join(' ');assert.match(salesResult,/Cement Sales Uzmanı/);
 nodes.prompt.value='Bugün hava nasıl';nodes.send.click();await wait();
 const reviewTask=nodes['task-list'].children[0].children[0].textContent;assert.match(reviewTask,/Ana Yönetici incelemesi gerekli/);
 nodes['close-chat'].click();assert.equal(document.body.classList.contains('chat-open'),false);
 nodes.mascot.click();nodes.prompt.value='<script>alert(1)</script>';nodes.send.click();await wait();
 const userBubble=nodes['chat-feed'].children.filter(x=>x.className==='user-msg').at(-1);
 assert.equal(userBubble.textContent,'<script>alert(1)</script>');assert.equal(userBubble.children.length,0);
 assert.equal(nodes['clear-tasks'].disabled,true);
 console.log('ATOM_UI_INTERACTION_TESTS_PASS');
 assert.equal(SCCAtomRouting.routeTask('KPI mutabakatı').agents.includes('data_analyst'),true);
})().catch(error=>{console.error(error);process.exitCode=1;});
