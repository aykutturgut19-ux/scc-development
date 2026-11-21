'use strict';
// Pure, read-only reconciliation. No Notion writes or network calls.
function reconcile(records, { start = '2026-06-01', end = '2026-11-21' } = {}) {
  if (!Array.isArray(records)) throw new TypeError('records must be an array');
  const accepted = new Map(), excluded = [];
  for (const r of records) {
    const date = typeof r.date === 'string' ? r.date.slice(0, 10) : '';
    const plantId = typeof r.plantId === 'string' ? r.plantId.trim().toLowerCase() : '';
    if (!/^\\d{4}-\\d{2}-\\d{2}$/.test(date) || date < start || date > end) {
      excluded.push({ id: r.id, reason: 'outside-period-or-invalid-date' }); continue;
    }
    if (!plantId || !/^[a-f0-9-]{32,36}$/.test(plantId)) {
      excluded.push({ id: r.id, reason: 'missing-stable-plant-id' }); continue;
    }
    if (r.completed !== true || r.physicalConfirmed !== true) {
      excluded.push({ id: r.id, reason: 'unconfirmed-or-incomplete' }); continue;
    }
    const key = date + '|' + plantId.replace(/-/g, '');
    if (accepted.has(key)) {
      excluded.push({ id: r.id, reason: 'duplicate-date-plant', keptId: accepted.get(key).id });
      continue;
    }
    accepted.set(key, { id: r.id, date, plantId });
  }
  return { count: accepted.size, accepted: [...accepted.values()], excluded };
}
module.exports = { reconcile };
