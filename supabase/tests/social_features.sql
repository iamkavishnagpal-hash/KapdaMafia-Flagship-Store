begin;
do $$
declare p uuid:=gen_random_uuid(); v uuid:=gen_random_uuid(); m uuid; f uuid; actor uuid:=gen_random_uuid(); data jsonb;
begin
  insert into commerce.products(id,slug,title,description,category,world,fit)
    values(p,'qa-social','QA fixture','Isolated test','tees','clothing','OVERSIZED');
  insert into commerce.product_variants(id,product_id,sku,size,color,color_hex,price_paise,price_approved_by,price_approved_at)
    values(v,p,'QA-SOCIAL','M','Black','#000000',10000,actor,now());
  insert into commerce.product_media(product_id,url,alt,view,provenance,approved_by,approved_at)
    values(p,'https://example.com/qa.jpg','QA front','front','OWNED',actor,now()) returning id into m;
  insert into commerce.locations(id,name) values(gen_random_uuid(),'QA social location');
  insert into commerce.inventory_balances(variant_id,location_id,on_hand) select v,id,2 from commerce.locations where name='QA social location';
  perform commerce.publish_product(p,actor);
  insert into commerce.social_features(media_id,reel_url,caption) values(m,'https://www.instagram.com/reel/QA123/','QA reel') returning id into f;
  if jsonb_array_length(public.commerce_social_features_v1('clothing'))<>0 then raise exception 'Draft visible'; end if;
  perform commerce.publish_social_feature_v1(f,actor);
  data:=public.commerce_social_features_v1('clothing');
  if jsonb_array_length(data)<>1 or data->0->>'productSlug'<>'qa-social' or
    jsonb_array_length(public.commerce_social_features_v1('shoes'))<>0 then raise exception 'Projection mismatch'; end if;
  update commerce.social_features set caption='Changed' where id=f;
  if jsonb_array_length(public.commerce_social_features_v1('clothing'))<>0 then raise exception 'Approval not invalidated'; end if;
  perform commerce.publish_social_feature_v1(f,actor);
  update commerce.product_media set approved_at=null where id=m;
  if jsonb_array_length(public.commerce_social_features_v1('clothing'))<>0 then raise exception 'Revoked media visible'; end if;
  begin
    insert into commerce.social_features(media_id,reel_url,caption) values(m,'https://instagram.com.evil.test/reel/QA','Invalid');
    raise exception 'Unsafe URL accepted';
  exception when check_violation then null; end;
end $$;
rollback;

