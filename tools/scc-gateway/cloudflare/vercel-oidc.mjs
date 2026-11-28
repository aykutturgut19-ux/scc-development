import {cloudflareFetch} from './safe-fetch.mjs';
const team='aykutturgut19-5511',project='scc-master-dashboard-integration';
const base='https://oidc.vercel.com',aud='https://vercel.com/'+team,subject='owner:'+team+':project:'+project+':environment:preview';
function bytes(s){if(typeof s!=='string'||!s.length||!/^[A-Za-z0-9_-]+$/.test(s))throw Error('invalid_encoding');return Uint8Array.from(atob(s.replace(/-/g,'+').replace(/_/g,'/').padEnd(Math.ceil(s.length/4)*4,'=')),c=>c.charCodeAt(0))}
const obj=s=>JSON.parse(new TextDecoder().decode(bytes(s)));
export async function verifyVercel(token,{fetcher=cloudflareFetch,now=Date.now}={}){
 try{
  if(typeof token!=='string'||token.length>8192)return false;
  const parts=token.split('.');if(parts.length!==3)return false;
  const h=obj(parts[0]),p=obj(parts[1]),sec=Math.floor(now()/1000);
  if(h.alg!=='RS256'||typeof h.kid!=='string'||h.kid.length>128||h.jku||h.x5u||h.crit)return false;
  if(![base,base+'/'+team].includes(p.iss)||p.aud!==aud||p.sub!==subject||p.owner!==team||p.owner_id!=='team_6wpSLEAfsRAZkNVrMjYqGpoV'||p.project!==project||p.project_id!=='prj_GzuV4gUW2DfIP6qiDNPGiOEvKGAD'||p.environment!=='preview')return false;
  if(!Number.isInteger(p.exp)||!Number.isInteger(p.iat)||!Number.isInteger(p.nbf)||p.exp<=sec||p.nbf>sec+15||p.iat>sec+15||p.exp-p.iat>3660||sec-p.iat>3660)return false;
  const r=await fetcher(p.iss+'/.well-known/jwks',{redirect:'error',signal:AbortSignal.timeout(5000)});if(!r.ok)return false;
  const j=await r.json(),matches=j.keys?.filter(k=>k.kid===h.kid&&k.kty==='RSA'&&(!k.alg||k.alg==='RS256')&&(!k.use||k.use==='sig'));
  if(matches?.length!==1)return false;
  const key=await crypto.subtle.importKey('jwk',matches[0],{name:'RSASSA-PKCS1-v1_5',hash:'SHA-256'},false,['verify']);
  return await crypto.subtle.verify('RSASSA-PKCS1-v1_5',key,bytes(parts[2]),new TextEncoder().encode(parts[0]+'.'+parts[1]));
 }catch{return false}
}
