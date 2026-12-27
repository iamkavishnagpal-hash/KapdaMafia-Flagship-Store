begin;
do $$
declare actor uuid:=gen_random_uuid(); stranger uuid:=gen_random_uuid(); loc uuid:=gen_random_uuid();
  product uuid:=gen_random_uuid(); variant uuid:=gen_random_uuid(); review jsonb; req uuid; stock jsonb; result jsonb;
begin
  insert into commerce.locations(id,name) values(loc,'QA only');
  insert into commerce.staff_permissions(actor_id,location_id,permission,active)
    values(actor,loc,'catalog.publish',true),(actor,loc,'catalog.stock',true);
  insert into commerce.products(id,slug,title,description,category,world,fit)
    values(product,'qa-review-only','QA only','Isolated fixture','tees','clothing','REGULAR');
  insert into commerce.product_variants(id,product_id,sku,size,color,color_hex,price_paise)
    values(variant,product,'QA-REVIEW','M','Black','#000000',100);
  insert into commerce.product_media(product_id,url,alt,view,provenance)
    values(product,'https://example.com/qa.jpg','QA only','front','OWNED');
  stock:=jsonb_build_array(jsonb_build_object('variantId',variant,'onHand',3));
  begin
    perform public.commerce_catalog_review_prepare_v1(stranger,loc,product,stock);
    raise exception 'Unauthorized prepare accepted';
  exception when others then if sqlerrm <> 'FORBIDDEN' then raise; end if; end;
  begin
    perform public.commerce_catalog_review_prepare_v1(actor,loc,product,'[]');
    raise exception 'Invalid stock accepted';
  exception when others then if sqlerrm <> 'INVALID_STOCK' then raise; end if; end;
  review:=public.commerce_catalog_review_prepare_v1(actor,loc,product,stock);
  req:=(review->>'requestId')::uuid;
  begin
    perform public.commerce_catalog_review_confirm_v1(stranger,req);
    raise exception 'Unauthorized confirm accepted';
  exception when others then if sqlerrm <> 'FORBIDDEN' then raise; end if; end;
  update commerce.products set description='Changed' where id=product;
  begin
    perform public.commerce_catalog_review_confirm_v1(actor,req);
    raise exception 'Stale review accepted';
  exception when others then if sqlerrm <> 'DRAFT_CHANGED' then raise; end if; end;
  review:=public.commerce_catalog_review_prepare_v1(actor,loc,product,stock);
  req:=(review->>'requestId')::uuid;
  update commerce.staff_permissions set active=false where actor_id=actor and permission='catalog.stock';
  begin
    perform public.commerce_catalog_review_confirm_v1(actor,req);
    raise exception 'Revoked permission accepted';
  exception when others then if sqlerrm <> 'FORBIDDEN' then raise; end if; end;
  update commerce.staff_permissions set active=true where actor_id=actor and permission='catalog.stock';
  result:=public.commerce_catalog_review_confirm_v1(actor,req);
  if result->>'status'<>'published' then raise exception 'Publish failed'; end if;
  perform public.commerce_catalog_review_confirm_v1(actor,req);
  if (select on_hand from commerce.inventory_balances where variant_id=variant and location_id=loc)<>3
    or (select count(*) from commerce.inventory_ledger where reference_id=req)<>1
    or (select count(*) from commerce.catalog_review_audit where request_id=req and action='published')<>1
    then raise exception 'Duplicate or missing stock/audit'; end if;
end $$;
rollback;
