-- Isolated account authorization and synchronization assertions.
begin;
do $$
declare u uuid:=gen_random_uuid(); other uuid:=gen_random_uuid(); p uuid:=gen_random_uuid();
  v uuid:=gen_random_uuid(); l uuid:=gen_random_uuid(); actor uuid:=gen_random_uuid();
  order_id uuid; r jsonb; cursor_page jsonb; addr jsonb:='{"name":"QA","phone":"9876543210","line1":"Test","city":"Test","state":"Test","pincode":"110001"}';
begin
  insert into commerce.products(id,slug,title,description,category,world,fit)
    values(p,'qa-account','QA fixture','Isolated test','tees','clothing','OVERSIZED');
  insert into commerce.product_variants(id,product_id,sku,size,color,color_hex,price_paise,price_approved_by,price_approved_at)
    values(v,p,'QA-ACCOUNT','M','Black','#000000',10000,actor,now());
  insert into commerce.product_media(product_id,url,alt,view,provenance,approved_by,approved_at)
    values(p,'https://example.com/test.jpg','Test fixture','front','OWNED',actor,now());
  insert into commerce.locations(id,name) values(l,'QA location');
  insert into commerce.inventory_balances(variant_id,location_id,on_hand) values(v,l,5);
  perform commerce.publish_product(p,actor);
  r:=public.commerce_customer_account_v1(u,'wishlist_merge',jsonb_build_array(p));
  if jsonb_array_length(r->'wishlist')<>1 then raise exception 'Merge failed'; end if;
  r:=public.commerce_customer_account_v1(other,'read','{}');
  if jsonb_array_length(r->'wishlist')<>0 then raise exception 'Wishlist disclosure'; end if;
  r:=public.commerce_customer_account_v1(u,'address_add',jsonb_build_object('label','Home','address',addr));
  if jsonb_array_length(r->'addresses')<>1 then raise exception 'Address missing'; end if;
  r:=public.commerce_customer_account_v1(other,'address_delete',jsonb_build_object('id',r->'addresses'->0->>'id'));
  r:=public.commerce_customer_account_v1(u,'read','{}');
  if jsonb_array_length(r->'addresses')<>1 then raise exception 'Cross-account deletion'; end if;
  r:=public.commerce_checkout_cod_v1(gen_random_uuid(),'request','tracking',l,
    jsonb_build_array(jsonb_build_object('variantId',v,'quantity',1)),'{}',0,10,10000);
  order_id:=(r->>'orderId')::uuid;
  begin
    perform public.commerce_customer_account_v1(other,'claim_order',jsonb_build_object('orderId',order_id,'hash','wrong'));
    raise exception 'Unverified claim accepted';
  exception when others then if sqlerrm <> 'ORDER_NOT_FOUND' then raise; end if; end;
  r:=public.commerce_customer_account_v1(u,'claim_order',jsonb_build_object('orderId',order_id,'hash','tracking'));
  if jsonb_array_length(r->'orders')<>1 then raise exception 'Claim missing'; end if;
  r:=public.commerce_customer_track_v1(u,order_id);
  if r->>'orderId' is distinct from order_id::text or r ? 'tracking_hash' then raise exception 'Linked tracking missing or leaked secret'; end if;
  if exists(select 1 from pg_roles where rolname='anon') and
     has_function_privilege('anon','public.commerce_customer_track_v1(uuid,uuid)','EXECUTE') then raise exception 'Anonymous RPC access'; end if;
  if exists(select 1 from pg_roles where rolname='authenticated') and
     has_function_privilege('authenticated','public.commerce_customer_track_v1(uuid,uuid)','EXECUTE') then raise exception 'Unmediated RPC access'; end if;
  if public.commerce_customer_track_v1(other,order_id) is not null or
     public.commerce_customer_track_v1(u,gen_random_uuid()) is not null then raise exception 'Cross-account tracking disclosure'; end if;
  begin
    perform public.commerce_customer_account_v1(other,'claim_order',jsonb_build_object('orderId',order_id,'hash','tracking'));
    raise exception 'Order reassignment accepted';
  exception when others then if sqlerrm <> 'ORDER_NOT_FOUND' then raise; end if; end;
  insert into commerce.orders(idempotency_key,request_hash,tracking_hash,status,location_id,payment_method,
    shipping_address,subtotal_paise,shipping_paise,total_paise,expires_at)
    select gen_random_uuid(),'qa',gen_random_uuid()::text,'cancelled',l,'cod','{}',0,0,0,now() from generate_series(1,51);
  insert into commerce.customer_orders(order_id,user_id) select o.id,u from commerce.orders o where o.location_id=l and o.id<>order_id;
  r:=public.commerce_customer_account_v1(u,'read','{}');
  if jsonb_array_length(r->'orders')<>50 or r->'nextOrders'='null'::jsonb then raise exception 'Order page missing'; end if;
  cursor_page:=public.commerce_customer_account_v1(u,'orders_page',r->'nextOrders');
  if jsonb_array_length(cursor_page->'orders')<>2 then raise exception 'Order pagination failed'; end if;
end $$;
rollback;
