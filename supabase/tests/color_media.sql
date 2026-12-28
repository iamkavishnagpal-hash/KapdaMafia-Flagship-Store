begin;
do $$
declare p uuid:=gen_random_uuid(); a uuid:=gen_random_uuid(); b uuid:=gen_random_uuid();
  actor uuid:=gen_random_uuid(); loc uuid:=gen_random_uuid(); blue uuid; data jsonb;
begin
  insert into commerce.products(id,slug,title,description,category,world,fit)
    values(p,'qa-colours','QA fixture','Isolated test','tees','clothing','OVERSIZED');
  insert into commerce.product_variants(id,product_id,sku,size,color,color_hex,price_paise,price_approved_by,price_approved_at)
    values(a,p,'QA-BLACK','M','Black','#000000',10000,actor,now()),
          (b,p,'QA-BLUE','M','Blue','#0000ff',10000,actor,now());
  insert into commerce.locations(id,name) values(loc,'QA colour location');
  insert into commerce.inventory_balances(variant_id,location_id,on_hand) values(a,loc,2),(b,loc,2);
  insert into commerce.product_media(product_id,url,alt,view,provenance,approved_by,approved_at)
    values(p,'https://example.com/generic.jpg','Generic','front','OWNED',actor,now());
  begin
    perform commerce.publish_product(p,actor); raise exception 'Unmatched colour approved';
  exception when others then if sqlerrm<>'Approved front media for each colour required' then raise; end if; end;
  insert into commerce.product_media(product_id,url,alt,view,provenance,approved_by,approved_at,color_name)
    values(p,'https://example.com/black.jpg','Black front','front','OWNED',actor,now(),'Black');
  insert into commerce.product_media(product_id,url,alt,view,provenance,approved_by,approved_at,color_name)
    values(p,'https://example.com/blue.jpg','Blue front','front','OWNED',actor,now(),'Blue') returning id into blue;
  perform commerce.publish_product(p,actor);
  select x into data from jsonb_array_elements(public.commerce_catalog_v1()) x where x->>'slug'='qa-colours';
  if public.commerce_product_v1('qa-colours') <> jsonb_build_array(data)
     or public.commerce_product_v1('missing-product') <> '[]'::jsonb
  then raise exception 'Scoped product lookup differs from catalog'; end if;
  if data is null or not exists(select 1 from jsonb_array_elements(data->'media') m where m->>'colorName'='Blue')
    then raise exception 'Colour projection missing'; end if;
  update commerce.product_media set color_name='Red' where id=blue;
  if (select approved_at from commerce.product_media where id=blue) is not null or
    (select publication_status from commerce.products where id=p)<>'draft' then raise exception 'Approval survived edit'; end if;
end $$;
rollback;
