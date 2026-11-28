import {equalToken} from './quota-core.mjs';
// Hash-only verifier for a temporary, Preview-only server credential.
// It permits only the anonymous role-order route, not triage, native or management.
export const roleAccessPolicy=Object.freeze({digest:'53f4bc2d2dae8fb34108240f39d65c57b0ce3f008d820ec79072ac8f0d8d636b',expiresAt:Date.parse('2026-12-01T00:00:00Z')});
export async function verifyRoleAccess(value,{now=Date.now,policy=roleAccessPolicy}={}){
 if(typeof value!=='string'||!/^scc-role-v1\.[a-f0-9]{64}$/.test(value)||now()>=policy.expiresAt)return false;
 const raw=await crypto.subtle.digest('SHA-256',new TextEncoder().encode(value.slice('scc-role-v1.'.length)));
 const digest=Array.from(new Uint8Array(raw),x=>x.toString(16).padStart(2,'0')).join('');
 return equalToken(digest,policy.digest);
}
