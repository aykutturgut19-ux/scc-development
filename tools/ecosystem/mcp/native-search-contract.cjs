'use strict';
// #59: v0.12.1 grouped search_graph response normalization, offline only. Not an authenticated/native worker adapter.
function normalizeNativeSearch(reply,plan){
  if(!reply||!plan||plan.mode!=="offline-contract-only"||plan.nativeExecution!==false||plan.modelDispatch!==false||!Array.isArray(plan.paths)||!/^[a-f0-9]{40}$/.test(plan.revision||"")||typeof plan.symbol!=="string")throw Error("PLAN_DENIED");
  if(!Array.isArray(reply.cols)||!Array.isArray(reply.groups)||reply.groups.length>8||reply.has_more!==false||reply.truncated!==false||reply.count!==reply.returned||!Number.isSafeInteger(reply.total)||reply.total<1||reply.total>8||reply.returned!==reply.total)throw Error("INCOMPLETE_PAGE");
  const cols=reply.cols;
  if(new Set(cols).size!==cols.length||!["name","label","lines"].every(x=>cols.includes(x)))throw Error("BAD_COLUMNS");
  const ix=Object.fromEntries(cols.map((v,i)=>[v,i])),out=[],seen=new Set();
  for(const g of reply.groups){
    if(!g||typeof g.qn_prefix!=="string"||typeof g.file!=="string"||!Array.isArray(g.rows)||!g.rows.length||!plan.paths.includes(g.file))throw Error("GROUP_DENIED");
    for(const row of g.rows){
      if(!Array.isArray(row)||row.length!==cols.length||row[ix.name]!==plan.symbol||row[ix.label]!=="Function"||typeof row[ix.lines]!=="string")throw Error("ROW_DENIED");
      const m=/^([1-9]\d{0,5})(?:-([1-9]\d{0,5}))?$/.exec(row[ix.lines]);
      if(!m||Number(m[2]||m[1])<Number(m[1]))throw Error("BAD_LINES");
      const k=g.file+":"+m[1];
      if(seen.has(k))throw Error("DUPLICATE_ROW");
      seen.add(k);out.push({path:g.file,line:Number(m[1]),symbol:plan.symbol,revision:plan.revision});
    }
  }
  if(out.length!==reply.total)throw Error("COUNT_MISMATCH");
  return out;
}

function selfTest(){
  const rev="a".repeat(40),plan={mode:"offline-contract-only",nativeExecution:false,modelDispatch:false,revision:rev,symbol:"reserve",paths:["src/queue.js"]};
  const reply={cols:["name","label","lines","in","out"],groups:[{qn_prefix:"fixture.src.queue",file:"src/queue.js",rows:[["reserve","Function","4-7",1,0]]}],total:1,returned:1,has_more:false,truncated:false,count:1};
  const clone=()=>JSON.parse(JSON.stringify(reply));let passed=0;
  const check=x=>{if(!x)throw Error("CHECK_"+(passed+1));passed++};
  const reject=(mutate,error,p=plan)=>{let x=clone();mutate(x);let actual;try{normalizeNativeSearch(x,p)}catch(e){actual=e.message}check(actual===error)};
  check(JSON.stringify(normalizeNativeSearch(reply,plan))===JSON.stringify([{path:"src/queue.js",line:4,symbol:"reserve",revision:rev}]));
  reject(x=>x.has_more=true,"INCOMPLETE_PAGE");
  reject(x=>x.truncated=true,"INCOMPLETE_PAGE");
  reject(x=>x.returned=0,"INCOMPLETE_PAGE");
  reject(x=>x.total=0,"INCOMPLETE_PAGE");
  reject(x=>x.cols[1]="name","BAD_COLUMNS");
  reject(x=>x.groups[0].file="src/secret.js","GROUP_DENIED");
  reject(x=>x.groups[0].rows[0][0]="unrelated","ROW_DENIED");
  reject(x=>x.groups[0].rows[0][1]="Class","ROW_DENIED");
  reject(x=>x.groups[0].rows[0][2]="0-7","BAD_LINES");
  reject(x=>x.groups[0].rows[0][2]="7-4","BAD_LINES");
  reject(x=>{x.total=2;x.returned=2;x.count=2;x.groups[0].rows.push(x.groups[0].rows[0])},"DUPLICATE_ROW");
  reject(x=>{x.total=2;x.returned=2;x.count=2},"COUNT_MISMATCH");
  reject(x=>{},"PLAN_DENIED",{...plan,modelDispatch:true});
  return {passed,scope:"synthetic grouped upstream JSON contract; no native or model execution"};
}
module.exports={normalizeNativeSearch,selfTest};
if(require.main===module)console.log(JSON.stringify(selfTest()));
