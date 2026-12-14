-- Fixed read-only projection for existing authorized CCI reader.
with q as (
 select e.source_id::text source_id,e.id experiment_id,r.age_days,r.measured_value m,r.reference_value ref,
 e.conditions->>'dose_basis' basis,e.conditions->>'scale' scale,
 coalesce(nullif(trim(e.conditions->>'location'),''),nullif(trim(e.conditions->>'source_location'),'')) location,
 e.dosage_g_ton dose,
 case when jsonb_typeof(e.conditions->'active_fraction')='number' then (e.conditions->>'active_fraction')::numeric end af
 from cci.experiment_results r join cci.experiments e on e.id=r.experiment_id
 where r.metric='compressive_strength' and r.unit='MPa'
), tagged as (
 select *, (source_id is not null and m is not null and ref is not null and m>=0 and ref>0 and m::text not in ('NaN','Infinity','-Infinity') and ref::text not in ('NaN','Infinity','-Infinity')) valid from q
)
select source_id,count(*) rows,count(*) filter(where valid) pairs,count(distinct experiment_id) filter(where valid) experiments,
 count(*) filter(where valid and m<ref) negative,count(*) filter(where valid and m>ref) positive,count(*) filter(where valid and m=ref) equal,
 count(*) filter(where valid and nullif(trim(basis),'') is null) missing_basis,
 count(*) filter(where valid and nullif(trim(scale),'') is null) missing_scale,
 count(*) filter(where valid and location is null) missing_location,
 count(*) filter(where valid and (age_days is null or age_days<=0)) missing_age,
 count(*) filter(where valid and af is not null and dose is not null and af::text not in ('NaN','Infinity','-Infinity') and dose::text not in ('NaN','Infinity','-Infinity')) numeric_active,
 (select count(*) from cci.cost_records) price_count
from tagged group by source_id order by source_id nulls last;
