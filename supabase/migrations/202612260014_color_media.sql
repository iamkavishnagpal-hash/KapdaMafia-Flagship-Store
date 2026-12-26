-- Colour-specific imagery for published variants.
begin;
alter table commerce.product_media add column color_name text
  check(color_name is null or length(trim(color_name)) between 1 and 80);
create function commerce.has_color_media_v1(p_product uuid) returns boolean
language sql stable set search_path='' as $$
  select exists(select 1 from commerce.product_variants where product_id=p_product)
    and not exists(
      select 1 from (select distinct color from commerce.product_variants where product_id=p_product) c
      where not exists(select 1 from commerce.product_media m where m.product_id=p_product and m.view='front'
        and m.approved_by is not null and m.approved_at is not null
        and (m.color_name=c.color or (m.color_name is null and
          (select count(distinct color) from commerce.product_variants where product_id=p_product)=1)))
    );
$$;
revoke all on function commerce.has_color_media_v1(uuid) from public;
create or replace function commerce.invalidate_media_approval() returns trigger
language plpgsql set search_path='' as $$
begin
  if (new.product_id,new.url,new.alt,new.view,new.provenance,new.position,new.color_name)
    is distinct from (old.product_id,old.url,old.alt,old.view,old.provenance,old.position,old.color_name) then
    new.approved_by:=null; new.approved_at:=null;
  end if;
  return new;
end $$;
create or replace function commerce.publish_product(product_id uuid, owner_id uuid)
returns void language plpgsql security definer set search_path = '' as $$
begin
  if owner_id is null then raise exception 'Owner identity required'; end if;
  perform 1 from commerce.products where id = product_id for update;
  if not found then raise exception 'Product not found'; end if;
  if not commerce.has_color_media_v1(product_id) then raise exception 'Approved front media for each colour required'; end if;
  if not exists (select 1 from commerce.product_media m where m.product_id = publish_product.product_id and m.approved_by is not null and m.approved_at is not null)
     or not exists (select 1 from commerce.product_variants v where v.product_id = publish_product.product_id)
     or exists (select 1 from commerce.product_variants v where v.product_id = publish_product.product_id and (v.price_approved_by is null or v.price_approved_at is null))
     or not exists (select 1 from commerce.inventory_balances b join commerce.product_variants v on v.id = b.variant_id join commerce.locations l on l.id = b.location_id where v.product_id = publish_product.product_id and l.active)
  then raise exception 'Approved media, approved prices, variants and inventory required'; end if;
  update commerce.products set publication_status = 'published', approved_by = owner_id, approved_at = now(), version = version + 1 where id = product_id;
end;
$$;
create or replace function public.commerce_catalog_v1()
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
        'view', m.view, 'colorName', m.color_name, 'provenance', m.provenance) order by m.position, m.id)
        from commerce.product_media m where m.product_id = p.id and m.approved_by is not null and m.approved_at is not null)
    ) as record
    from commerce.products p
    where commerce.has_color_media_v1(p.id) and p.publication_status = 'published' and p.approved_by is not null and p.approved_at is not null
      and exists (select 1 from commerce.product_media m where m.product_id = p.id and m.approved_by is not null and m.approved_at is not null)
      and exists (select 1 from commerce.product_variants v where v.product_id = p.id)
      and not exists (select 1 from commerce.product_variants v where v.product_id = p.id and (v.price_approved_by is null or v.price_approved_at is null))
  ) published;
$$;
commit;
