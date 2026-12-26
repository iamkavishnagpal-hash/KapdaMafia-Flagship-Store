-- Carrier bindings require the same staff approval as dispatch.
begin;
create table commerce.shipment_carriers (
  shipment_id uuid primary key references commerce.shipments(id),
  carrier text not null check (carrier ~ '^[a-z0-9][a-z0-9-]{0,39}$'),
  reference text not null,
  unique(carrier,reference)
);
create table commerce.carrier_events (
  id uuid primary key default gen_random_uuid(),
  shipment_id uuid not null references commerce.shipments(id),
  carrier text not null, external_id text not null,
  status text not null check (status in ('in_transit','out_for_delivery','delivered','exception')),
  occurred_at timestamptz not null, received_at timestamptz not null default now(),
  unique(carrier,external_id)
);
create index carrier_events_latest on commerce.carrier_events(shipment_id,occurred_at desc,id desc);
alter table commerce.shipment_carriers enable row level security;
alter table commerce.carrier_events enable row level security;

create function public.commerce_dispatch_carrier_v1(
  p_actor uuid,p_key uuid,p_order uuid,p_version integer,p_approval uuid,p_carrier text,p_reference text
) returns jsonb language plpgsql security definer set search_path='' as $$
declare result jsonb; sid uuid; actual commerce.shipment_carriers%rowtype;
begin
  if p_carrier is null or p_carrier !~ '^[a-z0-9][a-z0-9-]{0,39}$' or
    p_reference is null or length(trim(p_reference)) not between 1 and 200 or p_reference ~ '[[:cntrl:]]'
    then raise exception 'INVALID_CARRIER'; end if;
  result:=public.commerce_staff_command_v1(p_actor,p_key,'dispatch',p_order,p_version,p_approval,
    jsonb_build_object('carrier',p_carrier,'shipmentReference',trim(p_reference)));
  select id into sid from commerce.shipments where order_id=p_order and reference=trim(p_reference);
  if not found then raise exception 'SHIPMENT_NOT_FOUND'; end if;
  insert into commerce.shipment_carriers(shipment_id,carrier,reference) values(sid,p_carrier,trim(p_reference))
    on conflict(shipment_id) do nothing;
  select * into actual from commerce.shipment_carriers where shipment_id=sid;
  if actual.carrier<>p_carrier or actual.reference<>trim(p_reference) then raise exception 'CARRIER_CONFLICT'; end if;
  return result;
end $$;

-- Bind an already dispatched manual shipment only with independent approval.
create function public.commerce_bind_carrier_v1(
  p_actor uuid,p_key uuid,p_order uuid,p_version integer,p_approval uuid,p_carrier text,p_reference text
) returns jsonb language plpgsql security definer set search_path='' as $$
declare o commerce.orders%rowtype; a commerce.command_approvals%rowtype; prior commerce.staff_command_receipts%rowtype;
  sid uuid; cmd jsonb; result jsonb;
begin
  if p_actor is null or p_key is null or p_order is null or p_version is null or p_approval is null
    or p_carrier is null or p_carrier !~ '^[a-z0-9][a-z0-9-]{0,39}$'
    or p_reference is null or length(trim(p_reference)) not between 1 and 200 or p_reference ~ '[[:cntrl:]]'
    then raise exception 'INVALID_CARRIER'; end if;
  cmd:=jsonb_build_object('action','bind_carrier','orderId',p_order,'version',p_version,'approvalId',p_approval,
    'payload',jsonb_build_object('carrier',p_carrier,'shipmentReference',trim(p_reference)));
  perform pg_advisory_xact_lock(hashtextextended(p_key::text,0));
  select * into o from commerce.orders where id=p_order for update;
  if not found or not exists(select 1 from commerce.staff_permissions where actor_id=p_actor
    and location_id=o.location_id and permission='execute.bind_carrier' and active) then raise exception 'FORBIDDEN'; end if;
  select * into prior from commerce.staff_command_receipts where key=p_key;
  if found then
    if prior.actor_id<>p_actor or prior.command<>cmd then raise exception 'COMMAND_CONFLICT'; end if;
    return prior.result;
  end if;
  if o.version<>p_version then raise exception 'VERSION_CONFLICT'; end if;
  select * into a from commerce.command_approvals where id=p_approval for update;
  if not found or a.approver_id=p_actor or a.actor_id<>p_actor or a.order_id<>p_order
    or a.action<>'bind_carrier' or a.expected_version<>p_version or a.payload<>cmd->'payload'
    or a.expires_at<=now() or a.consumed_at is not null or not exists(select 1 from commerce.staff_permissions
      where actor_id=a.approver_id and location_id=o.location_id and permission='approve.bind_carrier' and active)
    then raise exception 'APPROVAL_REQUIRED'; end if;
  select id into sid from commerce.shipments where order_id=p_order and reference=trim(p_reference);
  if o.status<>'dispatched' or sid is null then raise exception 'INVALID_TRANSITION'; end if;
  if exists(select 1 from commerce.shipment_carriers where shipment_id=sid) then raise exception 'CARRIER_CONFLICT'; end if;
  insert into commerce.shipment_carriers(shipment_id,carrier,reference) values(sid,p_carrier,trim(p_reference));
  update commerce.command_approvals set consumed_at=now() where id=p_approval;
  update commerce.orders set version=version+1 where id=p_order;
  result:=jsonb_build_object('orderId',p_order,'status',o.status,'version',o.version+1);
  insert into commerce.staff_command_receipts(key,actor_id,order_id,command,result) values(p_key,p_actor,p_order,cmd,result);
  insert into commerce.event_outbox(type,aggregate_id,aggregate_version,correlation_id,payload)
    values('shipment.carrier_bound',sid,1,p_order,jsonb_build_object('shipmentId',sid,'orderId',p_order,'carrier',p_carrier));
  return result;
