'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const {opportunity,trialComparison,dosageCost}=require('./calculators.cjs');
test('1 million tonnes at 300 g/t is 300 tonnes annual additive',()=>{
  const r=opportunity({cementTonnesPerYear:1000000,dosageGramsPerTonne:300});
  assert.equal(r.ok,true); assert.equal(r.additiveTonnesPerYear,300);
  assert.equal(r.estimatedRevenue,null);assert.equal(r.kind,'scenario_not_actual');
});
test('capture, adoption and unit price are applied exactly once',()=>{
  const r=opportunity({cementTonnesPerYear:1000000,dosageGramsPerTonne:300,adoptionRate:0.5,captureRate:0.2,pricePerKg:2});
  assert.equal(r.additiveTonnesPerYear,150);assert.equal(r.obtainableTonnesPerYear,30);assert.equal(r.estimatedRevenue,60000);
});
test('unknown price is not silently zero',()=>assert.equal(opportunity({cementTonnesPerYear:1,dosageGramsPerTonne:100}).estimatedRevenue,null));
test('invalid rate and negative inputs rejected',()=>{
  assert.equal(opportunity({cementTonnesPerYear:100,dosageGramsPerTonne:200,captureRate:1.1}).ok,false);
  assert.equal(opportunity({cementTonnesPerYear:-1,dosageGramsPerTonne:200}).ok,false);
});
test('trial strength gain and energy saving use correct directions',()=>{
  assert.equal(trialComparison({baseline:40,trial:44}).improvementPercent,10);
  assert.equal(trialComparison({baseline:40,trial:36,lowerIsBetter:true}).improvementPercent,10);
});
test('missing measurements and zero baseline are not treated as success',()=>{
  assert.equal(trialComparison({baseline:null,trial:44}).ok,false);
  assert.equal(trialComparison({baseline:0,trial:44}).error,'zero_baseline');
});
test('dosage cost in price currency per cement tonne',()=>{
  assert.equal(dosageCost({dosageGramsPerTonne:300,pricePerKg:2}).costPerCementTonne,0.6);
});

test('overflow in annual additive scenario is rejected instead of returning Infinity',()=>{
  const r=opportunity({cementTonnesPerYear:1e308,dosageGramsPerTonne:1e308});
  assert.equal(r.ok,false);assert.equal(r.error,'numeric_overflow');
});
test('overflow in estimated revenue is rejected',()=>{
  const r=opportunity({cementTonnesPerYear:1e100,dosageGramsPerTonne:1e100,pricePerKg:1e200});
  assert.equal(r.ok,false);assert.equal(r.error,'numeric_overflow');
});
test('overflow in dosage cost is rejected',()=>{
  const r=dosageCost({dosageGramsPerTonne:1e308,pricePerKg:1e308});
  assert.equal(r.ok,false);assert.equal(r.error,'numeric_overflow');
});

test('extreme finite trial measurements cannot produce infinite percent gains',()=>{
  const r=trialComparison({baseline:1e-300,trial:1e300});
  assert.equal(r.ok,false);assert.equal(r.error,'numeric_overflow');
});
