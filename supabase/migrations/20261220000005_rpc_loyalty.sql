-- 0005 · Funciones transaccionales. Toda operación sensible se decide AQUÍ, en servidor.
-- Las tablas críticas no admiten escritura directa; estas funciones son la única vía.

-- ---------- Alta de negocio (el usuario autenticado queda como admin) ----------
create function public.register_business(p_name text, p_slug text)
returns uuid
language plpgsql security definer set search_path = '' as $$
declare
  v_uid  uuid := auth.uid();
  v_bid  uuid;
  v_plan uuid;
  v_prog uuid;
begin
  if v_uid is null then raise exception 'No autenticado' using errcode = '28000'; end if;
  if (select count(*) from public.business_members
       where user_id = v_uid and role = 'admin') >= 3 then
    raise exception 'Límite de negocios alcanzado' using errcode = 'P0001';
  end if;

  insert into public.businesses (name, slug)
  values (trim(p_name), lower(trim(p_slug)))
  returning id into v_bid;

  insert into public.business_members (business_id, user_id, role)
  values (v_bid, v_uid, 'admin');

  select id into v_plan from public.plans where code = 'basic';
  insert into public.subscriptions (business_id, plan_id, status, current_period_end)
  values (v_bid, v_plan, 'trialing', now() + interval '14 days');

  insert into public.loyalty_programs (business_id, name, type, goal)
  values (v_bid, 'Programa de sellos', 'stamps', 8)
  returning id into v_prog;
  insert into public.loyalty_rules (business_id, program_id) values (v_bid, v_prog);

  insert into public.audit_logs (business_id, actor_id, action, entity, entity_id)
  values (v_bid, v_uid, 'business.created', 'businesses', v_bid);
  return v_bid;
end;
$$;

-- ---------- Un cliente se inscribe en un negocio (obtiene su tarjeta) ----------
create function public.join_business(p_slug text, p_full_name text, p_phone text default null)
returns uuid
language plpgsql security definer set search_path = '' as $$
declare
  v_uid  uuid := auth.uid();
  v_biz  public.businesses;
  v_prog public.loyalty_programs;
  v_cust uuid;
  v_card uuid;
begin
  if v_uid is null then raise exception 'No autenticado' using errcode = '28000'; end if;

  select * into v_biz from public.businesses where slug = lower(p_slug);
  if not found or v_biz.status = 'suspended' then
    raise exception 'Negocio no disponible' using errcode = 'P0001';
  end if;

  select * into v_prog from public.loyalty_programs
   where business_id = v_biz.id and active order by created_at limit 1;
  if not found then raise exception 'Sin programa activo' using errcode = 'P0001'; end if;

  insert into public.customers (business_id, user_id, full_name, phone)
  values (v_biz.id, v_uid, trim(p_full_name), p_phone)
  on conflict (business_id, user_id) where user_id is not null
  do update set full_name = excluded.full_name
  returning id into v_cust;

  insert into public.loyalty_cards (business_id, program_id, customer_id)
  values (v_biz.id, v_prog.id, v_cust)
  on conflict (program_id, customer_id) do update set status = public.loyalty_cards.status
  returning id into v_card;
  return v_card;
end;
$$;

-- ---------- Token QR efímero del cliente (90 s, un solo uso) ----------
create function public.issue_qr_token(p_card_id uuid)
returns text
language plpgsql security definer set search_path = '' as $$
declare
  v_card  public.loyalty_cards;
  v_token text := encode(extensions.gen_random_bytes(24), 'hex');
begin
  if auth.uid() is null then raise exception 'No autenticado' using errcode = '28000'; end if;
  if not public.owns_card(p_card_id) then
    raise exception 'No autorizado' using errcode = '42501';
  end if;

  select * into v_card from public.loyalty_cards where id = p_card_id and status = 'active';
  if not found then raise exception 'Tarjeta no disponible' using errcode = 'P0001'; end if;

  delete from public.qr_tokens
   where card_id = p_card_id and (used_at is null or expires_at < now() - interval '1 day');

  insert into public.qr_tokens (business_id, card_id, token_hash, expires_at)
  values (v_card.business_id, v_card.id,
          encode(extensions.digest(v_token, 'sha256'), 'hex'),
          now() + interval '90 seconds');
  return v_token;  -- solo aquí existe el valor en claro
