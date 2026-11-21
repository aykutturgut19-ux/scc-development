'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
const {reconcile}=require('./kpi-reconcile.cjs');
const make=(date,facility,status='Tamamlandı')=>({'date:Tarih:start':date,Fabrika:facility,Durum:status});
test('date window and future records excluded',()=>{assert.equal(reconcile([make('2026-06-01','A'),make('2026-11-22','B')]).count,1)});
test('facility and date duplicates are not double counted',()=>{const r=reconcile([make('2026-07-01','A'),make('2026-07-01','a'),make('2026-07-02','A')]);assert.equal(r.count,2);assert.equal(r.excluded[0].reason,'duplicate')});
test('unconfirmed and missing facilities excluded',()=>{const r=reconcile([make('2026-07-01','A','Planlandı'),make('2026-07-01','')]);assert.equal(r.count,0);assert.deepEqual(r.excluded.map(x=>x.reason),['unconfirmed','facility'])});
test('no mutation to source records',()=>{const a=Object.freeze(make('2026-07-01','A'));reconcile([a]);assert.equal(a.Durum,'Tamamlandı')});
