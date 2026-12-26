-- Test-key provider integration. Review before applying to staging.
begin;
alter table commerce.orders drop constraint orders_payment_method_check;
alter table commerce.orders add constraint orders_payment_method_check check (payment_method in ('cod','razorpay'));
create table commerce.payment_attempts (
  order_id uuid primary key references commerce.orders(id),
  provider_order_id text unique,
  provider_payment_id text unique,
  amount_paise bigint not null check (amount_paise > 0),
  state text not null check (state in ('creating','bound','captured','review')),
  created_at timestamptz not null default now()
);
alter table commerce.payment_attempts enable row level security;
create or replace function public.commerce_checkout_recover_v1(p_key uuid, p_hash text)
returns jsonb language sql stable security definer set search_path = '' as $$
  select jsonb_build_object('orderId',o.id,'status',o.status,'paymentMethod',o.payment_method,
    'paymentState',a.state)
  from commerce.orders o left join commerce.payment_attempts a on a.order_id=o.id
  where o.idempotency_key=p_key and o.tracking_hash=p_hash;
$$;


create function public.commerce_prepaid_reserve_v1(
  p_key uuid,p_request_hash text,p_tracking_hash text,p_location uuid,p_items jsonb,p_address jsonb,
  p_shipping bigint,p_minutes integer,p_expected bigint
) returns jsonb language plpgsql security definer set search_path = '' as $$
declare result jsonb; oid uuid; claimed uuid; attempt commerce.payment_attempts%rowtype;
begin
  if p_expected is null or p_expected <= 0 or p_request_hash is null or p_request_hash not like 'razorpay:%' then raise exception 'INVALID_CHECKOUT'; end if;
  result:=public.commerce_checkout_cod_v1(p_key,p_request_hash,p_tracking_hash,p_location,p_items,p_address,p_shipping,p_minutes,p_expected);
  oid:=(result->>'orderId')::uuid;
  update commerce.orders set payment_method='razorpay' where id=oid and payment_method='cod';
  insert into commerce.payment_attempts(order_id,amount_paise,state) values(oid,p_expected,'creating')
    on conflict(order_id) do nothing returning order_id into claimed;
  select * into attempt from commerce.payment_attempts where order_id=oid;
  if exists(select 1 from commerce.orders where id=oid and (status<>'pending' or expires_at<=now())) then
    return jsonb_build_object('orderId',oid,'amount',attempt.amount_paise,'claim',false,'state','review');
  end if;
  return jsonb_build_object('orderId',oid,'amount',attempt.amount_paise,'claim',claimed is not null,
    'state',attempt.state,'providerOrderId',attempt.provider_order_id);
end $$;

create function public.commerce_prepaid_bind_v1(p_order uuid,p_provider text,p_amount bigint)
returns void language plpgsql security definer set search_path = '' as $$
begin
  if p_provider is null or p_provider !~ '^order_[A-Za-z0-9]+$' then raise exception 'INVALID_PROVIDER_ORDER'; end if;
  update commerce.payment_attempts set provider_order_id=p_provider,state='bound'
    where order_id=p_order and amount_paise=p_amount and state in ('creating','review') and provider_order_id is null;
  if not found and not exists(select 1 from commerce.payment_attempts where order_id=p_order
    and provider_order_id=p_provider and amount_paise=p_amount and state in ('bound','captured')) then
    raise exception 'BIND_CONFLICT';
  end if;
end $$;
create function public.commerce_prepaid_review_v1(p_order uuid)
returns void language sql security definer set search_path = '' as $$
  update commerce.payment_attempts set state='review' where order_id=p_order and state='creating';
$$;

create function public.commerce_prepaid_callback_ref_v1(p_key uuid,p_hash text)
returns text language sql stable security definer set search_path = '' as $$
  select a.provider_order_id from commerce.payment_attempts a join commerce.orders o on o.id=a.order_id
    where o.idempotency_key=p_key and o.tracking_hash=p_hash and o.payment_method='razorpay';
$$;
revoke all on function public.commerce_prepaid_callback_ref_v1(uuid,text) from public;
grant execute on function public.commerce_prepaid_callback_ref_v1(uuid,text) to service_role;