end;
$$;

-- ---------- Internas (no expuestas a la API) ----------
create function public.internal_resolve_token(p_token text)
returns public.loyalty_cards
language plpgsql security definer set search_path = '' as $$
declare
  v_tok  public.qr_tokens;
  v_card public.loyalty_cards;
begin
  select * into v_tok from public.qr_tokens
   where token_hash = encode(extensions.digest(p_token, 'sha256'), 'hex')
     and used_at is null and expires_at > now()
   for update;
  if not found then raise exception 'Código inválido o vencido' using errcode = 'P0001'; end if;

  update public.qr_tokens set used_at = now() where id = v_tok.id;
  select * into v_card from public.loyalty_cards where id = v_tok.card_id for update;
  return v_card;
end;
$$;

create function public.internal_assert_operator(p_business uuid, p_branch uuid)
returns void
language plpgsql security definer set search_path = '' as $$
declare
  v_member public.business_members;
begin
  select * into v_member from public.business_members
   where business_id = p_business and user_id = auth.uid() and active;
  if not found then raise exception 'No autorizado' using errcode = '42501'; end if;

  if v_member.branch_id is not null and v_member.branch_id is distinct from p_branch then
    raise exception 'Sucursal no permitida' using errcode = '42501';
  end if;
  if not exists (select 1 from public.business_branches
                  where id = p_branch and business_id = p_business and active) then
    raise exception 'Sucursal inválida' using errcode = 'P0001';
  end if;
  if exists (select 1 from public.businesses
              where id = p_business and status = 'suspended') then
    raise exception 'Negocio suspendido' using errcode = 'P0001';
  end if;
end;
$$;

revoke execute on function
  public.internal_resolve_token(text), public.internal_assert_operator(uuid, uuid)
  from public, anon, authenticated;

-- ---------- Sumar sello (idempotente) ----------
create function public.apply_stamp(p_token text, p_branch_id uuid, p_idempotency_key text)
returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
  v_uid      uuid := auth.uid();
  v_prev     public.loyalty_transactions;
  v_card     public.loyalty_cards;
  v_rule     public.loyalty_rules;
  v_units    integer := 1;
  v_interval integer := 60;
  v_last     timestamptz;
  v_tx       uuid;
  v_balance  integer;
begin
  if v_uid is null then raise exception 'No autenticado' using errcode = '28000'; end if;

  -- Reintento con la misma clave: devuelve el resultado original, sin duplicar.
  select * into v_prev from public.loyalty_transactions
   where staff_user_id = v_uid and idempotency_key = p_idempotency_key;
  if found then
    return jsonb_build_object('status', 'duplicate', 'transaction_id', v_prev.id,
      'balance', (select balance from public.loyalty_cards where id = v_prev.card_id));
  end if;

  v_card := public.internal_resolve_token(p_token);
  perform public.internal_assert_operator(v_card.business_id, p_branch_id);
  if v_card.status <> 'active' then
    raise exception 'Tarjeta bloqueada' using errcode = 'P0001';
  end if;

  select * into v_rule from public.loyalty_rules
   where business_id = v_card.business_id and program_id = v_card.program_id limit 1;
  if found then
    v_units := v_rule.units_per_visit;
    v_interval := v_rule.min_interval_minutes;
  end if;

  select max(created_at) into v_last from public.loyalty_transactions
   where card_id = v_card.id and type = 'earn';
  if v_last is not null and v_last > now() - make_interval(mins => v_interval) then
    raise exception 'Demasiado pronto para otro sello' using errcode = 'P0001';
  end if;
  -- Si no hay regla, v_rule queda con campos NULL y este límite no aplica.
  if v_rule.max_per_day is not null and
     (select count(*) from public.loyalty_transactions
       where card_id = v_card.id and type = 'earn'
         and created_at >= date_trunc('day', now())) >= v_rule.max_per_day then
    raise exception 'Límite diario alcanzado' using errcode = 'P0001';
  end if;

  insert into public.loyalty_transactions
    (business_id, card_id, branch_id, staff_user_id, type, amount, idempotency_key)
  values (v_card.business_id, v_card.id, p_branch_id, v_uid, 'earn', v_units, p_idempotency_key)
  returning id into v_tx;

  update public.loyalty_cards
     set balance = balance + v_units, lifetime_earned = lifetime_earned + v_units
   where id = v_card.id returning balance into v_balance;

  insert into public.audit_logs (business_id, actor_id, action, entity, entity_id)
  values (v_card.business_id, v_uid, 'stamp.applied', 'loyalty_transactions', v_tx);

  return jsonb_build_object('status', 'ok', 'transaction_id', v_tx, 'balance', v_balance);
