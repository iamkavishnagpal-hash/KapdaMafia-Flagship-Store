-- Extend the canonical catalog to cover the approved storefront taxonomy.
begin;
alter table commerce.products drop constraint products_category_check;
alter table commerce.products add constraint products_category_check check (category in (
  'tees','hoodies','cargos','denim','jackets','shirts','overshirts','sweatshirts','trousers','shorts',
  'sneakers','high-tops','low-tops','lifestyle-shoes','caps','accessories','sport-shoes','sneaker-shoes','formal-shoes'
));
commit;
