-- Curated social links use approved canonical product media as their preview.
begin;
create table commerce.social_features (
  id uuid primary key default gen_random_uuid(),
  media_id uuid not null references commerce.product_media(id),
  reel_url text not null check(reel_url ~ '^https://(www\.)?instagram\.com/reel/[A-Za-z0-9_-]+/?$'),
  caption text not null check(length(trim(caption)) between 1 and 100),
  priority integer not null default 0,
  status text not null default 'draft' check(status in ('draft','published')),
  approved_by uuid, approved_at timestamptz,
  check(status<>'published' or (approved_by is not null and approved_at is not null))
);
alter table commerce.social_features enable row level security;
create function commerce.invalidate_social_approval() returns trigger language plpgsql set search_path='' as $$
begin
  if (new.media_id,new.reel_url,new.caption,new.priority) is distinct from
     (old.media_id,old.reel_url,old.caption,old.priority) then
    new.status:='draft'; new.approved_by:=null; new.approved_at:=null;
  end if;
  return new;
end $$;
create trigger social_approval_changed before update on commerce.social_features
for each row execute function commerce.invalidate_social_approval();
create function commerce.publish_social_feature_v1(feature_id uuid, owner_id uuid) returns void
language plpgsql security definer set search_path='' as $$
begin
  if owner_id is null then raise exception 'OWNER_REQUIRED'; end if;
  perform 1 from commerce.social_features where id=feature_id for update;
  if not found then raise exception 'FEATURE_NOT_FOUND'; end if;
  if not exists(select 1 from commerce.social_features s join commerce.product_media m on m.id=s.media_id
    join commerce.products p on p.id=m.product_id where s.id=feature_id
    and m.approved_by is not null and m.approved_at is not null and p.publication_status='published'
    and p.approved_by is not null and p.approved_at is not null
    and exists(select 1 from commerce.product_variants v where v.product_id=p.id)
    and not exists(select 1 from commerce.product_variants v where v.product_id=p.id
      and (v.price_approved_by is null or v.price_approved_at is null)))
    then raise exception 'APPROVED_PRODUCT_REQUIRED'; end if;
  update commerce.social_features set status='published',approved_by=owner_id,approved_at=now() where id=feature_id;
end $$;
revoke all on function commerce.publish_social_feature_v1(uuid,uuid) from public;
create function public.commerce_social_features_v1(p_world text) returns jsonb
language sql stable security definer set search_path='' as $$
  select coalesce(jsonb_agg(jsonb_build_object('id',x.id,'reelUrl',x.reel_url,'caption',x.caption,
    'imageUrl',x.url,'imageAlt',x.alt,'productSlug',x.slug) order by x.priority desc,x.approved_at desc,x.id),'[]'::jsonb)
  from (select s.*,m.url,m.alt,p.slug from commerce.social_features s
    join commerce.product_media m on m.id=s.media_id join commerce.products p on p.id=m.product_id
    where p_world in ('clothing','shoes') and p.world=p_world and s.status='published'
      and s.approved_by is not null and s.approved_at is not null
      and m.approved_by is not null and m.approved_at is not null and p.publication_status='published'
      and p.approved_by is not null and p.approved_at is not null
      and exists(select 1 from commerce.product_variants v where v.product_id=p.id)
      and not exists(select 1 from commerce.product_variants v where v.product_id=p.id
        and (v.price_approved_by is null or v.price_approved_at is null))
    order by s.priority desc,s.approved_at desc,s.id limit 6) x;
$$;
revoke all on function public.commerce_social_features_v1(text) from public;
grant execute on function public.commerce_social_features_v1(text) to service_role;
commit;
