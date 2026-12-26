-- Approval invalidation and reservation lifecycle. Review and test on staging first.
begin;
create function commerce.invalidate_product_approval() returns trigger
language plpgsql set search_path = '' as $$
begin
  if (new.slug,new.title,new.description,new.category,new.world,new.fit,new.tagline,new.gsm,new.fabric_details,new.care_instructions)
     is distinct from
     (old.slug,old.title,old.description,old.category,old.world,old.fit,old.tagline,old.gsm,old.fabric_details,old.care_instructions) then
    new.publication_status := 'draft'; new.approved_by := null; new.approved_at := null;
    new.version := old.version + 1;
  end if;
  return new;
end $$;
create trigger product_approval_changed before update on commerce.products
for each row execute function commerce.invalidate_product_approval();

create function commerce.invalidate_variant_price() returns trigger
language plpgsql set search_path = '' as $$
begin
  if (new.product_id,new.sku,new.size,new.color,new.color_hex,new.price_paise)
    is distinct from (old.product_id,old.sku,old.size,old.color,old.color_hex,old.price_paise) then
    new.price_approved_by := null; new.price_approved_at := null;
  end if;
  return new;
end $$;
create trigger variant_price_changed before update on commerce.product_variants
for each row execute function commerce.invalidate_variant_price();

create function commerce.unpublish_changed_variant() returns trigger
language plpgsql set search_path = '' as $$
declare old_id uuid; new_id uuid;
begin
  if tg_op <> 'INSERT' then old_id := old.product_id; end if;
  if tg_op <> 'DELETE' then new_id := new.product_id; end if;
  if tg_op = 'UPDATE' then
    if (new.product_id,new.sku,new.size,new.color,new.color_hex,new.price_paise,new.price_approved_by,new.price_approved_at)
      is not distinct from
      (old.product_id,old.sku,old.size,old.color,old.color_hex,old.price_paise,old.price_approved_by,old.price_approved_at) then return null; end if;
  end if;
  update commerce.products set publication_status='draft',approved_by=null,approved_at=null,version=version+1
    where id in (old_id,new_id) and publication_status='published';
  return null;
end $$;
create trigger variant_publication_changed after insert or update or delete on commerce.product_variants
for each row execute function commerce.unpublish_changed_variant();

create function commerce.invalidate_media_approval() returns trigger
language plpgsql set search_path = '' as $$
begin
  if (new.product_id,new.url,new.alt,new.view,new.provenance,new.position)
    is distinct from (old.product_id,old.url,old.alt,old.view,old.provenance,old.position) then
    new.approved_by := null; new.approved_at := null;
  end if;
  return new;
end $$;
create trigger media_approval_changed before update on commerce.product_media
for each row execute function commerce.invalidate_media_approval();
create function commerce.unpublish_changed_media() returns trigger
language plpgsql set search_path = '' as $$
declare old_id uuid; new_id uuid;
begin
  if tg_op <> 'INSERT' then old_id := old.product_id; end if;
  if tg_op <> 'DELETE' then new_id := new.product_id; end if;
  update commerce.products set publication_status='draft',approved_by=null,approved_at=null,version=version+1
    where id in (old_id,new_id) and publication_status='published';
  return null;
end $$;
create trigger media_publication_changed after insert or update or delete on commerce.product_media
for each row execute function commerce.unpublish_changed_media();

-- Run from a trusted scheduled worker. Expired reservations remain held until this runs.
create function commerce.expire_pending_orders_v1(p_limit integer default 100) returns integer
language plpgsql security definer set search_path = '' as $$
declare o record; i record; n integer := 0;
begin
  if p_limit not between 1 and 1000 then raise exception 'Invalid limit'; end if;
  for o in select id,location_id,version from commerce.orders
    where status='pending' and expires_at <= now() order by expires_at
    limit p_limit for update skip locked loop
    for i in select variant_id,quantity from commerce.order_items where order_id=o.id order by variant_id loop
      update commerce.inventory_balances set reserved=reserved-i.quantity,version=version+1
        where variant_id=i.variant_id and location_id=o.location_id and reserved >= i.quantity;
      if not found then raise exception 'Reservation invariant failed'; end if;
      insert into commerce.event_outbox(type,aggregate_id,aggregate_version,correlation_id,payload)
        values('inventory.released',i.variant_id,1,o.id,jsonb_build_object('variantId',i.variant_id,'locationId',o.location_id,'quantity',i.quantity,'reservationId',o.id));
    end loop;
    update commerce.orders set status='cancelled',version=version+1 where id=o.id;
    insert into commerce.event_outbox(type,aggregate_id,aggregate_version,correlation_id,payload)
      values('order.status_changed',o.id,o.version+1,o.id,jsonb_build_object('orderId',o.id,'status','cancelled'));
    n := n+1;
  end loop;
  return n;
end $$;
revoke all on function commerce.expire_pending_orders_v1(integer) from public;
commit;
