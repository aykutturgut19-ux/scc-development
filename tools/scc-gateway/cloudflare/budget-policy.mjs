// Fail-closed provider-specific budget gate. A lease is trusted deployment configuration,
// never input from a browser, model, arbitrary client, or public catalog.
export const MAX_PLAN_LEASE_MS=48*60*60*1000;
export function legacyBudget(env,now=Date.now()){
 const date=env.SCC_FREE_BUDGET_VALID_UNTIL;
 if(typeof date!=='string'||!/^\d{4}-\d{2}-\d{2}$/.test(date))return false;
 const ms=Date.parse(date+'T00:00:00Z');
 return Number.isFinite(ms)&&new Date(ms).toISOString().slice(0,10)===date&&date>=new Date(now).toISOString().slice(0,10);
}
export function makeCloudflareLease(evidence,now=Date.now()){
 // Positive proof required. Absence of subscriptions alone is not sufficient.
 if(!evidence||evidence.subscriptionsVerified!==true||!Array.isArray(evidence.subscriptions)||evidence.subscriptions.length!==0||evidence.accountUsageModel!=='free'||evidence.coreUsageModel!=='free'||evidence.bridgeUsageModel!=='free'||!Number.isSafeInteger(now)||now<=0)return null;
 return {version:1,provider:'cloudflare/ai',plan:'free',verifiedAt:now,expiresAt:now+MAX_PLAN_LEASE_MS};
}
export function cloudflareLeaseValid(raw,now=Date.now()){
 try{
  if(typeof raw!=='string'||raw.length>512)return false;
  const v=JSON.parse(raw);
  return v&&Object.keys(v).sort().join(',')==='expiresAt,plan,provider,verifiedAt,version'&&v.version===1&&v.provider==='cloudflare/ai'&&v.plan==='free'&&Number.isSafeInteger(v.verifiedAt)&&Number.isSafeInteger(v.expiresAt)&&v.verifiedAt>0&&v.verifiedAt<=now&&v.expiresAt>now&&v.expiresAt-v.verifiedAt===MAX_PLAN_LEASE_MS;
 }catch{return false}
}
export function cloudflareBudget(env,now=Date.now()){
 return env.SCC_CF_AI_FREE_CONFIRMED==='true'&&(legacyBudget(env,now)||cloudflareLeaseValid(env.SCC_CF_PLAN_LEASE,now));
}
export function groqBudget(env,now=Date.now()){
 return legacyBudget(env,now)&&env.SCC_GROQ_FREE_CONFIRMED==='true'&&typeof env.SCC_GROQ_API_KEY==='string'&&env.SCC_GROQ_API_KEY.trim().length>0;
}
