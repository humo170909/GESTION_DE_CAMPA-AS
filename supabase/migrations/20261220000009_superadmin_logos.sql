-- 0009 · Acciones del superadmin, logos (Storage) y logo en la info pública.

-- ---------- Superadmin: estado y plan de un negocio ----------
create function public.set_business_status(p_business uuid, p_status public.business_status)
returns void
language plpgsql security definer set search_path = '' as $$
begin
  if not public.is_superadmin() then
    raise exception 'No autorizado' using errcode = '42501';
  end if;
  update public.businesses set status = p_status where id = p_business;
  if not found then raise exception 'Negocio no encontrado' using errcode = 'P0001'; end if;
  insert into public.audit_logs (business_id, actor_id, action, entity, entity_id, metadata)
  values (p_business, auth.uid(), 'business.status_changed', 'businesses', p_business,
          jsonb_build_object('status', p_status));
end;
$$;

create function public.set_business_plan(p_business uuid, p_plan_code text)
returns void
language plpgsql security definer set search_path = '' as $$
declare
  v_plan uuid;
  v_sub  uuid;
begin
  if not public.is_superadmin() then
    raise exception 'No autorizado' using errcode = '42501';
  end if;
  select id into v_plan from public.plans where code = p_plan_code and active;
  if v_plan is null then raise exception 'Plan no válido' using errcode = 'P0001'; end if;
  if not exists (select 1 from public.businesses where id = p_business) then
    raise exception 'Negocio no encontrado' using errcode = 'P0001';
  end if;

  select id into v_sub from public.subscriptions
   where business_id = p_business order by created_at desc limit 1;
  if v_sub is null then
    insert into public.subscriptions (business_id, plan_id, status)
    values (p_business, v_plan, 'active');
  else
    update public.subscriptions set plan_id = v_plan where id = v_sub;
  end if;
  insert into public.audit_logs (business_id, actor_id, action, entity, entity_id, metadata)
  values (p_business, auth.uid(), 'business.plan_changed', 'businesses', p_business,
          jsonb_build_object('plan', p_plan_code));
end;
$$;

revoke execute on function
  public.set_business_status(uuid, public.business_status), public.set_business_plan(uuid, text)
  from public, anon;
grant execute on function
  public.set_business_status(uuid, public.business_status), public.set_business_plan(uuid, text)
  to authenticated;

-- ---------- Info pública ahora incluye el logo ----------
drop function public.public_business_info(text);
create function public.public_business_info(p_slug text)
returns table (name text, brand_color text, logo_path text)
language sql stable security definer set search_path = '' as $$
  select b.name, b.brand_color, b.logo_path
  from public.businesses b
  where b.slug = lower(p_slug) and b.status <> 'suspended';
$$;
revoke execute on function public.public_business_info(text) from public;
grant execute on function public.public_business_info(text) to anon, authenticated, service_role;

-- ---------- Storage: bucket público de logos ----------
-- Lectura pública por URL; escritura solo del admin, y solo dentro de la carpeta de SU negocio:
-- la ruta debe ser  <business_id>/<archivo>.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('logos', 'logos', true, 1048576, array['image/png', 'image/jpeg', 'image/webp'])
on conflict (id) do nothing;

create policy logos_insert on storage.objects for insert to authenticated
  with check (
    bucket_id = 'logos'
    and (storage.foldername(name))[1] ~ '^[0-9a-f-]{36}$'
    and public.has_role(((storage.foldername(name))[1])::uuid, array['admin']::public.member_role[])
  );
create policy logos_update on storage.objects for update to authenticated
  using (
    bucket_id = 'logos'
    and (storage.foldername(name))[1] ~ '^[0-9a-f-]{36}$'
    and public.has_role(((storage.foldername(name))[1])::uuid, array['admin']::public.member_role[])
  );
create policy logos_delete on storage.objects for delete to authenticated
  using (
    bucket_id = 'logos'
    and (storage.foldername(name))[1] ~ '^[0-9a-f-]{36}$'
    and public.has_role(((storage.foldername(name))[1])::uuid, array['admin']::public.member_role[])
  );
