-- Trusted staff gateway only. Grants and approvals are provisioned by an authorized
-- identity/approval service after review; no customer-facing writer is provided.
begin;
create table commerce.staff_permissions (
  actor_id uuid not null, location_id uuid not null references commerce.locations(id),
  permission text not null, active boolean not null default false,
  primary key(actor_id,location_id,permission)
);
create table commerce.command_approvals (
  id uuid primary key default gen_random_uuid(), actor_id uuid not null, approver_id uuid not null,
  order_id uuid not null references commerce.orders(id), action text not null, expected_version integer not null,
  payload jsonb not null, expires_at timestamptz not null, consumed_at timestamptz
);
create table commerce.staff_command_receipts (
  key uuid primary key, actor_id uuid not null, order_id uuid not null references commerce.orders(id),
  command jsonb not null, result jsonb not null, created_at timestamptz not null default now()
);
create table commerce.shipments (
  id uuid primary key default gen_random_uuid(), order_id uuid not null unique references commerce.orders(id),
  reference text not null check (length(reference) between 1 and 200), dispatched_at timestamptz not null default now(),
  delivered_at timestamptz
);
alter table commerce.staff_permissions enable row level security;
alter table commerce.command_approvals enable row level security;
alter table commerce.staff_command_receipts enable row level security;
alter table commerce.shipments enable row level security;

create or replace function public.commerce_track_v1(p_order uuid,p_hash text)
returns jsonb language sql stable security definer set search_path = '' as $$
  select jsonb_build_object('orderId',o.id,'status',o.status,'createdAt',o.created_at,'total',o.total_paise,
    'items',coalesce((select jsonb_agg(jsonb_build_object('title',i.title,'quantity',i.quantity))
      from commerce.order_items i where i.order_id=o.id),'[]'::jsonb),
    'shipment',(select jsonb_build_object('reference',s.reference,'deliveredAt',s.delivered_at)
      from commerce.shipments s where s.order_id=o.id))
  from commerce.orders o where o.id=p_order and o.tracking_hash=p_hash;
$$;

create function public.commerce_staff_command_v1(
  p_actor uuid,p_key uuid,p_action text,p_order uuid,p_version integer,p_approval uuid,p_payload jsonb
) returns jsonb language plpgsql security definer set search_path = '' as $$
declare o commerce.orders%rowtype; a commerce.command_approvals%rowtype;
  prior commerce.staff_command_receipts%rowtype; cmd jsonb; result jsonb; i record;
  next_status text; shipment_id uuid; request_id uuid; decision text; delivered timestamptz; ref text;
