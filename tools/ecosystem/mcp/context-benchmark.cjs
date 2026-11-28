'use strict';
// #59: paired offline context-volume benchmark, not a native engine or tokenizer.
function utf8Length(str){let n=0;for(const c of str){const p=c.codePointAt(0);n+=p<=127?1:p<=2047?2:p<=65535?3:4}return n}

function compareContext(baseline,candidate){
 if(!baseline||!candidate||baseline.task!==candidate.task||baseline.revision!==candidate.revision||!/^[a-f0-9]{40}$/.test(baseline.revision||"")||typeof baseline.task!=="string"||!baseline.task)throw Error("PAIR_MISMATCH");
 if(!["synthetic","reviewed-private"].includes(baseline.scope)||baseline.scope!==candidate.scope)throw Error("SCOPE_MISMATCH");
 for(const a of [baseline,candidate]){
  if(a.modelCalls!==0||a.neurons!==0||a.externalCalls!==0)throw Error("OFFLINE_ONLY");
  if(!Array.isArray(a.context)||a.context.length>500||a.context.some(x=>typeof x!=="string")||typeof a.elapsedMs!=="number"||!Number.isFinite(a.elapsedMs)||a.elapsedMs<0)throw Error("BAD_MEASUREMENT");
  if(!Array.isArray(a.expectedReferences)||!a.expectedReferences.length||!Array.isArray(a.actualReferences)||a.expectedReferences.some(x=>typeof x!=="string"||!x)||a.actualReferences.some(x=>typeof x!=="string"||!x))throw Error("BAD_REFERENCES");
 }
 const set=a=>JSON.stringify([...new Set(a)].sort());
 if(set(baseline.expectedReferences)!==set(candidate.expectedReferences))throw Error("GROUND_TRUTH_MISMATCH");
 const correct=a=>set(a.expectedReferences)===set(a.actualReferences);
 const size=a=>a.context.reduce((s,x)=>s+utf8Length(x),0);
 const b=size(baseline),c=size(candidate);if(b===0||b>16*1024*1024||c>16*1024*1024)throw Error("SIZE_LIMIT");
 return {scope:baseline.scope,task:baseline.task,revision:baseline.revision,baselineBytes:b,candidateBytes:c,contextReductionPct:Math.round((1-c/b)*10000)/100,baselineMs:baseline.elapsedMs,candidateMs:candidate.elapsedMs,baselineCorrect:correct(baseline),candidateCorrect:correct(candidate),eligible:correct(baseline)&&correct(candidate)&&c<b,tokenReduction:null,actualModelCalls:0,neurons:0,externalCalls:0};
}

function selfTest(){
 const rev="a".repeat(40),refs=["src/queue.js:4","src/router.js:2"];
 const base={task:"locate-reservation",revision:rev,scope:"synthetic",context:Array.from({length:30},(_,i)=>`// fixture ${i}\nfunction unrelated${i}(){return ${i};}\n`).concat(["function reserve(){}\n","function route(){}\n"]),elapsedMs:0,expectedReferences:refs,actualReferences:refs,modelCalls:0,neurons:0,externalCalls:0};
 const opt={...base,context:["src/queue.js:4 reserve","src/router.js:2 route"],elapsedMs:0};
 let n=0;
 const check=x=>{if(!x)throw Error("CHECK_"+(n+1));n++};
 const reject=(fn,e)=>{let actual;try{fn()}catch(x){actual=x.message}check(actual===e)};
 const result=compareContext(base,opt);
 check(result.eligible&&result.candidateBytes<result.baselineBytes);
 check(result.tokenReduction===null&&result.actualModelCalls===0);
 check(!compareContext(base,{...opt,actualReferences:[refs[0]]}).eligible);
 check(!compareContext(base,{...opt,actualReferences:[...refs,"extra"]}).eligible);
 check(!compareContext(base,{...opt,context:base.context}).eligible);
 reject(()=>compareContext(base,{...opt,revision:"b".repeat(40)}),"PAIR_MISMATCH");
 reject(()=>compareContext(base,{...opt,task:"other"}),"PAIR_MISMATCH");
 reject(()=>compareContext(base,{...opt,scope:"reviewed-private"}),"SCOPE_MISMATCH");
 reject(()=>compareContext(base,{...opt,modelCalls:1}),"OFFLINE_ONLY");
 reject(()=>compareContext(base,{...opt,neurons:1}),"OFFLINE_ONLY");
 reject(()=>compareContext(base,{...opt,externalCalls:1}),"OFFLINE_ONLY");
 reject(()=>compareContext(base,{...opt,expectedReferences:["different"]}),"GROUND_TRUTH_MISMATCH");
 reject(()=>compareContext(base,{...opt,elapsedMs:-1}),"BAD_MEASUREMENT");
 check(utf8Length("çimento 🚀")===13);
 return {passed:n,fixture:result,warning:"Synthetic selective references, not upstream Codebase Memory results. Timing is placeholder; no actual token savings measured."};
}
module.exports={compareContext,selfTest};
if(require.main===module)console.log(JSON.stringify(selfTest(),null,2));
