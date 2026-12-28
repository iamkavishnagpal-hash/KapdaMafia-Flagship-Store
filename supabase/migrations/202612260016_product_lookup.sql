-- Read a single published product using the indexed unique slug.
begin;
create or replace function public.commerce_product_v1(p_slug text)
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
    where p.slug = p_slug and commerce.has_color_media_v1(p.id) and p.publication_status = 'published' and p.approved_by is not null and p.approved_at is not null
      and exists (select 1 from commerce.product_media m where m.product_id = p.id and m.approved_by is not null and m.approved_at is not null)
      and exists (select 1 from commerce.product_variants v where v.product_id = p.id)
      and not exists (select 1 from commerce.product_variants v where v.product_id = p.id and (v.price_approved_by is null or v.price_approved_at is null))
  ) published;
$$;
revoke all on function public.commerce_product_v1(text) from public;
do $$ begin
  if exists(select 1 from pg_roles where rolname='service_role') then
    grant execute on function public.commerce_product_v1(text) to service_role;
  end if;
end $$;
commit;
