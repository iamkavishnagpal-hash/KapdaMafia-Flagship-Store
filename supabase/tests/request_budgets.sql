begin;
do $$
declare i integer; allowed boolean;
begin
  if public.commerce_request_permit_v1('invalid',repeat('a',64)) or
     public.commerce_request_permit_v1('login','invalid') then
    raise exception 'Invalid budget input accepted';
  end if;
  for i in 1..8 loop
    if not public.commerce_request_permit_v1('login',repeat('a',64)) then
      raise exception 'Login prematurely limited at %',i;
    end if;
  end loop;
  if public.commerce_request_permit_v1('login',repeat('a',64)) then
    raise exception 'Login subject budget exceeded';
  end if;
  if not public.commerce_request_permit_v1('login',repeat('b',64)) then
    raise exception 'Independent subject denied';
  end if;
  for i in 1..60 loop
    allowed := public.commerce_request_permit_v1('signup',lpad(to_hex(i),64,'0'));
    if not allowed then raise exception 'Global budget prematurely limited'; end if;
  end loop;
  if public.commerce_request_permit_v1('signup',repeat('c',64)) then
    raise exception 'Global budget exceeded';
  end if;
end $$;
rollback;
