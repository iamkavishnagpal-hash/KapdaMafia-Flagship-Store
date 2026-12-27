-- Isolated staff authorization, approval, transition and audit assertions.
begin;
create function pg_temp.qa_approval(actor uuid, approver uuid, oid uuid, action text, version integer, payload jsonb)
returns uuid language sql as $$
  insert into commerce.command_approvals(actor_id,approver_id,order_id,action,expected_version,payload,expires_at)
    values(actor,approver,oid,action,version,payload,now()+interval '10 minutes') returning id;
$$;
do $$
declare p uuid:=gen_random_uuid(); v uuid:=gen_random_uuid(); l uuid:=gen_random_uuid();
  actor uuid:=gen_random_uuid(); approver uuid:=gen_random_uuid(); oid uuid; approval uuid; key_id uuid;
  r jsonb; again jsonb; request_id uuid; item_id uuid; payload jsonb;
begin
  insert into commerce.products(id,slug,title,description,category,world,fit)
    values(p,'qa-staff','QA fixture','Isolated test','tees','clothing','OVERSIZED');
  insert into commerce.product_variants(id,product_id,sku,size,color,color_hex,price_paise,price_approved_by,price_approved_at)
    values(v,p,'QA-STAFF','M','Black','#000000',10000,actor,now());
  insert into commerce.product_media(product_id,url,alt,view,provenance,approved_by,approved_at)
    values(p,'https://example.com/test.jpg','Test fixture','front','OWNED',actor,now());
  insert into commerce.locations(id,name) values(l,'QA location');
  insert into commerce.inventory_balances(variant_id,location_id,on_hand) values(v,l,5);
  perform commerce.publish_product(p,actor);
  r:=public.commerce_checkout_cod_v1(gen_random_uuid(),'request','tracking',l,
    jsonb_build_array(jsonb_build_object('variantId',v,'quantity',2)),'{}',0,10,20000);
  oid:=(r->>'orderId')::uuid;
  approval:=pg_temp.qa_approval(actor,approver,oid,'confirm_cod',1,'{}');
  begin
    perform public.commerce_staff_command_v1(actor,gen_random_uuid(),'confirm_cod',oid,1,approval,'{}');
    raise exception 'Unauthorized command accepted';
  exception when others then if sqlerrm <> 'FORBIDDEN' then raise; end if; end;
  insert into commerce.staff_permissions(actor_id,location_id,permission,active)
    select actor,l,'execute.'||a,true from unnest(array['confirm_cod','dispatch','deliver','review_return','cancel_cod']) a;
  insert into commerce.staff_permissions(actor_id,location_id,permission,active)
    select approver,l,'approve.'||a,true from unnest(array['confirm_cod','dispatch','deliver','review_return','cancel_cod']) a;
  insert into commerce.staff_permissions values(actor,l,'approve.confirm_cod',true);
  if public.commerce_staff_order_view_v1(gen_random_uuid(),oid) is not null then raise exception 'Order view leaked'; end if;
  if (public.commerce_staff_order_view_v1(actor,oid)->>'version')::int <> 1 then raise exception 'Order view missing'; end if;
  begin
    perform public.commerce_staff_approval_v1(actor,actor,gen_random_uuid(),oid,'confirm_cod',1,'{}');
    raise exception 'Self approval issuance accepted';
  exception when others then if sqlerrm <> 'INVALID_APPROVAL' then raise; end if; end;
  begin
    perform public.commerce_staff_approval_v1(gen_random_uuid(),actor,gen_random_uuid(),oid,'confirm_cod',1,'{}');
    raise exception 'Unauthorized approval issuance accepted';
  exception when others then if sqlerrm <> 'FORBIDDEN' then raise; end if; end;
  approval:=pg_temp.qa_approval(actor,actor,oid,'confirm_cod',1,'{}');
  begin
    perform public.commerce_staff_command_v1(actor,gen_random_uuid(),'confirm_cod',oid,1,approval,'{}');
    raise exception 'Self approval accepted';
  exception when others then if sqlerrm <> 'APPROVAL_REQUIRED' then raise; end if; end;
  approval:=gen_random_uuid();
  r:=public.commerce_staff_approval_v1(approver,actor,approval,oid,'confirm_cod',1,'{}');
  if r->>'approvalId'<>approval::text or
    public.commerce_staff_approval_v1(approver,actor,approval,oid,'confirm_cod',1,'{}')->>'approvalId'<>approval::text
    then raise exception 'Approval idempotency failed'; end if;
  if (select count(*) from commerce.staff_approval_audit where approval_id=approval)<>1 then raise exception 'Approval audit missing'; end if;
  key_id:=gen_random_uuid();
  r:=public.commerce_staff_command_v1(actor,key_id,'confirm_cod',oid,1,approval,'{}');
  again:=public.commerce_staff_command_v1(actor,key_id,'confirm_cod',oid,1,approval,'{}');
  if r<>again or r->>'status'<>'processing' then raise exception 'Confirmation retry failed'; end if;
  begin
    perform public.commerce_staff_command_v1(actor,gen_random_uuid(),'confirm_cod',oid,1,approval,'{}');
    raise exception 'Stale command accepted';
  exception when others then if sqlerrm <> 'VERSION_CONFLICT' then raise; end if; end;
  payload:=jsonb_build_object('shipmentReference','QA-SHIPMENT');
  approval:=gen_random_uuid();
  perform public.commerce_staff_approval_v1(approver,actor,approval,oid,'dispatch',2,payload);
  begin
    perform public.commerce_staff_command_v1(actor,gen_random_uuid(),'dispatch',oid,2,approval,
      jsonb_build_object('shipmentReference','CHANGED'));
    raise exception 'Changed approved payload accepted';
  exception when others then if sqlerrm <> 'APPROVAL_REQUIRED' then raise; end if; end;
  perform public.commerce_staff_command_v1(actor,gen_random_uuid(),'dispatch',oid,2,approval,payload);
  if (select on_hand from commerce.inventory_balances where variant_id=v and location_id=l)<>3 or
    (select reserved from commerce.inventory_balances where variant_id=v and location_id=l)<>0 then raise exception 'Dispatch stock mismatch'; end if;
  payload:=jsonb_build_object('sourceReference','QA carrier','deliveredAt',now());
  approval:=pg_temp.qa_approval(actor,approver,oid,'deliver',3,payload);
  perform public.commerce_staff_command_v1(actor,gen_random_uuid(),'deliver',oid,3,approval,payload);
  if public.commerce_track_v1(oid,'tracking')->'shipment'->>'reference'<>'QA-SHIPMENT' then raise exception 'Tracking missing'; end if;
  insert into commerce.return_policies values('return',7,approver,now(),true);
  select id into item_id from commerce.order_items where order_id=oid;
  r:=public.commerce_customer_request_v1(oid,'tracking',item_id,gen_random_uuid(),'return',1,'Test reason');
  request_id:=(r->>'requestId')::uuid;
  payload:=jsonb_build_object('returnId',request_id,'status','approved');
  approval:=pg_temp.qa_approval(actor,approver,oid,'review_return',4,payload);
  perform public.commerce_staff_command_v1(actor,gen_random_uuid(),'review_return',oid,4,approval,payload);
  if (select status from commerce.customer_requests where id=request_id)<>'approved' then raise exception 'Review failed'; end if;
  if (select count(*) from commerce.staff_command_receipts where order_id=oid)<>4 then raise exception 'Audit missing'; end if;
  if (select count(*) from commerce.command_approvals where order_id=oid and consumed_at is not null)<>4 then raise exception 'Approval audit missing'; end if;
end $$;
rollback;
