-- 0007 · Información pública mínima de un negocio (para la página de inscripción).
-- Devuelve SOLO nombre y color de negocios no suspendidos. Nada más se expone a anon.

create function public.public_business_info(p_slug text)
returns table (name text, brand_color text)
language sql stable security definer set search_path = '' as $$
  select b.name, b.brand_color
  from public.businesses b
  where b.slug = lower(p_slug) and b.status <> 'suspended';
$$;

revoke execute on function public.public_business_info(text) from public;
grant execute on function public.public_business_info(text) to anon, authenticated, service_role;
