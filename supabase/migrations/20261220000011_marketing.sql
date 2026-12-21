-- 0011 · Marketing: consentimiento del cliente y cola de campañas.
-- Regla: NUNCA se encola un mensaje a quien no haya dado consentimiento explícito.
-- Esta migración deja los mensajes en cola (notifications.status = 'pending'); el ENVÍO real
-- lo hará un proveedor de correo conectado en una fase posterior.

-- El consentimiento es del CLIENTE: ni admin ni staff pueden escribirlo directamente.
-- (La migración 0006 daba escritura sobre toda la tabla `customers`.) Se restringe por columna:
--   · INSERT: sin marketing_consent (queda en false) y sin user_id (no se puede suplantar una cuenta).
--   · UPDATE: solo datos de contacto.
-- El alta normal usa add_customer / join_business (SECURITY DEFINER), que no dependen de estos permisos.
revoke insert, update on public.customers from authenticated;
grant insert (business_id, full_name, phone, email) on public.customers to authenticated;
grant update (full_name, phone, email) on public.customers to authenticated;

-- El propio cliente decide si recibe promociones de un negocio.
create function public.set_marketing_consent(p_slug text, p_value boolean)
returns void
language plpgsql security definer set search_path = '' as $$
begin
  if auth.uid() is null then raise exception 'No autenticado' using errcode = '28000'; end if;

  update public.customers
     set marketing_consent = p_value
   where user_id = auth.uid()
     and business_id = (select id from public.businesses where slug = lower(p_slug));
  if not found then
    raise exception 'No eres cliente de este negocio' using errcode = 'P0001';
  end if;
end;
$$;

-- El admin pone una campaña en cola: crea una notificación por cada cliente con consentimiento y correo.
create function public.queue_campaign(p_campaign uuid)
returns integer
language plpgsql security definer set search_path = '' as $$
declare
  v_c public.campaigns;
  v_n integer;
begin
  if auth.uid() is null then raise exception 'No autenticado' using errcode = '28000'; end if;

  select * into v_c from public.campaigns where id = p_campaign for update;  -- evita doble envío concurrente
  if not found or not public.has_role(v_c.business_id, array['admin']::public.member_role[]) then
    raise exception 'No autorizado' using errcode = '42501';
  end if;
  if v_c.status <> 'draft' then
    raise exception 'La campaña ya fue puesta en cola' using errcode = 'P0001';
  end if;
  if exists (select 1 from public.businesses where id = v_c.business_id and status = 'suspended') then
    raise exception 'Negocio suspendido' using errcode = 'P0001';
  end if;

  with ins as (
    insert into public.notifications (business_id, campaign_id, customer_id, channel)
    select c.business_id, v_c.id, c.id, 'email'
      from public.customers c
      left join auth.users u on u.id = c.user_id
     where c.business_id = v_c.business_id
       and c.marketing_consent
       and coalesce(c.email, u.email) is not null
    returning 1
  )
  select count(*) into v_n from ins;

  update public.campaigns set status = 'scheduled', scheduled_at = now() where id = v_c.id;

  insert into public.audit_logs (business_id, actor_id, action, entity, entity_id, metadata)
  values (v_c.business_id, auth.uid(), 'campaign.queued', 'campaigns', v_c.id,
          jsonb_build_object('recipients', v_n));
  return v_n;
end;
$$;

revoke execute on function public.set_marketing_consent(text, boolean), public.queue_campaign(uuid)
  from public, anon;
grant execute on function public.set_marketing_consent(text, boolean), public.queue_campaign(uuid)
  to authenticated;
