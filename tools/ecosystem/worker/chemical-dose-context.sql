-- Read-only 28d source-context grouping; does not modify the scientific store.
with rows as (
 select s.id::text source_id,s.doi,s.patent_number,e.conditions,e.dosage_g_ton
 from cci.experiment_results r join cci.experiments e on e.id=r.experiment_id join cci.sources s on s.id=e.source_id
 where r.metric='compressive_strength' and r.unit='MPa' and r.age_days=28 and r.measured_value>0 and r.reference_value>0
 and r.measured_value::text not in ('NaN','Infinity','-Infinity') and r.reference_value::text not in ('NaN','Infinity','-Infinity')
)
select 'source' kind,source_id key,count(*)::int n,null::int replacement,null::float8 dose,null::float8 active,null::text label
from rows group by source_id
union all
select 'bfs',conditions->>'slag_type',count(*)::int,(conditions->>'slag_replacement_pct')::int,dosage_g_ton::float8,null::float8,
 case when conditions->>'mixture_label' like 'P-%' then 'hybrid' when conditions->>'mixture_label' like 'M-%' then 'modified' else 'commercial' end
from rows where source_id='72615f4c-9945-4434-9800-d094158fa31b' and doi='10.3390/polym18212674'
 and conditions->>'dose_basis'='reported 500 g/t clinker_plus_gypsum before slag replacement; not finished binder basis'
 and conditions->>'mortar_w_b'='0.45' and conditions->>'flow_target_mm'='220 ± 20'
 and conditions->>'comparison_scope'='same slag replacement and constant w/b; variable separately added PCE dosage to match flow'
 and conditions->>'slag_replacement_pct' in ('30','45','60') and conditions->>'mixture_label' ~ '^(P-|M-)?(DEG|TIPA|DEIPA)-BFS[12]-(30|45|60)$'
 and conditions->>'mixture_label' like '%-'||(conditions->>'slag_type')||'-'||(conditions->>'slag_replacement_pct')
group by 2,4,5,7
union all
select 'scale',conditions->>'scale',count(*)::int,null::int,dosage_g_ton::float8,
 case when jsonb_typeof(conditions->'active_fraction')='number' then (conditions->>'active_fraction')::float8 end,
 conditions->>'chemical_family'
from rows where source_id='de26069e-7c0e-4d00-9a8f-2dd65c5ae9b5' and doi='10.1155/2015/938176'
 and conditions->>'dose_basis'='reported blended feed'
group by 2,5,6,7 order by 1,2,4,5,7;
