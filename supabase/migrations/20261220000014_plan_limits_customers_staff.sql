-- 0014 · Límites del plan: clientes (max_customers) y personal (max_staff, solo rol 'staff').
-- NULL = sin límite. Si el negocio aún no tiene suscripción (alta inicial) no se limita.
-- Triggers en la base: aplican también a join_business/add_customer/add_member_by_email.

create function public.enforce_customer_limit()
returns trigger
language plpgsql security definer set search_path = '' as $$
declare v_max integer; v_cur integer;
begin
  perform 1 from public.businesses where id = new.business_id for update;
  select p.max_customers into v_max
    from public.subscriptions s join public.plans p on p.id = s.plan_id
   where s.business_id = new.business_id order by s.created_at desc limit 1;
  if v_max is null then return new; end if;

  select count(*) into v_cur from public.customers where business_id = new.business_id;
  if v_cur >= v_max then
    raise exception 'Este negocio alcanzó el límite de clientes de su plan (%).', v_max
      using errcode = 'P0001';
  end if;
  return new;
end;
$$;

create trigger enforce_customer_limit
  before insert on public.customers
  for each row execute function public.enforce_customer_limit();

create function public.enforce_staff_limit()
returns trigger
language plpgsql security definer set search_path = '' as $$
declare v_max integer; v_cur integer;
begin
  if new.role <> 'staff' then return new; end if;
  perform 1 from public.businesses where id = new.business_id for update;
  select p.max_staff into v_max
    from public.subscriptions s join public.plans p on p.id = s.plan_id
   where s.business_id = new.business_id order by s.created_at desc limit 1;
  if v_max is null then return new; end if;

  select count(*) into v_cur from public.business_members
   where business_id = new.business_id and role = 'staff';
  if v_cur >= v_max then
    raise exception 'Tu plan permite hasta % empleado(s). Mejora el plan para agregar más.', v_max
      using errcode = 'P0001';
  end if;
  return new;
end;
$$;

create trigger enforce_staff_limit
  before insert on public.business_members
  for each row execute function public.enforce_staff_limit();
