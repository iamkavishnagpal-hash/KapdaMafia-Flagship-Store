-- Server-only entry point for a scheduled reservation expiry worker.
begin;
create function public.commerce_expire_pending_v1(p_limit integer default 100) returns integer
language sql security definer set search_path = '' as $$
  select commerce.expire_pending_orders_v1(p_limit)
$$;
revoke all on function public.commerce_expire_pending_v1(integer) from public;
do $$ begin
  if exists(select 1 from pg_roles where rolname='service_role') then
    grant execute on function public.commerce_expire_pending_v1(integer) to service_role;
  end if;
end $$;
commit;
