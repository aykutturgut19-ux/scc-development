'use strict';
const assert=require('node:assert/strict');
const evidence=require('./gateway-evidence.json');
const providers=require('./provider-catalog.json');
const catalog=require('./agent-catalog.json');
assert.equal(evidence.asOf,'2026-12-21');
assert.equal(evidence.currentGate.dispatchAllowed,false);
assert.equal(evidence.currentGate.paidFallback,false);
assert.equal(evidence.currentGate.modelCallsThisIntegrationTurn,0);
assert.equal(evidence.historicalWorkerReceipts.length,6);
for(const receipt of evidence.historicalWorkerReceipts){assert.equal(receipt.status,200);assert.equal(receipt.modelCalls,1);assert.equal(receipt.provider,'cloudflare/ai');assert.match(receipt.scope,/synthetic|fixture/);}
assert(providers.providers.every(p=>p.dispatchAllowed===false&&p.paidFallback===false));
assert.equal(providers.rules.dispatchAllowed,false);
assert.equal(catalog.executionContract.modelDispatchEnabled,false);
assert.equal(catalog.executionContract.paidFallback,false);
for(const p of providers.providers)assert(typeof p.summary==='string'&&p.summary.length>10);
console.log('ATOM_GATEWAY_EVIDENCE_CONTRACT_PASS');
