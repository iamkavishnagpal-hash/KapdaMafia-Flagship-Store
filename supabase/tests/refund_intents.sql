-- Isolated refund authorization and reconciliation assertions.
begin;
do $$
declare p uuid:=gen_random_uuid(); v uuid:=gen_random_uuid(); l uuid:=gen_random_uuid();
  actor uuid:=gen_random_uuid(); approver uuid:=gen_random_uuid(); oid uuid; rid uuid; item_id uuid;
  approval uuid; key_id uuid:=gen_random_uuid(); fid uuid; payload jsonb; r jsonb; again jsonb; ver integer;
begin
  insert into commerce.products(id,slug,title,description,category,world,fit)
    values(p,'qa-refund','QA fixture','Isolated test','tees','clothing','OVERSIZED');
  insert into commerce.product_variants(id,product_id,sku,size,color,color_hex,price_paise,price_approved_by,price_approved_at)
    values(v,p,'QA-REFUND','M','Black','#000000',10000,actor,now());
  insert into commerce.product_media(product_id,url,alt,view,provenance,approved_by,approved_at)
    values(p,'https://example.com/test.jpg','Test fixture','front','OWNED',actor,now());
  insert into commerce.locations(id,name) values(l,'QA location');
  insert into commerce.inventory_balances(variant_id,location_id,on_hand) values(v,l,5);
  perform commerce.publish_product(p,actor);
  r:=public.commerce_prepaid_reserve_v1(gen_random_uuid(),'razorpay:qa','qa-track',l,
    jsonb_build_array(jsonb_build_object('variantId',v,'quantity',2)),'{}',0,10,20000);
  oid:=(r->>'orderId')::uuid;
  perform public.commerce_prepaid_bind_v1(oid,'order_RefundQA',20000);
  perform public.commerce_prepaid_capture_v1('order_RefundQA','pay_RefundQA',20000,'INR',actor);
  update commerce.orders set status='delivered' where id=oid returning version into ver;
  select id into item_id from commerce.order_items where order_id=oid;
  insert into commerce.customer_requests(order_id,order_item_id,request_key,kind,quantity,reason,status)
    values(oid,item_id,gen_random_uuid(),'return',2,'QA return reason','approved') returning id into rid;
  insert into commerce.staff_permissions values(actor,l,'execute.refund',true),(approver,l,'approve.refund',true);
  payload:=jsonb_build_object('returnId',rid,'amountPaise',20000,'shippingPaise',0,'reason','Approved return refund');
  if public.commerce_staff_refund_view_v1(gen_random_uuid(),oid) is not null then raise exception 'Refund view leaked'; end if;
  if (public.commerce_staff_refund_view_v1(approver,oid)->>'paymentMode')<>'test' then raise exception 'Refund view missing'; end if;
  begin
    perform public.commerce_staff_refund_approval_v1(actor,actor,gen_random_uuid(),oid,ver,payload);
    raise exception 'Self refund approval accepted';
  exception when others then if sqlerrm<>'INVALID_APPROVAL' then raise; end if; end;
  approval:=gen_random_uuid();
  r:=public.commerce_staff_refund_approval_v1(approver,actor,approval,oid,ver,payload);
  if r->>'approvalId'<>approval::text then raise exception 'Refund approval missing'; end if;
  update commerce.payment_attempts set mode='live' where order_id=oid;
  begin
    perform public.commerce_staff_refund_prepare_test_v1(actor,key_id,oid,ver,approval,payload);
    raise exception 'Live refund accepted';
  exception when others then if sqlerrm<>'TEST_PAYMENT_REQUIRED' then raise; end if; end;
  update commerce.payment_attempts set mode='test' where order_id=oid;
  begin
    perform public.commerce_refund_prepare_v1(actor,key_id,oid,ver,approval,payload||'{"amountPaise":20001}'::jsonb);
    raise exception 'Modified approval accepted';
  exception when others then if sqlerrm<>'APPROVAL_REQUIRED' then raise; end if; end;
  r:=public.commerce_staff_refund_prepare_test_v1(actor,key_id,oid,ver,approval,payload);
  again:=public.commerce_staff_refund_prepare_test_v1(actor,key_id,oid,ver,approval,payload);
  if r<>again then raise exception 'Duplicate intent'; end if;
  fid:=(r->>'refundId')::uuid;
  if public.commerce_refund_payment_mode_v1(fid) is distinct from 'test' then raise exception 'Refund mode missing'; end if;
  update commerce.payment_attempts set mode='live' where order_id=oid;
  if public.commerce_refund_payment_mode_v1(fid) is distinct from 'live' then raise exception 'Refund mode mismatch'; end if;
  perform public.commerce_refund_claim_v1(fid);
  begin
    perform public.commerce_refund_claim_v1(fid); raise exception 'Duplicate claim accepted';
  exception when others then if sqlerrm<>'REFUND_NOT_CLAIMABLE' then raise; end if; end;
  begin
    perform public.commerce_refund_reconcile_v1(fid,'rfnd_QA','pay_RefundQA',1,'INR','processed');
    raise exception 'Wrong amount accepted';
  exception when others then if sqlerrm<>'REFUND_MISMATCH' then raise; end if; end;
  if public.commerce_refund_reconcile_v1(fid,'rfnd_QA','pay_RefundQA',20000,'INR','processing')<>'processing'
    then raise exception 'Processing failed'; end if;
  perform public.commerce_refund_reconcile_v1(fid,'rfnd_QA','pay_RefundQA',20000,'INR','processed');
  perform public.commerce_refund_reconcile_v1(fid,'rfnd_QA','pay_RefundQA',20000,'INR','processed');
  if (select status from commerce.orders where id=oid)<>'refunded' or
    (select status from commerce.customer_requests where id=rid)<>'completed' or
    (select count(*) from commerce.event_outbox where aggregate_id=fid and type='refund.completed')<>1
    then raise exception 'Refund completion mismatch'; end if;
end $$;
rollback;
