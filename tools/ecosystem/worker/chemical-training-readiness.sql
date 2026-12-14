-- Coarse, read-only readiness projection for existing Academy numeric_feature_contract.
-- Missing evidence is not imputed. Source records are not verified independent families.
select count(*)::int n,count(distinct e.source_id)::int sources,count(distinct e.id)::int experiments,
 count(*) filter(where e.conditions->>'dose_basis'='as_supplied_g_per_t_binder')::int dose_basis,
 count(*) filter(where jsonb_typeof(e.conditions->'active_fraction')='number')::int numeric_active,
 count(*) filter(where jsonb_typeof(e.conditions->'mineralogy')='object')::int mineralogy_objects,
 count(*) filter(where jsonb_typeof(e.conditions->'clinker_mineralogy')='object')::int clinker_mineralogy_objects
from cci.experiment_results r join cci.experiments e on e.id=r.experiment_id
where r.metric='compressive_strength' and r.unit='MPa' and r.age_days=28
 and r.measured_value>0 and r.reference_value>0
 and r.measured_value::text not in ('NaN','Infinity','-Infinity') and r.reference_value::text not in ('NaN','Infinity','-Infinity');
