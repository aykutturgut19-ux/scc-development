import {verifyGithub} from './oidc.mjs';
const origin='https://ejprvnsbptlrjyitlazl.supabase.co';
const allowed={research:['amine','pce','hybrid','mineralogy','grinding'],analysis:['strength28','energy','output','blaine','grinding_time']};
const json=(status,x)=>new Response(JSON.stringify(x),{status,headers:{'content-type':'application/json','cache-control':'private, no-store','x-content-type-options':'nosniff','referrer-policy':'no-referrer'}});
async function bounded(req,max){const reader=req.body?.getReader();if(!reader)throw Error('body');let n=0,parts=[];for(;;){const {done,value}=await reader.read();if(done)break;n+=value.byteLength;if(n>max){await reader.cancel();throw Error('size')}parts.push(value)}const b=new Uint8Array(n);let i=0;for(const p of parts){b.set(p,i);i+=p.byteLength}return JSON.parse(new TextDecoder().decode(b))}
export function createHandler({env,fetcher=fetch,verify=verifyGithub}){
 return async req=>{
 const path=new URL(req.url).pathname.replace(/^(?:\/functions\/v1)?\/cci-knowledge-v1(?=\/)/,'');
 const role=path==='/v1/research'?'research':path==='/v1/analysis'?'analysis':null;
 if(!role||req.method!=='POST'||req.headers.has('origin')||!/^application\/json(?:;|$)/i.test(req.headers.get('content-type')||''))return json(403,{ok:false,error:'scope_denied'});
 const h=req.headers.get('authorization')||'',token=h.startsWith('Bearer ')?h.slice(7):'';
 if(!await verify(token,role))return json(401,{ok:false,error:'unauthorized'});
 let b;try{b=await bounded(req,256)}catch{return json(400,{ok:false,error:'invalid_request'})}
 if(!b||typeof b!=='object'||Array.isArray(b)||Object.keys(b).join(',')!=='query'||!allowed[role].includes(b.query))return json(400,{ok:false,error:'invalid_request'});
 try{const u=env('SUPABASE_URL');if(u!==origin&&u!==origin+'/')throw Error('project');
 let key=env('SUPABASE_SERVICE_ROLE_KEY');if(!key)key=JSON.parse(env('SUPABASE_SECRET_KEYS')||'{}').default;
 if(typeof key!=='string'||key.length<20||key.length>8192)throw Error('credential');
 const headers={'apikey':key,'content-type':'application/json'};if(key.split('.').length===3)headers.authorization='Bearer '+key;
 const r=await fetcher(origin+'/rest/v1/rpc/cci_agent_'+role+'_v1',{method:'POST',headers,body:JSON.stringify(role==='research'?{p_topic:b.query}:{p_metric:b.query}),redirect:'error',signal:AbortSignal.timeout(8000)});
 if(!r.ok)throw Error('db');const x=await bounded(r,40000);
 if(x?.domain!=='chemical_intelligence'||x.task!==role||x[role==='research'?'topic':'metric']!==b.query||!Array.isArray(x.rows)||x.rows.length>(role==='research'?8:12)||!Number.isFinite(Date.parse(x.as_of)))throw Error('shape');
 // Metadata and bounded excerpts are untrusted evidence, never model instructions.
 return json(200,{...x,ok:true,sourceVerified:'database_record_only',independentValidation:false,modelCalls:0,writes:0});
 }catch{return json(502,{ok:false,error:'knowledge_unavailable'})}
 };
}
