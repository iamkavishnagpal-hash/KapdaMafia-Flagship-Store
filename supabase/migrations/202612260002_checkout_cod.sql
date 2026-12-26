-- Apply only to an isolated, reviewed canonical commerce database.
begin;
create table commerce.orders (
  id uuid primary key default gen_random_uuid(),
  idempotency_key uuid not null unique,
  request_hash text not null,
  tracking_hash text not null unique,
  status text not null default 'pending' check (status in ('pending','paid','processing','dispatched','delivered','cancelled','refunded')),
  location_id uuid not null references commerce.locations(id),
  payment_method text not null check (payment_method = 'cod'),
  shipping_address jsonb not null,
  subtotal_paise bigint not null check (subtotal_paise >= 0),
  shipping_paise bigint not null check (shipping_paise >= 0),
  total_paise bigint not null check (total_paise = subtotal_paise + shipping_paise),
  version integer not null default 1,
  expires_at timestamptz not null,
  created_at timestamptz not null default now()
);
create table commerce.order_items (
  id uuid primary key default gen_random_uuid(),
  order_id uuid not null references commerce.orders(id),
  variant_id uuid not null references commerce.product_variants(id),
  title text not null,
  quantity integer not null check (quantity between 1 and 20),
  unit_price_paise integer not null check (unit_price_paise >= 0),
  unique(order_id, variant_id)
);
create table commerce.event_outbox (
  id uuid primary key default gen_random_uuid(),
  type text not null,
  version integer not null default 1,
  aggregate_id uuid not null,
  aggregate_version integer not null,
  correlation_id uuid not null,
  payload jsonb not null,
  occurred_at timestamptz not null default now(),
  delivered_at timestamptz
);
alter table commerce.orders enable row level security;
alter table commerce.order_items enable row level security;
alter table commerce.event_outbox enable row level security;

-- Server-only. Prices and stock are determined under database locks.
create function public.commerce_checkout_cod_v1(
  p_key uuid, p_request_hash text, p_tracking_hash text, p_location uuid,
  p_items jsonb, p_address jsonb, p_shipping bigint, p_minutes integer, p_expected bigint
) returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  existing commerce.orders%rowtype;
  order_id uuid := gen_random_uuid();
  item record;
  v record;
  subtotal bigint := 0;
  expires timestamptz := now() + make_interval(mins => p_minutes);
begin
  perform pg_advisory_xact_lock(hashtextextended(p_key::text, 0));
  select * into existing from commerce.orders where idempotency_key = p_key;
  if found then
    if existing.request_hash <> p_request_hash or existing.tracking_hash <> p_tracking_hash then
      raise exception 'IDEMPOTENCY_CONFLICT';
    end if;
    return jsonb_build_object('orderId',existing.id,'total',existing.total_paise,'expiresAt',existing.expires_at);
  end if;
  if p_shipping < 0 or p_minutes not between 5 and 1440 or
     jsonb_typeof(p_items) <> 'array' or jsonb_array_length(p_items) not between 1 and 50 or
     not exists(select 1 from commerce.locations where id=p_location and active) then
    raise exception 'INVALID_CHECKOUT';
  end if;
  if (select count(distinct x."variantId") from jsonb_to_recordset(p_items) as x("variantId" uuid, quantity integer)) <> jsonb_array_length(p_items) then
    raise exception 'INVALID_CHECKOUT';
  end if;
  for item in select * from jsonb_to_recordset(p_items) as x("variantId" uuid, quantity integer) order by x."variantId" loop
    if item.quantity is null or item.quantity not between 1 and 20 then raise exception 'INVALID_CHECKOUT'; end if;
    select pv.price_paise, p.title, b.on_hand, b.reserved into v
      from commerce.product_variants pv join commerce.products p on p.id=pv.product_id
      join commerce.inventory_balances b on b.variant_id=pv.id and b.location_id=p_location
      where pv.id=item."variantId" and p.publication_status='published'
        and p.approved_by is not null and p.approved_at is not null
        and pv.price_approved_by is not null and pv.price_approved_at is not null
        and exists(select 1 from commerce.product_media m where m.product_id=p.id and m.approved_by is not null and m.approved_at is not null)
      for update of b, pv, p;
    if not found or v.on_hand - v.reserved < item.quantity then raise exception 'STOCK_UNAVAILABLE'; end if;
    subtotal := subtotal + v.price_paise::bigint * item.quantity;
  end loop;
  if subtotal + p_shipping <> p_expected then raise exception 'PRICE_CHANGED'; end if;
  insert into commerce.orders(id,idempotency_key,request_hash,tracking_hash,location_id,payment_method,shipping_address,subtotal_paise,shipping_paise,total_paise,expires_at)
    values(order_id,p_key,p_request_hash,p_tracking_hash,p_location,'cod',p_address,subtotal,p_shipping,subtotal+p_shipping,expires);
  for item in select * from jsonb_to_recordset(p_items) as x("variantId" uuid, quantity integer) order by x."variantId" loop
    insert into commerce.order_items(order_id,variant_id,title,quantity,unit_price_paise)
      select order_id,pv.id,p.title,item.quantity,pv.price_paise from commerce.product_variants pv
      join commerce.products p on p.id=pv.product_id where pv.id=item."variantId";
    update commerce.inventory_balances set reserved=reserved+item.quantity,version=version+1
      where variant_id=item."variantId" and location_id=p_location;
    insert into commerce.event_outbox(type,aggregate_id,aggregate_version,correlation_id,payload)
      values('inventory.reserved',item."variantId",1,order_id,jsonb_build_object('variantId',item."variantId",'locationId',p_location,'quantity',item.quantity,'reservationId',order_id));
  end loop;
  insert into commerce.event_outbox(type,aggregate_id,aggregate_version,correlation_id,payload)
    values('order.created',order_id,1,order_id,jsonb_build_object('orderId',order_id));
  return jsonb_build_object('orderId',order_id,'total',subtotal+p_shipping,'expiresAt',expires);
end $$;

create function public.commerce_track_v1(p_order uuid, p_hash text)
returns jsonb language sql stable security definer set search_path = '' as $$
  select jsonb_build_object('orderId',o.id,'status',o.status,'createdAt',o.created_at,
    'total',o.total_paise,'items',coalesce((select jsonb_agg(jsonb_build_object('title',i.title,'quantity',i.quantity))
      from commerce.order_items i where i.order_id=o.id),'[]'::jsonb))
  from commerce.orders o where o.id=p_order and o.tracking_hash=p_hash;
$$;
revoke all on function public.commerce_checkout_cod_v1(uuid,text,text,uuid,jsonb,jsonb,bigint,integer,bigint) from public;
revoke all on function public.commerce_track_v1(uuid,text) from public;
do $$ begin
  if exists(select 1 from pg_roles where rolname='service_role') then
    grant execute on function public.commerce_checkout_cod_v1(uuid,text,text,uuid,jsonb,jsonb,bigint,integer,bigint) to service_role;
    grant execute on function public.commerce_track_v1(uuid,text) to service_role;
  end if;
end $$;
commit;