end $$;

-- Called only by the authenticated server-side carrier receiver.
create function public.commerce_carrier_event_v1(
  p_carrier text,p_reference text,p_external text,p_status text,p_occurred timestamptz
) returns text language plpgsql security definer set search_path='' as $$
declare sid uuid; oid uuid; dispatched timestamptz; prior commerce.carrier_events%rowtype; eid uuid; latest record;
begin
  if p_carrier is null or p_carrier !~ '^[a-z0-9][a-z0-9-]{0,39}$'
    or p_reference is null or length(p_reference) not between 1 and 200
    or p_external is null or p_external !~ '^[A-Za-z0-9_-]{1,128}$'
    or p_status is null or p_status not in ('in_transit','out_for_delivery','delivered','exception')
    or p_occurred is null or p_occurred>now()+interval '5 minutes' then raise exception 'INVALID_CARRIER_EVENT'; end if;
  select s.id,s.order_id,s.dispatched_at into sid,oid,dispatched from commerce.shipment_carriers c
    join commerce.shipments s on s.id=c.shipment_id where c.carrier=p_carrier and c.reference=p_reference
    for update of s;
  if not found then raise exception 'SHIPMENT_NOT_FOUND'; end if;
  if p_occurred<dispatched then raise exception 'INVALID_CARRIER_EVENT'; end if;
  perform pg_advisory_xact_lock(hashtextextended(p_carrier||':'||p_external,0));
  select * into prior from commerce.carrier_events where carrier=p_carrier and external_id=p_external;
  if found then
    if prior.shipment_id<>sid or prior.status<>p_status or prior.occurred_at<>p_occurred then raise exception 'CARRIER_EVENT_CONFLICT'; end if;
    return 'duplicate';
  end if;
  if exists(select 1 from commerce.carrier_events where shipment_id=sid and occurred_at=p_occurred and status<>p_status)
    then raise exception 'CARRIER_EVENT_CONFLICT'; end if;
  select status,occurred_at into latest from commerce.carrier_events where shipment_id=sid order by occurred_at desc,id desc limit 1;
  if found and latest.status='delivered' and p_occurred>=latest.occurred_at and p_status<>'delivered' then
    raise exception 'CARRIER_EVENT_CONFLICT';
  end if;
  insert into commerce.carrier_events(shipment_id,carrier,external_id,status,occurred_at)
    values(sid,p_carrier,p_external,p_status,p_occurred) returning id into eid;
  insert into commerce.event_outbox(type,aggregate_id,aggregate_version,correlation_id,payload)
    values('shipment.carrier_update',eid,1,oid,jsonb_build_object('shipmentId',sid,'orderId',oid,'status',p_status,'occurredAt',p_occurred));
  return 'recorded';
end $$;

create function public.commerce_track_v2(p_order uuid,p_hash text)
returns jsonb language sql stable security definer set search_path='' as $$
  select case when t.data is null then null when t.data->'shipment' is null or t.data->'shipment'='null'::jsonb then t.data
    else jsonb_set(t.data,'{shipment}',(t.data->'shipment')||jsonb_build_object('carrierUpdate',
      (select jsonb_build_object('status',e.status,'occurredAt',e.occurred_at)
       from commerce.carrier_events e join commerce.shipments s on s.id=e.shipment_id
       where s.order_id=p_order order by e.occurred_at desc,e.id desc limit 1))) end
  from (select public.commerce_track_v1(p_order,p_hash) as data) t;
$$;
revoke all on function public.commerce_dispatch_carrier_v1(uuid,uuid,uuid,integer,uuid,text,text) from public;
revoke all on function public.commerce_bind_carrier_v1(uuid,uuid,uuid,integer,uuid,text,text) from public;
revoke all on function public.commerce_carrier_event_v1(text,text,text,text,timestamptz) from public;
revoke all on function public.commerce_track_v2(uuid,text) from public;
grant execute on function public.commerce_dispatch_carrier_v1(uuid,uuid,uuid,integer,uuid,text,text) to service_role;
grant execute on function public.commerce_bind_carrier_v1(uuid,uuid,uuid,integer,uuid,text,text) to service_role;
grant execute on function public.commerce_carrier_event_v1(text,text,text,text,timestamptz) to service_role;
grant execute on function public.commerce_track_v2(uuid,text) to service_role;
commit;
