-- Isolated transactional notification queue checks.
begin;
do $$
declare p uuid:=gen_random_uuid(); v uuid:=gen_random_uuid(); l uuid:=gen_random_uuid();
  actor uuid:=gen_random_uuid(); k uuid:=gen_random_uuid(); oid uuid; r jsonb; claim jsonb;
  items jsonb; cipher text:=repeat('x',80);
begin
  insert into commerce.products(id,slug,title,description,category,world,fit)
    values(p,'qa-notices','QA fixture','Isolated test','tees','clothing','OVERSIZED');
  insert into commerce.product_variants(id,product_id,sku,size,color,color_hex,price_paise,price_approved_by,price_approved_at)
    values(v,p,'QA-NOTICES','M','Black','#000000',10000,actor,now());
  insert into commerce.product_media(product_id,url,alt,view,provenance,approved_by,approved_at)
    values(p,'https://example.com/test.jpg','Test fixture','front','OWNED',actor,now());
  insert into commerce.locations(id,name) values(l,'QA location');
  insert into commerce.inventory_balances(variant_id,location_id,on_hand) values(v,l,5);
  perform commerce.publish_product(p,actor);
  items:=jsonb_build_array(jsonb_build_object('variantId',v,'quantity',1));
  r:=public.commerce_checkout_notice_cod_v1(k,'qa','tracking',l,items,'{}',0,10,10000,cipher);
  oid:=(r->>'orderId')::uuid;
  perform public.commerce_checkout_notice_cod_v1(k,'qa','tracking',l,items,'{}',0,10,10000,cipher);
  if (select count(*) from commerce.order_notices where order_id=oid)<>1 then raise exception 'Duplicate notice'; end if;
  claim:=public.commerce_order_notice_claim_v1();
  if claim->>'orderId'<>oid::text then raise exception 'Notice claim missing'; end if;
  begin
    perform public.commerce_order_notice_finish_v1((claim->>'id')::uuid,gen_random_uuid(),'sent');
    raise exception 'Invalid claim accepted';
  exception when others then if sqlerrm<>'NOTICE_CLAIM_CONFLICT' then raise; end if; end;
  perform public.commerce_order_notice_finish_v1((claim->>'id')::uuid,(claim->>'claimToken')::uuid,'sent');
  if exists(select 1 from commerce.order_notices where order_id=oid and ciphertext is not null)
    then raise exception 'Sent payload retained'; end if;
  r:=public.commerce_checkout_notice_prepaid_v1(gen_random_uuid(),'razorpay:qa','tracking2',l,items,'{}',0,10,10000,'live',cipher);
  oid:=(r->>'orderId')::uuid;
  if public.commerce_order_notice_claim_v1() is not null then raise exception 'Unpaid notice claimed'; end if;
  perform public.commerce_prepaid_bind_v1(oid,'order_NoticeQA',10000);
  perform public.commerce_prepaid_capture_v2('order_NoticeQA','pay_NoticeQA',10000,'INR',actor,'live');
  claim:=public.commerce_order_notice_claim_v1();
  if claim->>'orderId'<>oid::text then raise exception 'Paid notice not claimed'; end if;
  perform public.commerce_order_notice_finish_v1((claim->>'id')::uuid,(claim->>'claimToken')::uuid,'review');
  r:=public.commerce_checkout_notice_prepaid_v1(gen_random_uuid(),'razorpay:test-qa','tracking3',l,items,'{}',0,10,10000,'test',cipher);
  oid:=(r->>'orderId')::uuid;
  perform public.commerce_prepaid_bind_v1(oid,'order_TestNoticeQA',10000);
  perform public.commerce_prepaid_capture_v2('order_TestNoticeQA','pay_TestNoticeQA',10000,'INR',actor,'test');
  if exists(select 1 from commerce.order_notices where order_id=oid) then raise exception 'Test notice retained'; end if;
  if public.commerce_order_notice_claim_v1() is not null then raise exception 'Test payment notice claimed'; end if;
end $$;
rollback;
