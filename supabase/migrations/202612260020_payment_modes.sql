-- Keep test and live provider attempts distinct, including existing attempts.
begin;
alter table commerce.payment_attempts add column mode text not null default 'test'
  check (mode in ('test','live'));

create function public.commerce_prepaid_reserve_v2(
  p_key uuid,p_request_hash text,p_tracking_hash text,p_location uuid,p_items jsonb,p_address jsonb,
  p_shipping bigint,p_minutes integer,p_expected bigint,p_mode text
) returns jsonb language plpgsql security definer set search_path = '' as $$
declare result jsonb; oid uuid; actual text;
begin
  if p_mode is null or p_mode not in ('test','live') then raise exception 'INVALID_PAYMENT_MODE'; end if;
  result:=public.commerce_prepaid_reserve_v1(p_key,p_request_hash,p_tracking_hash,p_location,
    p_items,p_address,p_shipping,p_minutes,p_expected);
  oid:=(result->>'orderId')::uuid;
  if (result->>'claim')::boolean then
    update commerce.payment_attempts set mode=p_mode where order_id=oid;
  end if;
  select mode into actual from commerce.payment_attempts where order_id=oid;
  if actual is distinct from p_mode then raise exception 'PAYMENT_MODE_CONFLICT'; end if;
  return result;
end $$;

create function public.commerce_prepaid_callback_ref_v2(p_key uuid,p_hash text,p_mode text)
returns text language sql stable security definer set search_path = '' as $$
  select a.provider_order_id from commerce.payment_attempts a join commerce.orders o on o.id=a.order_id
  where o.idempotency_key=p_key and o.tracking_hash=p_hash and o.payment_method='razorpay' and a.mode=p_mode;
$$;

create function public.commerce_prepaid_capture_v2(p_provider text,p_payment text,p_amount bigint,p_currency text,p_actor uuid,p_mode text)
returns text language plpgsql security definer set search_path = '' as $$
declare actual text;
begin
  select mode into actual from commerce.payment_attempts where provider_order_id=p_provider;
  if actual is null or actual is distinct from p_mode then raise exception 'PAYMENT_MODE_CONFLICT'; end if;
  return public.commerce_prepaid_capture_v1(p_provider,p_payment,p_amount,p_currency,p_actor);
end $$;
revoke all on function public.commerce_prepaid_reserve_v2(uuid,text,text,uuid,jsonb,jsonb,bigint,integer,bigint,text) from public;
revoke all on function public.commerce_prepaid_callback_ref_v2(uuid,text,text) from public;
revoke all on function public.commerce_prepaid_capture_v2(text,text,bigint,text,uuid,text) from public;
grant execute on function public.commerce_prepaid_reserve_v2(uuid,text,text,uuid,jsonb,jsonb,bigint,integer,bigint,text) to service_role;
grant execute on function public.commerce_prepaid_callback_ref_v2(uuid,text,text) to service_role;
grant execute on function public.commerce_prepaid_capture_v2(text,text,bigint,text,uuid,text) to service_role;
create function public.commerce_refund_payment_mode_v1(p_refund uuid)
returns text language sql stable security definer set search_path = '' as $$
  select a.mode from commerce.refund_intents r join commerce.payment_attempts a
    on a.order_id=r.order_id and a.provider_payment_id=r.payment_id where r.id=p_refund;
$$;
revoke all on function public.commerce_refund_payment_mode_v1(uuid) from public;
grant execute on function public.commerce_refund_payment_mode_v1(uuid) to service_role;
commit;
