-- Read-only remainder review; no training data export or evidence mutation.
select r.id::text result_id,s.id::text source_id,e.dosage_g_ton::float8 dose,r.measured_value::float8 measured,r.reference_value::float8 reference
from cci.experiment_results r join cci.experiments e on e.id=r.experiment_id join cci.sources s on s.id=e.source_id
where r.metric='compressive_strength' and r.unit='MPa' and r.age_days=28 and r.measured_value>0 and r.reference_value>0
and s.id not in ('72615f4c-9945-4434-9800-d094158fa31b','de26069e-7c0e-4d00-9a8f-2dd65c5ae9b5')
and coalesce(s.patent_number,'') not in ('US20240051883A1','US20230212072A1','EP2582643B1','CN102329095A') order by r.id;