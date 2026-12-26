-- Customer-owned records. All access is mediated by verified server-side identity.
begin;
create table commerce.customer_profiles (
  user_id uuid primary key, display_name text not null default '' check (length(display_name)<=100),
  preferred_size text not null default '' check (length(preferred_size)<=40)
);
create table commerce.customer_addresses (
  id uuid primary key default gen_random_uuid(), user_id uuid not null references commerce.customer_profiles(user_id),
  label text not null check (length(label) between 1 and 60), address jsonb not null
);
create index customer_addresses_user_idx on commerce.customer_addresses(user_id);
create table commerce.customer_wishlist (
  user_id uuid not null references commerce.customer_profiles(user_id), product_id uuid not null references commerce.products(id),
  primary key(user_id,product_id)
);
create table commerce.customer_orders (
  order_id uuid primary key references commerce.orders(id), user_id uuid not null references commerce.customer_profiles(user_id)
);
create index customer_orders_user_idx on commerce.customer_orders(user_id);
alter table commerce.customer_profiles enable row level security;
alter table commerce.customer_addresses enable row level security;
alter table commerce.customer_wishlist enable row level security;
alter table commerce.customer_orders enable row level security;

create function commerce.customer_order_page_v1(p_user uuid,p_before timestamptz,p_id uuid)
returns jsonb language sql stable security definer set search_path = '' as $$
  with candidates as (
    select o.id,o.status,o.created_at,o.total_paise from commerce.customer_orders c
    join commerce.orders o on o.id=c.order_id where c.user_id=p_user
      and (p_before is null or (o.created_at,o.id)<(p_before,p_id))
    order by o.created_at desc,o.id desc limit 51
  ), visible as (select * from candidates order by created_at desc,id desc limit 50)
  select jsonb_build_object('orders',coalesce((select jsonb_agg(jsonb_build_object(
    'id',o.id,'status',o.status,'createdAt',o.created_at,'total',o.total_paise,
    'items',coalesce((select jsonb_agg(jsonb_build_object('title',i.title,'quantity',i.quantity))
      from commerce.order_items i where i.order_id=o.id),'[]'::jsonb))
    order by o.created_at desc,o.id desc) from visible o),'[]'::jsonb),
    'next',case when (select count(*) from candidates)>50 then
      (select jsonb_build_object('beforeTime',created_at,'beforeId',id) from visible order by created_at,id limit 1)
      else null end);
$$;
revoke all on function commerce.customer_order_page_v1(uuid,timestamptz,uuid) from public;

