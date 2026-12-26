begin;
create index if not exists product_variants_product_color_size_idx on commerce.product_variants(product_id,color,size);
create index if not exists product_media_product_approval_idx on commerce.product_media(product_id,view) where approved_at is not null;

-- Filter and paginate before projecting full product media and variants.
create function public.commerce_collection_v1(p_query jsonb) returns jsonb
language sql stable security definer set search_path='' as $$
  with args as (
    select nullif(p_query->>'world','') as world, nullif(p_query->>'category','') as category,
      nullif(p_query->>'size','') as size, nullif(p_query->>'color','') as color,
      nullif(p_query->>'fit','') as fit, coalesce(p_query->>'available'='1',false) as available,
      left(coalesce(p_query->>'q',''),100) as q, coalesce(p_query->>'sort','') as ordering,
      case when p_query->>'page' ~ '^[0-9]{1,5}$' then greatest(1,least(10000,(p_query->>'page')::integer)) else 1 end as page
  ), visible as materialized (
    select p.id,p.slug,p.category,p.world,p.fit,p.title,p.description,
      (select min(v.price_paise) from commerce.product_variants v where v.product_id=p.id) as price
    from commerce.products p
    where p.publication_status='published' and p.approved_by is not null and p.approved_at is not null
      and commerce.has_color_media_v1(p.id)
      and exists(select 1 from commerce.product_variants v where v.product_id=p.id)
      and not exists(select 1 from commerce.product_variants v where v.product_id=p.id
        and (v.price_approved_by is null or v.price_approved_at is null))
      and ((select world from args) is null or p.world=(select world from args))
  ), candidates as materialized (
    select p.* from visible p cross join args a
    where (a.category is null or a.category='all' or p.category=a.category)
      and not exists(select 1 from regexp_split_to_table(lower(trim(a.q)), '\s+') term
        where term<>'' and strpos(lower(concat_ws(' ',p.title,p.category,p.fit,p.description,
          (select string_agg(v.color,' ') from commerce.product_variants v where v.product_id=p.id))),term)=0)
  ), filtered as materialized (
    select p.* from candidates p cross join args a
    where (a.fit is null or p.fit=a.fit) and
      ((a.size is null and a.color is null and not a.available) or exists(
        select 1 from commerce.product_variants v where v.product_id=p.id
          and (a.size is null or v.size=a.size) and (a.color is null or v.color=a.color)
          and (not a.available or exists(select 1 from commerce.inventory_balances b
            join commerce.locations l on l.id=b.location_id and l.active
            where b.variant_id=v.id and b.on_hand>b.reserved))))
  ), page_rows as (
    select p.slug,row_number() over(order by
      case when a.ordering='price-low' then p.price end asc,
      case when a.ordering='price-high' then p.price end desc,p.slug) as position
    from filtered p cross join args a
    order by position limit 24 offset ((select page from args)-1)*24
  )
  select jsonb_build_object(
    'products',coalesce((select jsonb_agg(public.commerce_product_v1(slug)->0 order by position) from page_rows),'[]'::jsonb),
    'total',(select count(*) from filtered),
    'categories',coalesce((select jsonb_agg(category order by category) from (select distinct category from visible) c),'[]'::jsonb),
    'sizes',coalesce((select jsonb_agg(size order by size) from (select distinct v.size from commerce.product_variants v join candidates c on c.id=v.product_id) s),'[]'::jsonb),
    'colors',coalesce((select jsonb_agg(color order by color) from (select distinct v.color from commerce.product_variants v join candidates c on c.id=v.product_id) s),'[]'::jsonb),
    'fits',coalesce((select jsonb_agg(fit order by fit) from (select distinct fit from candidates) s),'[]'::jsonb)
  );
$$;
revoke all on function public.commerce_collection_v1(jsonb) from public;
create function public.commerce_recent_v1(p_ids uuid[]) returns jsonb
language sql stable security definer set search_path='' as $$
  select coalesce(jsonb_agg(public.commerce_product_v1(p.slug)->0 order by array_position(p_ids,p.id)),'[]'::jsonb)
  from commerce.products p where p.id=any(p_ids[1:8]) and jsonb_array_length(public.commerce_product_v1(p.slug))>0;
$$;
revoke all on function public.commerce_recent_v1(uuid[]) from public;
do $$ begin
  if exists(select 1 from pg_roles where rolname='service_role') then
    grant execute on function public.commerce_collection_v1(jsonb) to service_role;
    grant execute on function public.commerce_recent_v1(uuid[]) to service_role;
  end if;
end $$;
commit;
