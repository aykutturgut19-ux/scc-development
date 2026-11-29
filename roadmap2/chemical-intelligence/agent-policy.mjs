// CI-01/02 isolated authorization candidate, not a deployed security boundary.
// principal MUST originate from verified server-side identity; never accept client principal.
// assignedSubject MUST come from authoritative task lookup, never from a client payload.
// No SQL execution, secret access, production mutation, model call or network access.
export function authorizeScientificTask(principal,request){
 const deny=reason=>({allowed:false,reason});
 if(!principal||principal.verified!==true||typeof principal.subject!=="string"||!principal.subject.trim())return deny("unverified_identity");
 if(!request||typeof request!=="object")return deny("invalid_request");
 const roles={researcher:["source.search","finding.read","task.claim","finding.propose"],analyst:["source.search","finding.read","result.analyze"]};
 if(!Object.prototype.hasOwnProperty.call(roles,principal.role)||!roles[principal.role].includes(request.operation))return deny("scope_denied");
 if(request.operation==="task.claim"||request.operation==="finding.propose"){if(typeof request.taskId!=="string"||!request.taskId.trim()||request.assignedSubject!==principal.subject)return deny("task_owner_mismatch");}
 if(request.operation==="source.search"&&(!Number.isInteger(request.limit)||request.limit<1||request.limit>50))return deny("query_limit");
 return {allowed:true,operation:request.operation,subject:principal.subject};
}
export function runTests(){
 const a={verified:true,subject:"researcher-1",role:"researcher"},b={verified:true,subject:"analyst-1",role:"analyst"};
 const cases=[[a,{operation:"source.search",limit:50},true],[b,{operation:"finding.read"},true],[b,{operation:"result.analyze"},true],[b,{operation:"task.claim",taskId:"t",assignedSubject:"analyst-1"},false],[a,{operation:"task.claim",taskId:"t",assignedSubject:"researcher-1"},true],[a,{operation:"finding.propose",taskId:"t",assignedSubject:"other"},false],[a,{operation:"source.search",limit:51},false],[a,{operation:"source.search",limit:0},false],[{...a,verified:false},{operation:"finding.read"},false],[a,{operation:"source.delete"},false],[a,{operation:"sql.execute"},false],[{...a,role:"constructor"},{operation:"finding.read"},false]];
 for(const [p,r,e] of cases)if(authorizeScientificTask(p,r).allowed!==e)throw new Error("policy mismatch");
 return cases.length;
}
