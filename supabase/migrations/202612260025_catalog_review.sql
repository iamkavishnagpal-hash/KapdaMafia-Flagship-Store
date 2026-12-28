begin;
create table commerce.catalog_review_requests (
  id uuid primary key default gen_random_uuid(), actor_id uuid not null,
  product_id uuid not null references commerce.products(id), location_id uuid not null references commerce.locations(id),
  snapshot jsonb not null, stock jsonb not null, expires_at timestamptz not null,
  consumed_at timestamptz, created_at timestamptz not null default now()
);
create table commerce.catalog_review_audit (
  id uuid primary key default gen_random_uuid(), request_id uuid not null references commerce.catalog_review_requests(id),
  actor_id uuid not null, action text not null check (action in ('prepared','published')),
  created_at timestamptz not null default now()
);
alter table commerce.catalog_review_requests enable row level security;
alter table commerce.catalog_review_audit enable row level security;
revoke all on commerce.catalog_review_requests, commerce.catalog_review_audit from public;

create function commerce.require_catalog_actor(p_actor uuid,p_location uuid) returns void
language plpgsql set search_path='' as $$
begin
  perform 1 from commerce.locations where id=p_location and active for share;
  if not found then raise exception 'FORBIDDEN'; end if;
  perform 1 from commerce.staff_permissions where actor_id=p_actor and location_id=p_location
    and active and permission in ('catalog.publish','catalog.stock') for share;
  if (select count(*) from commerce.staff_permissions where actor_id=p_actor and location_id=p_location
    and active and permission in ('catalog.publish','catalog.stock')) <> 2 then raise exception 'FORBIDDEN'; end if;
end $$;
create function commerce.lock_catalog_draft(p_product uuid) returns void
language plpgsql set search_path='' as $$
begin
  perform 1 from commerce.products where id=p_product and publication_status='draft' for update;
  if not found then raise exception 'DRAFT_CHANGED'; end if;
  perform 1 from commerce.product_variants where product_id=p_product order by id for update;
  perform 1 from commerce.product_media where product_id=p_product order by id for update;
end $$;
create function commerce.catalog_review_snapshot(p_product uuid,p_location uuid) returns jsonb
language sql stable set search_path='' as $$
  select jsonb_build_object(
    'product',(select to_jsonb(p) from commerce.products p where p.id=p_product),
    'variants',coalesce((select jsonb_agg(to_jsonb(v) order by v.id) from commerce.product_variants v where v.product_id=p_product),'[]'::jsonb),
    'media',coalesce((select jsonb_agg(to_jsonb(m) order by m.id) from commerce.product_media m where m.product_id=p_product),'[]'::jsonb),
    'balances',coalesce((select jsonb_agg(to_jsonb(b) order by b.variant_id) from commerce.inventory_balances b
      join commerce.product_variants v on v.id=b.variant_id where v.product_id=p_product),'[]'::jsonb)
  );
$$;
create function public.commerce_catalog_drafts_v1(p_actor uuid,p_location uuid,p_after text)
returns jsonb language plpgsql security definer set search_path='' as $$
begin
  perform commerce.require_catalog_actor(p_actor,p_location);
  if p_after is null or length(p_after)>120 or p_after !~ '^[a-z0-9-]*$' then raise exception 'INVALID_DRAFT'; end if;
  return coalesce((select jsonb_agg(to_jsonb(d) order by d.slug) from (
    select id,slug,title,version from commerce.products where publication_status='draft' and slug>p_after
    order by slug limit 100
  ) d),'[]'::jsonb);
end $$;
create function public.commerce_catalog_inspect_v1(p_actor uuid,p_location uuid,p_product uuid)
returns jsonb language plpgsql security definer set search_path='' as $$
begin
  perform commerce.require_catalog_actor(p_actor,p_location);
  if not exists(select 1 from commerce.products where id=p_product and publication_status='draft')
    then raise exception 'DRAFT_CHANGED'; end if;
  return commerce.catalog_review_snapshot(p_product,p_location);
