'use strict';
(function(root,factory){
 const api=factory();
 if(typeof module==='object'&&module.exports) module.exports=api;
 if(root) root.SCCAtomTaskLifecycle=api;
})(typeof globalThis!=='undefined'?globalThis:(typeof window!=='undefined'?window:this),function(){
 const transitions=Object.freeze({
  drafted:Object.freeze(['classified','manager_review']),
  classified:Object.freeze(['held']),
  manager_review:Object.freeze(['held']),
  held:Object.freeze([])
 });
 function create(input){
  const value=input||{};
  if(typeof value.prompt!=='string'||!value.prompt.trim()) throw new TypeError('task_prompt_required');
  const routeStatus=value.routeStatus==='manager_review'?'manager_review':'classified';
  return Object.freeze({
   id:String(value.id||'ATOM-LOCAL'),
   prompt:value.prompt.trim(),
   agents:Object.freeze(Array.isArray(value.agents)?value.agents.slice():[]),
   state:'drafted',
   modelCalls:0,
   remoteQueued:false,
   dispatched:false,
   paidFallback:false
  });
 }
 function transition(task,next){
  if(!task||!Object.prototype.hasOwnProperty.call(transitions,task.state)) throw new TypeError('invalid_task_state');
  if(!transitions[task.state].includes(next)) throw new Error('invalid_task_transition:'+task.state+'->'+next);
  return Object.freeze({...task,state:next});
 }
 function classify(task,routeStatus){
  return transition(task,routeStatus==='manager_review'?'manager_review':'classified');
 }
 function hold(task){return transition(task,'held');}
 return Object.freeze({version:1,transitions,create,classify,hold,transition});
});
