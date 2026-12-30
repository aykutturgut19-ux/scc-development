'use strict';
(function(root,factory){
  const api=factory();
  if(typeof module==='object'&&module.exports) module.exports=api;
  if(root) root.SCCAtomTaskLedger=api;
})(typeof globalThis!=='undefined'?globalThis:(typeof window!=='undefined'?window:this),function(){
  const DB_NAME='scc_atom_task_ledger';
  const DB_VERSION=1;
  const TASKS='tasks';
  const EVENTS='events';
  function validateTask(task){
    if(!task||typeof task!=='object') throw new TypeError('task_required');
    if(typeof task.id!=='string'||!task.id.trim()) throw new TypeError('task_id_required');
    if(typeof task.prompt!=='string'||!task.prompt.trim()) throw new TypeError('task_prompt_required');
    if(task.state!=='held') throw new Error('only_held_tasks_may_be_recorded');
    if(task.modelCalls!==0||task.remoteQueued!==false||task.dispatched!==false||task.paidFallback!==false) throw new Error('unsafe_task_execution_flags');
    if(!Array.isArray(task.agents)) throw new TypeError('task_agents_required');
    return Object.freeze({
      id:task.id,
      prompt:task.prompt,
      agents:task.agents.slice(),
      state:'held',
      modelCalls:0,
      remoteQueued:false,
      dispatched:false,
      paidFallback:false,
      createdAt:Number.isFinite(task.createdAt)?task.createdAt:Date.now(),
      routeStatus:task.routeStatus||'classified_not_dispatched'
    });
  }
  function create(options){
    const indexedDB=options&&Object.prototype.hasOwnProperty.call(options,'indexedDB')?options.indexedDB:globalThis.indexedDB;
    if(!indexedDB) return Promise.reject(new Error('indexeddb_unavailable_no_persistence'));
    return new Promise((resolve,reject)=>{
      const request=indexedDB.open(DB_NAME,DB_VERSION);
      request.onupgradeneeded=()=>{
        const db=request.result;
        if(!db.objectStoreNames.contains(TASKS)) db.createObjectStore(TASKS,{keyPath:'id'});
        if(!db.objectStoreNames.contains(EVENTS)) db.createObjectStore(EVENTS,{autoIncrement:true});
      };
      request.onerror=()=>reject(request.error||new Error('ledger_open_failed'));
      request.onblocked=()=>reject(new Error('ledger_upgrade_blocked'));
      request.onsuccess=()=>{
        const db=request.result;
        db.onversionchange=()=>db.close();
        resolve(Object.freeze({
          append(task){
            let record;
            try{record=validateTask(task);}catch(error){return Promise.reject(error);}
            return new Promise((res,rej)=>{
              const tx=db.transaction([TASKS,EVENTS],'readwrite');
              const store=tx.objectStore(TASKS);
              const check=store.get(record.id);
              check.onsuccess=()=>{
                if(check.result){tx.abort();return;}
                store.add(record);
                tx.objectStore(EVENTS).add({type:'task_recorded',taskId:record.id,at:record.createdAt,state:record.state,modelCalls:0,remoteQueued:false,dispatched:false,paidFallback:false});
              };
              tx.oncomplete=()=>res(record);
              tx.onabort=()=>rej(tx.error||new Error('ledger_append_aborted'));
              tx.onerror=()=>rej(tx.error||new Error('ledger_append_failed'));
            });
          },
          list(){
            return new Promise((res,rej)=>{
              const tx=db.transaction([TASKS],'readonly');
              const request=tx.objectStore(TASKS).getAll();
              request.onsuccess=()=>res(request.result.sort((a,b)=>b.createdAt-a.createdAt));
              request.onerror=()=>rej(request.error||new Error('ledger_read_failed'));
            });
          },
          events(){
            return new Promise((res,rej)=>{
              const tx=db.transaction([EVENTS],'readonly');
              const request=tx.objectStore(EVENTS).getAll();
              request.onsuccess=()=>res(request.result);
              request.onerror=()=>rej(request.error||new Error('ledger_events_read_failed'));
            });
          },
          close(){db.close();}
        }));
      };
    });
  }
  return Object.freeze({version:1,create,validateTask});
});
