-- Apply only after confirming the intended Supabase project. No CRM tables touched.
begin;
create table if not exists public.scc_gateway_vault (
  id text primary key,
  ciphertext text not null,
  expires_at timestamptz
);
alter table public.scc_gateway_vault enable row level security;
revoke all on public.scc_gateway_vault from public, anon, authenticated;
grant select, insert, update, delete on public.scc_gateway_vault to service_role;
create or replace function public.scc_gateway_take(p_id text)
returns text language sql security invoker set search_path = ''
as $$
  delete from public.scc_gateway_vault
  where id = p_id
  returning case when expires_at > now() then ciphertext else null end;
$$;
revoke all on function public.scc_gateway_take(text) from public, anon, authenticated;
grant execute on function public.scc_gateway_take(text) to service_role;
commit;
