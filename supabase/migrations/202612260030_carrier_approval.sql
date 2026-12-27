begin;
create or replace function public.commerce_staff_order_view_v1(p_actor uuid,p_order uuid)
returns jsonb language sql stable security definer set search_path='' as $$
  select jsonb_build_object('orderId',o.id,'locationId',o.location_id,'status',o.status,
    'version',o.version,'paymentMethod',o.payment_method)
  from commerce.orders o where o.id=p_order and exists (
    select 1 from commerce.staff_permissions s where s.actor_id=p_actor and s.location_id=o.location_id
      and s.active and s.permission in (
        'execute.confirm_cod','execute.cancel_cod','execute.dispatch','execute.deliver','execute.review_return',
        'approve.confirm_cod','approve.cancel_cod','approve.dispatch','approve.deliver','approve.review_return','execute.bind_carrier','approve.bind_carrier'
      ));
$$;

create function public.commerce_staff_carrier_approval_v1(p_approver uuid,p_executor uuid,p_key uuid,
  p_order uuid,p_version integer,p_payload jsonb) returns jsonb
language plpgsql security definer set search_path='' as $$
declare o commerce.orders%rowtype; a commerce.command_approvals%rowtype;
  expires timestamptz:=now()+interval '5 minutes';
begin
  if p_approver is null or p_executor is null or p_approver=p_executor or p_key is null
    or p_order is null or p_version is null or p_version<1
    or jsonb_typeof(p_payload) is distinct from 'object'
    or jsonb_typeof(p_payload->'carrier') is distinct from 'string'
    or coalesce(p_payload->>'carrier','') !~ '^[a-z0-9][a-z0-9-]{0,39}$'
    or jsonb_typeof(p_payload->'shipmentReference') is distinct from 'string'
    or length(trim(p_payload->>'shipmentReference')) not between 1 and 200
    or p_payload->>'shipmentReference' <> trim(p_payload->>'shipmentReference')
    or p_payload->>'shipmentReference' ~ '[[:cntrl:]]'
    or p_payload-'carrier'-'shipmentReference'<>'{}'::jsonb
    then raise exception 'INVALID_APPROVAL'; end if;
  perform pg_advisory_xact_lock(hashtextextended(p_key::text,1));
  select * into o from commerce.orders where id=p_order for update;
  if not found then raise exception 'FORBIDDEN'; end if;
  perform 1 from commerce.staff_permissions where actor_id=p_approver and location_id=o.location_id
    and permission='approve.bind_carrier' and active for share;
  if not found then raise exception 'FORBIDDEN'; end if;
  perform 1 from commerce.staff_permissions where actor_id=p_executor and location_id=o.location_id
    and permission='execute.bind_carrier' and active for share;
  if not found then raise exception 'FORBIDDEN'; end if;
  select * into a from commerce.command_approvals where id=p_key;
  if found then
    if a.approver_id<>p_approver or a.actor_id<>p_executor or a.order_id<>p_order or a.action<>'bind_carrier'
      or a.expected_version<>p_version or a.payload<>p_payload then raise exception 'APPROVAL_CONFLICT'; end if;
    return jsonb_build_object('approvalId',a.id,'expiresAt',a.expires_at);
  end if;
  if o.version<>p_version then raise exception 'VERSION_CONFLICT'; end if;
  if o.status<>'dispatched' or not exists(select 1 from commerce.shipments s where s.order_id=o.id
    and s.reference=p_payload->>'shipmentReference' and not exists
      (select 1 from commerce.shipment_carriers c where c.shipment_id=s.id))
    then raise exception 'INVALID_TRANSITION'; end if;
  insert into commerce.command_approvals(id,actor_id,approver_id,order_id,action,expected_version,payload,expires_at)
    values(p_key,p_executor,p_approver,p_order,'bind_carrier',p_version,p_payload,expires);
  insert into commerce.staff_approval_audit(approval_id,approver_id,executor_id) values(p_key,p_approver,p_executor);
  return jsonb_build_object('approvalId',p_key,'expiresAt',expires);
end $$;
revoke all on function public.commerce_staff_carrier_approval_v1(uuid,uuid,uuid,uuid,integer,jsonb) from public;
do $$ begin
  if exists(select 1 from pg_roles where rolname='anon') then
    revoke all on function public.commerce_staff_carrier_approval_v1(uuid,uuid,uuid,uuid,integer,jsonb) from anon;
  end if;
  if exists(select 1 from pg_roles where rolname='authenticated') then
    revoke all on function public.commerce_staff_carrier_approval_v1(uuid,uuid,uuid,uuid,integer,jsonb) from authenticated;
  end if;
  if exists(select 1 from pg_roles where rolname='service_role') then
    grant execute on function public.commerce_staff_carrier_approval_v1(uuid,uuid,uuid,uuid,integer,jsonb) to service_role;
  end if;
end $$;
commit;
