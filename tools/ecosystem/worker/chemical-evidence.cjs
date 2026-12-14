'use strict';
// Evidence only. Input is a projection, not authentication or a task lease.
function analyze(rows){
 const need=(ok,c)=>{if(!ok)throw Error(c)};
 const ints=['rows','pairs','experiments','negative','positive','equal','missing_basis','missing_scale','missing_location','missing_age','numeric_active','price_count'];
 need(Array.isArray(rows)&&rows.length>0&&rows.length<=1000,'CCI_PROJECTION_DENIED');
 const seen=new Set(),totals=Object.fromEntries(ints.map(k=>[k,0]));let prices=null,largest=0,sourceRecords=0;
 for(const row of rows){
  need(row&&Object.keys(row).sort().join(',')===['source_id',...ints].sort().join(','),'CCI_FIELDS_DENIED');
  need(row.source_id===null||typeof row.source_id==='string'&&/^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$/i.test(row.source_id),'CCI_SOURCE_DENIED');
  need(!seen.has(row.source_id),'CCI_DUPLICATE_SOURCE');seen.add(row.source_id);
  need(ints.every(k=>Number.isSafeInteger(row[k])&&row[k]>=0&&row[k]<=10000000),'CCI_COUNT_DENIED');
  need(row.rows>0&&row.pairs<=row.rows&&row.negative+row.positive+row.equal===row.pairs&&['experiments','missing_basis','missing_scale','missing_location','missing_age','numeric_active'].every(k=>row[k]<=row.pairs)&&(!row.pairs||row.experiments>0)&&(row.source_id!==null||row.pairs===0),'CCI_RECONCILIATION_DENIED');
  if(prices===null)prices=row.price_count;need(prices===row.price_count,'CCI_PRICE_DRIFT');
  if(row.pairs){sourceRecords++;largest=Math.max(largest,row.pairs)}
  for(const k of ints)if(k!=='price_count')totals[k]+=row[k];
 }
 totals.price_count=prices;
 return {contract:'cci_paired_strength_evidence_v1',state:'research_evidence_only',...totals,held:totals.rows-totals.pairs,sourceRecords,largestSourcePairs:largest,largestSourceShare:totals.pairs?largest/totals.pairs:null,sourceCoverage:rows.map(r=>({sourceId:r.source_id,pairs:r.pairs,negative:r.negative,positive:r.positive,equal:r.equal})),sourceFamilyIndependenceVerified:false,activeDoseVerified:false,training:{allowed:false,reason:'source_family_rights_expert_approval_and_compute_quota_required'},optimization:{allowed:false,reason:prices===0?'missing_prices_and_validated_model':'validated_model_and_comparable_cost_basis_required'},dispatchAllowed:false,modelCalls:0,authorityWrites:0,productionWrites:0,independentAcceptance:false,releaseAllowed:false};
}
module.exports={analyze};
