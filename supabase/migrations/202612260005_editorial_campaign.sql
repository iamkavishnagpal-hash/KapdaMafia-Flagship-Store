-- Owner-curated homepage campaigns reuse approved canonical product media.
begin;
create table commerce.editorial_campaigns (
  id uuid primary key default gen_random_uuid(),
  hero_media_id uuid not null references commerce.product_media(id),
  headline text not null check (length(trim(headline)) between 1 and 60),
  description text not null check (length(trim(description)) between 1 and 180),
  priority integer not null default 0,
  starts_at timestamptz,
  ends_at timestamptz,
  status text not null default 'draft' check (status in ('draft','published')),
  approved_by uuid,
  approved_at timestamptz,
  check (ends_at is null or starts_at is null or ends_at > starts_at),
  check (status <> 'published' or (approved_by is not null and approved_at is not null))
);
alter table commerce.editorial_campaigns enable row level security;
create function commerce.invalidate_editorial_approval() returns trigger
language plpgsql set search_path = '' as $$
begin
  if (new.hero_media_id,new.headline,new.description,new.priority,new.starts_at,new.ends_at)
    is distinct from (old.hero_media_id,old.headline,old.description,old.priority,old.starts_at,old.ends_at) then
    new.status := 'draft'; new.approved_by := null; new.approved_at := null;
  end if;
  return new;
end $$;
create trigger editorial_approval_changed before update on commerce.editorial_campaigns
for each row execute function commerce.invalidate_editorial_approval();

create function commerce.publish_editorial_campaign_v1(campaign_id uuid, owner_id uuid) returns void
language plpgsql security definer set search_path = '' as $$
begin
  if owner_id is null then raise exception 'Owner identity required'; end if;
  perform 1 from commerce.editorial_campaigns where id=campaign_id for update;
  if not found then raise exception 'Campaign not found'; end if;
  if not exists (
    select 1 from commerce.editorial_campaigns c
    join commerce.product_media m on m.id=c.hero_media_id
    join commerce.products p on p.id=m.product_id
    where c.id=campaign_id and m.approved_by is not null and m.approved_at is not null
      and p.publication_status='published' and p.approved_by is not null and p.approved_at is not null
      and exists(select 1 from commerce.product_variants v where v.product_id=p.id)
      and not exists(select 1 from commerce.product_variants v where v.product_id=p.id
        and (v.price_approved_by is null or v.price_approved_at is null))
  ) then raise exception 'Approved published product media required'; end if;
  update commerce.editorial_campaigns set status='published',approved_by=owner_id,approved_at=now()
    where id=campaign_id;
end $$;
revoke all on function commerce.publish_editorial_campaign_v1(uuid,uuid) from public;

-- Recheck linked product and media approvals on every read, including after revocation.
create function public.commerce_home_campaign_v1() returns jsonb
language sql stable security definer set search_path = '' as $$
  select jsonb_build_object('headline',c.headline,'description',c.description,
    'imageUrl',m.url,'imageAlt',m.alt,'productSlug',p.slug)
  from commerce.editorial_campaigns c
  join commerce.product_media m on m.id=c.hero_media_id
  join commerce.products p on p.id=m.product_id
  where c.status='published' and c.approved_by is not null and c.approved_at is not null
    and (c.starts_at is null or c.starts_at <= now()) and (c.ends_at is null or c.ends_at > now())
    and m.approved_by is not null and m.approved_at is not null
    and p.publication_status='published' and p.approved_by is not null and p.approved_at is not null
    and exists(select 1 from commerce.product_variants v where v.product_id=p.id)
    and not exists(select 1 from commerce.product_variants v where v.product_id=p.id
      and (v.price_approved_by is null or v.price_approved_at is null))
  order by c.priority desc, c.approved_at desc, c.id limit 1
$$;
revoke all on function public.commerce_home_campaign_v1() from public;
do $$ begin
  if exists(select 1 from pg_roles where rolname='service_role') then
    grant execute on function public.commerce_home_campaign_v1() to service_role;
  end if;
end $$;
commit;
