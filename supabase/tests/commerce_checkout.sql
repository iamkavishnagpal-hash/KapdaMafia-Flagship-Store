-- Run with psql -v disposable_db=1 against an isolated database with migrations 001–003 applied.
\if :{?disposable_db}
\else
\echo 'Refusing to run without disposable_db'
\quit 1
\endif
begin;
do $$
declare p uuid:=gen_random_uuid(); v uuid:=gen_random_uuid(); l uuid:=gen_random_uuid();
  actor uuid:=gen_random_uuid(); k uuid:=gen_random_uuid(); campaign uuid:=gen_random_uuid(); media uuid; items jsonb; result jsonb; repeated jsonb;
begin
  insert into commerce.products(id,slug,title,description,category,world,fit)
    values(p,'qa-test-piece','QA fixture','Isolated test','tees','clothing','OVERSIZED');
  insert into commerce.product_variants(id,product_id,sku,size,color,color_hex,price_paise,price_approved_by,price_approved_at)
    values(v,p,'QA-TEST','M','Black','#000000',150000,actor,now());
  insert into commerce.product_media(product_id,url,alt,view,provenance,approved_by,approved_at)
    values(p,'https://example.com/test.jpg','Test fixture','front','OWNED',actor,now());
  insert into commerce.locations(id,name) values(l,'QA location');
  insert into commerce.inventory_balances(variant_id,location_id,on_hand) values(v,l,5);
  perform commerce.publish_product(p,actor);
  select id into media from commerce.product_media where product_id=p;
  insert into commerce.editorial_campaigns(id,hero_media_id,headline,description)
    values(campaign,media,'QA campaign','Isolated test copy');
  if public.commerce_home_campaign_v1() is not null then raise exception 'Draft campaign exposed'; end if;
  perform commerce.publish_editorial_campaign_v1(campaign,actor);
  if public.commerce_home_campaign_v1()->>'productSlug' <> 'qa-test-piece' then raise exception 'Campaign missing'; end if;
  update commerce.editorial_campaigns set headline='Changed' where id=campaign;
  if public.commerce_home_campaign_v1() is not null then raise exception 'Changed campaign exposed'; end if;
  perform commerce.publish_editorial_campaign_v1(campaign,actor);
  insert into commerce.product_size_guides(product_id,size,chest_width_cm,length_cm,approved_by,approved_at)
    values(p,'M',54,71,actor,now());
  if jsonb_array_length(public.commerce_size_guide_v1(p)) <> 1 then raise exception 'Approved guide missing'; end if;
  update commerce.product_size_guides set chest_width_cm=55 where product_id=p and size='M';
  if jsonb_array_length(public.commerce_size_guide_v1(p)) <> 0 then raise exception 'Unapproved guide exposed'; end if;
  items:=jsonb_build_array(jsonb_build_object('variantId',v,'quantity',2));
  result:=public.commerce_checkout_cod_v1(k,'request','tracking',l,items,'{}',10000,10,310000);
  repeated:=public.commerce_checkout_cod_v1(k,'request','tracking',l,items,'{}',10000,10,310000);
  if result <> repeated then raise exception 'Idempotency failed'; end if;
  if public.commerce_checkout_recover_v1(k,'wrong') is not null then raise exception 'Recovery disclosure'; end if;
  if public.commerce_checkout_recover_v1(k,'tracking')->>'orderId' <> result->>'orderId' then raise exception 'Recovery failed'; end if;
  if (select reserved from commerce.inventory_balances where variant_id=v and location_id=l) <> 2 then raise exception 'Reservation failed'; end if;
  if public.commerce_track_v1((result->>'orderId')::uuid,'wrong') is not null then raise exception 'Tracking disclosure'; end if;
  if public.commerce_track_v1((result->>'orderId')::uuid,'tracking') is null then raise exception 'Tracking failed'; end if;
  begin
    perform public.commerce_checkout_cod_v1(gen_random_uuid(),'other','other',l,items,'{}',10000,10,1);
    raise exception 'Expected price rejection';
  exception when others then if sqlerrm <> 'PRICE_CHANGED' then raise; end if; end;
  update commerce.orders set expires_at=now()-interval '1 minute' where id=(result->>'orderId')::uuid;
  perform public.commerce_expire_pending_v1(100);
  if (select reserved from commerce.inventory_balances where variant_id=v and location_id=l) <> 0 then raise exception 'Release failed'; end if;
  update commerce.products set title='Changed' where id=p;
  if (select publication_status from commerce.products where id=p) <> 'draft' then raise exception 'Approval invalidation failed'; end if;
  if public.commerce_home_campaign_v1() is not null then raise exception 'Unpublished product campaign exposed'; end if;
end $$;
rollback;
