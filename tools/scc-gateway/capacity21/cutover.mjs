// Independent freeze/drain/snapshot verifier. Reads must be server-owned and authenticated.
// A public request or model output cannot supply account or freeze evidence.
const hash=s=>typeof s==='string'&&/^[a-f0-9]{64}$/.test(s);
const n=x=>Number.isSafeInteger(x)&&x>=0;
const sha=async text=>Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(text))),b=>b.toString(16).padStart(2,'0')).join('');
export async function exactSnapshot(raw,expected){
 if(typeof raw!=='string'||raw.length>262144||!hash(expected)||await sha(raw)!==expected)return null;
 try{const x=JSON.parse(raw),p=x.payload;if(!p||Object.keys(p).sort().join(',')!=='native_receipts,quota,requests'||!Array.isArray(p.quota)||p.quota.length>4||!Array.isArray(p.requests)||p.requests.length>128||!Array.isArray(p.native_receipts)||p.native_receipts.length>128||!Number.isFinite(Date.parse(x.capturedAt)))return null;return x;}catch{return null}
}
export function createFenceVerifier({readSource,readTarget,readHost,clock=Date.now}){
 return async fence=>{
  try{
   const now=clock();if(!hash(fence?.snapshotHash)||!n(fence.expires)||fence.expires<=now||fence.expires-now>86400000)return false;
   const [s,t,h]=await Promise.all([readSource(),readTarget(),readHost()]);
   // Missing evidence, live legacy route, unconfirmed drain or a second active provider pool all fail closed.
   if(s?.frozen!==true||s.drained!==true||s.legacyCallsDenied!==true||s.inflight!==0||t?.countersReconciled!==true||t.exclusiveAuthority!==true||t.parallelUnmeteredUse!==false||s.snapshotHash!==fence.snapshotHash||t.snapshotHash!==fence.snapshotHash)return false;
   if(h?.workersFree!==true||h.zeroChargeHardStop!==true||h.accountUsageComplete!==true||!n(h.verifiedAt)||h.verifiedAt>now||!n(h.expiresAt)||h.expiresAt<fence.expires||h.expiresAt<=now||!n(h.remainingAlarmBudget)||h.remainingAlarmBudget<1)return false;
   if(typeof s.raw!=='string'||s.raw!==t.raw||!await exactSnapshot(s.raw,fence.snapshotHash))return false;
   const x=JSON.parse(s.raw),captured=Date.parse(x.capturedAt);
   if(!n(s.frozenAt)||captured<s.frozenAt||captured>now)return false;
   return true;
  }catch{return false;}
 };
}
