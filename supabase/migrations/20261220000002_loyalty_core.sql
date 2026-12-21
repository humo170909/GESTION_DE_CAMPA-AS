-- 0002 · Clientes, programas, tarjetas y libro de movimientos.
-- Las FKs compuestas (business_id, x_id) impiden que un registro del negocio A
-- apunte a un registro del negocio B.

create type public.program_type as enum ('stamps', 'points');
create type public.tx_type      as enum ('earn', 'redeem', 'adjust', 'void');

create table public.customers (
  id                uuid primary key default gen_random_uuid(),
  business_id       uuid not null references public.businesses(id) on delete cascade,
  user_id           uuid references public.profiles(id) on delete set null, -- opcional
  full_name         text not null,
  phone             text,
  email             text,
  marketing_consent boolean not null default false,
  created_at        timestamptz not null default now(),
  unique (business_id, id)
);
create unique index customers_business_user_uq
  on public.customers (business_id, user_id) where user_id is not null;
create index on public.customers (business_id, phone);
create index on public.customers (user_id);

create table public.loyalty_programs (
  id          uuid primary key default gen_random_uuid(),
  business_id uuid not null references public.businesses(id) on delete cascade,
  name        text not null,
  type        public.program_type not null default 'stamps',
  goal        integer not null check (goal between 1 and 1000),
  design      jsonb not null default '{}'::jsonb,
  active      boolean not null default true,
  created_at  timestamptz not null default now(),
  unique (business_id, id)
);
create index on public.loyalty_programs (business_id);

create table public.loyalty_rules (
  id                   uuid primary key default gen_random_uuid(),
  business_id          uuid not null,
  program_id           uuid not null,
  units_per_visit      integer not null default 1 check (units_per_visit > 0),
  min_interval_minutes integer not null default 60 check (min_interval_minutes >= 0),
  max_per_day          integer check (max_per_day > 0),
  foreign key (business_id, program_id)
    references public.loyalty_programs (business_id, id) on delete cascade
);
create index on public.loyalty_rules (business_id, program_id);

create table public.rewards (
  id          uuid primary key default gen_random_uuid(),
  business_id uuid not null,
  program_id  uuid not null,
  name        text not null,
  cost        integer not null check (cost > 0),
  active      boolean not null default true,
  unique (business_id, id),
  foreign key (business_id, program_id)
    references public.loyalty_programs (business_id, id) on delete cascade
);
create index on public.rewards (business_id, program_id);

create table public.loyalty_cards (
  id              uuid primary key default gen_random_uuid(),
  business_id     uuid not null,
  program_id      uuid not null,
  customer_id     uuid not null,
  balance         integer not null default 0 check (balance >= 0),
  lifetime_earned integer not null default 0 check (lifetime_earned >= 0),
  status          text not null default 'active' check (status in ('active', 'blocked')),
  created_at      timestamptz not null default now(),
  unique (business_id, id),
  unique (program_id, customer_id),
  foreign key (business_id, program_id)
    references public.loyalty_programs (business_id, id) on delete cascade,
  foreign key (business_id, customer_id)
    references public.customers (business_id, id) on delete cascade
);
create index on public.loyalty_cards (business_id);
create index on public.loyalty_cards (customer_id);

-- Libro mayor: SOLO se inserta. El saldo de la tarjeta es una copia derivada.
create table public.loyalty_transactions (
  id              uuid primary key default gen_random_uuid(),
  business_id     uuid not null,
  card_id         uuid not null,
  branch_id       uuid,
  staff_user_id   uuid references public.profiles(id),
  type            public.tx_type not null,
  amount          integer not null check (amount <> 0), -- con signo
  idempotency_key text not null check (char_length(idempotency_key) between 8 and 100),
  note            text,
  created_at      timestamptz not null default now(),
  unique (business_id, id),
  unique (staff_user_id, idempotency_key),
  foreign key (business_id, card_id)
    references public.loyalty_cards (business_id, id),
  foreign key (business_id, branch_id)
    references public.business_branches (business_id, id)
);
create index on public.loyalty_transactions (card_id, created_at desc);
create index on public.loyalty_transactions (business_id, created_at desc);

create function public.block_ledger_changes()
returns trigger language plpgsql as $$
begin
  raise exception 'loyalty_transactions es de solo inserción';
end;
$$;
create trigger loyalty_transactions_immutable
  before update or delete on public.loyalty_transactions
  for each row execute function public.block_ledger_changes();

create table public.reward_redemptions (
  id             uuid primary key default gen_random_uuid(),
  business_id    uuid not null,
  card_id        uuid not null,
  reward_id      uuid not null,
  transaction_id uuid not null unique,
  created_at     timestamptz not null default now(),
  foreign key (business_id, card_id)        references public.loyalty_cards (business_id, id),
  foreign key (business_id, reward_id)      references public.rewards (business_id, id),
  foreign key (business_id, transaction_id) references public.loyalty_transactions (business_id, id)
);
create index on public.reward_redemptions (business_id, created_at desc);

-- Tokens QR efímeros: solo se guarda el HASH. El QR por sí mismo no autoriza nada.
create table public.qr_tokens (
  id          uuid primary key default gen_random_uuid(),
  business_id uuid not null,
  card_id     uuid not null,
  token_hash  text not null unique,
  expires_at  timestamptz not null,
  used_at     timestamptz,
  created_at  timestamptz not null default now(),
  foreign key (business_id, card_id)
    references public.loyalty_cards (business_id, id) on delete cascade
);
create index on public.qr_tokens (card_id);
create index on public.qr_tokens (expires_at);

create type public.wallet_provider as enum ('apple', 'google');
create table public.wallet_passes (
  id           uuid primary key default gen_random_uuid(),
  business_id  uuid not null,
  card_id      uuid not null,
  provider     public.wallet_provider not null,
  external_id  text,
  status       text not null default 'pending',
  last_updated timestamptz,
  unique (card_id, provider),
  foreign key (business_id, card_id)
    references public.loyalty_cards (business_id, id) on delete cascade
);
