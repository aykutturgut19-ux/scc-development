import {cloudflareFetch} from './safe-fetch.mjs';
const team='aykutturgut19-5511',project='scc-master-dashboard-integration';
const base='https://oidc.vercel.com',aud='https://vercel.com/'+team,subject='owner:'+team+':project:'+project+':environment:preview';
function bytes(s){if(typeof s!=='string'||!s.length||!/^[A-Za-z0-9_-]+$/.test(s))throw Error('invalid_encoding');return Uint8Array.from(atob(s.replace(/-/g,'+').replace(/_/g,'/').padEnd(Math.ceil(s.length/4)*4,'=')),c=>c.charCodeAt(0))}
const obj=s=>JSON.parse(new TextDecoder().decode(bytes(s)));
// No token or raw claim data is ever returned or logged. Exact identity checks remain mandatory.
export async function inspectVercel(token,{fetcher=cloudflareFetch,now=Date.now}={}){
 const deny=stage=>({ok:false,stage});
 try{
  if(typeof token!=='string'||!token.length)return deny('missing_token');
  if(token.length>8192)return deny('token_size');
  const parts=token.split('.');if(parts.length!==3)return deny('token_format');
  let h,p;try{h=obj(parts[0]);p=obj(parts[1])}catch{return deny('token_decode')}
  const sec=Math.floor(now()/1000);
  if(h.alg!=='RS256'||typeof h.kid!=='string'||h.kid.length>128||h.jku||h.x5u||h.crit)return deny('header');
  if(![base,base+'/'+team].includes(p.iss))return deny('issuer');
  if(p.aud!==aud)return deny('audience');
  if(p.sub!==subject)return deny('subject');
  if(p.owner!==team||p.owner_id!=='team_6wpSLEAfsRAZkNVrMjYqGpoV')return deny('owner');
  if(p.project!==project||p.project_id!=='prj_GzuV4gUW2DfIP6qiDNPGiOEvKGAD')return deny('project');
  if(p.environment!=='preview')return deny('environment');
  if(!Number.isInteger(p.exp)||!Number.isInteger(p.iat)||!Number.isInteger(p.nbf))return deny('time_claims');
  if(p.exp<=sec)return deny('expired');
  if(p.nbf>sec+15||p.iat>sec+15)return deny('not_yet_valid');
  // Runtime diagnostic observed a 7200s signed Preview JWT; retain a <=61min presentation-age limit.
  if(p.exp<=p.iat||p.nbf>=p.exp||p.exp-p.iat>7260||sec-p.iat>3660)return deny('lifetime');
  let r,j;try{r=await fetcher(p.iss+'/.well-known/jwks',{redirect:'error',signal:AbortSignal.timeout(5000)});if(!r.ok)return deny('jwks_http');j=await r.json()}catch{return deny('jwks_fetch')}
  const matches=j.keys?.filter(k=>k.kid===h.kid&&k.kty==='RSA'&&(!k.alg||k.alg==='RS256')&&(!k.use||k.use==='sig'));
  if(matches?.length!==1)return deny('jwks_key');
  try{
   const key=await crypto.subtle.importKey('jwk',matches[0],{name:'RSASSA-PKCS1-v1_5',hash:'SHA-256'},false,['verify']);
   return await crypto.subtle.verify('RSASSA-PKCS1-v1_5',key,bytes(parts[2]),new TextEncoder().encode(parts[0]+'.'+parts[1]))?{ok:true,stage:'verified'}:deny('signature');
  }catch{return deny('signature')}
 }catch{return deny('invalid')}
}
export async function verifyVercel(token,opts){return (await inspectVercel(token,opts)).ok}
