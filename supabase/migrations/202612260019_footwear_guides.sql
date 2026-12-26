begin;
create table commerce.footwear_size_guides (
  product_id uuid not null references commerce.products(id),
  size text not null,
  foot_length_cm numeric(4,1) not null check(foot_length_cm between 10 and 40),
  approved_by uuid, approved_at timestamptz,
  primary key(product_id,size),
  check((approved_by is null)=(approved_at is null))
);
alter table commerce.footwear_size_guides enable row level security;
create function commerce.invalidate_footwear_guide() returns trigger
language plpgsql set search_path='' as $$
begin
  if (new.product_id,new.size,new.foot_length_cm) is distinct from (old.product_id,old.size,old.foot_length_cm) then
    new.approved_by:=null; new.approved_at:=null;
  end if;
  return new;
end $$;
create trigger footwear_guide_changed before update on commerce.footwear_size_guides
for each row execute function commerce.invalidate_footwear_guide();
create function public.commerce_footwear_guide_v1(p_product uuid) returns jsonb
language sql stable security definer set search_path='' as $$
  select coalesce(jsonb_agg(jsonb_build_object('size',g.size,'footLengthCm',g.foot_length_cm)
    order by g.foot_length_cm,g.size),'[]'::jsonb)
  from commerce.footwear_size_guides g join commerce.products p on p.id=g.product_id
  where p.id=p_product and p.world='shoes' and g.approved_by is not null and g.approved_at is not null
    and jsonb_array_length(public.commerce_product_v1(p.slug))>0
    and exists(select 1 from commerce.product_variants v where v.product_id=p.id and v.size=g.size);
$$;
revoke all on function public.commerce_footwear_guide_v1(uuid) from public;
do $$ begin
  if exists(select 1 from pg_roles where rolname='service_role') then
    grant execute on function public.commerce_footwear_guide_v1(uuid) to service_role;
  end if;
end $$;
commit;
