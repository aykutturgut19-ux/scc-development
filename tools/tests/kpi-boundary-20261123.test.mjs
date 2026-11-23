// Isolated, dependency-free regression guard. Does not access or mutate CRM.
import assert from 'node:assert/strict';
import test from 'node:test';

const PERIOD_START = '2026-06-01';
function countCompletedVisits(rows, today) {
  const unique = new Set();
  for (const row of rows) {
    if (row.status !== 'Tamamlandı' || !row.date || row.date < PERIOD_START || row.date > today || !row.factoryId) continue;
    unique.add(row.date + '|' + row.factoryId);
  }
  return unique.size;
}
function monthlyTrend(rows, today) {
  const currentMonth = today.slice(0, 7);
  return rows.filter(row => row.month <= currentMonth);
}
test('completed visits: date, factory and duplicate guard', () => {
  const rows = [
    {date:'2026-11-20',factoryId:'A',status:'Tamamlandı'},
    {date:'2026-11-20',factoryId:'A',status:'Tamamlandı'},
    {date:'2026-11-20',factoryId:'B',status:'Tamamlandı'},
    {date:'2026-11-24',factoryId:'A',status:'Tamamlandı'},
    {date:'2026-05-30',factoryId:'A',status:'Tamamlandı'},
    {date:'2026-11-21',factoryId:'C',status:'Planlandı'},
    {date:'2026-11-21',factoryId:'',status:'Tamamlandı'},
  ];
  assert.equal(countCompletedVisits(rows,'2026-11-23'),2);
});
test('future zero month is not treated as decline', () => {
  assert.deepEqual(monthlyTrend([{month:'2026-11',count:4},{month:'2026-12',count:0}],'2026-11-23'),[{month:'2026-11',count:4}]);
});
