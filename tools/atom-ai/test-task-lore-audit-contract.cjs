'use strict';
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const root=__dirname;
const read=name=>JSON.parse(fs.readFileSync(path.join(root,name),'utf8'));
const catalog=read('agent-catalog.json');
const envelope=read('specialist-task-envelope.schema.json');
const lore=read('lore-handoff.schema.json');
const audit=read('audit-review.schema.json');
function required(schema,names){for(const name of names)assert(schema.required.includes(name),schema.title+' missing '+name);}
function closed(schema){assert.equal(schema.additionalProperties,false,schema.title+' must reject undeclared fields');}
required(envelope,['schemaVersion','taskId','agentId','domain','dataBoundary','prompt','state','execution']);closed(envelope);
assert.equal(envelope.properties.state.const,'held');
for(const flag of ['modelCalls','remoteQueued','dispatched','paidFallback'])assert.notEqual(envelope.properties.execution.properties[flag],undefined);
assert.deepEqual(envelope.properties.agentId.enum,catalog.agents.map(a=>a.id));
for(const a of catalog.agents){
 const boundary=envelope.properties.dataBoundary.enum;
 assert(boundary.includes(a.dataBoundary),a.id+' data boundary missing from task envelope');
}
required(lore,['taskId','recordedAt','eventType','decision','rationale','sourceRefs','evidence','outcome','nextActions','provenance','sensitivity']);closed(lore);
assert(lore.properties.sourceRefs.minItems>=1,'Lore handoff must include source lineage');
assert(lore.properties.evidence.items.properties.verification.enum.includes('unverified'));
required(audit,['reviewId','taskId','reviewerAgentId','independent','reviewMode','checks','findings','verdict','executionAllowed','reviewedAt']);closed(audit);
assert.deepEqual(audit.properties.reviewerAgentId.enum,['audit_contract','independent_auditor']);
assert.deepEqual(audit.properties.reviewMode.enum,['contract_only','live_independent']);
assert.equal(audit.properties.independent.type,'boolean');
assert.equal(audit.properties.executionAllowed.const,false);
for(const area of ['source_integrity','authorization','cost_and_quota','data_boundary','test_evidence','lore_traceability'])assert(audit.properties.checks.items.properties.area.enum.includes(area));
assert(audit.properties.checks.minItems>=5);
assert.equal(catalog.executionContract.modelDispatchEnabled,false);
assert.equal(catalog.executionContract.paidFallback,false);
console.log('ATOM_TASK_LORE_AUDIT_SCHEMA_CONTRACT_PASS');
