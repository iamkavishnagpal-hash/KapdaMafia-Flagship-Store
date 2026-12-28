begin;
-- Test-mode only. Live refund approval and execution remain disabled.
create function public.commerce_staff_refund_view_v1(p_actor uuid,p_order uuid)
returns jsonb language sql stable security definer set search_path='' as $$
  select jsonb_build_object('orderId',o.id,'version',o.version,'status',o.status,
    'paymentMode',p.mode,'capturedPaise',p.amount_paise,'shippingPaise',o.shipping_paise,
    'reservedRefundPaise',coalesce((select sum(f.amount_paise) from commerce.refund_intents f where f.order_id=o.id),0),
    'returns',coalesce((select jsonb_agg(jsonb_build_object('returnId',r.id,'quantity',r.quantity,
      'lineLimitPaise',i.unit_price_paise::bigint*r.quantity)) from commerce.customer_requests r
      join commerce.order_items i on i.id=r.order_item_id where r.order_id=o.id and r.kind='return'
      and r.status='approved'),'[]'::jsonb))
  from commerce.orders o join commerce.payment_attempts p on p.order_id=o.id
  where o.id=p_order and exists(select 1 from commerce.staff_permissions s where s.actor_id=p_actor
    and s.location_id=o.location_id and s.active and s.permission in ('execute.refund','approve.refund'));
$$;

create function public.commerce_staff_refund_approval_v1(p_approver uuid,p_executor uuid,p_key uuid,
  p_order uuid,p_version integer,p_payload jsonb) returns jsonb
language plpgsql security definer set search_path='' as $$
declare o commerce.orders%rowtype; a commerce.command_approvals%rowtype;
  payment commerce.payment_attempts%rowtype; r commerce.customer_requests%rowtype;
  amount bigint; shipping bigint; line_limit bigint; used_shipping bigint; rid uuid;
  expires timestamptz:=now()+interval '5 minutes';
begin
  if p_approver is null or p_executor is null or p_approver=p_executor or p_key is null
    or p_order is null or p_version is null or p_version<1 or jsonb_typeof(p_payload) is distinct from 'object'
    or coalesce(p_payload->>'amountPaise','') !~ '^[0-9]{1,12}$'
    or coalesce(p_payload->>'shippingPaise','') !~ '^[0-9]{1,12}$'
    or coalesce(p_payload->>'returnId','') !~* '^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$'
    or jsonb_typeof(p_payload->'reason') is distinct from 'string'
    or length(trim(p_payload->>'reason')) not between 10 and 1000
    or p_payload-'amountPaise'-'shippingPaise'-'returnId'-'reason'<>'{}'::jsonb
    then raise exception 'INVALID_APPROVAL'; end if;
  amount:=(p_payload->>'amountPaise')::bigint; shipping:=(p_payload->>'shippingPaise')::bigint;
  rid:=(p_payload->>'returnId')::uuid;
  if amount<100 or shipping>=amount then raise exception 'INVALID_APPROVAL'; end if;
  perform pg_advisory_xact_lock(hashtextextended(p_key::text,1));
  select * into o from commerce.orders where id=p_order for update;
  if not found then raise exception 'FORBIDDEN'; end if;
  perform 1 from commerce.staff_permissions where actor_id=p_approver and location_id=o.location_id
    and permission='approve.refund' and active for share;
  if not found then raise exception 'FORBIDDEN'; end if;
  perform 1 from commerce.staff_permissions where actor_id=p_executor and location_id=o.location_id
    and permission='execute.refund' and active for share;
  if not found then raise exception 'FORBIDDEN'; end if;
  select * into a from commerce.command_approvals where id=p_key;
  if found then
    if a.approver_id<>p_approver or a.actor_id<>p_executor or a.order_id<>p_order or a.action<>'refund'
      or a.expected_version<>p_version or a.payload<>p_payload then raise exception 'APPROVAL_CONFLICT'; end if;
    return jsonb_build_object('approvalId',a.id,'expiresAt',a.expires_at);
  end if;
  if o.version<>p_version then raise exception 'VERSION_CONFLICT'; end if;
  select * into payment from commerce.payment_attempts where order_id=o.id for share;
  if not found or payment.mode is distinct from 'test' or payment.state<>'captured' or payment.provider_payment_id is null
    or o.payment_method<>'razorpay' or o.status<>'delivered' then raise exception 'PAYMENT_NOT_REFUNDABLE'; end if;
  select * into r from commerce.customer_requests where id=rid and order_id=o.id and kind='return' and status='approved' for share;
  if not found then raise exception 'RETURN_NOT_APPROVED'; end if;
  select unit_price_paise::bigint*r.quantity into line_limit from commerce.order_items where id=r.order_item_id and order_id=o.id;
  if not found or amount-shipping>line_limit then raise exception 'REFUND_EXCEEDS_RETURN'; end if;
  select coalesce(sum(shipping_paise),0) into used_shipping from commerce.refund_intents where order_id=o.id;
  if shipping+used_shipping>o.shipping_paise or (shipping>0 and exists (
    select 1 from commerce.order_items i where i.order_id=o.id and i.quantity>
      coalesce((select sum(c.quantity) from commerce.customer_requests c where c.order_item_id=i.id
        and c.kind='return' and c.status in ('approved','completed')),0)
  )) then raise exception 'REFUND_EXCEEDS_SHIPPING'; end if;
  if amount+coalesce((select sum(amount_paise) from commerce.refund_intents where order_id=o.id),0)>payment.amount_paise
    then raise exception 'REFUND_EXCEEDS_PAYMENT'; end if;
  insert into commerce.command_approvals(id,actor_id,approver_id,order_id,action,expected_version,payload,expires_at)
    values(p_key,p_executor,p_approver,p_order,'refund',p_version,p_payload,expires);
  insert into commerce.staff_approval_audit(approval_id,approver_id,executor_id) values(p_key,p_approver,p_executor);
  return jsonb_build_object('approvalId',p_key,'expiresAt',expires);
