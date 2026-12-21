-- 0004 · Row Level Security.
-- Regla de oro: sin política = sin acceso. RLS se FUERZA en todas las tablas.

-- ---------- Funciones auxiliares (SECURITY DEFINER evita recursión de RLS) ----------
create function public.is_superadmin()
returns boolean language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from public.profiles
    where id = (select auth.uid()) and platform_role = 'superadmin'
  );
$$;

create function public.is_member(p_business uuid)
returns boolean language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from public.business_members
    where business_id = p_business and user_id = (select auth.uid()) and active
  );
$$;

create function public.has_role(p_business uuid, p_roles public.member_role[])
returns boolean language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from public.business_members
    where business_id = p_business and user_id = (select auth.uid())
      and active and role = any (p_roles)
  );
$$;

create function public.is_customer_of(p_business uuid)
returns boolean language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from public.customers
    where business_id = p_business and user_id = (select auth.uid())
  );
$$;

create function public.owns_customer(p_customer uuid)
returns boolean language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from public.customers
    where id = p_customer and user_id = (select auth.uid())
  );
$$;

create function public.owns_card(p_card uuid)
returns boolean language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from public.loyalty_cards c
    join public.customers cu on cu.id = c.customer_id
    where c.id = p_card and cu.user_id = (select auth.uid())
  );
$$;

revoke execute on function
  public.is_superadmin(), public.is_member(uuid), public.has_role(uuid, public.member_role[]),
  public.is_customer_of(uuid), public.owns_customer(uuid), public.owns_card(uuid)
  from public, anon;
grant execute on function
  public.is_superadmin(), public.is_member(uuid), public.has_role(uuid, public.member_role[]),
  public.is_customer_of(uuid), public.owns_customer(uuid), public.owns_card(uuid)
  to authenticated;

