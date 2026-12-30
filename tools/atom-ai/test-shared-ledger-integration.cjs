'use strict';
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const Ledger=require('./task-ledger.js');
const root=__dirname;
const stores={tasks:new Map(),events:[],records:new Map()};
function fakeIndexedDB(){
 const db={version:0,objectStoreNames:{contains:name=>Object.prototype.hasOwnProperty.call(stores,name)},createObjectStore(name){if(!stores[name])stores[name]=name==='events'?[]:new Map();return{};},close(){}};
 db.transaction=(names)=>{
  let pending=0,ready=false,finished=false,aborted=false;
  const tx={error:null,objectStore(name){if(!names.includes(name))throw Error('store_not_in_transaction');const data=stores[name];const request=(fn)=>{const r={result:undefined,error:null};pending++;queueMicrotask(()=>{if(aborted)return;try{r.result=fn();r.onsuccess?.();}catch(error){r.error=error;tx.error=error;r.onerror?.();tx.abort();}finally{pending--;complete();}});return r;};return{
   get:key=>request(()=>data instanceof Map?data.get(key):undefined),
   add:value=>request(()=>{if(data instanceof Map){if(data.has(value.id))throw Error('duplicate_key');data.set(value.id,value);return value.id;}data.push(value);return data.length;}),
   getAll:()=>request(()=>data instanceof Map?Array.from(data.values()):data.slice())
  };},abort(){if(aborted)return;aborted=true;queueMicrotask(()=>tx.onabort?.());}};
  function complete(){if(ready&&pending===0&&!finished&&!aborted){finished=true;queueMicrotask(()=>tx.oncomplete?.());}}
  queueMicrotask(()=>{ready=true;complete();});return tx;
 };
 return{open(name,version){const request={result:db,error:null};queueMicrotask(()=>{if(db.version<version){db.version=version;request.onupgradeneeded?.();}request.onsuccess?.();});return request;}};
}
(async()=>{
 const channels=new Map();
 class FakeBroadcastChannel{constructor(name){this.name=name;this.listeners=new Set();if(!channels.has(name))channels.set(name,new Set());channels.get(name).add(this);}addEventListener(type,fn){if(type==='message')this.listeners.add(fn);}removeEventListener(type,fn){this.listeners.delete(fn);}postMessage(data){for(const peer of channels.get(this.name)||[])if(peer!==this)queueMicrotask(()=>peer.listeners.forEach(fn=>fn({data})));}close(){channels.get(this.name)?.delete(this);}}
 global.window={BroadcastChannel:FakeBroadcastChannel};
 const idb=fakeIndexedDB();
 const a=await Ledger.create({indexedDB:idb});
 const b=await Ledger.create({indexedDB:idb});
 let crossTabNotice=null;b.subscribe(message=>{crossTabNotice=message;});
 const task={id:'ATOM-SHARED-1',prompt:'Shared ledger integration',agents:['chemical_expert'],state:'held',modelCalls:0,remoteQueued:false,dispatched:false,paidFallback:false,domain:'chemical_intelligence',dataBoundary:'chemical_only'};
 await a.append(task);
 await new Promise(resolve=>setImmediate(resolve));
 assert.equal(crossTabNotice?.taskId,task.id,'other open ledger client must receive a change notification');
 assert.equal((await b.list()).length,1,'second UI client must read the first client task');
 const lore={schemaVersion:1,taskId:task.id,recordedAt:new Date().toISOString(),domain:'chemical_intelligence',eventType:'task_held',decision:'Held',rationale:'No execution permission.',sourceRefs:['local-task:'+task.id],evidence:[{ref:'local-task:'+task.id,kind:'user_input',claim:'User task.',verification:'unverified'}],outcome:'Persisted locally; not executed.',nextActions:['Add source evidence'],provenance:{actor:'test',tool:'test-shared-ledger-integration',artifactVersion:'2'},sensitivity:'internal'};
 await b.appendRecord({id:'LORE-'+task.id,type:'lore_handoff',taskId:task.id,payload:lore});
 const audit={schemaVersion:1,reviewId:'AUD-'+task.id,taskId:task.id,reviewerAgentId:'audit_contract',independent:false,reviewMode:'contract_only',checks:['source_integrity','authorization','cost_and_quota','data_boundary','test_evidence','lore_traceability'].map(area=>({area,status:'blocked',evidenceRefs:['test:'+task.id]})),findings:['Evidence incomplete.'],verdict:'blocked',executionAllowed:false,reviewedAt:new Date().toISOString()};
 await a.appendRecord({id:'AUD-'+task.id,type:'audit_review',taskId:task.id,payload:audit});
 const reloaded=await Ledger.create({indexedDB:idb});
 assert.equal(typeof reloaded.subscribe,'function','ledger must expose cross-tab change subscription');
 const records=await reloaded.listRecords(task.id);
 assert.deepEqual(records.map(x=>x.type).sort(),['audit_review','lore_handoff']);
 assert(records.every(x=>x.payload.taskId===task.id),'Lore and audit must share taskId');
 const events=await reloaded.events();
 assert.deepEqual(events.map(x=>x.type),['task_recorded','lore_handoff_recorded','audit_review_recorded']);
 assert.throws(()=>Ledger.validateRecord({id:'bad',type:'unknown',taskId:task.id,payload:{}}),/unsupported_ledger_record_type/);
 const atom=fs.readFileSync(path.join(root,'atom.js'),'utf8');
 const widget=fs.readFileSync(path.join(root,'dashboard-widget.js'),'utf8');
 assert(atom.includes('SCCAtomTaskLedger.create()')&&atom.includes('state.ledger.appendRecord')&&atom.includes('ledger.subscribe?.'));
 assert(widget.includes("loadDependency('task-ledger.js'")&&widget.includes('ledger.appendRecord')&&widget.includes('ledger.subscribe?.'));
 for(const htmlPath of ['index.html','../examples/agency-agents/scc-master-dashboard-integration/phase4/atom/index.html']){
  const html=fs.readFileSync(path.join(root,htmlPath),'utf8');
  assert(html.includes('task-ledger.js')&&html.includes('task-contracts.js'),htmlPath+' must load common ledger and contracts');
 }
 console.log('ATOM_SHARED_LEDGER_LORE_AUDIT_INTEGRATION_PASS');
})().catch(error=>{console.error(error);process.exitCode=1;});
