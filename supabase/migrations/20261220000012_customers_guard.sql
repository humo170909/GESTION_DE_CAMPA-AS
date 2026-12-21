-- 0012 · Candado en `customers`: consentimiento, cuenta vinculada y negocio NO se tocan directo.
-- Los permisos por columna (0011) no bastaron en el proyecto real (el admin aún podía escribir
-- marketing_consent y user_id). Este trigger no depende de GRANTs: si quien escribe es un usuario
-- de la API (authenticated/anon), esos campos quedan protegidos. Las funciones SECURITY DEFINER
-- (join_business, add_customer, set_marketing_consent...) corren como su dueño y sí pueden.

create function public.customers_guard()
returns trigger
language plpgsql set search_path = '' as $$
begin
  if current_user not in ('authenticated', 'anon') then
    return new;  -- función segura / migración / servicio
  end if;

  if tg_op = 'INSERT' then
    if new.user_id is not null or new.marketing_consent then
      raise exception 'user_id y marketing_consent no se pueden fijar directamente' using errcode = '42501';
    end if;
  else
    if new.user_id is distinct from old.user_id
       or new.marketing_consent is distinct from old.marketing_consent
       or new.business_id is distinct from old.business_id then
      raise exception 'user_id, marketing_consent y business_id no se pueden modificar directamente' using errcode = '42501';
    end if;
  end if;
  return new;
end;
$$;

create trigger customers_guard
  before insert or update on public.customers
  for each row execute function public.customers_guard();

-- Refuerzo (idempotente): sin permisos amplios sobre la tabla.
revoke insert, update on public.customers from authenticated, anon, public;
grant insert (business_id, full_name, phone, email) on public.customers to authenticated;
grant update (full_name, phone, email) on public.customers to authenticated;