-- Called only after webhook signature verification and authoritative provider fetch.
create function public.commerce_prepaid_capture_v1(p_provider text,p_payment text,p_amount bigint,p_currency text,p_actor uuid)
returns text language plpgsql security definer set search_path = '' as $$
declare oid uuid; o commerce.orders%rowtype; a commerce.payment_attempts%rowtype; i record;
begin
  if p_provider is null or p_provider !~ '^order_[A-Za-z0-9]+$' or p_payment is null or p_payment !~ '^pay_[A-Za-z0-9]+$'
    or p_currency is distinct from 'INR' or p_amount is null or p_amount <= 0 or p_actor is null then raise exception 'INVALID_PAYMENT'; end if;
  select order_id into oid from commerce.payment_attempts where provider_order_id=p_provider;
  if not found then raise exception 'UNKNOWN_PAYMENT_ORDER'; end if;
  select * into o from commerce.orders where id=oid for update;
  select * into a from commerce.payment_attempts where order_id=oid for update;
  if a.amount_paise<>p_amount or o.total_paise<>p_amount or o.payment_method<>'razorpay' then raise exception 'PAYMENT_MISMATCH'; end if;
  if a.provider_payment_id=p_payment and a.state in ('captured','review') then return a.state; end if;
  if a.provider_payment_id is not null or a.state<>'bound' then raise exception 'PAYMENT_CONFLICT'; end if;
  if o.status<>'pending' or o.expires_at<=now() then
    update commerce.payment_attempts set provider_payment_id=p_payment,state='review' where order_id=oid;
    insert into commerce.event_outbox(type,aggregate_id,aggregate_version,correlation_id,payload)
      values('payment.review_required',oid,1,oid,jsonb_build_object('orderId',oid,'paymentId',p_payment));
    return 'review';
  end if;
  for i in select variant_id,quantity from commerce.order_items where order_id=oid order by variant_id loop
    update commerce.inventory_balances set on_hand=on_hand-i.quantity,reserved=reserved-i.quantity,version=version+1
      where variant_id=i.variant_id and location_id=o.location_id and reserved>=i.quantity and on_hand>=i.quantity;
    if not found then raise exception 'RESERVATION_INVARIANT'; end if;
    insert into commerce.inventory_ledger(variant_id,location_id,signed_quantity,reason,reference_id,actor_id)
      values(i.variant_id,o.location_id,-i.quantity,'payment captured',oid,p_actor);
    insert into commerce.event_outbox(type,aggregate_id,aggregate_version,correlation_id,payload)
      values('inventory.committed',i.variant_id,1,oid,jsonb_build_object('variantId',i.variant_id,
        'locationId',o.location_id,'quantity',i.quantity,'reservationId',oid));
  end loop;
  update commerce.payment_attempts set provider_payment_id=p_payment,state='captured' where order_id=oid;
  update commerce.orders set status='paid',version=version+1 where id=oid;
  insert into commerce.event_outbox(type,aggregate_id,aggregate_version,correlation_id,payload)
    values('payment.confirmed',oid,1,oid,jsonb_build_object('orderId',oid,'paymentId',p_payment));
  insert into commerce.event_outbox(type,aggregate_id,aggregate_version,correlation_id,payload)
    values('order.status_changed',oid,o.version+1,oid,jsonb_build_object('orderId',oid,'status','paid'));
  return 'captured';
end $$;
revoke all on function public.commerce_prepaid_reserve_v1(uuid,text,text,uuid,jsonb,jsonb,bigint,integer,bigint) from public;
revoke all on function public.commerce_prepaid_bind_v1(uuid,text,bigint) from public;
revoke all on function public.commerce_prepaid_review_v1(uuid) from public;
revoke all on function public.commerce_prepaid_capture_v1(text,text,bigint,text,uuid) from public;
grant execute on function public.commerce_prepaid_reserve_v1(uuid,text,text,uuid,jsonb,jsonb,bigint,integer,bigint) to service_role;
grant execute on function public.commerce_prepaid_bind_v1(uuid,text,bigint) to service_role;
grant execute on function public.commerce_prepaid_review_v1(uuid) to service_role;
grant execute on function public.commerce_prepaid_capture_v1(text,text,bigint,text,uuid) to service_role;
commit;
