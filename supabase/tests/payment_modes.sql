-- Run only against an isolated database.
begin;
do $$
declare p uuid:=gen_random_uuid(); v uuid:=gen_random_uuid(); l uuid:=gen_random_uuid();
  actor uuid:=gen_random_uuid(); k uuid:=gen_random_uuid(); oid uuid; r jsonb; items jsonb;
begin
  insert into commerce.products(id,slug,title,description,category,world,fit)
    values(p,'qa-payment-mode','QA fixture','Isolated test','tees','clothing','OVERSIZED');
  insert into commerce.product_variants(id,product_id,sku,size,color,color_hex,price_paise,price_approved_by,price_approved_at)
    values(v,p,'QA-PAYMENT-MODE','M','Black','#000000',10000,actor,now());
  insert into commerce.product_media(product_id,url,alt,view,provenance,approved_by,approved_at)
    values(p,'https://example.com/test.jpg','Test fixture','front','OWNED',actor,now());
  insert into commerce.locations(id,name) values(l,'QA location');
  insert into commerce.inventory_balances(variant_id,location_id,on_hand) values(v,l,5);
  perform commerce.publish_product(p,actor);
  items:=jsonb_build_array(jsonb_build_object('variantId',v,'quantity',1));
  r:=public.commerce_prepaid_reserve_v2(k,'razorpay:live:qa','tracking',l,items,'{}',0,10,10000,'live');
  oid:=(r->>'orderId')::uuid;
  if not (r->>'claim')::boolean then raise exception 'Missing claim'; end if;
  begin
    perform public.commerce_prepaid_reserve_v2(k,'razorpay:live:qa','tracking',l,items,'{}',0,10,10000,'test');
    raise exception 'Mode change accepted';
  exception when others then if sqlerrm <> 'PAYMENT_MODE_CONFLICT' then raise; end if; end;
  perform public.commerce_prepaid_bind_v1(oid,'order_ModeQA',10000);
  if public.commerce_prepaid_callback_ref_v2(k,'tracking','test') is not null then raise exception 'Cross-mode reference'; end if;
  if public.commerce_prepaid_callback_ref_v2(k,'tracking','live') <> 'order_ModeQA' then raise exception 'Missing reference'; end if;
  begin
    perform public.commerce_prepaid_capture_v2('order_ModeQA','pay_ModeQA',10000,'INR',actor,'test');
    raise exception 'Cross-mode capture accepted';
  exception when others then if sqlerrm <> 'PAYMENT_MODE_CONFLICT' then raise; end if; end;
  if public.commerce_prepaid_capture_v2('order_ModeQA','pay_ModeQA',10000,'INR',actor,'live') <> 'captured'
    then raise exception 'Capture failed'; end if;
end $$;
rollback;
