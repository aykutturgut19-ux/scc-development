import {cloudflareFetch} from './safe-fetch.mjs';
// Fixed issuer/audience/repository/workflow; never accept arbitrary JWT key URLs.
const issuer='https://token.actions.githubusercontent.com';
export const audience='scc-free-gateway-triage-v1';
const repo='aykutturgut19-ux/scc-development',ref='refs/heads/fix/scc-roadmap06-factory-contract-20261128';
const workflow=repo+'/.github/workflows/scc-cloudflare-gateway-live.yml@'+ref;
function bytes(s){if(typeof s!=='string'||!s.length||!/^[a-zA-Z0-9_-]+$/.test(s))throw Error('invalid_encoding');return Uint8Array.from(atob(s.replace(/-/g,'+').replace(/_/g,'/').padEnd(Math.ceil(s.length/4)*4,'=')),c=>c.charCodeAt(0))}
const obj=s=>JSON.parse(new TextDecoder().decode(bytes(s)));
export async function verifyGithub(token,{fetcher=cloudflareFetch,now=Date.now,jwks,nativeWorker,backup=false}={}){
 try{
  if(typeof token!=='string'||token.length>8192)return false;
  const parts=token.split('.');if(parts.length!==3)return false;
  const h=obj(parts[0]),p=obj(parts[1]),sec=Math.floor(now()/1000);
  if(h.alg!=='RS256'||typeof h.kid!=='string'||h.kid.length>128||h.jku||h.x5u||h.crit)return false;
  const native=nativeWorker!==undefined;
  if(native&&!['aider','codex','pullfrog','auditor'].includes(nativeWorker))return false;
  if(backup&&native)return false;
  const expectedAudience=backup?'scc-ledger-backup-v1':native?'scc-native-fixture-'+nativeWorker+'-v1':audience;
  const expectedWorkflow=backup?repo+'/.github/workflows/scc-private-ledger-backup.yml@'+ref:native?repo+'/.github/workflows/scc-central-native-pilot.yml@'+ref:workflow;
  if(p.iss!==issuer||p.aud!==expectedAudience||p.repository!==repo||p.repository_id!=='1461712800'||p.repository_owner_id!=='357939051'||p.repository_visibility!=='private'||p.ref!==ref||p.event_name!=='push'||p.workflow_ref!==expectedWorkflow)return false;
  if((native||backup)&&(p.run_attempt!=='1'||typeof p.run_id!=='string'||!/^\d+$/.test(p.run_id)||p.runner_environment!=='github-hosted'))return false;
  if(!Number.isInteger(p.exp)||!Number.isInteger(p.iat)||!Number.isInteger(p.nbf)||p.exp<=sec||p.nbf>sec+15||p.iat>sec+15||p.exp-p.iat>600||sec-p.iat>600)return false;
  let j;if(jwks!==undefined){if(typeof jwks!=='string'||jwks.length>65536)return false;j=JSON.parse(jwks);}else{const response=await fetcher(issuer+'/.well-known/jwks',{redirect:'error',signal:AbortSignal.timeout(5000)});if(!response.ok)return false;j=await response.json();}
  const matches=j.keys?.filter(k=>k.kid===h.kid&&k.kty==='RSA'&&(!k.alg||k.alg==='RS256')&&(!k.use||k.use==='sig'));
  if(matches?.length!==1)return false;
  const key=await crypto.subtle.importKey('jwk',matches[0],{name:'RSASSA-PKCS1-v1_5',hash:'SHA-256'},false,['verify']);
  return await crypto.subtle.verify('RSASSA-PKCS1-v1_5',key,bytes(parts[2]),new TextEncoder().encode(parts[0]+'.'+parts[1]));
 }catch{return false}
}

export async function nativeIdentity(token,worker,opts={}){
 if(!await verifyGithub(token,{...opts,nativeWorker:worker}))return null;
 const claims=obj(token.split('.')[1]);
 const digest=await crypto.subtle.digest('SHA-256',new TextEncoder().encode('scc-native-fixture-v1:'+claims.run_id+':'+claims.run_attempt+':'+worker));
 return Array.from(new Uint8Array(digest).slice(0,16),x=>x.toString(16).padStart(2,'0')).join('');
}
