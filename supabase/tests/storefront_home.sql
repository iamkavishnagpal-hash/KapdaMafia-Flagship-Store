begin;
do $$
declare p uuid; v uuid; m uuid; c uuid; l uuid; actor uuid:=gen_random_uuid(); w text; home jsonb;
begin
  insert into commerce.locations(name) values('QA storefront') returning id into l;
  foreach w in array array['clothing','shoes'] loop
    insert into commerce.products(slug,title,description,category,world,fit)
      values('qa-home-'||w||'-'||l,'QA '||w,'Test only',case when w='shoes' then 'sneakers' else 'shirts' end,w,'REGULAR')
      returning id into p;
    insert into commerce.product_variants(product_id,sku,size,color,color_hex,price_paise,price_approved_by,price_approved_at)
      values(p,'QA-'||p,'M','Black','#000000',100,actor,now()) returning id into v;
    insert into commerce.product_media(product_id,url,alt,view,provenance,approved_by,approved_at)
      values(p,'https://example.com/qa.jpg','QA front','front','OWNED',actor,now()) returning id into m;
    insert into commerce.inventory_balances(variant_id,location_id,on_hand) values(v,l,1);
    perform commerce.publish_product(p,actor);
    insert into commerce.editorial_campaigns(hero_media_id,headline,description)
      values(m,'QA '||w,'Test campaign') returning id into c;
    perform commerce.publish_editorial_campaign_v1(c,actor);
  end loop;
  foreach w in array array['clothing','shoes'] loop
    home:=public.commerce_storefront_home_v1(w);
    if home->'campaign'->>'headline'<>'QA '||w or jsonb_array_length(home->'products')<>1
      or home->'products'->0->>'storeWorld'<>w then raise exception 'Storefront crossed worlds'; end if;
  end loop;
  if jsonb_array_length(public.commerce_storefront_home_v1('invalid')->'products')<>0
    then raise exception 'Invalid world accepted'; end if;
end $$;
rollback;
