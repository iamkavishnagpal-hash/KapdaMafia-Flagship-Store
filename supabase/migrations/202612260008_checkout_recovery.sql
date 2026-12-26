-- Private checkout recovery after a browser refresh. No address data is returned.
begin;
create function public.commerce_checkout_recover_v1(p_key uuid, p_hash text)
returns jsonb language sql stable security definer set search_path = '' as $$
  select jsonb_build_object('orderId',id,'status',status)
  from commerce.orders where idempotency_key=p_key and tracking_hash=p_hash;
$$;
revoke all on function public.commerce_checkout_recover_v1(uuid,text) from public;
grant execute on function public.commerce_checkout_recover_v1(uuid,text) to service_role;
commit;
