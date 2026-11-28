import a from 'node:assert/strict';
import {legacyBudget,makeCloudflareLease,cloudflareLeaseValid,cloudflareBudget,groqBudget,MAX_PLAN_LEASE_MS} from './budget-policy.mjs';
const t=Date.parse('2026-12-01T00:00:00Z');
const evidence={subscriptionsVerified:true,subscriptions:[],accountUsageModel:'free',coreUsageModel:'free',bridgeUsageModel:'free'};
const v=makeCloudflareLease(evidence,t);a(v);const raw=JSON.stringify(v);
a.equal(makeCloudflareLease({...evidence,accountUsageModel:'standard',coreUsageModel:'standard',bridgeUsageModel:'standard'},t),null);
for(const d of [{subscriptionsVerified:false},{subscriptions:[{}]},{accountUsageModel:'standard'},{coreUsageModel:undefined},{bridgeUsageModel:'standard'}])a.equal(makeCloudflareLease({...evidence,...d},t),null);
a(cloudflareLeaseValid(raw,t));a(!cloudflareLeaseValid(raw,t-1));a(!cloudflareLeaseValid(raw,t+MAX_PLAN_LEASE_MS));a(!cloudflareLeaseValid(JSON.stringify({...v,expiresAt:v.expiresAt+1}),t));a(!cloudflareLeaseValid(JSON.stringify({...v,provider:'groq'}),t));
const expired={SCC_FREE_BUDGET_VALID_UNTIL:'2026-11-30',SCC_GROQ_FREE_CONFIRMED:'true',SCC_GROQ_API_KEY:'synthetic',SCC_CF_AI_FREE_CONFIRMED:'true'};
a(!legacyBudget(expired,t));a(!groqBudget(expired,t));a(!cloudflareBudget(expired,t));
a(cloudflareBudget({...expired,SCC_CF_PLAN_LEASE:raw},t));a(!groqBudget({...expired,SCC_CF_PLAN_LEASE:raw},t));
a(!cloudflareBudget({...expired,SCC_CF_PLAN_LEASE:raw,SCC_CF_AI_FREE_CONFIRMED:'false'},t));
a(!legacyBudget({SCC_FREE_BUDGET_VALID_UNTIL:'2026-11-31'},t-86400000));
console.log('SCC_PROVIDER_SPECIFIC_RENEWABLE_LEASE_CONTRACT_PASS');

{
 const {makeOwnerCloudflareLease,OWNER_PLAN_LEASE_MS}=await import('./budget-policy.mjs');
 const e={ownerConfirmedWorkersFree:true,ownerConfirmedNoPayment:true,subscriptionsVerified:true,subscriptions:[],exactAccountVerified:true};
 const raw=JSON.stringify(makeOwnerCloudflareLease(e,t));a(cloudflareLeaseValid(raw,t));a(!cloudflareLeaseValid(raw,t+OWNER_PLAN_LEASE_MS));a(cloudflareBudget({...expired,SCC_CF_PLAN_LEASE:raw},t));a(!groqBudget({...expired,SCC_CF_PLAN_LEASE:raw},t));
 for(const bad of [{subscriptions:[{}]},{ownerConfirmedWorkersFree:false},{ownerConfirmedNoPayment:false},{exactAccountVerified:false}])a.equal(makeOwnerCloudflareLease({...e,...bad},t),null);
 console.log('SCC_OWNER_ATTESTED_CF_ONLY_BUDGET_PASS');
}
