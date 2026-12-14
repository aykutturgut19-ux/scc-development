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
      "FR3156778A1"
    ],
    "title": "Adjuvant for improving the particle size distribution of a mineral composition having a reduced clinker content",
    "url": "https://patents.google.com/patent/WO2025125612A1/en",
    "topic": "co_grinding_differential_hardness",
    "rights": "unverified_for_training",
    "review": "patent_applicant_claim",
    "familyVerified": false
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
  return {key:c.key,doi:c.doi||null,patentAliases:c.patents||[],family:c.family||null,familyVerified:c.familyVerified===true,topic:c.topic,url:c.url,status,matches,rights:c.rights,review:c.review,trainingAllowed:false,quantitativeTransferAllowed:false,releaseAllowed:false};
 });
 return {contract:'cci_source_reconciliation_v1',state:'research_candidates_only',decisions,newCandidates:decisions.filter(x=>x.status==='candidate_not_matched_in_projection').length,existingOrHeld:decisions.filter(x=>x.status!=='candidate_not_matched_in_projection').length,sourceWrites:0,findingWrites:0,modelCalls:0,authorityWrites:0,productionWrites:0,dispatchAllowed:false,independentAcceptance:false,trainingAllowed:false};
}
module.exports={reconcile};
