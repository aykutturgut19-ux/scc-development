-- Fixed read-only projection for existing CCI authorized reader.
select id,name,chemical_name,cas_number,chemical_family from cci.raw_materials where id='4df397ad-9a0d-49dd-9976-ebd54ef96771'::uuid;
