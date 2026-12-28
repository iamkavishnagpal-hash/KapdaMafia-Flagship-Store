begin;
-- Global per-minute inference budget. No customer identifiers or prompts are stored.
create table commerce.bella_inference_budget (
  kind text not null check (kind in ('search','inference')),
  minute_start timestamptz not null,
  requests integer not null check (requests > 0),
  primary key (kind, minute_start)
);
alter table commerce.bella_inference_budget enable row level security;
revoke all on commerce.bella_inference_budget from public;
create function public.commerce_bella_permit_v1(p_kind text) returns boolean
language plpgsql security definer set search_path='' as $$
declare n integer; slot timestamptz := date_trunc('minute', now());
begin
  if p_kind not in ('search','inference') then return false; end if;
  delete from commerce.bella_inference_budget where minute_start < slot - interval '1 day';
  insert into commerce.bella_inference_budget as b(kind,minute_start,requests) values(p_kind,slot,1)
    on conflict (kind,minute_start) do update set requests=b.requests+1 where b.requests < case when p_kind='inference' then 30 else 120 end
    returning requests into n;
  return n is not null;
end $$;
revoke all on function public.commerce_bella_permit_v1(text) from public;
do $$ begin
  if exists(select 1 from pg_roles where rolname='service_role') then
    grant execute on function public.commerce_bella_permit_v1(text) to service_role;
  end if;
end $$;
commit;
