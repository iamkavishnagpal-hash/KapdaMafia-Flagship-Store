-- Isolated dispatch approval, replay and tracking projection checks.
begin;
do $$
declare p uuid:=gen_random_uuid(); v uuid:=gen_random_uuid(); l uuid:=gen_random_uuid();
  actor uuid:=gen_random_uuid(); approver uuid:=gen_random_uuid(); oid uuid; approval uuid;
  key_id uuid:=gen_random_uuid(); r jsonb; payload jsonb; stamp timestamptz:=now();
begin
  insert into commerce.products(id,slug,title,description,category,world,fit)
    values(p,'qa-carrier','QA fixture','Isolated test','tees','clothing','OVERSIZED');
  insert into commerce.product_variants(id,product_id,sku,size,color,color_hex,price_paise,price_approved_by,price_approved_at)
    values(v,p,'QA-CARRIER','M','Black','#000000',10000,actor,now());
  insert into commerce.product_media(product_id,url,alt,view,provenance,approved_by,approved_at)
    values(p,'https://example.com/test.jpg','Test fixture','front','OWNED',actor,now());
  insert into commerce.locations(id,name) values(l,'QA location');
  insert into commerce.inventory_balances(variant_id,location_id,on_hand) values(v,l,5);
  perform commerce.publish_product(p,actor);
  r:=public.commerce_checkout_cod_v1(gen_random_uuid(),'qa','tracking',l,
    jsonb_build_array(jsonb_build_object('variantId',v,'quantity',1)),'{}',0,10,10000);
  oid:=(r->>'orderId')::uuid;
  insert into commerce.staff_permissions values(actor,l,'execute.confirm_cod',true),(approver,l,'approve.confirm_cod',true),
    (actor,l,'execute.dispatch',true),(approver,l,'approve.dispatch',true);
  insert into commerce.command_approvals(actor_id,approver_id,order_id,action,expected_version,payload,expires_at)
    values(actor,approver,oid,'confirm_cod',1,'{}',now()+interval '10 minutes') returning id into approval;
  perform public.commerce_staff_command_v1(actor,gen_random_uuid(),'confirm_cod',oid,1,approval,'{}');
  payload:=jsonb_build_object('carrier','qa-carrier','shipmentReference','QA-AWB');
  insert into commerce.command_approvals(actor_id,approver_id,order_id,action,expected_version,payload,expires_at)
    values(actor,approver,oid,'dispatch',2,payload,now()+interval '10 minutes') returning id into approval;
  perform public.commerce_dispatch_carrier_v1(actor,key_id,oid,2,approval,'qa-carrier','QA-AWB');
  perform public.commerce_dispatch_carrier_v1(actor,key_id,oid,2,approval,'qa-carrier','QA-AWB');
  -- Simulate an existing manual dispatch before binding its carrier.
  delete from commerce.shipment_carriers where shipment_id in (select id from commerce.shipments where order_id=oid);
  insert into commerce.staff_permissions values(actor,l,'execute.bind_carrier',true),(approver,l,'approve.bind_carrier',true);
  approval:=gen_random_uuid();
  begin
    perform public.commerce_staff_carrier_approval_v1(actor,actor,approval,oid,3,payload);
    raise exception 'Self approval accepted';
  exception when others then if sqlerrm <> 'INVALID_APPROVAL' then raise; end if; end;
  perform public.commerce_staff_carrier_approval_v1(approver,actor,approval,oid,3,payload);
  perform public.commerce_staff_carrier_approval_v1(approver,actor,approval,oid,3,payload);
  begin
    perform public.commerce_bind_carrier_v1(actor,gen_random_uuid(),oid,3,approval,'qa-carrier','OTHER');
    raise exception 'Tampered approval accepted';
  exception when others then if sqlerrm <> 'APPROVAL_REQUIRED' then raise; end if; end;
  key_id:=gen_random_uuid();
  perform public.commerce_bind_carrier_v1(actor,key_id,oid,3,approval,'qa-carrier','QA-AWB');
  perform public.commerce_bind_carrier_v1(actor,key_id,oid,3,approval,'qa-carrier','QA-AWB');
  if public.commerce_carrier_event_v1('qa-carrier','QA-AWB','evt_1','in_transit',stamp) <> 'recorded'
    then raise exception 'Event missing'; end if;
  if public.commerce_carrier_event_v1('qa-carrier','QA-AWB','evt_1','in_transit',stamp) <> 'duplicate'
    then raise exception 'Replay failed'; end if;
  begin
    perform public.commerce_carrier_event_v1('qa-carrier','QA-AWB','evt_1','delivered',stamp);
    raise exception 'Conflicting event accepted';
  exception when others then if sqlerrm <> 'CARRIER_EVENT_CONFLICT' then raise; end if; end;
  perform public.commerce_carrier_event_v1('qa-carrier','QA-AWB','evt_2','delivered',stamp+interval '2 seconds');
  perform public.commerce_carrier_event_v1('qa-carrier','QA-AWB','evt_3','out_for_delivery',stamp+interval '1 second');
  if public.commerce_track_v2(oid,'wrong') is not null then raise exception 'Tracking disclosure'; end if;
  r:=public.commerce_track_v2(oid,'tracking');
  if r->'shipment'->'carrierUpdate'->>'status'<>'delivered' or r->>'status'<>'dispatched'
    then raise exception 'Tracking projection mismatch'; end if;
  begin
    perform public.commerce_carrier_event_v1('qa-carrier','QA-AWB','evt_4','in_transit',stamp+interval '3 seconds');
    raise exception 'Delivery regression accepted';
  exception when others then if sqlerrm <> 'CARRIER_EVENT_CONFLICT' then raise; end if; end;
end $$;
rollback;
