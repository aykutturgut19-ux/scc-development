'use strict';
// SCC pure, side-effect-free commercial/industrial calculators.
// All amounts are scenario estimates, never CRM sales or measured plant output.
function finiteNonnegative(n) { return typeof n === 'number' && Number.isFinite(n) && n >= 0; }
function opportunity({cementTonnesPerYear, dosageGramsPerTonne, adoptionRate=1, captureRate=1, pricePerKg=null}) {
  if (![cementTonnesPerYear,dosageGramsPerTonne,adoptionRate,captureRate].every(finiteNonnegative) || adoptionRate>1 || captureRate>1 || (pricePerKg!==null && !finiteNonnegative(pricePerKg))) return {ok:false,error:'invalid_input'};
  const additiveKgPerYear=cementTonnesPerYear*dosageGramsPerTonne/1000*adoptionRate;
  const obtainableKgPerYear=additiveKgPerYear*captureRate;
  return {ok:true,kind:'scenario_not_actual',additiveTonnesPerYear:additiveKgPerYear/1000,obtainableTonnesPerYear:obtainableKgPerYear/1000,estimatedRevenue:pricePerKg===null?null:obtainableKgPerYear*pricePerKg};
}
function trialComparison({baseline=null,trial=null,lowerIsBetter=false}) {
  if (!finiteNonnegative(baseline)||!finiteNonnegative(trial)) return {ok:false,error:'measurement_missing_or_invalid'};
  if (baseline===0) return {ok:false,error:'zero_baseline'};
  const changePercent=(trial-baseline)/baseline*100;
  return {ok:true,changePercent,improvementPercent:lowerIsBetter?-changePercent:changePercent,kind:'measured_comparison_not_sales'};
}
function dosageCost({dosageGramsPerTonne,pricePerKg}) {
  if (![dosageGramsPerTonne,pricePerKg].every(finiteNonnegative)) return {ok:false,error:'invalid_input'};
  return {ok:true,costPerCementTonne:dosageGramsPerTonne/1000*pricePerKg};
}
module.exports={opportunity,trialComparison,dosageCost};
