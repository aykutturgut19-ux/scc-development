import {verifyGithub} from './oidc.mjs';
const roles={researcher:new Set(['pce','amine','hybrid','mineralogy','grinding']),analyst:new Set(['pce','amine','hybrid','mineralogy','grinding']),formulator:new Set(['pce','amine','hybrid','grinding']),reviewer:new Set(['mineralogy'])};
const json=(body,status=200)=>new Response(JSON.stringify(body),{status,headers:{'content-type':'application/json','cache-control':'private, no-store','x-content-type-options':'nosniff','referrer-policy':'no-referrer'}});
async function bounded(req){const reader=req.body?.getReader();if(!reader)throw Error('body');let size=0;const parts=[];for(;;){const {done,value}=await reader.read();if(done)break;size+=value.byteLength;if(size>160){await reader.cancel();throw Error('size')}parts.push(value)}const bytes=new Uint8Array(size);let i=0;for(const p of parts){bytes.set(p,i);i+=p.byteLength}return JSON.parse(new TextDecoder('utf-8',{fatal:true}).decode(bytes))}
export function createHandler({verify=verifyGithub,read}={}){return async req=>{
 const path=new URL(req.url).pathname.replace(/^(?:\/functions\/v1)?\/cci-science-read(?=\/)/,'');
 const role=path.match(/^\/v1\/(researcher|analyst|formulator|reviewer)$/)?.[1];
 if(!role)return json({ok:false,error:'not_found'},404);
 if(req.method!=='POST'||req.headers.has('origin'))return json({ok:false,error:'server_only'},403);
 const token=req.headers.get('authorization')?.match(/^Bearer ([A-Za-z0-9_.-]{1,8192})$/)?.[1];
 if(!token||!await verify(token,{nativeWorker:role}))return json({ok:false,error:'unauthorized'},401);
 if(!/^application\/json(?:;|$)/i.test(req.headers.get('content-type')||''))return json({ok:false,error:'invalid_request'},400);
 let body;try{body=await bounded(req)}catch{return json({ok:false,error:'invalid_request'},400)}
 if(!body||typeof body!=='object'||Array.isArray(body)||Object.keys(body).length!==1||!roles[role].has(body.topic))return json({ok:false,error:'invalid_scope'},400);
 try{const data=await read(role,body.topic);if(data?.domain!=='chemical_intelligence'||data.role!==role||data.topic!==body.topic||data.source!=='live_cci'||data.modelCalls!==0||data.writes!==0||JSON.stringify(data).length>48000)throw Error('shape');return json(data)}catch{return json({ok:false,error:'scientific_read_unavailable'},503)}
}}
