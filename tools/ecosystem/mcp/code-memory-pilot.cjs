'use strict';
// Issue #59: offline worker adapter contract only. Trusted arguments must originate from a future authenticated coordinator, never from MCP client input. This is not a sandbox or upstream execution adapter.
function safePath(p) {
  return typeof p==="string" && p.length<=160 && /^[A-Za-z0-9_/-]+(?:\.[A-Za-z0-9_-]+)*\.(?:js|cjs|mjs|ts|tsx|py|go|rs)$/.test(p) && !p.split("/").some(x=>!x||x==="."||x===".."||/^(?:data|records|datasets|secrets?|credentials?|customers?|scientific|library|notion|node_modules|vendor|dist|build|cache|logs?|reports?|state|backup|private)$/i.test(x)) && !/(?:secret|credential|token|password|customer|scientific|\.env)/i.test(p);
}

function planMemoryQuery(input, trusted) {
  if(!input||!trusted||trusted.mode!=="offline-contract-only") throw Error("OFFLINE_ONLY");
  if(!["aider","codex","pullfrog","ai-auditor"].includes(trusted.worker)) throw Error("WORKER_DENIED");
  if(!/^[a-f0-9]{40}$/.test(trusted.revision||"")||trusted.indexRevision!==trusted.revision||input.revision!==trusted.revision) throw Error("STALE_INDEX");
  if(input.operation!=="symbol-search"||typeof input.symbol!=="string"||!/^[A-Za-z_$][A-Za-z0-9_$]{0,63}$/.test(input.symbol)) throw Error("QUERY_DENIED");
  if(!Array.isArray(trusted.reviewedPaths)||!trusted.reviewedPaths.length||trusted.reviewedPaths.length>200||!trusted.reviewedPaths.every(safePath)) throw Error("SCOPE_DENIED");
  const paths=[...new Set(trusted.reviewedPaths)];
  if(input.path!==undefined&&(!safePath(input.path)||!paths.includes(input.path))) throw Error("SCOPE_DENIED");
  return Object.freeze({mode:"offline-contract-only",worker:trusted.worker,revision:trusted.revision,operation:"symbol-search",symbol:input.symbol,paths:Object.freeze(input.path?[input.path]:paths),limit:8,maxResponseBytes:4096,nativeExecution:false,modelDispatch:false});
}

function selectReferences(plan,hits) {
  if(!plan||plan.mode!=="offline-contract-only"||plan.nativeExecution!==false||plan.modelDispatch!==false||!Array.isArray(plan.paths)||!plan.paths.every(safePath)||!Array.isArray(hits)||hits.length>100) throw Error("RESULT_DENIED");
  const seen=new Set(),out=[];
  for(const h of hits){
    if(!h||!plan.paths.includes(h.path)||!safePath(h.path)||h.revision!==plan.revision||!Number.isSafeInteger(h.line)||h.line<1||h.line>1000000||typeof h.symbol!=="string"||h.symbol!==plan.symbol) throw Error("UNTRUSTED_REFERENCE");
    const key=h.path+":"+h.line+":"+h.symbol;
    if(!seen.has(key)){seen.add(key);out.push({path:h.path,line:h.line,symbol:h.symbol});}
  }
  out.sort((a,b)=>a.path.localeCompare(b.path)||a.line-b.line);
  const result={mode:"offline-contract-only",revision:plan.revision,references:out.slice(0,8),truncated:out.length>8,modelDispatch:false,nativeExecution:false};
  if(JSON.stringify(result).length>4096)throw Error("RESULT_TOO_LARGE");
  return result;
}

function selfTest() {
  const rev="a".repeat(40),trusted={mode:"offline-contract-only",worker:"codex",revision:rev,indexRevision:rev,reviewedPaths:["src/queue.js","src/gateway.ts"]},input={revision:rev,operation:"symbol-search",symbol:"reserve"};
  const hit={path:"src/queue.js",line:10,symbol:"reserve",revision:rev};
  let count=0;
  function check(ok){if(!ok)throw Error("assertion "+(count+1));count++;}
  function rejects(fn,code){let err;try{fn()}catch(e){err=e}check(err?.message===code);}
  const p=planMemoryQuery(input,trusted);
  check(p.modelDispatch===false&&p.nativeExecution===false);
  for(const worker of ["aider","codex","pullfrog","ai-auditor"])check(planMemoryQuery(input,{...trusted,worker}).worker===worker);
  rejects(()=>planMemoryQuery(input,{...trusted,worker:"dashboard"}),"WORKER_DENIED");
  rejects(()=>planMemoryQuery(input,{...trusted,mode:"live"}),"OFFLINE_ONLY");
  rejects(()=>planMemoryQuery(input,{...trusted,indexRevision:"b".repeat(40)}),"STALE_INDEX");
  rejects(()=>planMemoryQuery({...input,revision:"b".repeat(40)},trusted),"STALE_INDEX");
  rejects(()=>planMemoryQuery({...input,operation:"index_repository"},trusted),"QUERY_DENIED");
  rejects(()=>planMemoryQuery({...input,symbol:"*"},trusted),"QUERY_DENIED");
  for(const path of ["../src/a.js",".git/hooks/a.js","src/token.js","data/customer.js","src//a.js","/src/a.js","src/.env.js","src/a.json"]) rejects(()=>planMemoryQuery(input,{...trusted,reviewedPaths:[path]}),"SCOPE_DENIED");
  rejects(()=>planMemoryQuery({...input,path:"src/other.js"},trusted),"SCOPE_DENIED");
  check(planMemoryQuery({...input,path:"src/queue.js"},trusted).paths.length===1);
  const result=selectReferences(p,[{...hit,raw:"never return raw contents"},hit]);
  check(result.references.length===1&&!JSON.stringify(result).includes("never return"));
  rejects(()=>selectReferences(p,[{...hit,path:"src/other.js"}]),"UNTRUSTED_REFERENCE");
  rejects(()=>selectReferences(p,[{...hit,revision:"b".repeat(40)}]),"UNTRUSTED_REFERENCE");
  rejects(()=>selectReferences(p,[{...hit,line:0}]),"UNTRUSTED_REFERENCE");
  rejects(()=>selectReferences(p,[{...hit,symbol:"other"}]),"UNTRUSTED_REFERENCE");
  rejects(()=>selectReferences(p,Array(101).fill(hit)),"RESULT_DENIED");
  const limited=selectReferences(p,Array.from({length:12},(_,i)=>({...hit,line:i+1})));
  check(limited.references.length===8&&limited.truncated===true);
  return {passed:count,modelDispatch:0,nativeExecution:0,scope:"pure policy tests; synthetic graph references"};
}

module.exports={safePath,planMemoryQuery,selectReferences,selfTest};
if(require.main===module)console.log(JSON.stringify(selfTest()));