end $$;
create function public.commerce_catalog_review_prepare_v1(p_actor uuid,p_location uuid,p_product uuid,p_stock jsonb)
returns jsonb language plpgsql security definer set search_path='' as $$
declare snap jsonb; request_id uuid; expiry timestamptz := now()+interval '10 minutes'; n integer;
begin
  perform commerce.require_catalog_actor(p_actor,p_location);
  perform commerce.lock_catalog_draft(p_product);
  snap := commerce.catalog_review_snapshot(p_product,p_location);
  n := jsonb_array_length(snap->'variants');
  if n < 1 or n > 100 or jsonb_array_length(snap->'media') < 1 or jsonb_array_length(snap->'balances') <> 0
    or jsonb_typeof(p_stock) is distinct from 'array' then raise exception 'INVALID_DRAFT'; end if;
  if jsonb_array_length(p_stock) <> n or exists (
    select 1 from jsonb_array_elements(p_stock) x where jsonb_typeof(x) <> 'object'
      or jsonb_typeof(x->'onHand') is distinct from 'number'
      or coalesce(x->>'onHand','') !~ '^[0-9]{1,7}$'
      or coalesce(x->>'variantId','') !~* '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$'
  ) then raise exception 'INVALID_STOCK'; end if;
  if exists (select 1 from jsonb_to_recordset(p_stock) as x("variantId" uuid,"onHand" integer)
      where x."onHand" > 1000000 or not exists(select 1 from commerce.product_variants v where v.id=x."variantId" and v.product_id=p_product))
    or (select count(distinct x."variantId") from jsonb_to_recordset(p_stock) as x("variantId" uuid)) <> n
    then raise exception 'INVALID_STOCK'; end if;
  insert into commerce.catalog_review_requests(actor_id,product_id,location_id,snapshot,stock,expires_at)
    values(p_actor,p_product,p_location,snap,p_stock,expiry) returning id into request_id;
  insert into commerce.catalog_review_audit(request_id,actor_id,action) values(request_id,p_actor,'prepared');
  return jsonb_build_object('requestId',request_id,'expiresAt',expiry,'snapshot',snap,'stock',p_stock);
end $$;
create function public.commerce_catalog_review_confirm_v1(p_actor uuid,p_request uuid)
returns jsonb language plpgsql security definer set search_path='' as $$
declare r commerce.catalog_review_requests%rowtype; x record;
begin
  select * into r from commerce.catalog_review_requests where id=p_request for update;
  if not found or r.actor_id is distinct from p_actor then raise exception 'FORBIDDEN'; end if;
  perform commerce.require_catalog_actor(p_actor,r.location_id);
  if r.consumed_at is not null then return jsonb_build_object('productId',r.product_id,'status','published'); end if;
  if r.expires_at <= now() then raise exception 'REVIEW_EXPIRED'; end if;
  perform commerce.lock_catalog_draft(r.product_id);
  if commerce.catalog_review_snapshot(r.product_id,r.location_id) is distinct from r.snapshot then
    raise exception 'DRAFT_CHANGED'; end if;
  update commerce.product_variants set price_approved_by=p_actor,price_approved_at=now() where product_id=r.product_id;
  update commerce.product_media set approved_by=p_actor,approved_at=now() where product_id=r.product_id;
  if not commerce.has_color_media_v1(r.product_id) then raise exception 'COLOR_MEDIA_REQUIRED'; end if;
  for x in select * from jsonb_to_recordset(r.stock) as s("variantId" uuid,"onHand" integer) loop
    insert into commerce.inventory_balances(variant_id,location_id,on_hand) values(x."variantId",r.location_id,x."onHand");
    if x."onHand" > 0 then
      insert into commerce.inventory_ledger(variant_id,location_id,signed_quantity,reason,reference_id,actor_id)
        values(x."variantId",r.location_id,x."onHand",'catalog.initial_stock',r.id,p_actor);
    end if;
  end loop;
  perform commerce.publish_product(r.product_id,p_actor);
  update commerce.catalog_review_requests set consumed_at=now() where id=r.id;
  insert into commerce.catalog_review_audit(request_id,actor_id,action) values(r.id,p_actor,'published');
  return jsonb_build_object('productId',r.product_id,'status','published');
end $$;
revoke all on function commerce.require_catalog_actor(uuid,uuid), commerce.lock_catalog_draft(uuid),
  commerce.catalog_review_snapshot(uuid,uuid), public.commerce_catalog_review_prepare_v1(uuid,uuid,uuid,jsonb),
  public.commerce_catalog_review_confirm_v1(uuid,uuid), public.commerce_catalog_drafts_v1(uuid,uuid,text),
  public.commerce_catalog_inspect_v1(uuid,uuid,uuid) from public;
do $$ begin
  if exists(select 1 from pg_roles where rolname='service_role') then
    grant execute on function public.commerce_catalog_review_prepare_v1(uuid,uuid,uuid,jsonb),
      public.commerce_catalog_review_confirm_v1(uuid,uuid), public.commerce_catalog_drafts_v1(uuid,uuid,text),
      public.commerce_catalog_inspect_v1(uuid,uuid,uuid) to service_role;
  end if;
end $$;
commit;
