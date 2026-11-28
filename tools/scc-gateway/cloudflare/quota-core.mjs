// Central, account-wide quota ledger. No prompt, secret or customer data stored.
export const providers=['groq','openrouter/free','cloudflare/ai','ovhcloud/test'];
export const policy=Object.freeze({minute:1,day:20,leaseMs:60_000});
export function earliestRetry(current,candidate){return Number.isFinite(candidate)&&candidate>0?(current>0?Math.min(current,candidate):candidate):current;}
export function retryUntil(value,now){
 const ms=typeof value==='string'&&/^\d+$/.test(value)?Number(value)*1000:typeof value==='string'?Date.parse(value)-now:0;
 // Honor explicit upstream Retry-After; unknown quota reasons retain conservative 10min cooldown.
 return now+(Number.isFinite(ms)&&ms>0?Math.max(1000,ms):600_000);
}
export function reserveState(state,now){
 const day=Math.floor(now/86400000),minute=Math.floor(now/60000);
 const s={day,minute,daily:state?.day===day?state.daily:0,perMinute:state?.minute===minute?state.perMinute:0,blockedUntil:state?.blockedUntil||0};
 if(s.blockedUntil>now)return {ok:false,retryAt:s.blockedUntil,state:s};
 if(s.daily>=policy.day)return {ok:false,retryAt:(day+1)*86400000,state:s};
 if(s.perMinute>=policy.minute)return {ok:false,retryAt:(minute+1)*60000,state:s};
 s.daily++;s.perMinute++;return {ok:true,state:s};
}
export function validRequest(x){if(!x||typeof x.id!=='string'||!/^[a-f0-9]{32}$/.test(x.id))return false;const keys=Object.keys(x).sort().join(',');return ['analyst','agent'].includes(x.role)?keys==='id,role':x.role==='triage'&&keys==='area,id,priority,role'&&['workers','security','crm','dashboard'].includes(x.area)&&[75,80,85,90,95,100].includes(x.priority);}
export function validToken(x){return typeof x==='string'&&/^[a-fA-F0-9]{64}$/.test(x);}
export function equalToken(a,b){if(!validToken(a)||!validToken(b))return false;let z=0;for(let i=0;i<64;i++)z|=a.charCodeAt(i)^b.charCodeAt(i);return z===0;}
