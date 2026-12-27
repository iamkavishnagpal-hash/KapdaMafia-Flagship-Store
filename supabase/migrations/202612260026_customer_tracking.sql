begin;
-- The server supplies the verified customer ID. No tracking secret is returned.
create function public.commerce_customer_track_v1(p_user uuid, p_order uuid)
returns jsonb language sql stable security definer set search_path='' as $$
  select public.commerce_track_v2(o.id, o.tracking_hash)
  from commerce.customer_orders c
  join commerce.orders o on o.id=c.order_id
  where c.user_id=p_user and c.order_id=p_order;
$$;
revoke all on function public.commerce_customer_track_v1(uuid,uuid) from public;
do $$ begin
  if exists(select 1 from pg_roles where rolname='anon') then
    revoke all on function public.commerce_customer_track_v1(uuid,uuid) from anon;
  end if;
  if exists(select 1 from pg_roles where rolname='authenticated') then
    revoke all on function public.commerce_customer_track_v1(uuid,uuid) from authenticated;
  end if;
  if exists(select 1 from pg_roles where rolname='service_role') then
    grant execute on function public.commerce_customer_track_v1(uuid,uuid) to service_role;
  end if;
end $$;
commit;