begin
  if p_actor is null or p_key is null or p_order is null or p_approval is null or p_version is null
    or p_action is null or p_action not in ('confirm_cod','dispatch','deliver','cancel_cod','review_return')
    or jsonb_typeof(p_payload) is distinct from 'object' then raise exception 'INVALID_COMMAND'; end if;
  cmd:=jsonb_build_object('action',p_action,'orderId',p_order,'version',p_version,'approvalId',p_approval,'payload',p_payload);
  perform pg_advisory_xact_lock(hashtextextended(p_key::text,0));
  select * into o from commerce.orders where id=p_order for update;
  if not found then raise exception 'ORDER_NOT_FOUND'; end if;
  if not exists(select 1 from commerce.staff_permissions where actor_id=p_actor and location_id=o.location_id
    and permission='execute.'||p_action and active) then raise exception 'FORBIDDEN'; end if;
  select * into prior from commerce.staff_command_receipts where key=p_key;
  if found then
    if prior.actor_id<>p_actor or prior.command<>cmd then raise exception 'COMMAND_CONFLICT'; end if;
    return prior.result;
  end if;
  if o.version<>p_version then raise exception 'VERSION_CONFLICT'; end if;
  select * into a from commerce.command_approvals where id=p_approval for update;
  if not found or a.approver_id=p_actor or a.actor_id<>p_actor or a.order_id<>p_order or a.action<>p_action or
    a.expected_version<>p_version or a.payload<>p_payload or a.expires_at<=now() or a.consumed_at is not null
    or not exists(select 1 from commerce.staff_permissions where actor_id=a.approver_id and location_id=o.location_id
      and permission='approve.'||p_action and active) then raise exception 'APPROVAL_REQUIRED'; end if;

  if p_action='confirm_cod' then
    if p_payload<>'{}'::jsonb or o.payment_method<>'cod' or o.status<>'pending' or o.expires_at<=now()
      then raise exception 'INVALID_TRANSITION'; end if;
    next_status:='processing';
  elsif p_action='cancel_cod' then
    if p_payload<>'{}'::jsonb or o.payment_method<>'cod' or o.status not in ('pending','processing')
      then raise exception 'INVALID_TRANSITION'; end if;
    for i in select variant_id,quantity from commerce.order_items where order_id=o.id order by variant_id loop
      update commerce.inventory_balances set reserved=reserved-i.quantity,version=version+1
        where variant_id=i.variant_id and location_id=o.location_id and reserved>=i.quantity;
      if not found then raise exception 'RESERVATION_INVARIANT'; end if;
      insert into commerce.event_outbox(type,aggregate_id,aggregate_version,correlation_id,payload)
        values('inventory.released',i.variant_id,1,o.id,jsonb_build_object('variantId',i.variant_id,'locationId',o.location_id,
          'quantity',i.quantity,'reservationId',o.id));
    end loop;
    next_status:='cancelled';
  elsif p_action='dispatch' then
    ref:=p_payload->>'shipmentReference';
    if jsonb_typeof(p_payload->'shipmentReference') is distinct from 'string' or length(trim(ref)) not between 1 and 200
      or not ((o.payment_method='cod' and o.status='processing') or (o.payment_method='razorpay' and o.status='paid'))
      then raise exception 'INVALID_TRANSITION'; end if;
    if o.payment_method='cod' then
      for i in select variant_id,quantity from commerce.order_items where order_id=o.id order by variant_id loop
        update commerce.inventory_balances set reserved=reserved-i.quantity,on_hand=on_hand-i.quantity,version=version+1
          where variant_id=i.variant_id and location_id=o.location_id and reserved>=i.quantity and on_hand>=i.quantity;
        if not found then raise exception 'RESERVATION_INVARIANT'; end if;
        insert into commerce.inventory_ledger(variant_id,location_id,signed_quantity,reason,reference_id,actor_id)
          values(i.variant_id,o.location_id,-i.quantity,'COD dispatch',o.id,p_actor);
        insert into commerce.event_outbox(type,aggregate_id,aggregate_version,correlation_id,payload)
          values('inventory.committed',i.variant_id,1,o.id,jsonb_build_object('variantId',i.variant_id,'locationId',o.location_id,
            'quantity',i.quantity,'reservationId',o.id));
      end loop;
    end if;
    insert into commerce.shipments(order_id,reference) values(o.id,trim(ref)) returning id into shipment_id;
    next_status:='dispatched';
    insert into commerce.event_outbox(type,aggregate_id,aggregate_version,correlation_id,payload)
      values('shipment.updated',shipment_id,1,o.id,jsonb_build_object('shipmentId',shipment_id,'orderId',o.id,'status','dispatched'));
  elsif p_action='deliver' then
    ref:=p_payload->>'sourceReference';
    if o.status<>'dispatched' or jsonb_typeof(p_payload->'sourceReference') is distinct from 'string'
      or length(trim(ref)) not between 1 and 200 or jsonb_typeof(p_payload->'deliveredAt') is distinct from 'string'
      then raise exception 'INVALID_TRANSITION'; end if;
    delivered:=(p_payload->>'deliveredAt')::timestamptz;
    if delivered<o.created_at or delivered>now() then raise exception 'INVALID_TRANSITION'; end if;
    update commerce.shipments set delivered_at=delivered where order_id=o.id and delivered_at is null returning id into shipment_id;
    if not found then raise exception 'INVALID_TRANSITION'; end if;
    insert into commerce.delivery_evidence(order_id,delivered_at,source_reference) values(o.id,delivered,trim(ref));
    next_status:='delivered';
    insert into commerce.event_outbox(type,aggregate_id,aggregate_version,correlation_id,payload)
      values('shipment.updated',shipment_id,2,o.id,jsonb_build_object('shipmentId',shipment_id,'orderId',o.id,'status','delivered'));
  else
    request_id:=(p_payload->>'returnId')::uuid; decision:=p_payload->>'status';
    if o.status<>'delivered' or decision is null or decision not in ('approved','rejected') then raise exception 'INVALID_TRANSITION'; end if;
    update commerce.customer_requests set status=decision where id=request_id and order_id=o.id and status='requested';
    if not found then raise exception 'INVALID_TRANSITION'; end if;
    insert into commerce.event_outbox(type,aggregate_id,aggregate_version,correlation_id,payload)
      values('return.updated',request_id,2,o.id,jsonb_build_object('returnId',request_id,'orderId',o.id,'status',decision));
  end if;
  update commerce.orders set status=coalesce(next_status,status),version=version+1 where id=o.id;
  if next_status is not null then
    insert into commerce.event_outbox(type,aggregate_id,aggregate_version,correlation_id,payload)
      values('order.status_changed',o.id,o.version+1,o.id,jsonb_build_object('orderId',o.id,'status',next_status));
  end if;
  update commerce.command_approvals set consumed_at=now() where id=p_approval;
  result:=jsonb_build_object('orderId',o.id,'status',coalesce(next_status,o.status),'version',o.version+1);
  insert into commerce.staff_command_receipts(key,actor_id,order_id,command,result) values(p_key,p_actor,o.id,cmd,result);
  return result;
end $$;
revoke all on function public.commerce_staff_command_v1(uuid,uuid,text,uuid,integer,uuid,jsonb) from public;
grant execute on function public.commerce_staff_command_v1(uuid,uuid,text,uuid,integer,uuid,jsonb) to service_role;
commit;
