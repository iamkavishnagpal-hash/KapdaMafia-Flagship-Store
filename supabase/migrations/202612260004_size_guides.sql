-- Optional owner-approved garment measurements, in the canonical commerce schema.
begin;
create table commerce.product_size_guides (
  product_id uuid not null references commerce.products(id),
  size text not null,
  chest_width_cm numeric(5,1) not null check (chest_width_cm > 0 and chest_width_cm <= 200),
  length_cm numeric(5,1) not null check (length_cm > 0 and length_cm <= 250),
  approved_by uuid,
  approved_at timestamptz,
  primary key(product_id,size),
  check ((approved_by is null) = (approved_at is null))
);
alter table commerce.product_size_guides enable row level security;
create function commerce.invalidate_size_guide_approval() returns trigger
language plpgsql set search_path = '' as $$
begin
  if (new.product_id,new.size,new.chest_width_cm,new.length_cm)
    is distinct from (old.product_id,old.size,old.chest_width_cm,old.length_cm) then
    new.approved_by := null; new.approved_at := null;
  end if;
  return new;
end $$;
create trigger size_guide_approval_changed before update on commerce.product_size_guides
for each row execute function commerce.invalidate_size_guide_approval();
create function public.commerce_size_guide_v1(p_product uuid) returns jsonb
language sql stable security definer set search_path = '' as $$
  select coalesce(jsonb_agg(jsonb_build_object('size',g.size,'chestWidthCm',g.chest_width_cm,'lengthCm',g.length_cm)
    order by g.chest_width_cm,g.size),'[]'::jsonb)
  from commerce.product_size_guides g join commerce.products p on p.id=g.product_id
  where g.product_id=p_product and p.publication_status='published'
    and p.approved_by is not null and p.approved_at is not null
    and g.approved_by is not null and g.approved_at is not null
    and exists(select 1 from commerce.product_variants v where v.product_id=g.product_id and v.size=g.size);
$$;
revoke all on function public.commerce_size_guide_v1(uuid) from public;
do $$ begin
  if exists(select 1 from pg_roles where rolname='service_role') then
    grant execute on function public.commerce_size_guide_v1(uuid) to service_role;
  end if;
end $$;
commit;
