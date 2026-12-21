-- 0013 · Límite de sucursales según el plan.
-- Se aplica en la base de datos (trigger), no solo en la interfaz: no se puede saltar llamando a la API.
-- max_branches NULL = sin límite. Solo cuenta para ALTAS nuevas; lo ya existente no se borra.

create function public.enforce_branch_limit()
returns trigger
language plpgsql security definer set search_path = '' as $$
declare
  v_max integer;
  v_cur integer;
begin
  -- Bloquea el negocio para que dos altas simultáneas no se salten el límite.
  perform 1 from public.businesses where id = new.business_id for update;

  select p.max_branches into v_max
    from public.subscriptions s join public.plans p on p.id = s.plan_id
   where s.business_id = new.business_id
   order by s.created_at desc limit 1;

  if v_max is null then return new; end if;

  select count(*) into v_cur from public.business_branches where business_id = new.business_id;
  if v_cur >= v_max then
    raise exception 'Tu plan permite hasta % sucursal(es). Mejora el plan para agregar más.', v_max
      using errcode = 'P0001';
  end if;
  return new;
end;
$$;

create trigger enforce_branch_limit
  before insert on public.business_branches
  for each row execute function public.enforce_branch_limit();
