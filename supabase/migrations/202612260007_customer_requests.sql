-- Review on staging before enabling any policy. No policy is seeded.
begin;
create table commerce.return_policies (
  kind text primary key check (kind in ('return','exchange')),
  window_days integer not null check (window_days between 1 and 365),
  approved_by uuid not null, approved_at timestamptz not null,
  enabled boolean not null default false
);
-- Delivery evidence must come from the authorized fulfillment workflow.
create table commerce.delivery_evidence (
  order_id uuid primary key references commerce.orders(id),
  delivered_at timestamptz not null, source_reference text not null check (length(source_reference) between 1 and 200)
);
create table commerce.customer_requests (
  id uuid primary key default gen_random_uuid(),
  order_id uuid not null references commerce.orders(id),
  order_item_id uuid not null references commerce.order_items(id),
  request_key uuid not null,
  kind text not null check (kind in ('return','exchange')),
  quantity integer not null check (quantity between 1 and 20),
  reason text not null check (length(reason) between 10 and 1000),
  status text not null default 'requested' check (status in ('requested','approved','rejected','completed','cancelled')),
  created_at timestamptz not null default now(),
  unique(order_id, request_key)
);
create index customer_requests_item_idx on commerce.customer_requests(order_item_id);
alter table commerce.return_policies enable row level security;
alter table commerce.delivery_evidence enable row level security;
alter table commerce.customer_requests enable row level security;

create function public.commerce_request_options_v1(p_order uuid, p_hash text)
returns jsonb language sql stable security definer set search_path = '' as $$
  select jsonb_build_object('orderId',o.id,'items',coalesce((
    select jsonb_agg(jsonb_build_object('id',i.id,'title',i.title,'remaining',i.quantity-coalesce((
      select sum(r.quantity) from commerce.customer_requests r where r.order_item_id=i.id
        and r.status not in ('rejected','cancelled')),0)) order by i.id)
    from commerce.order_items i where i.order_id=o.id), '[]'::jsonb),
    'kinds',coalesce((select jsonb_agg(p.kind order by p.kind) from commerce.return_policies p
      join commerce.delivery_evidence d on d.order_id=o.id
      where p.enabled and o.status='delivered' and d.delivered_at <= now()
        and now() < d.delivered_at + make_interval(days=>p.window_days)), '[]'::jsonb))
  from commerce.orders o where o.id=p_order and o.tracking_hash=p_hash;
$$;

create function public.commerce_customer_request_v1(
  p_order uuid, p_hash text, p_item uuid, p_key uuid, p_kind text, p_quantity integer, p_reason text
) returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  o commerce.orders%rowtype;
  prior commerce.customer_requests%rowtype;
  item_quantity integer;
  used_quantity bigint;
  request_id uuid;
begin
  select * into o from commerce.orders where id=p_order and tracking_hash=p_hash for update;
  if not found then raise exception 'ORDER_NOT_FOUND'; end if;
  select * into prior from commerce.customer_requests where order_id=p_order and request_key=p_key;
  if found then
    if prior.order_item_id<>p_item or prior.kind<>p_kind or prior.quantity<>p_quantity or prior.reason<>p_reason then
      raise exception 'REQUEST_CONFLICT';
    end if;
    return jsonb_build_object('requestId',prior.id,'status',prior.status);
  end if;
  if p_key is null or p_kind not in ('return','exchange') or p_quantity is null or p_quantity not between 1 and 20
    or p_reason is null or length(p_reason) not between 10 and 1000 then raise exception 'INVALID_REQUEST'; end if;
  if o.status<>'delivered' or not exists(
    select 1 from commerce.return_policies p join commerce.delivery_evidence d on d.order_id=o.id
    where p.kind=p_kind and p.enabled and d.delivered_at <= now()
      and now() < d.delivered_at + make_interval(days=>p.window_days)
  ) then raise exception 'NOT_ELIGIBLE'; end if;
  select quantity into item_quantity from commerce.order_items where id=p_item and order_id=p_order;
  if not found then raise exception 'INVALID_REQUEST'; end if;
  select coalesce(sum(quantity),0) into used_quantity from commerce.customer_requests
    where order_item_id=p_item and status not in ('rejected','cancelled');
  if used_quantity+p_quantity > item_quantity then raise exception 'QUANTITY_UNAVAILABLE'; end if;
  insert into commerce.customer_requests(order_id,order_item_id,request_key,kind,quantity,reason)
    values(p_order,p_item,p_key,p_kind,p_quantity,p_reason) returning id into request_id;
  insert into commerce.event_outbox(type,aggregate_id,aggregate_version,correlation_id,payload)
    values('customer_request.created',request_id,1,p_order,
      jsonb_build_object('requestId',request_id,'orderId',p_order,'kind',p_kind));
  return jsonb_build_object('requestId',request_id,'status','requested');
end $$;
revoke all on function public.commerce_request_options_v1(uuid,text) from public;
revoke all on function public.commerce_customer_request_v1(uuid,text,uuid,uuid,text,integer,text) from public;
grant execute on function public.commerce_request_options_v1(uuid,text) to service_role;
grant execute on function public.commerce_customer_request_v1(uuid,text,uuid,uuid,text,integer,text) to service_role;
commit;
