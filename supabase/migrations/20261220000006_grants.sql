-- 0006 · Privilegios de tabla.
-- En proyectos Supabase nuevos NO hay privilegios por defecto para `authenticated`.
-- RLS filtra FILAS; estos GRANT habilitan la TABLA. Se necesitan ambos.
-- Mantiene los límites de 0004: sin escritura directa en tablas críticas.

grant usage on schema public to anon, authenticated, service_role;

-- Lectura para usuarios autenticados (RLS decide qué filas). qr_tokens: ninguna.
grant select on
  public.profiles, public.businesses, public.business_branches, public.business_members,
  public.customers, public.loyalty_programs, public.loyalty_rules, public.rewards,
  public.loyalty_cards, public.loyalty_transactions, public.reward_redemptions,
  public.wallet_passes, public.campaigns, public.notifications, public.plans,
  public.subscriptions, public.payment_records, public.audit_logs
  to authenticated;

-- Escritura directa SOLO donde existen políticas de escritura
grant insert, update, delete on
  public.business_branches, public.business_members, public.loyalty_programs,
  public.loyalty_rules, public.rewards, public.campaigns, public.notifications
  to authenticated;

grant insert, update, delete on public.customers to authenticated;

-- Columnas permitidas (nunca platform_role ni status)
grant update (full_name, phone) on public.profiles to authenticated;
grant update (name, logo_path, brand_color) on public.businesses to authenticated;

-- Servidor (service_role): tareas de sistema; ignora RLS por BYPASSRLS
grant all on all tables in schema public to service_role;
grant all on all sequences in schema public to service_role;
grant execute on all functions in schema public to service_role;
