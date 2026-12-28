begin;
-- Each storefront selects its own approved, currently active campaign.
create function public.commerce_home_campaign_world_v1(p_world text) returns jsonb
language sql stable security definer set search_path='' as $$
  select jsonb_build_object('headline',c.headline,'description',c.description,
    'imageUrl',m.url,'imageAlt',m.alt,'productSlug',p.slug)
  from commerce.editorial_campaigns c join commerce.product_media m on m.id=c.hero_media_id
    join commerce.products p on p.id=m.product_id
  where p_world in ('clothing','shoes') and p.world=p_world
    and c.status='published' and c.approved_by is not null and c.approved_at is not null
    and (c.starts_at is null or c.starts_at<=now()) and (c.ends_at is null or c.ends_at>now())
    and m.approved_by is not null and m.approved_at is not null
    and jsonb_array_length(public.commerce_product_v1(p.slug))>0
  order by c.priority desc,c.approved_at desc,c.id limit 1;
$$;

create function public.commerce_storefront_home_v1(p_world text) returns jsonb
language sql stable security definer set search_path='' as $$
  with campaign as materialized (select public.commerce_home_campaign_world_v1(p_world) as data),
  social as materialized (select public.commerce_social_features_v1(p_world) as data),
  visible as materialized (
    select p.id,p.slug,p.category from commerce.products p
    where p_world in ('clothing','shoes') and p.world=p_world and p.publication_status='published'
      and p.approved_by is not null and p.approved_at is not null and commerce.has_color_media_v1(p.id)
      and exists(select 1 from commerce.product_variants v where v.product_id=p.id)
      and not exists(select 1 from commerce.product_variants v where v.product_id=p.id
        and (v.price_approved_by is null or v.price_approved_at is null))
  ), picks as (
    select slug,0 as priority from (select slug from visible order by slug limit 8) f
    union all
    select slug,1 from (select distinct on (category) slug from visible order by category,slug) c
    union all
    select slug,2 from (select v.slug from visible v join commerce.product_media m on m.product_id=v.id
      where m.view='hero' and m.approved_by is not null and m.approved_at is not null order by v.slug limit 1) h
    union all
    select v.slug,3 from visible v where v.slug=(select data->>'productSlug' from campaign)
    union all
    select v.slug,3 from visible v join jsonb_array_elements((select data from social)) s on v.slug=s->>'productSlug'
  ), selected as (select slug,min(priority) as priority from picks group by slug)
  select jsonb_build_object(
    'products',coalesce((select jsonb_agg(public.commerce_product_v1(slug)->0 order by priority,slug) from selected),'[]'::jsonb),
    'campaign',(select data from campaign),'social',coalesce((select data from social),'[]'::jsonb));
$$;
revoke all on function public.commerce_home_campaign_world_v1(text),public.commerce_storefront_home_v1(text) from public;
do $$ begin
  if exists(select 1 from pg_roles where rolname='service_role') then
    grant execute on function public.commerce_home_campaign_world_v1(text),public.commerce_storefront_home_v1(text) to service_role;
  end if;
end $$;
commit;
