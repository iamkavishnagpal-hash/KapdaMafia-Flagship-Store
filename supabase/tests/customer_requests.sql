-- Run only in an isolated database after migrations 001–007.
begin;
do $$
declare p uuid:=gen_random_uuid(); v uuid:=gen_random_uuid(); l uuid:=gen_random_uuid();
  actor uuid:=gen_random_uuid(); k uuid:=gen_random_uuid(); v_order uuid; item_id uuid;
  key_id uuid:=gen_random_uuid(); result jsonb; repeated jsonb;
begin
  insert into commerce.products(id,slug,title,description,category,world,fit)
    values(p,'qa-return-piece','QA fixture','Isolated test','tees','clothing','OVERSIZED');
  insert into commerce.product_variants(id,product_id,sku,size,color,color_hex,price_paise,price_approved_by,price_approved_at)
    values(v,p,'QA-RETURN','M','Black','#000000',10000,actor,now());
  insert into commerce.product_media(product_id,url,alt,view,provenance,approved_by,approved_at)
    values(p,'https://example.com/test.jpg','Test fixture','front','OWNED',actor,now());
  insert into commerce.locations(id,name) values(l,'QA location');
  insert into commerce.inventory_balances(variant_id,location_id,on_hand) values(v,l,5);
  perform commerce.publish_product(p,actor);
  result:=public.commerce_checkout_cod_v1(k,'request','tracking',l,
    jsonb_build_array(jsonb_build_object('variantId',v,'quantity',2)),'{}',0,10,20000);
  v_order:=(result->>'orderId')::uuid;
  select id into item_id from commerce.order_items where commerce.order_items.order_id=v_order;
  if public.commerce_request_options_v1(v_order,'wrong') is not null then raise exception 'Reference disclosure'; end if;
  if jsonb_array_length(public.commerce_request_options_v1(v_order,'tracking')->'kinds') <> 0 then raise exception 'Unapproved policy exposed'; end if;
  update commerce.orders set status='delivered' where id=v_order;
  insert into commerce.return_policies values('return',7,actor,now(),true);
  begin
    perform public.commerce_customer_request_v1(v_order,'tracking',item_id,key_id,'return',1,'Test reason');
    raise exception 'Missing delivery evidence accepted';
  exception when others then if sqlerrm <> 'NOT_ELIGIBLE' then raise; end if; end;
  insert into commerce.delivery_evidence values(v_order,now(),'QA evidence');
  if jsonb_array_length(public.commerce_request_options_v1(v_order,'tracking')->'kinds') <> 1 then raise exception 'Eligibility missing'; end if;
  result:=public.commerce_customer_request_v1(v_order,'tracking',item_id,key_id,'return',1,'Test reason');
  repeated:=public.commerce_customer_request_v1(v_order,'tracking',item_id,key_id,'return',1,'Test reason');
  if result <> repeated then raise exception 'Request retry not idempotent'; end if;
  begin
    perform public.commerce_customer_request_v1(v_order,'tracking',item_id,key_id,'return',2,'Test reason');
    raise exception 'Conflicting retry accepted';
  exception when others then if sqlerrm <> 'REQUEST_CONFLICT' then raise; end if; end;
  begin
    perform public.commerce_customer_request_v1(v_order,'tracking',item_id,gen_random_uuid(),'return',2,'Test reason');
    raise exception 'Excess quantity accepted';
  exception when others then if sqlerrm <> 'QUANTITY_UNAVAILABLE' then raise; end if; end;
  update commerce.delivery_evidence set delivered_at=now()-interval '8 days' where commerce.delivery_evidence.order_id=v_order;
  if jsonb_array_length(public.commerce_request_options_v1(v_order,'tracking')->'kinds') <> 0 then raise exception 'Expired policy exposed'; end if;
  if (select count(*) from commerce.event_outbox where type='customer_request.created' and correlation_id=v_order) <> 1 then
    raise exception 'Duplicate request event';
  end if;
end $$;
rollback;