end;
$$;

-- ---------- Canjear recompensa (idempotente) ----------
create function public.redeem_reward(
  p_token text, p_reward_id uuid, p_branch_id uuid, p_idempotency_key text)
returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
  v_uid     uuid := auth.uid();
  v_prev    public.loyalty_transactions;
  v_card    public.loyalty_cards;
  v_reward  public.rewards;
  v_tx      uuid;
  v_balance integer;
begin
  if v_uid is null then raise exception 'No autenticado' using errcode = '28000'; end if;

  select * into v_prev from public.loyalty_transactions
   where staff_user_id = v_uid and idempotency_key = p_idempotency_key;
  if found then
    return jsonb_build_object('status', 'duplicate', 'transaction_id', v_prev.id,
      'balance', (select balance from public.loyalty_cards where id = v_prev.card_id));
  end if;

  v_card := public.internal_resolve_token(p_token);
  perform public.internal_assert_operator(v_card.business_id, p_branch_id);

  select * into v_reward from public.rewards
   where id = p_reward_id and business_id = v_card.business_id
     and program_id = v_card.program_id and active;
  if not found then raise exception 'Recompensa no disponible' using errcode = 'P0001'; end if;
  if v_card.balance < v_reward.cost then
    raise exception 'Saldo insuficiente' using errcode = 'P0001';
  end if;

  insert into public.loyalty_transactions
    (business_id, card_id, branch_id, staff_user_id, type, amount, idempotency_key)
  values (v_card.business_id, v_card.id, p_branch_id, v_uid, 'redeem',
          -v_reward.cost, p_idempotency_key)
  returning id into v_tx;

  update public.loyalty_cards set balance = balance - v_reward.cost
   where id = v_card.id returning balance into v_balance;

  insert into public.reward_redemptions (business_id, card_id, reward_id, transaction_id)
  values (v_card.business_id, v_card.id, v_reward.id, v_tx);

  insert into public.audit_logs (business_id, actor_id, action, entity, entity_id)
  values (v_card.business_id, v_uid, 'reward.redeemed', 'loyalty_transactions', v_tx);

  return jsonb_build_object('status', 'ok', 'transaction_id', v_tx, 'balance', v_balance);
end;
$$;

-- Permisos de ejecución: solo usuarios autenticados
revoke execute on function
  public.register_business(text, text), public.join_business(text, text, text),
  public.issue_qr_token(uuid), public.apply_stamp(text, uuid, text),
  public.redeem_reward(text, uuid, uuid, text)
  from public, anon;
grant execute on function
  public.register_business(text, text), public.join_business(text, text, text),
  public.issue_qr_token(uuid), public.apply_stamp(text, uuid, text),
  public.redeem_reward(text, uuid, uuid, text)
  to authenticated;
