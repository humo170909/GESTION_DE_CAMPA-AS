-- 0015 · Límite de intentos (rate limiting) dentro de la base de datos, sin servicio externo.
-- IMPORTANTE: la función solo la puede ejecutar el SERVIDOR (service_role). Si fuera pública,
-- cualquiera podría gastar los intentos de otra persona (bloquear su correo o IP a propósito).

create table public.rate_limits (
  key          text primary key,
  window_start timestamptz not null default now(),
  hits         integer not null default 0
);
alter table public.rate_limits enable row level security;
alter table public.rate_limits force row level security;
-- Sin políticas ni GRANTs: ningún usuario de la API lee ni escribe esta tabla.
revoke all on public.rate_limits from anon, authenticated;

-- Devuelve true si el intento está PERMITIDO; false si se superó el máximo en la ventana.
create function public.hit_rate_limit(p_key text, p_max integer, p_window_seconds integer)
returns boolean
language plpgsql security definer set search_path = '' as $$
declare v_hits integer;
begin
  if p_max < 1 or p_window_seconds < 1 or length(p_key) > 200 then
    raise exception 'Parámetros no válidos' using errcode = '22023';
  end if;

  insert into public.rate_limits as r (key, window_start, hits)
  values (p_key, now(), 1)
  on conflict (key) do update
    set hits         = case when r.window_start < now() - make_interval(secs => p_window_seconds)
                            then 1 else r.hits + 1 end,
        window_start = case when r.window_start < now() - make_interval(secs => p_window_seconds)
                            then now() else r.window_start end
  returning hits into v_hits;

  return v_hits <= p_max;
end;
$$;

revoke execute on function public.hit_rate_limit(text, integer, integer) from public, anon, authenticated;
grant execute on function public.hit_rate_limit(text, integer, integer) to service_role;

-- Limpieza de ventanas viejas (llamar desde un cron/tarea de sistema).
create function public.purge_rate_limits()
returns integer
language sql security definer set search_path = '' as $$
  with d as (delete from public.rate_limits where window_start < now() - interval '1 day' returning 1)
  select count(*)::integer from d;
$$;
revoke execute on function public.purge_rate_limits() from public, anon, authenticated;
grant execute on function public.purge_rate_limits() to service_role;
