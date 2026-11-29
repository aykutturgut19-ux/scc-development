// CS-02 isolated candidate. No live data, dependencies or side effects.
// Units: tonnes/year, g/tonne, kg/year, consistent currency/kg; utilization 0–1.
export function commercialMetrics(input){
 const {annualCementTonnes, doseGramsPerTonne, pricePerKg, costPerKg, utilization, realizedSalesKg}=input;
 const valid=x=>typeof x==="number"&&Number.isFinite(x)&&x>=0;
 const potential=valid(annualCementTonnes)&&valid(doseGramsPerTonne)&&valid(utilization)&&utilization<=1?annualCementTonnes*doseGramsPerTonne/1000*utilization:null;
 const revenue=potential!==null&&valid(pricePerKg)?potential*pricePerKg:null;
 const margin=potential!==null&&valid(pricePerKg)&&valid(costPerKg)?potential*(pricePerKg-costPerKg):null;
 const penetration=potential!==null&&potential>0&&valid(realizedSalesKg)?realizedSalesKg/potential:null;
 return {potentialKg:potential,potentialRevenue:revenue,potentialGrossMargin:margin,penetration,mode:"scenario_not_forecast"};
}
export function runTests(){
 const eq=(a,b)=>{if(!Object.is(a,b))throw new Error(`${a} != ${b}`)};
 const x={annualCementTonnes:1000000,doseGramsPerTonne:400,pricePerKg:2,costPerKg:1.2,utilization:.8,realizedSalesKg:160000};
 let m=commercialMetrics(x);eq(m.potentialKg,320000);eq(m.potentialRevenue,640000);eq(m.potentialGrossMargin,256000);eq(m.penetration,.5);
 eq(commercialMetrics({...x,doseGramsPerTonne:null}).potentialKg,null);
 eq(commercialMetrics({...x,utilization:1.2}).potentialKg,null);
 eq(commercialMetrics({...x,pricePerKg:null}).potentialRevenue,null);
 eq(commercialMetrics({...x,costPerKg:null}).potentialGrossMargin,null);
 eq(commercialMetrics({...x,realizedSalesKg:null}).penetration,null);
 eq(commercialMetrics({...x,annualCementTonnes:0}).penetration,null);
 eq(commercialMetrics({...x,utilization:0}).potentialKg,0);
 eq(commercialMetrics({...x,doseGramsPerTonne:"400"}).potentialKg,null);
 return 12;
}
