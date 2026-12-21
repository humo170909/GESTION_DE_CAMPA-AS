-- 0008 · Altas desde el panel: clientes y empleados, con límites de plan.
-- Además, un cliente creado por el negocio puede reclamar su tarjeta al registrarse
-- con el MISMO correo, siempre que el correo esté CONFIRMADO.

create function public.add_customer(
  p_slug text, p_full_name text, p_phone text default null, p_email text default null)
returns uuid
language plpgsql security definer set search_path = '' as $$
declare
  v_biz   public.businesses;
  v_prog  uuid;
  v_cust  uuid;
  v_max   integer;
begin
  if auth.uid() is null then raise exception 'No autenticado' using errcode = '28000'; end if;

  select * into v_biz from public.businesses where slug = lower(p_slug);
  if not found or not public.has_role(v_biz.id, array['admin','staff']::public.member_role[]) then
    raise exception 'No autorizado' using errcode = '42501';
  end if;
  if v_biz.status = 'suspended' then
    raise exception 'Negocio suspendido' using errcode = 'P0001';
  end if;

  select p.max_customers into v_max
    from public.subscriptions s join public.plans p on p.id = s.plan_id
   where s.business_id = v_biz.id order by s.created_at desc limit 1;
  if v_max is not null and
     (select count(*) from public.customers where business_id = v_biz.id) >= v_max then
    raise exception 'Alcanzaste el límite de clientes de tu plan' using errcode = 'P0001';
  end if;

  select id into v_prog from public.loyalty_programs
   where business_id = v_biz.id and active order by created_at limit 1;
  if v_prog is null then raise exception 'Sin programa activo' using errcode = 'P0001'; end if;

  insert into public.customers (business_id, full_name, phone, email)
  values (v_biz.id, trim(p_full_name), nullif(trim(p_phone), ''), nullif(lower(trim(p_email)), ''))
  returning id into v_cust;

  insert into public.loyalty_cards (business_id, program_id, customer_id)
  values (v_biz.id, v_prog, v_cust);

  insert into public.audit_logs (business_id, actor_id, action, entity, entity_id)
  values (v_biz.id, auth.uid(), 'customer.created', 'customers', v_cust);
  return v_cust;
end;
$$;

create function public.add_member_by_email(
  p_slug text, p_email text, p_role public.member_role, p_branch uuid default null)
returns void
language plpgsql security definer set search_path = '' as $$
declare
  v_biz  public.businesses;
  v_user uuid;
  v_max  integer;
begin
  if auth.uid() is null then raise exception 'No autenticado' using errcode = '28000'; end if;

  select * into v_biz from public.businesses where slug = lower(p_slug);
  if not found or not public.has_role(v_biz.id, array['admin']::public.member_role[]) then
    raise exception 'No autorizado' using errcode = '42501';
  end if;

  select id into v_user from auth.users where lower(email) = lower(trim(p_email));
  if v_user is null then
    raise exception 'No existe una cuenta con ese correo. Pídele que se registre primero.'
      using errcode = 'P0001';
  end if;

  if p_branch is not null and not exists (
       select 1 from public.business_branches where id = p_branch and business_id = v_biz.id) then
    raise exception 'Sucursal inválida' using errcode = 'P0001';
  end if;

  select p.max_staff into v_max
    from public.subscriptions s join public.plans p on p.id = s.plan_id
   where s.business_id = v_biz.id order by s.created_at desc limit 1;
  if v_max is not null and not exists (
       select 1 from public.business_members where business_id = v_biz.id and user_id = v_user) and
     (select count(*) from public.business_members
       where business_id = v_biz.id and active) >= v_max then
    raise exception 'Alcanzaste el límite de empleados de tu plan' using errcode = 'P0001';
  end if;

  insert into public.business_members (business_id, user_id, branch_id, role)
  values (v_biz.id, v_user, p_branch, p_role)
  on conflict (business_id, user_id)
  do update set role = excluded.role, branch_id = excluded.branch_id, active = true;

  insert into public.audit_logs (business_id, actor_id, action, entity, entity_id)
  values (v_biz.id, auth.uid(), 'member.added', 'business_members', v_user);
end;
$$;

-- join_business ahora reclama un cliente existente con el mismo correo CONFIRMADO.
create or replace function public.join_business(p_slug text, p_full_name text, p_phone text default null)
returns uuid
language plpgsql security definer set search_path = '' as $$
declare
  v_uid   uuid := auth.uid();
  v_biz   public.businesses;
  v_prog  public.loyalty_programs;
  v_cust  uuid;
  v_card  uuid;
  v_email text;
begin
  if v_uid is null then raise exception 'No autenticado' using errcode = '28000'; end if;

  select * into v_biz from public.businesses where slug = lower(p_slug);
  if not found or v_biz.status = 'suspended' then
    raise exception 'Negocio no disponible' using errcode = 'P0001';
  end if;

  select * into v_prog from public.loyalty_programs
   where business_id = v_biz.id and active order by created_at limit 1;
  if not found then raise exception 'Sin programa activo' using errcode = 'P0001'; end if;

  select id into v_cust from public.customers where business_id = v_biz.id and user_id = v_uid;

  if v_cust is null then
    -- ¿El negocio ya lo había dado de alta con este correo (confirmado)?
    select lower(email) into v_email from auth.users
     where id = v_uid and email_confirmed_at is not null;
    if v_email is not null then
      update public.customers set user_id = v_uid
       where id = (select id from public.customers
                    where business_id = v_biz.id and user_id is null and lower(email) = v_email
                    order by created_at limit 1)
      returning id into v_cust;
    end if;
  end if;

  if v_cust is null then
    insert into public.customers (business_id, user_id, full_name, phone)
    values (v_biz.id, v_uid, trim(p_full_name), p_phone)
    returning id into v_cust;
  end if;

  select id into v_card from public.loyalty_cards where program_id = v_prog.id and customer_id = v_cust;
  if v_card is null then
    insert into public.loyalty_cards (business_id, program_id, customer_id)
    values (v_biz.id, v_prog.id, v_cust) returning id into v_card;
  end if;
  return v_card;
end;
$$;

revoke execute on function
  public.add_customer(text, text, text, text),
  public.add_member_by_email(text, text, public.member_role, uuid),
  public.join_business(text, text, text)
  from public, anon;
grant execute on function
  public.add_customer(text, text, text, text),
  public.add_member_by_email(text, text, public.member_role, uuid),
  public.join_business(text, text, text)
  to authenticated;
