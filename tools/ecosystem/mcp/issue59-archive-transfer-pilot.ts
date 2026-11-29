// Synthetic one-time archive broker. No generic object access, no model calls.
const REPO="aykutturgut19-ux/scc-development", REF="refs/heads/development/issue59-worker-integration-20261129";
const PIN="44a90f2b02fa499254cf69d7b79bd0fbe752802f";
const AUD="issue59-native-archive-pilot-v1", MAX=8388640;
const ISS="https://token.actions.githubusercontent.com";
const OBJECT="issue59-native-archive-private/synthetic-transfer-v1.cbm";
const headers={"Cache-Control":"no-store","X-Content-Type-Options":"nosniff"};
function fail(status:number){return new Response("DENIED",{status,headers});}
function decode(s:string){if(!/^[A-Za-z0-9_-]+$/.test(s))throw Error("base64");return Uint8Array.from(atob(s.replace(/-/g,"+").replace(/_/g,"/").padEnd(Math.ceil(s.length/4)*4,"=")),c=>c.charCodeAt(0));}
function parse(s:string){return JSON.parse(new TextDecoder("utf-8",{fatal:true}).decode(decode(s)));}
async function verify(auth:string){
 if(!auth.startsWith("Bearer ")||auth.length>16000)throw Error("auth");
 const [a,b,c,...extra]=auth.slice(7).split(".");
 if(!a||!b||!c||extra.length)throw Error("jwt");
 const h=parse(a),p=parse(b),now=Math.floor(Date.now()/1000);
 if(h.alg!=="RS256"||typeof h.kid!=="string"||! /^[A-Za-z0-9_-]{1,200}$/.test(h.kid))throw Error("header");
 // Cheap fixed-claim checks before external key lookup; signature must still verify.
 if(p.iss!==ISS||p.aud!==AUD||p.repository!==REPO||p.repository_id!=="1461712800"||p.repository_owner_id!=="357939051"||p.repository_visibility!=="private"||p.ref!==REF||p.event_name!=="push"||p.runner_environment!=="github-hosted"||p.run_attempt!=="1"||p.workflow_ref!==REPO+"/.github/workflows/issue59-cloud-archive-call.yml@"+REF||p.job_workflow_ref!==REPO+"/.github/workflows/issue59-cloud-archive-reusable.yml@"+PIN||p.job_workflow_sha!==PIN||! /^[a-f0-9]{40}$/.test(p.sha)||p.workflow_sha!==p.sha||! /^[0-9]{1,20}$/.test(p.run_id)||!Number.isSafeInteger(p.iat)||!Number.isSafeInteger(p.nbf)||!Number.isSafeInteger(p.exp)||p.iat>now+30||p.nbf>now+30||p.exp<=now||p.exp-p.iat>600||p.iat<now-600)throw Error("claims");
 const r=await fetch(ISS+"/.well-known/jwks",{redirect:"error",signal:AbortSignal.timeout(8000)});
 if(!r.ok)throw Error("jwks");
 const data=await r.json(),matches=data.keys.filter((k:any)=>k.kid===h.kid&&k.kty==="RSA"&&(!k.alg||k.alg==="RS256")&&(!k.use||k.use==="sig"));
 if(matches.length!==1)throw Error("kid");
 const key=await crypto.subtle.importKey("jwk",matches[0],{name:"RSASSA-PKCS1-v1_5",hash:"SHA-256"},false,["verify"]);
 if(!await crypto.subtle.verify("RSASSA-PKCS1-v1_5",key,decode(c),new TextEncoder().encode(a+"."+b)))throw Error("signature");
 return p.run_id as string;
}
async function bounded(body:ReadableStream<Uint8Array>|null,max:number){
 if(!body)throw Error("body");
 const reader=body.getReader(),parts:Uint8Array[]=[];let size=0;
 try{for(;;){const r=await reader.read();if(r.done)break;size+=r.value.length;if(size>max){await reader.cancel();throw Error("size");}parts.push(r.value);}}
 finally{reader.releaseLock();}
 const out=new Uint8Array(size);let pos=0;for(const p of parts){out.set(p,pos);pos+=p.length;}return out;
}
Deno.serve(async req=>{
 try{
  const op=req.headers.get("x-issue59-op");
  if(req.method!=="POST"||!["key","upload","download"].includes(op||""))return fail(405);
  let run:string;try{run=await verify(req.headers.get("Authorization")||"");}catch{return fail(401);}
  const base=Deno.env.get("SUPABASE_URL"),service=Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
  if(!base||base!=="https://tpktrawfnsrstkamcjtr.supabase.co"||!service)return fail(503);
  const auth={Authorization:"Bearer "+service,apikey:service};
  const grant=await fetch(base+"/rest/v1/rpc/issue59_key_for_run",{method:"POST",headers:{...auth,"Content-Type":"application/json"},body:JSON.stringify({p_run:run}),redirect:"error",signal:AbortSignal.timeout(8000)});
  if(!grant.ok)return fail(403);
  const key=await grant.json();if(typeof key!=="string"||! /^[a-f0-9]{64}$/.test(key))return fail(403);
  if(op==="key")return new Response(key,{headers:{...headers,"Content-Type":"text/plain"}});
  if(op==="upload"){
   const size=Number(req.headers.get("content-length")||"0");if(!Number.isSafeInteger(size)||size<48||size>MAX)return fail(413);
   const blob=await bounded(req.body,MAX);
   if(blob.length!==size||new TextDecoder().decode(blob.subarray(0,4))!=="CBM2")return fail(400);
   const result=await fetch(base+"/storage/v1/object/"+OBJECT,{method:"POST",headers:{...auth,"Content-Type":"application/octet-stream","x-upsert":"false","Cache-Control":"0"},body:blob,redirect:"error",signal:AbortSignal.timeout(30000)});
   return result.ok?new Response("OK",{headers}):fail(409);
  }
  const result=await fetch(base+"/storage/v1/object/authenticated/"+OBJECT,{headers:auth,redirect:"error",signal:AbortSignal.timeout(30000)});
  if(!result.ok)return fail(404);
  const blob=await bounded(result.body,MAX);
  if(blob.length<48||new TextDecoder().decode(blob.subarray(0,4))!=="CBM2")return fail(422);
  return new Response(blob,{headers:{...headers,"Content-Type":"application/octet-stream"}});
 }catch{return fail(500);}
});
