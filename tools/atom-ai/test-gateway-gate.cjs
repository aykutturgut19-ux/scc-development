'use strict';
const assert=require('node:assert/strict');
const {resolveAgent,canDispatch}=require('./gateway-gate.cjs');
const ids=['cement_sales','chemical_expert','software_developer','researcher','independent_auditor','data_analyst'];
for(const id of ids){const result=resolveAgent(id);assert.equal(result.dispatch,false,id);assert.equal(result.modelCalls,0,id);assert.equal(result.status,'blocked',id);}
assert.equal(resolveAgent('not-an-agent').status,'unknown_agent');
assert.equal(canDispatch('software_developer'),false);
console.log('ATOM_GATE_FAIL_CLOSED_PASS');
