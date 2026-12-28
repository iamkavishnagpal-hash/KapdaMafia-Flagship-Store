-- Apply to the canonical PostgreSQL database after reviewing existing schemas.
-- No catalog records are seeded.
begin;
create schema if not exists commerce;
revoke all on schema commerce from public;

create table commerce.products (
  id uuid primary key default gen_random_uuid(),
  slug text not null unique check (slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$'),
  title text not null,
  description text not null,
  category text not null check (category in ('tees','hoodies','cargos','denim','jackets','sneakers','caps','accessories','sport-shoes','sneaker-shoes','formal-shoes')),
  world text not null check (world in ('clothing','shoes')),
  fit text not null check (fit in ('OVERSIZED','BAGGY','RELAXED','REGULAR','BOXY','STANDARD FIT')),
  tagline text not null default '',
  gsm integer check (gsm > 0),
  fabric_details text[] not null default '{}',
  care_instructions text[] not null default '{}',
  publication_status text not null default 'draft' check (publication_status in ('draft','published','archived')),
  approved_by uuid,
  approved_at timestamptz,
  version integer not null default 1,
  check (publication_status <> 'published' or (approved_by is not null and approved_at is not null))
);
create table commerce.product_variants (
  id uuid primary key default gen_random_uuid(),
  product_id uuid not null references commerce.products(id),
  sku text not null unique,
  barcode text unique,
  size text not null,
  color text not null,
  color_hex text not null check (color_hex ~ '^#[0-9a-fA-F]{6}$'),
  price_paise integer not null check (price_paise >= 0),
  price_approved_by uuid,
  price_approved_at timestamptz,
  unique (product_id, size, color)
);
create table commerce.product_media (
  id uuid primary key default gen_random_uuid(),
  product_id uuid not null references commerce.products(id),
  url text not null check (url like 'https://%'),
  alt text not null check (length(trim(alt)) > 0),
  view text not null check (view in ('hero','front','back','model','detail','texture')),
  provenance text not null check (provenance in ('OWNED','LICENSED')),
  position integer not null default 0,
  approved_by uuid,
  approved_at timestamptz
);
create table commerce.locations (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  active boolean not null default true
);
create table commerce.inventory_balances (
  variant_id uuid not null references commerce.product_variants(id),
  location_id uuid not null references commerce.locations(id),
  on_hand integer not null check (on_hand >= 0),
  reserved integer not null default 0 check (reserved >= 0 and reserved <= on_hand),
  version integer not null default 1,
  primary key (variant_id, location_id)
);
create table commerce.inventory_ledger (
  id uuid primary key default gen_random_uuid(),
  variant_id uuid not null references commerce.product_variants(id),
  location_id uuid not null references commerce.locations(id),
  signed_quantity integer not null check (signed_quantity <> 0),
  reason text not null,
  reference_id uuid not null,
  actor_id uuid not null,
  created_at timestamptz not null default now()
);

alter table commerce.products enable row level security;
alter table commerce.product_variants enable row level security;
alter table commerce.product_media enable row level security;
alter table commerce.locations enable row level security;
alter table commerce.inventory_balances enable row level security;
alter table commerce.inventory_ledger enable row level security;

-- Only a trusted database administrator can approve and publish. The caller must
-- establish the owner's identity before supplying the actor UUID.
create function commerce.publish_product(product_id uuid, owner_id uuid)
returns void language plpgsql security definer set search_path = '' as $$
begin
  if owner_id is null then raise exception 'Owner identity required'; end if;
  perform 1 from commerce.products where id = product_id for update;
  if not found then raise exception 'Product not found'; end if;
  if not exists (select 1 from commerce.product_media m where m.product_id = publish_product.product_id and m.approved_by is not null and m.approved_at is not null)
     or not exists (select 1 from commerce.product_variants v where v.product_id = publish_product.product_id)
     or exists (select 1 from commerce.product_variants v where v.product_id = publish_product.product_id and (v.price_approved_by is null or v.price_approved_at is null))
     or not exists (select 1 from commerce.inventory_balances b join commerce.product_variants v on v.id = b.variant_id join commerce.locations l on l.id = b.location_id where v.product_id = publish_product.product_id and l.active)
  then raise exception 'Approved media, approved prices, variants and inventory required'; end if;
  update commerce.products set publication_status = 'published', approved_by = owner_id, approved_at = now(), version = version + 1 where id = product_id;
end;
$$;
revoke all on function commerce.publish_product(uuid, uuid) from public;

-- Public API callers receive only this projection. The function also checks
-- approvals on every read so revoked media or prices cannot leak.
create function public.commerce_catalog_v1()
returns jsonb language sql stable security definer set search_path = '' as $$
  select coalesce(jsonb_agg(published.record order by published.slug), '[]'::jsonb)
  from (
    select p.slug, jsonb_build_object(
      'id', p.id, 'slug', p.slug, 'name', p.title, 'description', p.description,
      'category', p.category, 'storeWorld', p.world, 'fit', p.fit, 'tagline', p.tagline,
      'gsm', p.gsm, 'fabricDetails', p.fabric_details, 'careInstructions', p.care_instructions,
      'variants', (select jsonb_agg(jsonb_build_object('id', v.id, 'sku', v.sku, 'size', v.size,
        'color', v.color, 'colorHex', v.color_hex, 'pricePaise', v.price_paise,
        'available', coalesce((select sum(b.on_hand - b.reserved) from commerce.inventory_balances b
          join commerce.locations l on l.id = b.location_id and l.active where b.variant_id = v.id), 0)) order by v.color, v.size)
        from commerce.product_variants v where v.product_id = p.id),
      'media', (select jsonb_agg(jsonb_build_object('id', m.id, 'url', m.url, 'alt', m.alt,
        'view', m.view, 'provenance', m.provenance) order by m.position, m.id)
        from commerce.product_media m where m.product_id = p.id and m.approved_by is not null and m.approved_at is not null)
    ) as record
    from commerce.products p
    where p.publication_status = 'published' and p.approved_by is not null and p.approved_at is not null
      and exists (select 1 from commerce.product_media m where m.product_id = p.id and m.approved_by is not null and m.approved_at is not null)
      and exists (select 1 from commerce.product_variants v where v.product_id = p.id)
      and not exists (select 1 from commerce.product_variants v where v.product_id = p.id and (v.price_approved_by is null or v.price_approved_at is null))
  ) published;
$$;
revoke all on function public.commerce_catalog_v1() from public;
-- Supabase service_role is used only by the server. Plain PostgreSQL deployments
-- can grant this function to their dedicated API role instead.
do $$ begin
  if exists (select 1 from pg_roles where rolname = 'service_role') then
    grant execute on function public.commerce_catalog_v1() to service_role;
  end if;
end $$;
commit;
