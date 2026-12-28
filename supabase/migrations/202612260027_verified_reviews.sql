begin;
-- Reviews are tied to a delivered order and published only after staff moderation.
create table commerce.product_reviews (
  id uuid primary key default gen_random_uuid(),
  product_id uuid not null references commerce.products(id),
  user_id uuid not null references commerce.customer_profiles(user_id),
  order_id uuid not null references commerce.orders(id),
  location_id uuid not null references commerce.locations(id),
  rating integer not null check (rating between 1 and 5),
  body text not null check (length(trim(body)) between 20 and 2000),
  status text not null default 'pending' check (status in ('pending','published','rejected')),
  created_at timestamptz not null default now(),
  moderated_at timestamptz,
  unique(user_id,product_id)
);
create index product_reviews_public_idx on commerce.product_reviews(product_id,created_at desc) where status='published';
create table commerce.review_audit (
  id uuid primary key default gen_random_uuid(),
  review_id uuid not null references commerce.product_reviews(id),
  actor_id uuid not null,
  action text not null check (action in ('submitted','published','rejected')),
  created_at timestamptz not null default now()
);
alter table commerce.product_reviews enable row level security;
alter table commerce.review_audit enable row level security;
revoke all on commerce.product_reviews,commerce.review_audit from public;

create function public.commerce_review_submit_v1(p_user uuid,p_product uuid,p_rating integer,p_body text)
returns jsonb language plpgsql security definer set search_path='' as $$
declare eligible record; review_id uuid;
begin
  if p_rating is null or p_rating not between 1 and 5 or p_body is null or
     length(trim(p_body)) not between 20 and 2000 then raise exception 'INVALID_REVIEW'; end if;
  select o.id,o.location_id into eligible from commerce.customer_orders c
    join commerce.orders o on o.id=c.order_id
    join commerce.order_items i on i.order_id=o.id
    join commerce.product_variants v on v.id=i.variant_id
    join commerce.products p on p.id=v.product_id
    where c.user_id=p_user and p.id=p_product and p.publication_status='published' and o.status='delivered'
    order by o.created_at desc,o.id limit 1;
  if not found then raise exception 'REVIEW_NOT_ELIGIBLE'; end if;
  insert into commerce.product_reviews(product_id,user_id,order_id,location_id,rating,body)
    values(p_product,p_user,eligible.id,eligible.location_id,p_rating,trim(p_body))
    on conflict(user_id,product_id) do nothing returning id into review_id;
  if review_id is null then raise exception 'REVIEW_EXISTS'; end if;
  insert into commerce.review_audit(review_id,actor_id,action) values(review_id,p_user,'submitted');
  return jsonb_build_object('id',review_id,'status','pending');
end $$;

create function public.commerce_reviews_public_v1(p_product uuid)
returns jsonb language sql stable security definer set search_path='' as $$
  with approved as (
    select r.rating,r.body,r.created_at,r.id from commerce.product_reviews r
      join commerce.products p on p.id=r.product_id
      where r.product_id=p_product and r.status='published' and p.publication_status='published'
  ), recent as (select * from approved order by created_at desc,id limit 20)
  select jsonb_build_object('count',(select count(*) from approved),
    'average',(select round(avg(rating),1) from approved),
    'reviews',coalesce((select jsonb_agg(jsonb_build_object('rating',rating,'body',body,
      'createdAt',created_at) order by created_at desc,id) from recent),'[]'::jsonb));
$$;

-- Only a trusted staff gateway may supply p_actor. Permission is scoped to the purchase location.
create function public.commerce_review_moderate_v1(p_actor uuid,p_review uuid,p_decision text)
returns jsonb language plpgsql security definer set search_path='' as $$
declare r commerce.product_reviews%rowtype;
begin
  if p_decision is null or p_decision not in ('published','rejected') then raise exception 'INVALID_DECISION'; end if;
  select * into r from commerce.product_reviews where id=p_review for update;
  if not found or not exists(select 1 from commerce.staff_permissions where actor_id=p_actor
    and location_id=r.location_id and permission='reviews.moderate' and active) then raise exception 'FORBIDDEN'; end if;
  if r.status=p_decision then return jsonb_build_object('status',r.status); end if;
  if r.status <> 'pending' then raise exception 'REVIEW_FINALIZED'; end if;
  update commerce.product_reviews set status=p_decision,moderated_at=now() where id=p_review;
  insert into commerce.review_audit(review_id,actor_id,action) values(p_review,p_actor,p_decision);
  return jsonb_build_object('status',p_decision);
end $$;

create function public.commerce_review_queue_v1(p_actor uuid,p_location uuid,p_after uuid)
returns jsonb language plpgsql stable security definer set search_path='' as $$
begin
  if not exists(select 1 from commerce.staff_permissions where actor_id=p_actor
    and location_id=p_location and permission='reviews.moderate' and active) then raise exception 'FORBIDDEN'; end if;
  return (select coalesce(jsonb_agg(jsonb_build_object('id',q.id,'productId',q.product_id,
    'rating',q.rating,'body',q.body,'createdAt',q.created_at) order by q.id),'[]'::jsonb)
    from (select id,product_id,rating,body,created_at from commerce.product_reviews
      where location_id=p_location and status='pending' and (p_after is null or id>p_after)
      order by id limit 50) q);
end $$;

revoke all on function public.commerce_review_submit_v1(uuid,uuid,integer,text),
  public.commerce_reviews_public_v1(uuid),public.commerce_review_moderate_v1(uuid,uuid,text),
  public.commerce_review_queue_v1(uuid,uuid,uuid) from public;
do $$ begin
  if exists(select 1 from pg_roles where rolname='anon') then
    revoke all on function public.commerce_review_submit_v1(uuid,uuid,integer,text),
      public.commerce_reviews_public_v1(uuid),public.commerce_review_moderate_v1(uuid,uuid,text),
      public.commerce_review_queue_v1(uuid,uuid,uuid) from anon;
  end if;
  if exists(select 1 from pg_roles where rolname='authenticated') then
    revoke all on function public.commerce_review_submit_v1(uuid,uuid,integer,text),
      public.commerce_reviews_public_v1(uuid),public.commerce_review_moderate_v1(uuid,uuid,text),
      public.commerce_review_queue_v1(uuid,uuid,uuid) from authenticated;
  end if;
  if exists(select 1 from pg_roles where rolname='service_role') then
    grant execute on function public.commerce_review_submit_v1(uuid,uuid,integer,text),
      public.commerce_reviews_public_v1(uuid),public.commerce_review_moderate_v1(uuid,uuid,text),
      public.commerce_review_queue_v1(uuid,uuid,uuid) to service_role;
  end if;
end $$;
commit;
