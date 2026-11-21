'use strict';
// Pure, read-only reconciliation of already fetched Notion saved-view rows.
function reconcile(rows, {from='2026-06-01', through='2026-11-21', type='visit'}={}) {
  if (!Array.isArray(rows)) throw new TypeError('rows must be an array');
  const accepted = [], excluded = [], seen = new Set();
  for (const row of rows) {
    const date = String(row['date:Tarih:start'] || '').slice(0,10);
    const facility = String(row.Fabrika || row['Excel fabrika'] || '').trim();
    const status = String(row.Durum || '').toLocaleLowerCase('tr-TR');
    const eligible = type === 'visit' ? /tamamlan|gerçekleş|yapıldı/.test(status) : /gerçekleş|tamamlan|yapıldı/.test(status);
    const key = `${date}|${facility.toLocaleLowerCase('tr-TR')}`;
    if (!/^\d{4}-\d{2}-\d{2}$/.test(date) || date < from || date > through) { excluded.push({reason:'date',url:row.url}); continue; }
    if (!facility) { excluded.push({reason:'facility',url:row.url}); continue; }
    if (!eligible) { excluded.push({reason:'unconfirmed',url:row.url}); continue; }
    if (seen.has(key)) { excluded.push({reason:'duplicate',url:row.url}); continue; }
    seen.add(key); accepted.push({date,facility,url:row.url});
  }
  return {count:accepted.length,accepted,excluded};
}
module.exports={reconcile};
