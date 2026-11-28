'use strict';
// Pure analytics, no network, no model calls, no private data persistence.
// A dataset describes one source population. Never silently merge map and national scopes.
const finite=x=>typeof x==='number'&&Number.isFinite(x);
const positive=x=>finite(x)&&x>0;
const nonnegative=x=>finite(x)&&x>=0;
const div=(a,b)=>nonnegative(a)&&positive(b)?a/b:null;
const count=(x,name)=>{if(!Number.isSafeInteger(x)||x<0)throw Error('invalid '+name);return x};
const metrics=['rows','capacity_known','production_known','estimated_capacity','disclosed_production','paired'];
const sums=['capacity','production','paired_production','paired_period_capacity'];
function capacityPeriod(row,{scope,source,asOf}){
 if(!['notion_source_population','mapped_population'].includes(scope)||typeof source!=='string'||!source||typeof asOf!=='string'||!Number.isFinite(Date.parse(asOf)))throw Error('missing provenance');
 if(!Number.isSafeInteger(row.year)||row.year<1900||row.year>2100||!Number.isInteger(row.months)||row.months<1||row.months>12)throw Error('invalid period');
 for(const k of metrics)count(row[k],k);
 if(row.capacity_known>row.rows||row.production_known>row.rows||row.estimated_capacity>row.capacity_known||row.disclosed_production>row.production_known||row.paired>Math.min(row.capacity_known,row.production_known))throw Error('inconsistent counts');
 for(const k of sums)if(row[k]!==null&&!nonnegative(row[k]))throw Error('invalid '+k);
 for(const [k,n] of [['capacity',row.capacity_known],['production',row.production_known],['paired_production',row.paired],['paired_period_capacity',row.paired]])if((n===0)!==(row[k]===null))throw Error('missingness mismatch '+k);
 const coverage=div(row.production_known,row.rows),utilization=div(row.paired_production,row.paired_period_capacity);
 const signals=[];
 if(row.capacity_known<row.rows)signals.push({type:'missing_capacity',count:row.rows-row.capacity_known});
 if(row.production_known<row.rows)signals.push({type:'missing_production',count:row.rows-row.production_known});
 if(row.disclosed_production<row.production_known)signals.push({type:'non_disclosed_production',count:row.production_known-row.disclosed_production});
 if(row.estimated_capacity>0)signals.push({type:'estimated_capacity',count:row.estimated_capacity});
 if(row.months<12)signals.push({type:'partial_year',months:row.months});
 if(utilization!==null&&utilization>1)signals.push({type:'review_utilization_above_capacity'});
 return {schemaVersion:1,scope,source,asOf,year:row.year,months:row.months,region:row.region??null,facilities:row.rows,knownCapacity:row.capacity_known,knownProduction:row.production_known,disclosedProduction:row.disclosed_production,otherProduction:row.production_known-row.disclosed_production,pairedFacilities:row.paired,annualKnownCapacityT:row.capacity,knownPeriodProductionT:row.production,matchedPeriodCapacityT:row.paired_period_capacity,matchedProductionT:row.paired_production,utilization,productionCoverage:coverage,capacityCoverage:div(row.capacity_known,row.rows),signals};
}
function comparePeriods(a,b){
 if(a.schemaVersion!==1||b.schemaVersion!==1||a.scope!==b.scope||a.source!==b.source||a.region!==b.region||a.months!==b.months)return {comparable:false,reason:'scope_or_period_mismatch'};
 // Aggregate change is NOT same-facility growth unless membership separately reconciled.
 return {comparable:true,kind:'reported_aggregate_change_not_matched_cohort',productionChange:positive(a.knownPeriodProductionT)&&nonnegative(b.knownPeriodProductionT)?b.knownPeriodProductionT/a.knownPeriodProductionT-1:null,utilizationPointChange:finite(a.utilization)&&finite(b.utilization)?100*(b.utilization-a.utilization):null};
}
function capacitySignals(periods){
 return periods.flatMap(p=>p.signals.filter(s=>s.type!=='partial_year').map(s=>({year:p.year,months:p.months,region:p.region,scope:p.scope,...s,recommendation:s.type==='missing_production'?'verify_company_production_disclosure':s.type==='missing_capacity'?'verify_plant_capacity_source':s.type==='non_disclosed_production'?'retain_estimate_label_and_seek_measured_data':s.type==='estimated_capacity'?'verify_clinker_multiplier':'review_source_and_period'})));
}
// Commercial opportunity: scenario only, never a forecast or inferred actual demand.
function commercialScenario({cementProductionT,doseGPerT,reachableShare,pricePerKg}){
 if(!nonnegative(cementProductionT)||!nonnegative(doseGPerT)||!nonnegative(reachableShare)||reachableShare>1||!nonnegative(pricePerKg))return {status:'missing_or_invalid_inputs'};
 const addressableKg=cementProductionT*doseGPerT/1000*reachableShare;
 return {status:'scenario',addressableKg,revenue:addressableKg*pricePerKg};
}
// Technical economics: all cost values in same currency; clinker reduction is percentage points.
function technicalScenario({doseGPerT,additiveCostPerKg,clinkerReductionPoints,clinkerCostPerT,replacementCostPerT,energySavingKWhPerT,electricityCostPerKWh}){
 const xs=[doseGPerT,additiveCostPerKg,clinkerReductionPoints,clinkerCostPerT,replacementCostPerT,energySavingKWhPerT,electricityCostPerKWh];
 if(!xs.every(nonnegative)||clinkerReductionPoints>100)return {status:'missing_or_invalid_inputs'};
 const additiveCostPerT=doseGPerT/1000*additiveCostPerKg,materialSavingPerT=clinkerReductionPoints/100*(clinkerCostPerT-replacementCostPerT),energySavingPerT=energySavingKWhPerT*electricityCostPerKWh;
 return {status:'scenario_requires_lab_and_factory_validation',additiveCostPerT,materialSavingPerT,energySavingPerT,netSavingPerT:materialSavingPerT+energySavingPerT-additiveCostPerT};
}
module.exports={capacityPeriod,comparePeriods,capacitySignals,commercialScenario,technicalScenario};
