-- Refunds require a separately approved amount and verified provider reconciliation.
begin;
create table commerce.refund_intents (
  id uuid primary key default gen_random_uuid(), request_key uuid not null unique,
  order_id uuid not null references commerce.orders(id),
  return_id uuid not null unique references commerce.customer_requests(id),
  payment_id text not null, amount_paise bigint not null check(amount_paise>0),
  shipping_paise bigint not null check(shipping_paise>=0 and shipping_paise<=amount_paise),
  reason text not null check(length(reason) between 10 and 1000),
  actor_id uuid not null, approval_id uuid not null unique references commerce.command_approvals(id),
  state text not null check(state in ('queued','submitting','processing','completed','review')),
  provider_refund_id text unique, created_at timestamptz not null default now(), completed_at timestamptz
);
alter table commerce.refund_intents enable row level security;

create function public.commerce_refund_prepare_v1(
  p_actor uuid,p_key uuid,p_order uuid,p_version integer,p_approval uuid,p_payload jsonb
) returns jsonb language plpgsql security definer set search_path='' as $$
declare o commerce.orders%rowtype; a commerce.command_approvals%rowtype;
  r commerce.customer_requests%rowtype; f commerce.refund_intents%rowtype;
  payment commerce.payment_attempts%rowtype; amount bigint; shipping bigint; why text;
  rid uuid; line_limit bigint; reserved_shipping bigint; result jsonb;
begin
  if p_actor is null or p_key is null or p_order is null or p_version is null or p_approval is null
    or jsonb_typeof(p_payload) is distinct from 'object'
    or coalesce(p_payload->>'amountPaise','') !~ '^[0-9]{1,12}$'
    or coalesce(p_payload->>'shippingPaise','') !~ '^[0-9]{1,12}$'
    or coalesce(p_payload->>'returnId','') !~ '^[0-9a-fA-F-]{36}$'
    or jsonb_typeof(p_payload->'reason') is distinct from 'string' then raise exception 'INVALID_REFUND'; end if;
  rid:=(p_payload->>'returnId')::uuid; amount:=(p_payload->>'amountPaise')::bigint;
  shipping:=(p_payload->>'shippingPaise')::bigint; why:=trim(p_payload->>'reason');
  if amount<100 or shipping>amount or length(why) not between 10 and 1000 then raise exception 'INVALID_REFUND'; end if;
  perform pg_advisory_xact_lock(hashtextextended(p_key::text,0));
  select * into o from commerce.orders where id=p_order for update;
  if not found then raise exception 'ORDER_NOT_FOUND'; end if;
  if not exists(select 1 from commerce.staff_permissions where actor_id=p_actor and location_id=o.location_id
    and permission='execute.refund' and active) then raise exception 'FORBIDDEN'; end if;
  select * into f from commerce.refund_intents where request_key=p_key;
  if found then
    if f.actor_id<>p_actor or f.order_id<>p_order or f.approval_id<>p_approval or
      f.return_id<>rid or f.amount_paise<>amount or f.shipping_paise<>shipping or f.reason<>why
      then raise exception 'COMMAND_CONFLICT'; end if;
    return jsonb_build_object('refundId',f.id,'state',f.state);
  end if;
  if o.version<>p_version then raise exception 'VERSION_CONFLICT'; end if;
  select * into a from commerce.command_approvals where id=p_approval for update;
  if not found or a.actor_id<>p_actor or a.approver_id=p_actor or a.order_id<>p_order
    or a.action<>'refund' or a.expected_version<>p_version or a.payload<>p_payload
    or a.expires_at<=now() or a.consumed_at is not null
    or not exists(select 1 from commerce.staff_permissions where actor_id=a.approver_id and location_id=o.location_id
      and permission='approve.refund' and active) then raise exception 'APPROVAL_REQUIRED'; end if;
  select * into payment from commerce.payment_attempts where order_id=o.id for update;
  if not found or payment.state<>'captured' or payment.provider_payment_id is null or o.payment_method<>'razorpay'
    or o.status<>'delivered' then raise exception 'PAYMENT_NOT_REFUNDABLE'; end if;
  select * into r from commerce.customer_requests where id=rid and order_id=o.id and kind='return' and status='approved';
  if not found then raise exception 'RETURN_NOT_APPROVED'; end if;
  select unit_price_paise::bigint*r.quantity into line_limit from commerce.order_items
    where id=r.order_item_id and order_id=o.id;
  if not found or amount-shipping>line_limit or amount=shipping then raise exception 'REFUND_EXCEEDS_RETURN'; end if;
  select coalesce(sum(shipping_paise),0) into reserved_shipping from commerce.refund_intents where order_id=o.id;
  if shipping+reserved_shipping>o.shipping_paise then raise exception 'REFUND_EXCEEDS_SHIPPING'; end if;
  if shipping>0 and exists(select 1 from commerce.order_items i where i.order_id=o.id and i.quantity>
    coalesce((select sum(c.quantity) from commerce.customer_requests c where c.order_item_id=i.id
      and c.kind='return' and c.status in ('approved','completed')),0))
    then raise exception 'SHIPPING_REQUIRES_FULL_RETURN'; end if;
  if amount+coalesce((select sum(amount_paise) from commerce.refund_intents where order_id=o.id),0)>payment.amount_paise
    then raise exception 'REFUND_EXCEEDS_CAPTURE'; end if;
  insert into commerce.refund_intents(request_key,order_id,return_id,payment_id,amount_paise,shipping_paise,reason,actor_id,approval_id,state)
    values(p_key,o.id,r.id,payment.provider_payment_id,amount,shipping,why,p_actor,p_approval,'queued') returning * into f;
  update commerce.command_approvals set consumed_at=now() where id=p_approval;
  update commerce.orders set version=version+1 where id=o.id;
  return jsonb_build_object('refundId',f.id,'state',f.state);
