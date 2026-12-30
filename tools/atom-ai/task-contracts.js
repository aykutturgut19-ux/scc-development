'use strict';
(function(root,factory){
  const api=factory();
  if(typeof module==='object'&&module.exports) module.exports=api;
  if(root) root.SCCAtomTaskContracts=api;
})(typeof globalThis!=='undefined'?globalThis:(typeof window!=='undefined'?window:this),function(){
  const agents=Object.freeze({
    cement_sales:{domain:'cement_sales',dataBoundary:'sales_only'},
    chemical_expert:{domain:'chemical_intelligence',dataBoundary:'chemical_only'},
    software_developer:{domain:'development',dataBoundary:'development_only'},
    researcher:{domain:'research',dataBoundary:'research_only'},
    independent_auditor:{domain:'assurance',dataBoundary:'cross_domain_read_only'},
    data_analyst:{domain:'analytics',dataBoundary:'source_scoped_read_only'}
  });
  const auditAreas=Object.freeze(['source_integrity','authorization','cost_and_quota','data_boundary','test_evidence','lore_traceability']);
  function nonempty(value,name,max=4000){if(typeof value!=='string'||!value.trim()||value.length>max)throw new TypeError(name+'_invalid');return value.trim();}
  function createEnvelope(input){
    const x=input||{},agent=agents[x.agentId];
    if(!agent)throw new Error('unknown_specialist_agent');
    if(x.domain!==agent.domain||x.dataBoundary!==agent.dataBoundary)throw new Error('specialist_data_boundary_mismatch');
    if(!Array.isArray(x.sourceRefs||[]))throw new TypeError('source_refs_invalid');
    const sourceRefs=[...(x.sourceRefs||[])].map(v=>nonempty(v,'source_ref',512));
    if(new Set(sourceRefs).size!==sourceRefs.length)throw new Error('duplicate_source_ref');
    return Object.freeze({schemaVersion:1,taskId:nonempty(x.taskId,'task_id',128),agentId:x.agentId,domain:agent.domain,dataBoundary:agent.dataBoundary,prompt:nonempty(x.prompt,'prompt',1200),sourceRefs,state:'held',execution:Object.freeze({modelCalls:0,remoteQueued:false,dispatched:false,paidFallback:false})});
  }
  function validateLoreHandoff(x){
    if(!x||x.schemaVersion!==1)throw new Error('lore_schema_version_invalid');
    nonempty(x.taskId,'task_id',128);nonempty(x.decision,'decision');nonempty(x.rationale,'rationale',8000);nonempty(x.outcome,'outcome');
    if(!Number.isFinite(Date.parse(x.recordedAt)))throw new Error('lore_recorded_at_invalid');
    if(!Array.isArray(x.sourceRefs)||x.sourceRefs.length<1||x.sourceRefs.some(v=>typeof v!=='string'||!v.trim()))throw new Error('lore_source_refs_required');
    if(!Array.isArray(x.evidence)||!Array.isArray(x.nextActions))throw new Error('lore_evidence_or_actions_invalid');
    if(!x.provenance||!x.provenance.actor||!x.provenance.tool||!x.provenance.artifactVersion)throw new Error('lore_provenance_required');
    if(!['cement_sales','chemical_intelligence','development','research','assurance','analytics'].includes(x.domain))throw new Error('lore_domain_invalid');
    if(!['task_created','task_classified','task_held','evidence_added','decision_recorded','task_closed'].includes(x.eventType))throw new Error('lore_event_type_invalid');
    for(const e of x.evidence){if(!e||!e.ref||!e.kind||!e.claim||!['verified','unverified','contradicted','not_applicable'].includes(e.verification))throw new Error('lore_evidence_invalid');}
    return true;
  }
  function validateAuditReview(x){
    if(!x||x.schemaVersion!==1)throw new Error('audit_schema_version_invalid');
    nonempty(x.reviewId,'review_id',128);nonempty(x.taskId,'task_id',128);
    if(x.reviewMode==='live_independent'){if(x.reviewerAgentId!=='independent_auditor'||x.independent!==true)throw new Error('independent_reviewer_required');}else if(x.reviewMode==='contract_only'){if(x.reviewerAgentId!=='audit_contract'||x.independent!==false)throw new Error('contract_audit_identity_invalid');}else throw new Error('audit_review_mode_invalid');
    if(x.executionAllowed!==false)throw new Error('audit_cannot_authorize_execution');
    if(!['accepted','rejected','blocked'].includes(x.verdict))throw new Error('audit_verdict_invalid');
    if(!Number.isFinite(Date.parse(x.reviewedAt)))throw new Error('audit_reviewed_at_invalid');
    if(!Array.isArray(x.checks)||!Array.isArray(x.findings))throw new Error('audit_checks_invalid');
    const areas=new Set();
    for(const c of x.checks){if(!auditAreas.includes(c.area)||!['pass','fail','blocked','not_applicable'].includes(c.status)||!Array.isArray(c.evidenceRefs))throw new Error('audit_check_invalid');areas.add(c.area);}
    if(auditAreas.some(area=>!areas.has(area)))throw new Error('audit_required_area_missing');
    if(x.verdict==='accepted'&&x.checks.some(c=>c.status==='fail'||c.status==='blocked'))throw new Error('audit_acceptance_conflicts_with_checks');
    return true;
  }
  return Object.freeze({version:1,agents,auditAreas,createEnvelope,validateLoreHandoff,validateAuditReview});
});
