-- Run after migrations 001–009 in an isolated database.
begin;
do $$
declare p uuid:=gen_random_uuid(); v uuid:=gen_random_uuid(); l uuid:=gen_random_uuid();
  actor uuid:=gen_random_uuid(); k uuid:=gen_random_uuid(); oid uuid; r jsonb; again jsonb;
begin
  insert into commerce.products(id,slug,title,description,category,world,fit)
    values(p,'qa-prepaid','QA fixture','Isolated test','tees','clothing','OVERSIZED');
  insert into commerce.product_variants(id,product_id,sku,size,color,color_hex,price_paise,price_approved_by,price_approved_at)
    values(v,p,'QA-PREPAID','M','Black','#000000',10000,actor,now());
  insert into commerce.product_media(product_id,url,alt,view,provenance,approved_by,approved_at)
    values(p,'https://example.com/test.jpg','Test fixture','front','OWNED',actor,now());
  insert into commerce.locations(id,name) values(l,'QA location');
  insert into commerce.inventory_balances(variant_id,location_id,on_hand) values(v,l,5);
  perform commerce.publish_product(p,actor);
  r:=public.commerce_prepaid_reserve_v1(k,'razorpay:request','tracking',l,
    jsonb_build_array(jsonb_build_object('variantId',v,'quantity',2)),'{}',0,10,20000);
  oid:=(r->>'orderId')::uuid;
  if not (r->>'claim')::boolean then raise exception 'Claim missing'; end if;
  again:=public.commerce_prepaid_reserve_v1(k,'razorpay:request','tracking',l,
    jsonb_build_array(jsonb_build_object('variantId',v,'quantity',2)),'{}',0,10,20000);
  if (again->>'claim')::boolean then raise exception 'Duplicate claim'; end if;
  perform public.commerce_prepaid_bind_v1(oid,'order_QA',20000);
  if public.commerce_prepaid_callback_ref_v1(k,'wrong') is not null then raise exception 'Reference disclosure'; end if;
  if public.commerce_prepaid_callback_ref_v1(k,'tracking') <> 'order_QA' then raise exception 'Binding missing'; end if;
  begin
    perform public.commerce_prepaid_capture_v1('order_QA','pay_QA',1,'INR',actor);
    raise exception 'Wrong amount accepted';
  exception when others then if sqlerrm <> 'PAYMENT_MISMATCH' then raise; end if; end;
  if public.commerce_prepaid_capture_v1('order_QA','pay_QA',20000,'INR',actor) <> 'captured' then raise exception 'Capture failed'; end if;
  if public.commerce_prepaid_capture_v1('order_QA','pay_QA',20000,'INR',actor) <> 'captured' then raise exception 'Duplicate capture failed'; end if;
  if (select on_hand from commerce.inventory_balances where variant_id=v and location_id=l) <> 3 or
     (select reserved from commerce.inventory_balances where variant_id=v and location_id=l) <> 0 then raise exception 'Inventory mismatch'; end if;
  if (select count(*) from commerce.inventory_ledger where reference_id=oid) <> 1 then raise exception 'Duplicate ledger'; end if;
  if (select count(*) from commerce.event_outbox where aggregate_id=oid and type='payment.confirmed') <> 1 then raise exception 'Duplicate capture event'; end if;
  r:=public.commerce_prepaid_reserve_v1(gen_random_uuid(),'razorpay:late','late-tracking',l,
    jsonb_build_array(jsonb_build_object('variantId',v,'quantity',1)),'{}',0,10,10000);
  oid:=(r->>'orderId')::uuid;
  perform public.commerce_prepaid_bind_v1(oid,'order_Late',10000);
  update commerce.orders set expires_at=now()-interval '1 minute' where id=oid;
  if public.commerce_prepaid_capture_v1('order_Late','pay_Late',10000,'INR',actor) <> 'review' then raise exception 'Late payment not quarantined'; end if;
  if (select on_hand from commerce.inventory_balances where variant_id=v and location_id=l) <> 3 then raise exception 'Late payment changed stock'; end if;
  if (select count(*) from commerce.event_outbox where aggregate_id=oid and type='payment.review_required') <> 1 then raise exception 'Review event missing'; end if;
end $$;
rollback;