end $$;

-- Claim once. An interrupted submission must be reconciled before any retry.
create function public.commerce_refund_claim_v1(p_refund uuid)
returns jsonb language plpgsql security definer set search_path='' as $$
declare f commerce.refund_intents%rowtype;
begin
  update commerce.refund_intents set state='submitting' where id=p_refund and state='queued' returning * into f;
  if not found then raise exception 'REFUND_NOT_CLAIMABLE'; end if;
  return jsonb_build_object('refundId',f.id,'paymentId',f.payment_id,'amount',f.amount_paise,'currency','INR');
end $$;

-- Only call with a provider-verified response. A failed/uncertain response stays under review.
create function public.commerce_refund_reconcile_v1(p_refund uuid,p_provider text,p_payment text,p_amount bigint,p_currency text,p_status text)
returns text language plpgsql security definer set search_path='' as $$
declare f commerce.refund_intents%rowtype; oid uuid; o commerce.orders%rowtype;
begin
  if p_provider is null or p_provider !~ '^rfnd_[A-Za-z0-9]+$' or p_currency is distinct from 'INR'
    or p_status is null or p_status not in ('processing','processed','failed') then raise exception 'INVALID_PROVIDER_REFUND'; end if;
  select order_id into oid from commerce.refund_intents where id=p_refund;
  if not found then raise exception 'REFUND_NOT_FOUND'; end if;
  select * into o from commerce.orders where id=oid for update;
  select * into f from commerce.refund_intents where id=p_refund for update;
  if f.payment_id is distinct from p_payment or f.amount_paise is distinct from p_amount
    or (f.provider_refund_id is not null and f.provider_refund_id<>p_provider)
    or f.state not in ('submitting','processing','completed','review') then raise exception 'REFUND_MISMATCH'; end if;
  if f.state='completed' then
    if p_status<>'processed' then raise exception 'REFUND_CONFLICT'; end if;
    return 'completed';
  end if;
  if p_status='failed' then
    update commerce.refund_intents set state='review',provider_refund_id=p_provider where id=f.id;
    return 'review';
  end if;
  if p_status='processing' then
    update commerce.refund_intents set state='processing',provider_refund_id=p_provider where id=f.id;
    return 'processing';
  end if;
  update commerce.refund_intents set state='completed',provider_refund_id=p_provider,completed_at=now() where id=f.id;
  update commerce.customer_requests set status='completed' where id=f.return_id;
  insert into commerce.event_outbox(type,aggregate_id,aggregate_version,correlation_id,payload)
    values('refund.completed',f.id,1,oid,jsonb_build_object('refundId',f.id,'paymentId',f.payment_id));
  insert into commerce.event_outbox(type,aggregate_id,aggregate_version,correlation_id,payload)
    values('return.updated',f.return_id,3,oid,jsonb_build_object('returnId',f.return_id,'orderId',oid,'status','completed'));
  if (select sum(amount_paise) from commerce.refund_intents where order_id=oid and state='completed')=o.total_paise then
    update commerce.orders set status='refunded',version=version+1 where id=oid;
    insert into commerce.event_outbox(type,aggregate_id,aggregate_version,correlation_id,payload)
      values('order.status_changed',oid,o.version+1,oid,jsonb_build_object('orderId',oid,'status','refunded'));
  end if;
  return 'completed';
end $$;
revoke all on function public.commerce_refund_prepare_v1(uuid,uuid,uuid,integer,uuid,jsonb) from public;
revoke all on function public.commerce_refund_claim_v1(uuid) from public;
revoke all on function public.commerce_refund_reconcile_v1(uuid,text,text,bigint,text,text) from public;
grant execute on function public.commerce_refund_prepare_v1(uuid,uuid,uuid,integer,uuid,jsonb) to service_role;
grant execute on function public.commerce_refund_claim_v1(uuid) to service_role;
grant execute on function public.commerce_refund_reconcile_v1(uuid,text,text,bigint,text,text) to service_role;
commit;
-- Recovery reuses the same provider idempotency key and immutable claim.
create function public.commerce_refund_resume_v1(p_refund uuid)
returns jsonb language sql stable security definer set search_path='' as $$
  select jsonb_build_object('refundId',id,'paymentId',payment_id,'amount',amount_paise,'currency','INR')
  from commerce.refund_intents where id=p_refund and state='submitting';
$$;
create function public.commerce_refund_pending_v1(p_refund uuid)
returns jsonb language sql stable security definer set search_path='' as $$
  select jsonb_build_object('refundId',id,'paymentId',payment_id,'amount',amount_paise,
    'currency','INR','providerId',provider_refund_id)
  from commerce.refund_intents where id=p_refund and state='processing' and provider_refund_id is not null;
$$;
revoke all on function public.commerce_refund_resume_v1(uuid) from public;
revoke all on function public.commerce_refund_pending_v1(uuid) from public;
grant execute on function public.commerce_refund_resume_v1(uuid) to service_role;
grant execute on function public.commerce_refund_pending_v1(uuid) to service_role;