end $$;

create function public.commerce_staff_refund_prepare_test_v1(p_actor uuid,p_key uuid,p_order uuid,
  p_version integer,p_approval uuid,p_payload jsonb) returns jsonb
language plpgsql security definer set search_path='' as $$
declare mode text;
begin
  select p.mode into mode from commerce.orders o join commerce.payment_attempts p on p.order_id=o.id
    where o.id=p_order for update of o,p;
  if not found or mode is distinct from 'test' then raise exception 'TEST_PAYMENT_REQUIRED'; end if;
  return public.commerce_refund_prepare_v1(p_actor,p_key,p_order,p_version,p_approval,p_payload);
end $$;

revoke all on function public.commerce_staff_refund_view_v1(uuid,uuid),
  public.commerce_staff_refund_approval_v1(uuid,uuid,uuid,uuid,integer,jsonb),
  public.commerce_staff_refund_prepare_test_v1(uuid,uuid,uuid,integer,uuid,jsonb) from public;
do $$ begin
  if exists(select 1 from pg_roles where rolname='anon') then
    revoke all on function public.commerce_staff_refund_view_v1(uuid,uuid),
      public.commerce_staff_refund_approval_v1(uuid,uuid,uuid,uuid,integer,jsonb),
      public.commerce_staff_refund_prepare_test_v1(uuid,uuid,uuid,integer,uuid,jsonb) from anon;
  end if;
  if exists(select 1 from pg_roles where rolname='authenticated') then
    revoke all on function public.commerce_staff_refund_view_v1(uuid,uuid),
      public.commerce_staff_refund_approval_v1(uuid,uuid,uuid,uuid,integer,jsonb),
      public.commerce_staff_refund_prepare_test_v1(uuid,uuid,uuid,integer,uuid,jsonb) from authenticated;
  end if;
  if exists(select 1 from pg_roles where rolname='service_role') then
    grant execute on function public.commerce_staff_refund_view_v1(uuid,uuid),
      public.commerce_staff_refund_approval_v1(uuid,uuid,uuid,uuid,integer,jsonb),
      public.commerce_staff_refund_prepare_test_v1(uuid,uuid,uuid,integer,uuid,jsonb) to service_role;
  end if;
end $$;
commit;
