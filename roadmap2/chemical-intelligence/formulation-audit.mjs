// CI-03 literature-candidate gate. No release approval, no inferred material purity, no external model, no write to production.
export function formulationAudit(c){
 const basis=c.name?.includes("(dry-active basis)")?"dry_active":c.name?.includes("(as-supplied mass basis)")?"as_supplied":null;
 const valid=x=>typeof x==="number"&&Number.isFinite(x)&&x>=0;
 const components=Array.isArray(c.components)?c.components:[];
 const sum=components.length&&components.every(x=>typeof x.material==="string"&&x.material.trim()&&valid(x.weight))?components.reduce((a,b)=>a+b.weight,0):null;
 const balanced=sum!==null&&Math.abs(sum-100)<1e-6;
 const dose=typeof c.dosage_g_ton==="string"&&c.dosage_g_ton.trim()?Number(c.dosage_g_ton):c.dosage_g_ton;
 return {source:c.patent_number||c.doi||null,name:c.name,basis,weightSum:sum,balanced,dose:valid(dose)&&dose>0?dose:null,calculationEligible:balanced&&basis!==null&&Boolean(c.patent_number||c.doi),validation:"literature_candidate_only",releaseAllowed:false};
}
export function calculateBatch(c,{total,activePct=null,prices=[],purities=[],waterPrice=null}={}){
 const a=formulationAudit(c),num=x=>typeof x==="number"&&Number.isFinite(x)&&x>=0;
 if(!a.calculationEligible||!num(total)||total<=0||total>1e6||prices.length!==c.components.length||!prices.every(num))return {ok:false,reason:"missing_basis_composition_or_cost"};
 if(a.basis==="dry_active"&&(!num(activePct)||activePct<=0||activePct>100||purities.length!==c.components.length||purities.some(x=>!num(x)||x<=0||x>100)||!num(waterPrice)))return {ok:false,reason:"active_fraction_or_price_unknown"};
 const lines=c.components.map((x,i)=>{const mass=total*x.weight/100*(a.basis==="dry_active"?activePct/purities[i]:1);return {material:x.material,mass,cost:mass*prices[i]}});
 const supplied=lines.reduce((s,x)=>s+x.mass,0);if(!Number.isFinite(supplied)||supplied>total+1e-7)return {ok:false,reason:"infeasible_mass_balance"};
 const water=Math.max(0,total-supplied),cost=lines.reduce((s,x)=>s+x.cost,0)+water*(waterPrice??0);
 if(!Number.isFinite(cost))return {ok:false,reason:"cost_overflow"};
 return {ok:true,lines,water,total,cost,costPerKg:cost/total,validation:"scenario_not_production_recipe",releaseAllowed:false};
}