create function public.commerce_customer_account_v1(p_user uuid,p_action text,p_data jsonb)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare pid uuid; aid uuid; addr jsonb; result jsonb; page jsonb; field text; val text;
begin
  if p_user is null or p_action is null then raise exception 'INVALID_ACCOUNT'; end if;
  insert into commerce.customer_profiles(user_id) values(p_user) on conflict do nothing;
  perform 1 from commerce.customer_profiles where user_id=p_user for update;
  if p_action='orders_page' then
    if p_data->>'beforeTime' is null or p_data->>'beforeId' is null then raise exception 'INVALID_ACCOUNT'; end if;
    return commerce.customer_order_page_v1(p_user,(p_data->>'beforeTime')::timestamptz,(p_data->>'beforeId')::uuid);
  end if;
  if p_action='profile' then
    if jsonb_typeof(p_data->'name') is distinct from 'string' or jsonb_typeof(p_data->'size') is distinct from 'string'
      or length(p_data->>'name')>100 or length(p_data->>'size')>40 then raise exception 'INVALID_ACCOUNT'; end if;
    update commerce.customer_profiles set display_name=p_data->>'name',preferred_size=p_data->>'size' where user_id=p_user;
  elsif p_action='address_add' then
    addr:=p_data->'address';
    if jsonb_typeof(addr) is distinct from 'object' or jsonb_typeof(p_data->'label') is distinct from 'string'
      or length(p_data->>'label') not between 1 and 60 then raise exception 'INVALID_ACCOUNT'; end if;
    foreach field in array array['name','phone','line1','city','state','pincode'] loop
      val:=addr->>field;
      if jsonb_typeof(addr->field) is distinct from 'string' or length(trim(val)) not between 1 and 200 then raise exception 'INVALID_ACCOUNT'; end if;
    end loop;
    if (addr->>'pincode') !~ '^[1-9][0-9]{5}$' or (addr->>'phone') !~ '^[+]?[0-9 ()-]{10,18}$' then raise exception 'INVALID_ACCOUNT'; end if;
    if (select count(*) from commerce.customer_addresses where user_id=p_user)>=10 then raise exception 'ADDRESS_LIMIT'; end if;
    insert into commerce.customer_addresses(user_id,label,address) values(p_user,p_data->>'label',
      jsonb_build_object('name',addr->>'name','phone',addr->>'phone','line1',addr->>'line1','city',addr->>'city','state',addr->>'state','pincode',addr->>'pincode'));
  elsif p_action='address_delete' then
    aid:=(p_data->>'id')::uuid;
    delete from commerce.customer_addresses where id=aid and user_id=p_user;
  elsif p_action='wishlist_set' then
    pid:=(p_data->>'id')::uuid;
    if jsonb_typeof(p_data->'saved') is distinct from 'boolean' then raise exception 'INVALID_ACCOUNT'; end if;
    if (p_data->>'saved')::boolean then
      if not exists(select 1 from commerce.products where id=pid and publication_status='published') then raise exception 'INVALID_ACCOUNT'; end if;
      if (select count(*) from commerce.customer_wishlist where user_id=p_user)>=200 and
        not exists(select 1 from commerce.customer_wishlist where user_id=p_user and product_id=pid) then raise exception 'WISHLIST_LIMIT'; end if;
      insert into commerce.customer_wishlist values(p_user,pid) on conflict do nothing;
    else delete from commerce.customer_wishlist where user_id=p_user and product_id=pid; end if;
  elsif p_action='wishlist_merge' then
    if jsonb_typeof(p_data) is distinct from 'array' or jsonb_array_length(p_data)>200 then raise exception 'INVALID_ACCOUNT'; end if;
    if (select count(*) from (
      select product_id from commerce.customer_wishlist where user_id=p_user
      union select p.id from commerce.products p where p.publication_status='published'
        and p.id::text in (select jsonb_array_elements_text(p_data))
    ) combined)>200 then raise exception 'WISHLIST_LIMIT'; end if;
    insert into commerce.customer_wishlist(user_id,product_id)
      select p_user,p.id from commerce.products p where p.publication_status='published' and p.id::text in (select jsonb_array_elements_text(p_data))
      on conflict do nothing;
  elsif p_action='claim_order' then
    insert into commerce.customer_orders(order_id,user_id)
      select id,p_user from commerce.orders where id=(p_data->>'orderId')::uuid and tracking_hash=p_data->>'hash'
      on conflict do nothing;
    if not exists(select 1 from commerce.customer_orders where order_id=(p_data->>'orderId')::uuid and user_id=p_user)
      then raise exception 'ORDER_NOT_FOUND'; end if;
  elsif p_action<>'read' then raise exception 'INVALID_ACCOUNT'; end if;
  page:=commerce.customer_order_page_v1(p_user,null,null);
  select jsonb_build_object(
    'name',p.display_name,'size',p.preferred_size,
    'addresses',coalesce((select jsonb_agg(jsonb_build_object('id',a.id,'label',a.label,'address',a.address))
      from commerce.customer_addresses a where a.user_id=p_user),'[]'::jsonb),
    'wishlist',coalesce((select jsonb_agg(w.product_id) from commerce.customer_wishlist w where w.user_id=p_user),'[]'::jsonb),
    'orders',page->'orders','nextOrders',page->'next')
    into result from commerce.customer_profiles p where p.user_id=p_user;
  return result;
end $$;
revoke all on function public.commerce_customer_account_v1(uuid,text,jsonb) from public;
grant execute on function public.commerce_customer_account_v1(uuid,text,jsonb) to service_role;
commit;