-- ---------- Activar y forzar RLS; quitar acceso anónimo ----------
do $$
declare t text;
begin
  foreach t in array array[
    'profiles','businesses','business_branches','business_members','customers',
    'loyalty_programs','loyalty_rules','rewards','loyalty_cards','loyalty_transactions',
    'reward_redemptions','qr_tokens','wallet_passes','campaigns','notifications',
    'plans','subscriptions','payment_records','audit_logs'
  ] loop
    execute format('alter table public.%I enable row level security', t);
    execute format('alter table public.%I force row level security', t);
    execute format('revoke all on public.%I from anon', t);
    -- el superadmin puede todo (donde los privilegios de tabla lo permitan)
    execute format(
      'create policy superadmin_all on public.%I for all to authenticated
         using (public.is_superadmin()) with check (public.is_superadmin())', t);
  end loop;
end $$;

-- Tablas que SOLO se modifican mediante funciones (RPC) o el servidor
revoke insert, update, delete on
  public.loyalty_cards, public.loyalty_transactions, public.reward_redemptions,
  public.qr_tokens, public.wallet_passes, public.audit_logs
  from authenticated;

-- ---------- profiles ----------
revoke update on public.profiles from authenticated;
grant update (full_name, phone) on public.profiles to authenticated;  -- nunca platform_role
revoke insert, delete on public.profiles from authenticated;

create policy profiles_select on public.profiles for select to authenticated using (
  id = (select auth.uid())
  or exists (
    select 1 from public.business_members m
    where m.user_id = profiles.id
      and public.has_role(m.business_id, array['admin']::public.member_role[])
  )
);
create policy profiles_update_own on public.profiles for update to authenticated
  using (id = (select auth.uid())) with check (id = (select auth.uid()));

-- ---------- businesses (alta solo vía register_business) ----------
revoke insert, delete on public.businesses from authenticated;
revoke update on public.businesses from authenticated;
grant update (name, logo_path, brand_color) on public.businesses to authenticated; -- no 'status'

create policy businesses_select on public.businesses for select to authenticated
  using (public.is_member(id) or public.is_customer_of(id));
create policy businesses_update on public.businesses for update to authenticated
  using (public.has_role(id, array['admin']::public.member_role[]))
  with check (public.has_role(id, array['admin']::public.member_role[]));

-- ---------- sucursales y miembros ----------
create policy branches_select on public.business_branches for select to authenticated
  using (public.is_member(business_id) or public.is_customer_of(business_id));
create policy branches_write on public.business_branches for all to authenticated
  using (public.has_role(business_id, array['admin']::public.member_role[]))
  with check (public.has_role(business_id, array['admin']::public.member_role[]));

create policy members_select on public.business_members for select to authenticated
  using (public.is_member(business_id));
create policy members_write on public.business_members for all to authenticated
  using (public.has_role(business_id, array['admin']::public.member_role[]))
  with check (public.has_role(business_id, array['admin']::public.member_role[]));

-- ---------- clientes ----------
create policy customers_select on public.customers for select to authenticated
  using (public.is_member(business_id) or user_id = (select auth.uid()));
create policy customers_insert on public.customers for insert to authenticated
  with check (public.has_role(business_id, array['admin','staff']::public.member_role[]));
create policy customers_update on public.customers for update to authenticated
  using (public.has_role(business_id, array['admin']::public.member_role[]))
  with check (public.has_role(business_id, array['admin']::public.member_role[]));
create policy customers_delete on public.customers for delete to authenticated
  using (public.has_role(business_id, array['admin']::public.member_role[]));

-- ---------- programas, reglas, recompensas ----------
create policy programs_select on public.loyalty_programs for select to authenticated
  using (public.is_member(business_id) or public.is_customer_of(business_id));
create policy programs_write on public.loyalty_programs for all to authenticated
  using (public.has_role(business_id, array['admin']::public.member_role[]))
  with check (public.has_role(business_id, array['admin']::public.member_role[]));

create policy rules_select on public.loyalty_rules for select to authenticated
  using (public.is_member(business_id));
create policy rules_write on public.loyalty_rules for all to authenticated
  using (public.has_role(business_id, array['admin']::public.member_role[]))
  with check (public.has_role(business_id, array['admin']::public.member_role[]));

create policy rewards_select on public.rewards for select to authenticated
  using (public.is_member(business_id) or public.is_customer_of(business_id));
create policy rewards_write on public.rewards for all to authenticated
  using (public.has_role(business_id, array['admin']::public.member_role[]))
  with check (public.has_role(business_id, array['admin']::public.member_role[]));

-- ---------- tarjetas y movimientos (solo lectura directa) ----------
create policy cards_select on public.loyalty_cards for select to authenticated
  using (public.is_member(business_id) or public.owns_customer(customer_id));
create policy tx_select on public.loyalty_transactions for select to authenticated
  using (public.is_member(business_id) or public.owns_card(card_id));
create policy redemptions_select on public.reward_redemptions for select to authenticated
  using (public.is_member(business_id) or public.owns_card(card_id));
create policy wallet_select on public.wallet_passes for select to authenticated
  using (public.is_member(business_id) or public.owns_card(card_id));
-- qr_tokens: SIN políticas → ningún acceso directo (solo funciones SECURITY DEFINER)

-- ---------- marketing ----------
create policy campaigns_all on public.campaigns for all to authenticated
  using (public.has_role(business_id, array['admin']::public.member_role[]))
  with check (public.has_role(business_id, array['admin']::public.member_role[]));
create policy notifications_select on public.notifications for select to authenticated
  using (public.has_role(business_id, array['admin']::public.member_role[])
         or public.owns_customer(customer_id));
create policy notifications_write on public.notifications for all to authenticated
  using (public.has_role(business_id, array['admin']::public.member_role[]))
  with check (public.has_role(business_id, array['admin']::public.member_role[]));

-- ---------- planes, suscripciones, pagos, auditoría ----------
create policy plans_select on public.plans for select to authenticated using (true);
revoke insert, update, delete on public.plans from authenticated;

create policy subs_select on public.subscriptions for select to authenticated
  using (public.has_role(business_id, array['admin']::public.member_role[]));
revoke insert, update, delete on public.subscriptions, public.payment_records from authenticated;
create policy payments_select on public.payment_records for select to authenticated
  using (public.has_role(business_id, array['admin']::public.member_role[]));

create policy audit_select on public.audit_logs for select to authenticated
  using (business_id is not null
         and public.has_role(business_id, array['admin']::public.member_role[]));
