begin;
do $$
declare category_name text;
begin
  foreach category_name in array array['shirts','overshirts','sweatshirts','trousers','shorts','high-tops','low-tops','lifestyle-shoes'] loop
    insert into commerce.products(slug,title,description,category,world,fit)
      values('qa-category-' || category_name,'QA fixture','Test only',category_name,
        case when category_name in ('high-tops','low-tops','lifestyle-shoes') then 'shoes' else 'clothing' end,'REGULAR');
  end loop;
  begin
    insert into commerce.products(slug,title,description,category,world,fit)
      values('qa-invalid-category','QA fixture','Test only','invalid','clothing','REGULAR');
    raise exception 'Unknown category accepted';
  exception when check_violation then null;
  end;
end $$;
rollback;
