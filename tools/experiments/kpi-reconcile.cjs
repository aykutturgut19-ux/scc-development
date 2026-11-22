'use strict';
// Read-only, fail-closed reconciliation. No Notion credentials or writes.
function reconcile(rows, options = {}) {
  if (!Array.isArray(rows) || !options.cutoff || !options.start) throw Error('Complete rows and date boundaries required');
  const seen = new Set(); const accepted = []; const excluded = [];
  for (const row of rows) {
    const date = row['date:Tarih:start'];
    const plant = row.Fabrika || row.Tesis;
    const status = String(row.Durum || '').toLocaleLowerCase('tr-TR');
    const id = row.url;
    if (!id || !date || !plant || !status) { excluded.push({id, reason:'incomplete'}); continue; }
    if (date < options.start || date > options.cutoff) { excluded.push({id,reason:'outside-period'}); continue; }
    if (!options.allowedStatuses.includes(status)) { excluded.push({id,reason:'unconfirmed'}); continue; }
    const key = `${date}|${String(plant).normalize('NFKC').trim().toLocaleLowerCase('tr-TR')}`;
    if (seen.has(key)) { excluded.push({id,reason:'duplicate-date-plant'}); continue; }
    seen.add(key); accepted.push(id);
  }
  return {count:accepted.length, accepted, excluded, verified:excluded.every(x=>x.reason!=='incomplete')};
}
module.exports = {reconcile};
