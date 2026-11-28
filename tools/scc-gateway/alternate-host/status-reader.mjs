// Read-only status through the isolated project's own managed service credential.
// No token is logged, exposed to the client or sent to a third-party provider.
const origin='https://tpktrawfnsrstkamcjtr.supabase.co';
export function createStatusReader({getEnv,fetcher=fetch}){
 return async()=>{
  const url=getEnv('SUPABASE_URL');if(url!==origin&&url!==origin+'/')throw Error('wrong_project');
  let key=getEnv('SUPABASE_SERVICE_ROLE_KEY');
  if(!key){try{key=JSON.parse(getEnv('SUPABASE_SECRET_KEYS')||'{}').default}catch{}}
  if(typeof key!=='string'||key.length<20||key.length>8192)throw Error('managed_key_unavailable');
  const headers={'apikey':key,'content-type':'application/json'};
  if(key.split('.').length===3)headers.Authorization='Bearer '+key;
  const r=await fetcher(origin+'/rest/v1/rpc/scc_gateway_pilot_status',{method:'POST',headers,body:'{}',redirect:'error',signal:AbortSignal.timeout(5000)});
  if(!r.ok)throw Error('status_unavailable');
  const raw=await r.text();if(raw.length>1024)throw Error('invalid_status');
  const x=JSON.parse(raw);
  if(!x||Object.keys(x).sort().join(',')!=='active,countersReconciled,ovhHoldUntil,sourceFrozen'||typeof x.active!=='boolean'||typeof x.sourceFrozen!=='boolean'||typeof x.countersReconciled!=='boolean'||!Number.isSafeInteger(x.ovhHoldUntil)||x.ovhHoldUntil<0)throw Error('invalid_status');
  return x;
 };
}
