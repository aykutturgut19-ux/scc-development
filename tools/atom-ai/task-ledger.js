'use strict';
(function(root,factory){
  const api=factory();
  if(typeof module==='object'&&module.exports) module.exports=api;
  if(root) root.SCCAtomTaskLedger=api;
})(typeof globalThis!=='undefined'?globalThis:(typeof window!=='undefined'?window:this),function(){
  const DB_NAME='scc_atom_task_ledger';
  const DB_VERSION=2;
  const TASKS='tasks',EVENTS='events',RECORDS='records';
  const eventTypes=['task_recorded','lore_handoff_recorded','audit_review_recorded'];
  function validateTask(task){
    if(!task||typeof task!=='object') throw new TypeError('task_required');
    if(typeof task.id!=='string'||!task.id.trim()) throw new TypeError('task_id_required');
    if(typeof task.prompt!=='string'||!task.prompt.trim()) throw new TypeError('task_prompt_required');
    if(task.state!=='held') throw new Error('only_held_tasks_may_be_recorded');
    if(task.modelCalls!==0||task.remoteQueued!==false||task.dispatched!==false||task.paidFallback!==false) throw new Error('unsafe_task_execution_flags');
    if(!Array.isArray(task.agents)) throw new TypeError('task_agents_required');
    return Object.freeze({
      id:task.id,prompt:task.prompt,agents:task.agents.slice(),state:'held',
      modelCalls:0,remoteQueued:false,dispatched:false,paidFallback:false,
      createdAt:Number.isFinite(task.createdAt)?task.createdAt:Date.now(),
      routeStatus:task.routeStatus||'classified_not_dispatched',
      domain:task.domain||'assurance',dataBoundary:task.dataBoundary||'cross_domain_read_only'
    });
  }
  function validateRecord(record){
    if(!record||typeof record!=='object') throw new TypeError('record_required');
    if(!['lore_handoff','audit_review'].includes(record.type)) throw new Error('unsupported_ledger_record_type');
    if(typeof record.id!=='string'||!record.id.trim()) throw new TypeError('record_id_required');
    if(typeof record.taskId!=='string'||!record.taskId.trim()) throw new TypeError('record_task_id_required');
    if(!record.payload||typeof record.payload!=='object') throw new TypeError('record_payload_required');
    const p=record.payload;
    if(p.taskId!==record.taskId) throw new Error('record_payload_task_id_mismatch');
    if(record.type==='lore_handoff'){
      if(p.schemaVersion!==1||!Number.isFinite(Date.parse(p.recordedAt))||!Array.isArray(p.sourceRefs)||p.sourceRefs.length<1||!Array.isArray(p.evidence)||!Array.isArray(p.nextActions)||!p.provenance||!p.provenance.actor||!p.provenance.tool||!p.provenance.artifactVersion) throw new Error('lore_handoff_payload_invalid');
    }else{
      const required=['source_integrity','authorization','cost_and_quota','data_boundary','test_evidence','lore_traceability'];
      const areas=new Set(Array.isArray(p.checks)?p.checks.map(x=>x.area):[]);
      const identityValid=p.reviewMode==='contract_only'?p.reviewerAgentId==='audit_contract'&&p.independent===false:p.reviewMode==='live_independent'&&p.reviewerAgentId==='independent_auditor'&&p.independent===true;
      if(p.schemaVersion!==1||!identityValid||p.executionAllowed!==false||!['accepted','rejected','blocked'].includes(p.verdict)||!Number.isFinite(Date.parse(p.reviewedAt))||!Array.isArray(p.findings)||required.some(x=>!areas.has(x))) throw new Error('audit_review_payload_invalid');
    }
    return Object.freeze({id:record.id,type:record.type,taskId:record.taskId,createdAt:Number.isFinite(record.createdAt)?record.createdAt:Date.now(),payload:record.payload});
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
        if(!db.objectStoreNames.contains(RECORDS)) db.createObjectStore(RECORDS,{keyPath:'id'});
      };
      request.onerror=()=>reject(request.error||new Error('ledger_open_failed'));
      request.onblocked=()=>reject(new Error('ledger_upgrade_blocked'));
      request.onsuccess=()=>{
        const db=request.result;db.onversionchange=()=>db.close();
        let channel=null;try{if(typeof window!=='undefined'&&typeof window.BroadcastChannel==='function')channel=new window.BroadcastChannel(DB_NAME+'_v2');}catch{}
        const notify=message=>{try{channel?.postMessage(message);}catch{}};
        resolve(Object.freeze({
          append(task){
            let record;try{record=validateTask(task);}catch(error){return Promise.reject(error);}
            return new Promise((res,rej)=>{
              const tx=db.transaction([TASKS,EVENTS],'readwrite'),store=tx.objectStore(TASKS),check=store.get(record.id);
              check.onsuccess=()=>{if(check.result){tx.abort();return;}store.add(record);tx.objectStore(EVENTS).add({type:'task_recorded',taskId:record.id,at:record.createdAt,state:record.state,modelCalls:0,remoteQueued:false,dispatched:false,paidFallback:false});};
              tx.oncomplete=()=>{notify({type:'ledger_changed',taskId:record.id,recordType:'task'});res(record);};tx.onabort=()=>rej(tx.error||new Error('ledger_append_aborted'));tx.onerror=()=>rej(tx.error||new Error('ledger_append_failed'));
            });
          },
          appendRecord(input){
            let record;try{record=validateRecord(input);}catch(error){return Promise.reject(error);}
            return new Promise((res,rej)=>{
              const tx=db.transaction([TASKS,EVENTS,RECORDS],'readwrite');
              const taskRequest=tx.objectStore(TASKS).get(record.taskId);
              taskRequest.onsuccess=()=>{
                if(!taskRequest.result){tx.abort();return;}
                const records=tx.objectStore(RECORDS),existing=records.get(record.id);
                existing.onsuccess=()=>{if(existing.result){tx.abort();return;}records.add(record);tx.objectStore(EVENTS).add({type:record.type==='lore_handoff'?'lore_handoff_recorded':'audit_review_recorded',taskId:record.taskId,recordId:record.id,at:record.createdAt});};
              };
              tx.oncomplete=()=>{notify({type:'ledger_changed',taskId:record.taskId,recordType:record.type});res(record);};tx.onabort=()=>rej(tx.error||new Error('ledger_record_append_aborted'));tx.onerror=()=>rej(tx.error||new Error('ledger_record_append_failed'));
            });
          },
          list(){return new Promise((res,rej)=>{const tx=db.transaction([TASKS],'readonly'),request=tx.objectStore(TASKS).getAll();request.onsuccess=()=>res(request.result.sort((a,b)=>b.createdAt-a.createdAt));request.onerror=()=>rej(request.error||new Error('ledger_read_failed'));});},
          events(){return new Promise((res,rej)=>{const tx=db.transaction([EVENTS],'readonly'),request=tx.objectStore(EVENTS).getAll();request.onsuccess=()=>res(request.result);request.onerror=()=>rej(request.error||new Error('ledger_events_read_failed'));});},
          listRecords(taskId){return new Promise((res,rej)=>{const tx=db.transaction([RECORDS],'readonly'),request=tx.objectStore(RECORDS).getAll();request.onsuccess=()=>res(request.result.filter(x=>!taskId||x.taskId===taskId).sort((a,b)=>a.createdAt-b.createdAt));request.onerror=()=>rej(request.error||new Error('ledger_records_read_failed'));});},
          subscribe(listener){if(!channel||typeof listener!=='function')return()=>{};const handler=event=>listener(event.data);channel.addEventListener('message',handler);return()=>channel.removeEventListener('message',handler);},
          close(){channel?.close();db.close();}
        }));
      };
    });
  }
  return Object.freeze({version:2,dbName:DB_NAME,create,validateTask,validateRecord,eventTypes});
});
