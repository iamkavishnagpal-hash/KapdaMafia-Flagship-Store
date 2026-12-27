begin;
do $$
declare u uuid:=gen_random_uuid(); other uuid:=gen_random_uuid(); actor uuid:=gen_random_uuid();
  p uuid:=gen_random_uuid(); v uuid:=gen_random_uuid(); l uuid:=gen_random_uuid(); o uuid:=gen_random_uuid();
  review uuid; result jsonb;
begin
  insert into commerce.customer_profiles(user_id) values(u),(other);
  insert into commerce.locations(id,name) values(l,'Review test');
  insert into commerce.products(id,slug,title,description,category,world,fit,publication_status,approved_by,approved_at)
    values(p,'qa-review','Test','Test','tees','clothing','REGULAR','published',actor,now());
  insert into commerce.product_variants(id,product_id,sku,size,color,color_hex,price_paise,price_approved_by,price_approved_at)
    values(v,p,'QA-REVIEW','M','Black','#000000',100,actor,now());
  insert into commerce.product_media(product_id,url,alt,view,provenance,approved_by,approved_at)
    values(p,'https://example.com/review-test.jpg','Test fixture','front','OWNED',actor,now());
  insert into commerce.inventory_balances(variant_id,location_id,on_hand) values(v,l,5);
  perform commerce.publish_product(p,actor);
  insert into commerce.orders(id,idempotency_key,request_hash,tracking_hash,status,location_id,payment_method,
    shipping_address,subtotal_paise,shipping_paise,total_paise,expires_at)
    values(o,gen_random_uuid(),'qa','qa-review','processing',l,'cod','{}',100,0,100,now());
  insert into commerce.order_items(order_id,variant_id,title,quantity,unit_price_paise) values(o,v,'Test',1,100);
  insert into commerce.customer_orders(order_id,user_id) values(o,u);
  begin
    perform public.commerce_review_submit_v1(u,p,5,'A sufficiently long review.');
    raise exception 'Undelivered order accepted';
  exception when others then if sqlerrm <> 'REVIEW_NOT_ELIGIBLE' then raise; end if; end;
  update commerce.orders set status='delivered' where id=o;
  if not exists(select 1 from commerce.orders where id=o and status='delivered') then raise exception 'Fixture order not delivered'; end if;
  if not exists(select 1 from commerce.products where id=p and publication_status='published') then raise exception 'Fixture product not published'; end if;
  begin
    perform public.commerce_review_submit_v1(other,p,5,'A sufficiently long review.');
    raise exception 'Unlinked order accepted';
  exception when others then if sqlerrm <> 'REVIEW_NOT_ELIGIBLE' then raise; end if; end;
  result:=public.commerce_review_submit_v1(u,p,4,'A sufficiently long review.');
  review:=(result->>'id')::uuid;
  if (public.commerce_reviews_public_v1(p)->>'count')::int <> 0 then raise exception 'Pending review leaked'; end if;
  begin
    perform public.commerce_review_submit_v1(u,p,5,'A sufficiently long review.');
    raise exception 'Duplicate accepted';
  exception when others then if sqlerrm <> 'REVIEW_EXISTS' then raise; end if; end;
  begin
    perform public.commerce_review_moderate_v1(actor,review,'published');
    raise exception 'Unauthorized moderator accepted';
  exception when others then if sqlerrm <> 'FORBIDDEN' then raise; end if; end;
  insert into commerce.staff_permissions(actor_id,location_id,permission,active) values(actor,l,'reviews.moderate',true);
  if jsonb_array_length(public.commerce_review_queue_v1(actor,l,null)) <> 1 then raise exception 'Queue missing'; end if;
  begin
    perform public.commerce_review_queue_v1(other,l,null);
    raise exception 'Unauthorized queue accepted';
  exception when others then if sqlerrm <> 'FORBIDDEN' then raise; end if; end;
  perform public.commerce_review_moderate_v1(actor,review,'published');
  if jsonb_array_length(public.commerce_review_queue_v1(actor,l,null)) <> 0 then raise exception 'Finalized review in queue'; end if;
  result:=public.commerce_reviews_public_v1(p);
  if (result->>'count')::int <> 1 or (result->>'average')::numeric <> 4 or
    (result->'reviews'->0) ? 'userId' then raise exception 'Invalid public projection'; end if;
  if (select count(*) from commerce.review_audit where review_id=review) <> 2 then raise exception 'Audit missing'; end if;
  if exists(select 1 from pg_roles where rolname='authenticated') and
    has_function_privilege('authenticated','public.commerce_review_moderate_v1(uuid,uuid,text)','EXECUTE')
    then raise exception 'Unmediated moderation access'; end if;
end $$;
rollback;
