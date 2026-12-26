-- Optional transactional order email. Payloads are encrypted by the server.
begin;
create table commerce.order_notices (
  id uuid primary key default gen_random_uuid(), order_id uuid not null unique references commerce.orders(id),
  checkout_key uuid not null, ciphertext text, state text not null default 'queued'
    check(state in ('queued','sending','sent','review','cancelled')),
  claim_token uuid, created_at timestamptz not null default now(), finished_at timestamptz,
  check(ciphertext is not null or state in ('sent','cancelled'))
);
alter table commerce.order_notices enable row level security;
create index order_notices_queue on commerce.order_notices(created_at) where state='queued';

create function public.commerce_checkout_notice_cod_v1(
  p_key uuid,p_request_hash text,p_tracking_hash text,p_location uuid,p_items jsonb,p_address jsonb,
  p_shipping bigint,p_minutes integer,p_expected bigint,p_cipher text
) returns jsonb language plpgsql security definer set search_path='' as $$
declare r jsonb;
begin
  if p_cipher is null or length(p_cipher) not between 40 and 4096 then raise exception 'INVALID_NOTICE'; end if;
  r:=public.commerce_checkout_cod_v1(p_key,p_request_hash,p_tracking_hash,p_location,p_items,p_address,p_shipping,p_minutes,p_expected);
  insert into commerce.order_notices(order_id,checkout_key,ciphertext) values((r->>'orderId')::uuid,p_key,p_cipher)
    on conflict(order_id) do nothing;
  return r;
end $$;
create function public.commerce_checkout_notice_prepaid_v1(
  p_key uuid,p_request_hash text,p_tracking_hash text,p_location uuid,p_items jsonb,p_address jsonb,
  p_shipping bigint,p_minutes integer,p_expected bigint,p_mode text,p_cipher text
) returns jsonb language plpgsql security definer set search_path='' as $$
declare r jsonb;
begin
  if p_cipher is null or length(p_cipher) not between 40 and 4096 then raise exception 'INVALID_NOTICE'; end if;
  r:=public.commerce_prepaid_reserve_v2(p_key,p_request_hash,p_tracking_hash,p_location,p_items,p_address,
    p_shipping,p_minutes,p_expected,p_mode);
  if p_mode='live' then
    insert into commerce.order_notices(order_id,checkout_key,ciphertext) values((r->>'orderId')::uuid,p_key,p_cipher)
      on conflict(order_id) do nothing;
  end if;
  return r;
end $$;

-- Claim only after the order is eligible. An interrupted send needs human review.
create function public.commerce_order_notice_claim_v1()
returns jsonb language plpgsql security definer set search_path='' as $$
declare n commerce.order_notices%rowtype; token uuid:=gen_random_uuid();
begin
  update commerce.order_notices q set state='cancelled',ciphertext=null,finished_at=now()
    from commerce.orders o where q.order_id=o.id and q.state='queued' and o.status in ('cancelled','refunded');
  select q.* into n from commerce.order_notices q join commerce.orders o on o.id=q.order_id
    where q.state='queued' and ((o.payment_method='cod' and o.status in ('pending','processing','dispatched','delivered'))
      or (o.payment_method='razorpay' and o.status in ('paid','dispatched','delivered') and exists
        (select 1 from commerce.payment_attempts a where a.order_id=o.id and a.mode='live' and a.state='captured')))
    order by q.created_at,q.id for update of q skip locked limit 1;
  if not found then return null; end if;
  update commerce.order_notices set state='sending',claim_token=token where id=n.id;
  return jsonb_build_object('id',n.id,'orderId',n.order_id,'checkoutKey',n.checkout_key,'ciphertext',n.ciphertext,'claimToken',token);
end $$;
create function public.commerce_order_notice_finish_v1(p_id uuid,p_token uuid,p_state text)
returns void language plpgsql security definer set search_path='' as $$
begin
  if p_state is null or p_state not in ('sent','review') then raise exception 'INVALID_NOTICE_STATE'; end if;
  update commerce.order_notices set state=p_state,finished_at=now(),
    ciphertext=case when p_state='sent' then null else ciphertext end
    where id=p_id and claim_token=p_token and state='sending';
  if not found then raise exception 'NOTICE_CLAIM_CONFLICT'; end if;
end $$;
revoke all on function public.commerce_checkout_notice_cod_v1(uuid,text,text,uuid,jsonb,jsonb,bigint,integer,bigint,text) from public;
revoke all on function public.commerce_checkout_notice_prepaid_v1(uuid,text,text,uuid,jsonb,jsonb,bigint,integer,bigint,text,text) from public;
revoke all on function public.commerce_order_notice_claim_v1() from public;
revoke all on function public.commerce_order_notice_finish_v1(uuid,uuid,text) from public;
grant execute on function public.commerce_checkout_notice_cod_v1(uuid,text,text,uuid,jsonb,jsonb,bigint,integer,bigint,text) to service_role;
grant execute on function public.commerce_checkout_notice_prepaid_v1(uuid,text,text,uuid,jsonb,jsonb,bigint,integer,bigint,text,text) to service_role;
grant execute on function public.commerce_order_notice_claim_v1() to service_role;
grant execute on function public.commerce_order_notice_finish_v1(uuid,uuid,text) to service_role;
commit;
