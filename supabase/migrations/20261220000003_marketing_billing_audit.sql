-- 0003 · Campañas, notificaciones, planes, suscripciones, pagos y auditoría.

create table public.campaigns (
  id           uuid primary key default gen_random_uuid(),
  business_id  uuid not null references public.businesses(id) on delete cascade,
  name         text not null,
  message      text not null,
  status       text not null default 'draft' check (status in ('draft', 'scheduled', 'sent')),
  scheduled_at timestamptz,
  created_by   uuid references public.profiles(id),
  created_at   timestamptz not null default now(),
  unique (business_id, id)
);
create index on public.campaigns (business_id);

create table public.notifications (
  id          uuid primary key default gen_random_uuid(),
  business_id uuid not null,
  campaign_id uuid,
  customer_id uuid not null,
  channel     text not null check (channel in ('email', 'push', 'wallet')),
  status      text not null default 'pending' check (status in ('pending', 'sent', 'failed')),
  sent_at     timestamptz,
  created_at  timestamptz not null default now(),
  foreign key (business_id, campaign_id) references public.campaigns (business_id, id) on delete cascade,
  foreign key (business_id, customer_id) references public.customers (business_id, id) on delete cascade
);
create index on public.notifications (business_id, customer_id);

create table public.plans (
  id             uuid primary key default gen_random_uuid(),
  code           text not null unique,
  name           text not null,
  price_cents    integer not null check (price_cents >= 0),
  max_branches   integer,
  max_customers  integer,
  max_staff      integer,
  features       jsonb not null default '{}'::jsonb,
  active         boolean not null default true
);

insert into public.plans (code, name, price_cents, max_branches, max_customers, max_staff)
values ('basic', 'Básico', 1900, 1, 500, 3),
       ('pro', 'Pro', 4900, 5, 5000, 20);

create table public.subscriptions (
  id                 uuid primary key default gen_random_uuid(),
  business_id        uuid not null references public.businesses(id) on delete cascade,
  plan_id            uuid not null references public.plans(id),
  status             text not null default 'trialing'
                       check (status in ('trialing', 'active', 'past_due', 'canceled')),
  current_period_end timestamptz,
  created_at         timestamptz not null default now(),
  unique (business_id, id)
);
create index on public.subscriptions (business_id);

create table public.payment_records (
  id              uuid primary key default gen_random_uuid(),
  business_id     uuid not null,
  subscription_id uuid not null,
  amount_cents    integer not null check (amount_cents >= 0),
  currency        text not null default 'USD',
  provider        text,
  provider_ref    text unique,
  status          text not null check (status in ('pending', 'paid', 'failed', 'refunded')),
  paid_at         timestamptz,
  created_at      timestamptz not null default now(),
  foreign key (business_id, subscription_id)
    references public.subscriptions (business_id, id) on delete cascade
);
create index on public.payment_records (business_id);

create table public.audit_logs (
  id          bigint generated always as identity primary key,
  business_id uuid references public.businesses(id) on delete set null,
  actor_id    uuid,
  action      text not null,
  entity      text,
  entity_id   uuid,
  metadata    jsonb not null default '{}'::jsonb,
  created_at  timestamptz not null default now()
);
create index on public.audit_logs (business_id, created_at desc);
