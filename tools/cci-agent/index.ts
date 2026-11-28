import {createHandler} from './handler.mjs';
const origin='https://ejprvnsbptlrjyitlazl.supabase.co';
async function read(role:string,topic:string){
 if(Deno.env.get('SUPABASE_URL')!==origin)throw Error('wrong_project');
 const secret=Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')||JSON.parse(Deno.env.get('SUPABASE_SECRET_KEYS')||'{}').default;
 if(!secret)throw Error('server_secret_missing');
 const r=await fetch(origin+'/rest/v1/rpc/cci_agent_read_v1',{method:'POST',redirect:'error',headers:{apikey:secret,authorization:'Bearer '+secret,'content-type':'application/json'},body:JSON.stringify({p_role:role,p_topic:topic}),signal:AbortSignal.timeout(8000)});
 if(!r.ok)throw Error('rpc');return await r.json();
}
Deno.serve(createHandler({read}));
