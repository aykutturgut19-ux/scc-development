// SCC test-project domain adapter. No network, storage, model or CRM writes.
export const PROJECT_ID = 'prj_GzuV4gUW2DfIP6qiDNPGiOEvKGAD';
const kinds = new Set(['visit', 'sample', 'trial']);
const statuses = new Set(['open', 'completed', 'cancelled', 'unknown']);
const idPattern = /^[A-Za-z0-9_-]{1,80}$/;
export function validDate(value) {
  return typeof value === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(value) && Number.isFinite(Date.parse(value)) && new Date(value).toISOString().slice(0,10) === value;
}
export function normalizeName(value) {
  return String(value).normalize('NFKC').toLocaleLowerCase('tr-TR').replace(/\s+/g,' ').trim();
}
export function resolveFactory(value, factories) {
  if (typeof value !== 'string' || value.length > 160) return null;
  const matches = factories.filter(f => f.id === value || normalizeName(f.name) === normalizeName(value));
  return matches.length === 1 ? matches[0] : null;
}
export function reconcile(records, factories) {
  if (!Array.isArray(records) || !Array.isArray(factories)) throw new TypeError('Array inputs required');
  const counts = {accepted:0, duplicateReplay:0, conflict:0, missingId:0, unknownFactory:0, invalid:0};
  const slots = new Map(), poisoned = new Set();
  for (const record of records) {
    if (!record || typeof record !== 'object') { counts.invalid++; continue; }
    if (!record.id) { counts.missingId++; continue; }
    if (typeof record.id !== 'string' || !idPattern.test(record.id) || !kinds.has(record.kind) || !statuses.has(record.status) ||
        (record.occurredOn !== null && !validDate(record.occurredOn)) ||
        (record.followUpOn != null && !validDate(record.followUpOn)) ||
        (record.outcome != null && !['success','failure'].includes(record.outcome)) ||
        (record.outcome != null && (record.kind !== 'trial' || record.status !== 'completed'))) { counts.invalid++; continue; }
    if (!factories.some(f => f.id === record.factoryId)) { counts.unknownFactory++; continue; }
    const item = {id:record.id, kind:record.kind, factoryId:record.factoryId, status:record.status,
      occurredOn:record.occurredOn, followUpOn:record.followUpOn ?? null, outcome:record.outcome ?? null};
    const key = `${item.kind}:${item.id}`;
    if (poisoned.has(key)) { counts.conflict++; continue; }
    if (slots.has(key)) {
      if (JSON.stringify(slots.get(key)) === JSON.stringify(item)) counts.duplicateReplay++;
      else { slots.delete(key); poisoned.add(key); counts.conflict++; }
    } else slots.set(key,item);
  }
  counts.accepted = slots.size;
  return {events:[...slots.values()], counts};
}
export function capacitySummary(factories) {
  let knownTonsPerYear = 0, unknownCapacityCount = 0;
  for (const f of factories) {
    if (typeof f.capacityTonsPerYear === 'number' && Number.isFinite(f.capacityTonsPerYear) && f.capacityTonsPerYear >= 0) knownTonsPerYear += f.capacityTonsPerYear;
    else unknownCapacityCount++;
  }
  return {knownTonsPerYear, unknownCapacityCount, basis:'installed-capacity'};
}
export function summarize(events, {from='2026-01-01', to='2026-12-31'}={}) {
  if (!validDate(from) || !validDate(to) || from > to) throw new TypeError('Invalid period');
  const scoped = events.filter(e => validDate(e.occurredOn) && e.occurredOn >= from && e.occurredOn <= to);
  const trials = scoped.filter(e => e.kind === 'trial' && e.status === 'completed' && ['success','failure'].includes(e.outcome));
  return {from,to,visits:scoped.filter(e=>e.kind==='visit').length,
    completedVisits:scoped.filter(e=>e.kind==='visit' && e.status==='completed').length,
    samples:scoped.filter(e=>e.kind==='sample').length,trials:scoped.filter(e=>e.kind==='trial').length,
    trialSuccesses:trials.filter(e=>e.outcome==='success').length, resolvedTrials:trials.length,
    trialSuccessRate:trials.length ? trials.filter(e=>e.outcome==='success').length/trials.length : null,
    undatedEvents:events.filter(e=>!validDate(e.occurredOn)).length};
}
export function analyze(events, asOf) {
  if (!validDate(asOf)) throw new TypeError('Explicit valid asOf required');
  return {mode:'deterministic', modelConnected:false, paidCalls:0,
    overdue:events.filter(e=>e.status==='open' && validDate(e.followUpOn) && e.followUpOn<asOf).sort((a,b)=>a.followUpOn.localeCompare(b.followUpOn)),
    unknownFollowUp:events.filter(e=>e.status==='open' && !validDate(e.followUpOn)).length};
}
export function makeReadApi({verifySession, readEvents, factories}) {
  // A production caller must inject a server-side cryptographic session verifier.
  // Request headers/body are NEVER interpreted as authenticated session claims here.
  return async request => {
    const headers = {'Cache-Control':'no-store','Content-Type':'application/json','X-Content-Type-Options':'nosniff'};
    const reply = (status, body) => ({status,headers,body});
    if (request.method !== 'GET') return reply(405,{error:'method_not_allowed'});
    let session;
    try { session = typeof verifySession === 'function' ? await verifySession(request) : null; }
    catch { return reply(401,{error:'unauthorized'}); }
    if (!session?.subject) return reply(401,{error:'unauthorized'});
    if (!Array.isArray(session.scopes) || !session.scopes.includes('scc:read')) return reply(403,{error:'forbidden'});
    if (!kinds.has(request.kind) || (request.factoryId != null && !factories.some(f=>f.id===request.factoryId))) return reply(400,{error:'invalid_query'});
    try {
      const data = reconcile(await readEvents(request.kind), factories);
      return reply(200,{...data,events:data.events.filter(e=>e.kind===request.kind && (!request.factoryId || e.factoryId===request.factoryId))});
    } catch { return reply(502,{error:'source_unavailable'}); }
  };
}
