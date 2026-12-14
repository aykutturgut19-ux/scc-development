'use strict';
// Public-source metadata only. Does not imply independent evidence or authorize training.
const candidates=Object.freeze([
  {
    "key": "tea-dissolution-2026",
    "doi": "10.1016/j.cemconres.2026.108320",
    "title": "New insights into the role of triethanolamine on cement hydration: Prospectives from dissolution and precipitation",
    "url": "https://doi.org/10.1016/j.cemconres.2026.108320",
    "topic": "mineral_dissolution_sulfate_complexation",
    "rights": "unverified",
    "review": "abstract_only"
  },
  {
    "key": "c3a-polymorph-2024",
    "doi": "10.1617/s11527-024-02387-x",
    "title": "Impact of triisopropanolamine on surface composition, crystallographic variation, and thermal behavior of C3A polymorphs",
    "url": "https://doi.org/10.1617/s11527-024-02387-x",
    "topic": "cubic_orthorhombic_c3a",
    "rights": "unverified_for_training",
    "review": "publisher_text"
  },
  {
    "key": "psd-fractal-2026",
    "doi": "10.1038/s41598-026-61871-2",
    "title": "Correlation between fractal dimension of particle size distribution and strength development in alkanolamine-modified cements",
    "url": "https://doi.org/10.1038/s41598-026-61871-2",
    "topic": "psd_age_control",
    "rights": "cc_by_nc_nd_4_0_observed_commercial_training_held",
    "review": "publisher_unedited_manuscript"
  },
  {
    "key": "low-clinker-psd-patent",
    "patents": [
      "WO2025125612A1",
      "FR3156778A1",
      "TW202544088A"
    ],
    "title": "Adjuvant for improving the particle size distribution of a mineral composition having a reduced clinker content",
    "url": "https://patents.google.com/patent/WO2025125612A1/en",
    "topic": "co_grinding_differential_hardness",
    "rights": "unverified_for_training",
    "review": "patent_applicant_claim",
    "familyVerified": true,
    "family": "google_patents:90904721"
  },
  {
    "key": "modified-amine-pce-family",
    "patents": [
      "US20240051883A1",
      "US12559433B2",
      "CN115246717A",
      "CN115246717B",
      "WO2023035398A1"
    ],
    "title": "Grinding aid for cement and preparation method therefor",
    "url": "https://patents.google.com/patent/US20240051883A1/en",
    "topic": "modified_amine_pce",
    "rights": "unverified_for_training",
    "review": "patent_applicant_claim",
    "familyVerified": true,
    "family": "google_patents:83696154"
  },
  {
    "key": "addition-mode-2024",
    "doi": "10.1016/j.jobe.2024.109214",
    "title": "A comparative investigation of hydration reaction of Portland cement with the use of alkanolamine as a chemical admixture or grinding agent under laboratory condition",
    "url": "https://doi.org/10.1016/j.jobe.2024.109214",
    "topic": "interground_vs_postadded",
    "rights": "unverified",
    "review": "abstract_only"
  }
]);
const doi=x=>String(x||'').trim().toLowerCase().replace(/^https?:\/\/(?:dx\.)?doi\.org\//,'');
const patent=x=>String(x||'').toUpperCase().replace(/[^A-Z0-9]/g,'');
const title=x=>String(x||'').toLowerCase().normalize('NFKD').replace(/[^a-z0-9]/g,'');
function reconcile(rows){
 if(!Array.isArray(rows)||rows.length>1000)throw Error('CCI_SOURCE_ROWS_DENIED');
 const ids=new Set();
 for(const r of rows){
  if(!r||typeof r.id!=='string'||!/^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$/i.test(r.id)||ids.has(r.id)||typeof r.title!=='string'||r.title.length>2000||![r.doi,r.patent_number].every(x=>x===null||typeof x==='string'&&x.length<=300))throw Error('CCI_SOURCE_ROW_DENIED');
  ids.add(r.id);
 }
 const decisions=candidates.map(c=>{
  const exact=rows.filter(r=>(c.doi&&doi(r.doi)===c.doi)||(c.patents||[]).includes(patent(r.patent_number)));
  const similar=rows.filter(r=>title(r.title)===title(c.title));
  const matches=[...new Set([...exact,...similar].map(x=>x.id))];
  const status=matches.length>1?'multiple_matches_hold':exact.length?'existing_identifier_or_family':similar.length?'existing_title_identity_review':'candidate_not_matched_in_projection';
  return {key:c.key,doi:c.doi||null,patentAliases:c.patents||[],family:c.family||null,familyVerified:c.familyVerified===true,topic:c.topic,url:c.url,status,matches,rights:c.rights,review:c.review,sourceObservation:sourceObservations[c.key]||null,trainingAllowed:false,quantitativeTransferAllowed:false,releaseAllowed:false};
 });
 return {contract:'cci_source_reconciliation_v1',state:'research_candidates_only',decisions,newCandidates:decisions.filter(x=>x.status==='candidate_not_matched_in_projection').length,existingOrHeld:decisions.filter(x=>x.status!=='candidate_not_matched_in_projection').length,sourceWrites:0,findingWrites:0,modelCalls:0,authorityWrites:0,productionWrites:0,dispatchAllowed:false,independentAcceptance:false,trainingAllowed:false};
}

// New source-context review of the 28-day subset. Arithmetic is not a measured
// active dosage, and the variable mortar PCE prevents isolated GA causality.
function normalizeDoseContext(rows){
 if(!Array.isArray(rows)||rows.length>1000)throw Error('CCI_DOSE_CONTEXT_DENIED');
 const seen=new Set(),sources=new Map(),bfs=[],scale=[];
 for(const x of rows){
  if(!x||Object.keys(x).sort().join(',')!=='active,dose,key,kind,label,n,replacement'||!Number.isSafeInteger(x.n)||x.n<1||x.n>10000)throw Error('CCI_CONTEXT_ROW_DENIED');
  const k=JSON.stringify([x.kind,x.key,x.replacement,x.label,x.dose,x.active]);if(seen.has(k))throw Error('CCI_CONTEXT_DUPLICATE');seen.add(k);
  if(x.kind==='source'){
   if(!/^[a-f0-9-]{36}$/.test(x.key)||sources.has(x.key)||[x.replacement,x.dose,x.active,x.label].some(v=>v!==null))throw Error('CCI_CONTEXT_SOURCE_DENIED');
   sources.set(x.key,x.n);
  }else if(x.kind==='bfs'){
   if(!['BFS1','BFS2'].includes(x.key)||![30,45,60].includes(x.replacement)||x.dose!==500||x.active!==null||!['hybrid','modified','commercial'].includes(x.label)||x.n!==3)throw Error('CCI_BFS_CONTEXT_DENIED');
   const nominal=500*(100-x.replacement)/100;
   bfs.push({slag:x.key,replacementPct:x.replacement,mixture:x.label,count:x.n,nominalProductGPerTClinkerGypsum:500,derivedNominalProductGPerTBinder:nominal,hybridPceSolutionGPerTBinder:x.label==='hybrid'?nominal/2:null,hybridReportedPceSolidsGPerTBinder:x.label==='hybrid'?Math.round(nominal/2*0.3012*1000)/1000:null,activeDose:null,extraMortarPceDose:null,waterBinderRatio:0.45,binderSandRatio:'1:3',flowTargetMm:[200,240],strengthMethod:'ASTM C109 adapted river sand',reportedReplicates:3,source:'https://pmc.ncbi.nlm.nih.gov/articles/PMC13766187/',location:'Sections 2.1.1, 2.2; Tables 11–12',comparison:'same slag and w/b; variable separate PCE',phaseMassPct:null});
  }else if(x.kind==='scale'){
   const expected=x.label==='amine'?[460,0.6]:x.label==='glycol'?[530,0.64]:[];
   if(!['lab','industrial'].includes(x.key)||x.dose!==expected[0]||x.active!==expected[1]||x.replacement!==null||x.n!==1)throw Error('CCI_SCALE_CONTEXT_DENIED');
   scale.push({scale:x.key,family:x.label,count:x.n,nominalProductGPerTReportedFeed:x.dose,reportedActiveFraction:x.active,derivedActiveGPerTReportedFeed:Math.round(x.dose*x.active*1000)/1000,activeGPerTFinishedBinder:null,source:'https://doi.org/10.1155/2015/938176',location:'Section 2.1; Tables 4–5',phaseMassPct:null});
  }else throw Error('CCI_CONTEXT_KIND_DENIED');
 }
 const total=[...sources.values()].reduce((a,n)=>a+n,0),bc=bfs.reduce((a,x)=>a+x.count,0),sc=scale.reduce((a,x)=>a+x.count,0);
 if(bfs.length!==18||scale.length!==4||bc!==sources.get('72615f4c-9945-4434-9800-d094158fa31b')||sc!==sources.get('de26069e-7c0e-4d00-9a8f-2dd65c5ae9b5'))throw Error('CCI_CONTEXT_COVERAGE_DRIFT');
 return {contract:'cci_28d_dose_context_v1',state:'source_reviewed_derived_research_only',total,sourceRecords:sources.size,bfsContextRows:bc,scaleContextRows:sc,otherRowsHeld:total-bc-sc,bfs,scale,fullyTrainingEligibleRows:0,clinkerPhasesVerified:false,independentAcceptance:false,trainingAllowed:false,releaseAllowed:false,dispatchAllowed:false,modelCalls:0,authorityWrites:0,productionWrites:0};
}


const sourceObservations=Object.freeze({"tea-dissolution-2026":{"location":"publisher abstract and methods preview","observation":"Reported complexation order Fe(III) > Al(III) > Ca(II); hydration change principally linked to ferrite; phase and sulfate context required.","quantitativeTransfer":false},"c3a-polymorph-2024":{"location":"Sections 3.2, 4.2–4.4; Figures 3, 13","observation":"TIPA effects on cubic and orthorhombic C3A differ; synthetic phase paste at 1–3 days is not clinker mortar or 28-day cement.","quantitativeTransfer":false},"psd-fractal-2026":{"location":"publisher abstract","observation":"TEA and TIPA at 300/600 ppm compared against two reference finenesses; PSD and mineral reaction context matter.","quantitativeTransfer":false},"low-clinker-psd-patent":{"location":"Description, Claims, Family 90904721","observation":"Applicant proposes polymer structure to adjust 2–32 micrometre fraction in co-ground low-clinker compositions; not independent plant validation.","quantitativeTransfer":false}});
const patentProof=Object.freeze([["CN102329095A",1000,66.6,61.6,"Application example 1","reported product g/t cement","vertical mill; applicant-reported site",null],["EP2582643B1",700,58.35,56.72,"Example 4 Tables 7–9","reported product g/t cement","plant grinding; commercial comparator A; 83/4/8/5 clinker/gypsum/PFA/limestone",null],["EP2582643B1",300,39.58,35.05,"Example 2 Table 4","reported product g/t cement","post-grinding addition; 71/4/25 clinker/gypsum/limestone; ASTM C109; w/c 0.52",null],["US20230212072A1",90,61.3,55.2,"Example 4 Table 1","reported TIPA ppm","reported mill trial; product concentration unresolved",null],["US20230212072A1",139,63,55.2,"Example 4 Table 1","reported component sum ppm","120 ppm TIPA + 19 ppm HCl; aqueous product mass unresolved",null],["US20240051883A1",150,45,43,"Test Example 2 Table 9 III-5","reported solid-equivalent g/t","20 kg laboratory cement; wet concentration unresolved",null],["US20240051883A1",150,44.9,43,"Test Example 2 Table 9 III-4","reported solid-equivalent g/t","20 kg laboratory cement; wet concentration unresolved",null],["US20240051883A1",200,44.9,43,"Test Example 2 Table 9 III-4","reported solid-equivalent g/t","20 kg laboratory cement; wet concentration unresolved",null],["US20240051883A1",200,45.9,43,"Test Example 2 Table 9 III-5","reported solid-equivalent g/t","20 kg laboratory cement; wet concentration unresolved",null]]);
function reviewPatentContext(rows){
 if(!Array.isArray(rows)||rows.length!==patentProof.length)throw Error('CCI_PATENT_COUNT_DENIED');
 const ids=new Set(),keys=new Set();
 const reviewed=rows.map(x=>{
  if(!x||Object.keys(x).sort().join(',')!=='dose,measured,patent,reference,result_id'||typeof x.result_id!=='string'||!/^[a-f0-9-]{36}$/.test(x.result_id)||ids.has(x.result_id))throw Error('CCI_PATENT_ROW_DENIED');
  ids.add(x.result_id);const k=JSON.stringify([x.patent,x.dose,x.measured,x.reference]);if(keys.has(k))throw Error('CCI_PATENT_DUPLICATE');keys.add(k);
  const p=patentProof.find(v=>v[0]===x.patent&&v[1]===x.dose&&v[2]===x.measured&&v[3]===x.reference);
  if(!p)throw Error('CCI_PATENT_SOURCE_MISMATCH');
  return {resultId:x.result_id,patent:p[0],source:'https://patents.google.com/patent/'+p[0]+'/en',location:p[4],doseBasis:p[5],experimentContext:p[6],reportedDose:p[1],activeDose:null,clinkerPhases:null,applicantReported:true,trainingAllowed:false,releaseAllowed:false};
 });
 return {contract:'cci_patent_context_review_v1',state:'applicant_reported_source_match',matched:reviewed.length,reviewed,trainingAllowed:false,dispatchAllowed:false,independentAcceptance:false,releaseAllowed:false,modelCalls:0,authorityWrites:0,productionWrites:0};
}


const remainderProof=Object.freeze([{"source_id":"a5403e5e-4feb-40c2-84fc-6f01fb3e71a4","dose":300,"measured":52.2,"reference":53.9,"context":{"source":"https://doi.org/10.1016/j.conbuildmat.2014.06.079","location":"Tables 1, 4–5, 9; article transcription","chemical":"A","family":"modified amines","scale":"industrial","mill":"two-compartment closed-circuit ball mill","referenceComposition":{"clinker":79,"limestone":10,"flyAsh":6,"gypsum":5},"composition":{"clinker":79,"limestone":10,"flyAsh":6,"gypsum":5},"comparison":"same reported composition; variable operating conditions","doseBasis":"reported g/t; exact denominator unresolved"}},{"source_id":"a5403e5e-4feb-40c2-84fc-6f01fb3e71a4","dose":345,"measured":55.1,"reference":53.9,"context":{"source":"https://doi.org/10.1016/j.conbuildmat.2014.06.079","location":"Tables 1, 4–5, 9; article transcription","chemical":"B","family":"alkanolamines and salts","scale":"industrial","mill":"two-compartment closed-circuit ball mill","referenceComposition":{"clinker":79,"limestone":10,"flyAsh":6,"gypsum":5},"composition":{"clinker":79,"limestone":10,"flyAsh":6,"gypsum":5},"comparison":"same reported composition; variable operating conditions","doseBasis":"reported g/t; exact denominator unresolved"}},{"source_id":"a5403e5e-4feb-40c2-84fc-6f01fb3e71a4","dose":570,"measured":56.3,"reference":53.9,"context":{"source":"https://doi.org/10.1016/j.conbuildmat.2014.06.079","location":"Tables 1, 4–5, 9; article transcription","chemical":"C","family":"amine acetate salts","scale":"industrial","mill":"two-compartment closed-circuit ball mill","referenceComposition":{"clinker":79,"limestone":10,"flyAsh":6,"gypsum":5},"composition":{"clinker":79,"limestone":10,"flyAsh":6,"gypsum":5},"comparison":"same reported composition; variable operating conditions","doseBasis":"reported g/t; exact denominator unresolved"}},{"source_id":"a5403e5e-4feb-40c2-84fc-6f01fb3e71a4","dose":808,"measured":51.8,"reference":53.9,"context":{"source":"https://doi.org/10.1016/j.conbuildmat.2014.06.079","location":"Tables 1, 4–5, 9; article transcription","chemical":"D","family":"hydroxylamine based","scale":"industrial","mill":"two-compartment closed-circuit ball mill","referenceComposition":{"clinker":79,"limestone":10,"flyAsh":6,"gypsum":5},"composition":{"clinker":75,"limestone":10,"flyAsh":10,"gypsum":5},"comparison":"changed clinker and fly ash; not isolated additive effect","doseBasis":"reported g/t; exact denominator unresolved"}},{"source_id":"a5403e5e-4feb-40c2-84fc-6f01fb3e71a4","dose":330,"measured":51.3,"reference":53.9,"context":{"source":"https://doi.org/10.1016/j.conbuildmat.2014.06.079","location":"Tables 1, 4–5, 9; article transcription","chemical":"E","family":"polycarboxylate and amines","scale":"industrial","mill":"two-compartment closed-circuit ball mill","referenceComposition":{"clinker":79,"limestone":10,"flyAsh":6,"gypsum":5},"composition":{"clinker":75,"limestone":10,"flyAsh":10,"gypsum":5},"comparison":"changed clinker and fly ash; not isolated additive effect","doseBasis":"reported g/t; exact denominator unresolved"}},{"source_id":"a5403e5e-4feb-40c2-84fc-6f01fb3e71a4","dose":331,"measured":55.8,"reference":53.9,"context":{"source":"https://doi.org/10.1016/j.conbuildmat.2014.06.079","location":"Tables 1, 4–5, 9; article transcription","chemical":"F","family":"triethanolamine based","scale":"industrial","mill":"two-compartment closed-circuit ball mill","referenceComposition":{"clinker":79,"limestone":10,"flyAsh":6,"gypsum":5},"composition":{"clinker":75,"limestone":10,"flyAsh":10,"gypsum":5},"comparison":"changed clinker and fly ash; not isolated additive effect","doseBasis":"reported g/t; exact denominator unresolved"}},{"source_id":"1e471d12-7b4e-4ba5-9c7e-9c1082604187","dose":500,"measured":61.1,"reference":59.8,"context":{"source":"https://www.zkg.de/en/pdf/4611","location":"Tables 1–2 and Table 3; equal grinding time","scale":"laboratory","composition":{"clinker":81,"gypsum":4,"limestone":4,"flyAsh":2,"slag":5,"pozzolanicStone":4},"referenceType":"conventional grinding aid, not untreated blank","doseBasis":"0.05 wt% cement raw blend","reportedDeipaReagentFraction":0.81,"reportedDeipaReagentInProductFraction":0.3,"derivedPureDeipaGPerTFeed":121.5,"comparison":"same reported cement composition; laboratory/industrial controls differ"}},{"source_id":"1e471d12-7b4e-4ba5-9c7e-9c1082604187","dose":500,"measured":57.4,"reference":55.1,"context":{"source":"https://www.zkg.de/en/pdf/4611","location":"Tables 1–2 and Table 8; comparable target Blaine","scale":"industrial","composition":{"clinker":81,"gypsum":4,"limestone":4,"flyAsh":2,"slag":5,"pozzolanicStone":4},"referenceType":"conventional grinding aid, not untreated blank","doseBasis":"0.05 wt% cement raw blend","reportedDeipaReagentFraction":0.81,"reportedDeipaReagentInProductFraction":0.3,"derivedPureDeipaGPerTFeed":121.5,"comparison":"same reported cement composition; laboratory/industrial controls differ"}},{"source_id":"ac634e68-c6fe-4efa-81f6-70c9652fb069","dose":250,"measured":38,"reference":36.1,"context":{"source":"https://patents.google.com/patent/CN101182149A/en","location":"Table 2 and economic analysis","applicantReported":true,"composition":{"clinker":52,"slag":23,"flyAsh":12,"limestone":9,"gypsum":4},"referenceComposition":{"clinker":64,"slag":20,"flyAsh":7,"limestone":5,"gypsum":4},"doseBasis":"reported 0.25 per mille; cement mass per description","comparison":"changed composition; not isolated additive effect"}},{"source_id":"ac634e68-c6fe-4efa-81f6-70c9652fb069","dose":null,"measured":31.6,"reference":38.1,"context":{"source":"https://patents.google.com/patent/CN101182149A/en","location":"Table 1","applicantReported":true,"reportedParts":{"clinker":58,"slag":15,"flyAsh":18,"limestone":5,"gypsum":4},"referenceReportedParts":{"clinker":68,"slag":20,"flyAsh":10,"limestone":0,"gypsum":4},"referencePartsSum":102,"doseBasis":"0.25 per mille shown; record dose null; review required","comparison":"composition changed; reference mass balance conflict; negative outcome retained"}}]);
const remainderHeld=Object.freeze({"1f827bc6-1965-47c0-a291-321b44dd8428":"original table location not disclosed","3d69e16d-f429-414a-b834-70fcded4f49d":"original numeric table not verified","5b4f2483-5ab9-401d-a573-1f03d07d8b58":"original numeric table not verified","fe20c8f7-887d-4451-98b7-9462ea8d9a1d":"publisher PDF access failed; partial indexing insufficient"});
function reviewRemaining28d(rows){
 if(!Array.isArray(rows)||rows.length!==15)throw Error('CCI_REMAINDER_COUNT');
 const seen=new Set(),matchedProof=new Set(),reviewed=[],held=[];
 for(const row of rows){
  if(!row||Object.keys(row).sort().join(',')!=='dose,measured,reference,result_id,source_id'||typeof row.result_id!=='string'||!/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/.test(row.result_id)||seen.has(row.result_id)||!Number.isFinite(row.measured)||row.measured<=0||!Number.isFinite(row.reference)||row.reference<=0||(row.dose!==null&&(!Number.isFinite(row.dose)||row.dose<0)))throw Error('CCI_REMAINDER_ROW');
  seen.add(row.result_id);
  const idx=remainderProof.findIndex(p=>['source_id','dose','measured','reference'].every(k=>p[k]===row[k]));
  if(idx>=0){if(matchedProof.has(idx))throw Error('CCI_REMAINDER_DUPLICATE_PROOF');matchedProof.add(idx);reviewed.push({resultId:row.result_id,...remainderProof[idx].context,deltaMPa:Math.round((row.measured-row.reference)*1000)/1000,totalActiveDose:null,clinkerPhases:null,trainingAllowed:false});}
  else if(Object.prototype.hasOwnProperty.call(remainderHeld,row.source_id)){held.push({resultId:row.result_id,sourceId:row.source_id,reason:remainderHeld[row.source_id]});}
  else throw Error('CCI_REMAINDER_SOURCE_MISMATCH');
 }
 if(reviewed.length!==remainderProof.length||held.length!==5)throw Error('CCI_REMAINDER_COVERAGE');
 return {contract:'cci_28d_remaining_context_v1',state:'research_only_source_review',matched:reviewed.length,held:held.length,reviewed,heldRows:held,trainingAllowed:false,releaseAllowed:false,dispatchAllowed:false,independentAcceptance:false,modelCalls:0,authorityWrites:0,productionWrites:0};
}

module.exports={reconcile,normalizeDoseContext,reviewPatentContext,reviewRemaining28d};
