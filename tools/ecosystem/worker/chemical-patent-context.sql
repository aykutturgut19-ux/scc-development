-- Read-only exact 28d patent evidence projection. No inference of product purity.
select r.id::text result_id,s.patent_number patent,e.dosage_g_ton::float8 dose,r.measured_value::float8 measured,r.reference_value::float8 reference
from cci.experiment_results r join cci.experiments e on e.id=r.experiment_id join cci.sources s on s.id=e.source_id
where r.metric='compressive_strength' and r.unit='MPa' and r.age_days=28 and s.patent_number in ('US20240051883A1','US20230212072A1','EP2582643B1','CN102329095A') order by r.id;