// Permanent evidence of the upstream quota response, not a plan entitlement.
export const ovhHold=Object.freeze({provider:'ovhcloud/test',observedAt:'2026-11-28T16:16:07.680Z',retryAfterSeconds:2879033,blockedUntil:'2027-01-01T00:00:00.680Z',run:46164117375,job:141037744457});
export const ovhHoldUntil=Date.parse(ovhHold.blockedUntil);
export function ovhHoldRemaining(now=Date.now()){return Math.max(0,Math.ceil((ovhHoldUntil-now)/1000))}
