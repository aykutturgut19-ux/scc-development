'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const html=fs.readFileSync(path.join(__dirname,'../examples/agency-agents/scc-master-dashboard-integration/phase4/index.html'),'utf8');
test('calendar links to actual Notion source, never implies unsynchronized dates are live',()=>{
 assert.ok(html.includes('href="https://app.notion.com/p/3cf9effad11a4557863b823b618a7156"'));
 assert.ok(html.includes('Takvim olayları henüz bu görünümle canlı eşitlenmiyor'));
 assert.ok(!html.includes('href="./workspace.html#calendarWorkspace">Detay ↗</a></div><div class="bottom-body"><div class="calendar-title"'));
});
test('customer count requires explicit verified status rather than default false flags',()=>{
 assert.ok(html.includes('customerStatusVerified=window.SCC_PLANT_DATA?.customerStatusVerified===true'));
 assert.ok(html.includes('customers=customerStatusVerified?customerFlags:null'));
 assert.ok(html.includes('Müşteri durumu henüz CRM ile doğrulanmadı'));
});
