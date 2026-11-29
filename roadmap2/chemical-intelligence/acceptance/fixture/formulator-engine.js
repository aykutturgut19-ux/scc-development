'use strict';
(function(root){const valid=x=>typeof x==='number'&&Number.isFinite(x)&&x>=0;
function select(data,science,goal){if(!['strength28','grinding','energy'].includes(goal))return [];
 const predicate=r=>goal==='strength28'?r.metric==='compressive_strength'&&r.age===28:goal==='energy'?r.metric==='specific_energy':r.metric==='blaine'||r.metric==='mill_output';
 return data.filter(c=>c.components.length&&Math.abs(c.components.reduce((a,x)=>a+x.weight,0)-100)<1e-6).map(c=>{const e=science.experiments.find(x=>x.formulation===c.name);return {...c,experiment:e?.id??null,cement:e?.cement??null,measurements:e?.results.filter(predicate)??[]}}).filter(c=>c.measurements.some(r=>valid(r.base)&&valid(r.trial)));
}
function batch(candidate,{total,activePct,inputs,waterPrice}){
 if(!candidate||!['dry_active','as_supplied'].includes(candidate.basis)||!valid(total)||total<=0||total>1e6||!Array.isArray(inputs)||inputs.length!==candidate.components.length)return {ok:false,reason:'invalid_or_unconfirmed_basis'};
 if(candidate.components.some(x=>!valid(x.weight))||Math.abs(candidate.components.reduce((s,x)=>s+x.weight,0)-100)>1e-6)return {ok:false,reason:'invalid_composition'};
 if(candidate.basis==='dry_active'&&(!valid(activePct)||activePct<=0||activePct>100||!valid(waterPrice)))return {ok:false,reason:'active_inputs_required'};
 let mass=0,cost=0;const lines=[];
 for(const [i,c] of candidate.components.entries()){const x=inputs[i];if(!x||!valid(x.price)||candidate.basis==='dry_active'&&(!valid(x.active)||x.active<=0||x.active>100))return {ok:false,reason:'invalid_component_inputs'};
 const kg=total*c.weight/100*(candidate.basis==='dry_active'?activePct/x.active:1);mass+=kg;cost+=kg*x.price;lines.push({material:c.material,kg,cost:kg*x.price});}
 if(!Number.isFinite(cost)||!Number.isFinite(mass)||mass>total+1e-7)return {ok:false,reason:'infeasible_active_fraction'};
 const water=Math.max(0,total-mass);cost+=water*(candidate.basis==='dry_active'?waterPrice:0);if(!Number.isFinite(cost))return {ok:false,reason:'invalid_cost'};
 return {ok:true,lines,water,total,cost,costPerKg:cost/total,status:'calculated_patent_example_not_validated'};
}
const api={select,batch};if(typeof module==='object')module.exports=api;else root.Formulator=api;})(typeof globalThis!=='undefined'?globalThis:this);
