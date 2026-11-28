-- Reproduction of applied migration cci_agent_bounded_read_only_v1. Do not rerun automatically.
GRANT USAGE ON SCHEMA cci TO service_role;
GRANT SELECT(id,source_type,title,publication_year,doi,patent_number,url,access_status) ON cci.sources TO service_role;
GRANT SELECT(id,source_id,topic,finding,evidence_level,source_location) ON cci.research_findings TO service_role;
GRANT SELECT(id,source_id,experiment_type,cement_type,clinker_ratio,dosage_g_ton,conditions) ON cci.experiments TO service_role;
GRANT SELECT(id,experiment_id,metric,measured_value,reference_value,unit,age_days) ON cci.experiment_results TO service_role;
CREATE OR REPLACE FUNCTION public.cci_agent_research_v1(p_topic text)
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE
 SET search_path TO 'pg_catalog'
 SET statement_timeout TO '5s'
AS $function$
DECLARE pattern text; result jsonb;
BEGIN
 pattern:=CASE p_topic WHEN 'amine' THEN '(alkanolamine|ethanolamine|isopropanolamine|\mtea\M|\mtipa\M|\mdeipa\M|amine)' WHEN 'pce' THEN '(polycarboxyl|\mpce\M|polycarboxylic)' WHEN 'hybrid' THEN '(hybrid|synerg|combination|amine.{0,20}pce|pce.{0,20}amine)' WHEN 'mineralogy' THEN '(mineralogy|\mc3s\M|\mc2s\M|\mc3a\M|\mc4af\M|ferrite|alite|belite)' WHEN 'grinding' THEN '(grinding|mill|blaine|particle size)' ELSE NULL END;
 IF pattern IS NULL THEN RAISE EXCEPTION 'unsupported_topic' USING ERRCODE='22023'; END IF;
 SELECT coalesce(jsonb_agg(to_jsonb(q) ORDER BY q.quality DESC,q.source_id,q.finding_id),'[]'::jsonb) INTO result FROM (
 SELECT s.id AS source_id,f.id AS finding_id,left(s.title,240) AS title,s.source_type,s.publication_year,left(s.doi,160) AS doi,left(s.patent_number,80) AS patent_number,left(s.url,500) AS url,s.access_status,left(f.topic,120) AS topic,left(f.finding,600) AS finding,left(f.evidence_level,100) AS evidence_level,left(f.source_location,200) AS source_location,(CASE WHEN s.access_status='full_text_sections_reviewed' THEN 2 ELSE 1 END) AS quality
 FROM cci.research_findings f JOIN cci.sources s ON s.id=f.source_id
 WHERE s.source_type IN ('article','patent','industry_report','thesis') AND s.url LIKE 'https://%' AND nullif(btrim(f.source_location),'') IS NOT NULL AND (f.topic~*pattern OR f.finding~*pattern OR s.title~*pattern)
 ORDER BY quality DESC,s.id,f.id LIMIT 8) q;
 RETURN jsonb_build_object('domain','chemical_intelligence','task','research','topic',p_topic,'rows',result,'as_of',statement_timestamp(),'max_rows',8);
END $function$;
CREATE OR REPLACE FUNCTION public.cci_agent_analysis_v1(p_metric text)
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE
 SET search_path TO 'pg_catalog'
 SET statement_timeout TO '5s'
AS $function$
DECLARE result jsonb;
BEGIN
 IF p_metric NOT IN ('strength28','energy','output','blaine','grinding_time') OR p_metric IS NULL THEN RAISE EXCEPTION 'unsupported_metric' USING ERRCODE='22023'; END IF;
 SELECT coalesce(jsonb_agg(to_jsonb(q) ORDER BY q.experiment_id,q.result_id),'[]'::jsonb) INTO result FROM (
 SELECT e.id AS experiment_id,r.id AS result_id,s.id AS source_id,left(s.title,240) AS title,left(s.url,500) AS url,s.source_type,s.access_status,left(e.experiment_type,80) AS scale,left(e.cement_type,160) AS cement,e.clinker_ratio,e.dosage_g_ton,left(e.conditions->>'mill',120) AS mill,left(e.conditions->>'dose_basis',80) AS dose_basis,left(e.conditions->>'reference',160) AS comparator,left(e.conditions->>'location',200) AS source_location,r.metric,r.unit,r.age_days,r.measured_value AS trial,r.reference_value AS base
 FROM cci.experiment_results r JOIN cci.experiments e ON e.id=r.experiment_id JOIN cci.sources s ON s.id=e.source_id
 WHERE s.source_type IN ('article','patent','industry_report','thesis') AND s.url LIKE 'https://%' AND r.measured_value IS NOT NULL AND r.reference_value IS NOT NULL AND (
 (p_metric='strength28' AND r.metric='compressive_strength' AND r.age_days=28 AND r.unit='MPa') OR
 (p_metric='energy' AND r.metric='specific_energy' AND r.unit='kWh/t') OR
 (p_metric='output' AND r.metric='mill_output' AND r.unit='t/h') OR
 (p_metric='blaine' AND r.metric='blaine' AND r.unit IN ('cm2/g','m2/kg')) OR
 (p_metric='grinding_time' AND r.metric='grinding_time' AND r.unit='min'))
 ORDER BY e.id,r.id LIMIT 12) q;
 RETURN jsonb_build_object('domain','chemical_intelligence','task','analysis','metric',p_metric,'rows',result,'as_of',statement_timestamp(),'max_rows',12);
END $function$;
REVOKE ALL ON FUNCTION public.cci_agent_research_v1(text),public.cci_agent_analysis_v1(text) FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.cci_agent_research_v1(text),public.cci_agent_analysis_v1(text) TO service_role;
