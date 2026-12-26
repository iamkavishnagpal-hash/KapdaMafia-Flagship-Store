begin;
do $$
declare p uuid; v uuid; l uuid; actor uuid:=gen_random_uuid(); n integer; result jsonb;
begin
  insert into commerce.locations(name) values('QA collection') returning id into l;
  for n in 1..30 loop
    insert into commerce.products(slug,title,description,category,world,fit)
      values('qa-page-'||l||'-'||n,'QA Shirt '||n,'Test collection','shirts','clothing','REGULAR') returning id into p;
    insert into commerce.product_variants(product_id,sku,size,color,color_hex,price_paise,price_approved_by,price_approved_at)
      values(p,'QA-'||l||'-'||n,'M','Black','#000000',n*100,actor,now()) returning id into v;
    insert into commerce.product_media(product_id,url,alt,view,provenance,approved_by,approved_at)
      values(p,'https://example.com/qa.jpg','QA front','front','OWNED',actor,now());
    insert into commerce.inventory_balances(variant_id,location_id,on_hand) values(v,l,case when n=1 then 0 else 1 end);
    perform commerce.publish_product(p,actor);
  end loop;
  result:=public.commerce_collection_v1('{"world":"clothing","category":"shirts","q":"QA Shirt","sort":"price-low","page":"1"}');
  if (result->>'total')::integer<>30 or jsonb_array_length(result->'products')<>24
     or (result->'products'->0->'variants'->0->>'pricePaise')::integer<>100 then raise exception 'First page incorrect'; end if;
  result:=public.commerce_collection_v1('{"world":"clothing","category":"shirts","sort":"price-high","page":"2"}');
  if jsonb_array_length(result->'products')<>6 or (result->'products'->0->'variants'->0->>'pricePaise')::integer<>600
    then raise exception 'Second page incorrect'; end if;
  result:=public.commerce_collection_v1('{"category":"shirts","size":"M","color":"Black","available":"1"}');
  if (result->>'total')::integer<>29 then raise exception 'Stock filter incorrect'; end if;
  result:=public.commerce_collection_v1('{"world":"shoes","q":"QA Shirt"}');
  if (result->>'total')::integer<>0 then raise exception 'World filter incorrect'; end if;
end $$;
rollback;
