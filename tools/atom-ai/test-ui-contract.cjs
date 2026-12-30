'use strict';
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const path = require('node:path');

class Element {
  constructor(tag='div') {
    this.tagName=tag; this.children=[]; this.dataset={}; this.handlers={};
    this.attributes={}; this.value=''; this.textContent=''; this.className='';
    this.scrollHeight=10; this.scrollTop=0; this.classes=new Set();
  }
  append(...items){this.children.push(...items);}
  replaceChildren(...items){this.children=[...items];}
  addEventListener(name,fn){this.handlers[name]=fn;}
  setAttribute(k,v){this.attributes[k]=v;}
  focus(){this.focused=true;}
  get classList(){return {
    add:x=>this.classes.add(x),
    remove:x=>this.classes.delete(x),
    contains:x=>this.classes.has(x),
    toggle:(x,v)=>{if(v===undefined){if(this.classes.has(x))this.classes.delete(x);else this.classes.add(x);}else if(v)this.classes.add(x);else this.classes.delete(x);}
  };}
  click(){if(this.handlers.click)this.handlers.click({target:this});}
}
const ids=['agent-preview','agent-grid','provider-grid','task-count','task-list','chat-feed','prompt','mascot','chat','backdrop','open-chat-main','close-chat','expand-chat','send','agent-select','clear-tasks','view-title','overview','agents','providers','tasks','development','audit'];
const nodes=Object.fromEntries(ids.map(id=>[id,new Element()]));
const navs=['overview','agents','providers','tasks','development','audit'].map(view=>{const e=new Element('button');e.dataset.view=view;return e;});
const goto=new Element('button');goto.dataset.goto='agents';
const suggestion=new Element('button');suggestion.dataset.prompt='CEM II/A-B TIPA DEIPA formülasyon incele';
const listeners={};
const document={
  body:new Element('body'),
  getElementById:id=>nodes[id]||null,
  createElement:tag=>new Element(tag),
  querySelectorAll:q=>q==='.view'?['overview','agents','providers','tasks','development','audit'].map(id=>nodes[id]):q==='.nav'?navs:q==='[data-goto]'?[goto]:q==='[data-prompt]'?[suggestion]:[],
  addEventListener:(name,fn)=>{listeners[name]=fn;}
};
const source=fs.readFileSync(path.join(__dirname,'atom.js'),'utf8');
const phase4Html=fs.readFileSync(path.join(__dirname,'../examples/agency-agents/scc-master-dashboard-integration/phase4/atom/index.html'),'utf8');
assert(phase4Html.includes('<strong>11</strong>'),'Phase 4 provider count must match the 11-provider inventory');
const SCCAtomRouting=require('./routing-core.js');
const SCCAtomTaskLifecycle=require('./task-lifecycle.js');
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
vm.runInNewContext(source,{document,SCCAtomRouting,SCCAtomTaskLifecycle,setTimeout:fn=>fn()});
assert.equal(nodes['agent-grid'].children.length,6);
assert.equal(nodes['provider-grid'].children.length,11);
nodes.mascot.click();
assert(document.body.classList.contains('chat-open'));
assert.equal(nodes.chat.attributes['aria-hidden'],'false');
nodes['agent-select'].value='ana_yonetici';
nodes['agent-select'].handlers.change({target:{value:'ana_yonetici'}});
nodes.prompt.value='CEM II/A-B için TIPA ve DEIPA formülasyonlarını karşılaştır';
nodes.send.click();
assert.equal(nodes['task-count'].textContent,1);
assert.match(nodes['task-list'].children[0].children[0].textContent,/güvenlik beklemesinde/);
assert.equal(nodes['task-list'].children.length,1);
const result=nodes['chat-feed'].children.at(-1);
const rendered=result.children.map(x=>x.textContent).join(' ');
assert.match(rendered,/Chemical Intelligence Uzmanı/);
assert.match(rendered,/Model çağrısı: 0/);
nodes.prompt.value='satın alma sürecini değerlendir';
nodes.send.click();
const salesResult=nodes['chat-feed'].children.at(-1).children.map(x=>x.textContent).join(' ');
assert.match(salesResult,/Cement Sales Uzmanı/);
nodes.prompt.value='Bugün hava nasıl';nodes.send.click();
const reviewTask=nodes['task-list'].children[0].children[0].textContent;
assert.match(reviewTask,/Ana Yönetici incelemesi gerekli/);
nodes['close-chat'].click();
assert.equal(document.body.classList.contains('chat-open'),false);
nodes.mascot.click();
nodes.prompt.value='<script>alert(1)</script>';
nodes.send.click();
const userBubble=nodes['chat-feed'].children.filter(x=>x.className==='user-msg').at(-1);
assert.equal(userBubble.textContent,'<script>alert(1)</script>');
assert.equal(userBubble.children.length,0);
console.log('ATOM_UI_INTERACTION_TESTS_PASS');

assert.equal(SCCAtomRouting.routeTask('KPI mutabakatı').agents.includes('data_analyst'),true);
