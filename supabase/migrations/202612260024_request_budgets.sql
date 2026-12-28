begin;
-- Shared abuse budgets for expensive public operations. Subjects are server HMACs.
create table commerce.request_budgets (
  kind text not null,
  subject text not null,
  minute_start timestamptz not null,
  requests integer not null check (requests > 0),
  primary key (kind, subject, minute_start)
);
create index request_budgets_expiry on commerce.request_budgets(minute_start);
alter table commerce.request_budgets enable row level security;
revoke all on commerce.request_budgets from public;

create function public.commerce_request_permit_v1(p_kind text, p_subject text) returns boolean
language plpgsql security definer set search_path='' as $$
declare
  slot timestamptz := date_trunc('minute', now());
  global_limit integer;
  subject_limit integer;
  n integer;
begin
  case p_kind
    when 'login' then global_limit := 300; subject_limit := 8;
    when 'session' then global_limit := 1200; subject_limit := 60;
    when 'signup' then global_limit := 60; subject_limit := 3;
    when 'track' then global_limit := 600; subject_limit := 30;
    when 'checkout' then global_limit := 120; subject_limit := 12;
    else return false;
  end case;
  if p_subject is null or p_subject !~ '^[0-9a-f]{64}$' then return false; end if;
  if pg_try_advisory_xact_lock(72319401) then
    delete from commerce.request_budgets where minute_start < slot - interval '10 minutes';
  end if;
  -- Always lock the global bucket first to avoid inconsistent lock ordering.
  insert into commerce.request_budgets as b(kind,subject,minute_start,requests)
    values(p_kind,'global',slot,1)
    on conflict (kind,subject,minute_start) do update set requests=b.requests+1
      where b.requests < global_limit returning requests into n;
  if n is null then return false; end if;
  n := null;
  insert into commerce.request_budgets as b(kind,subject,minute_start,requests)
    values(p_kind,p_subject,slot,1)
    on conflict (kind,subject,minute_start) do update set requests=b.requests+1
      where b.requests < subject_limit returning requests into n;
  return n is not null;
end $$;
revoke all on function public.commerce_request_permit_v1(text,text) from public;
do $$ begin
  if exists(select 1 from pg_roles where rolname='service_role') then
    grant execute on function public.commerce_request_permit_v1(text,text) to service_role;
  end if;
end $$;
commit;
