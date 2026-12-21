-- 0001 · Tipos, perfiles y estructura multinegocio.
-- Aislamiento: toda tabla de dominio lleva business_id.

create type public.platform_role as enum ('user', 'superadmin');
create type public.member_role   as enum ('admin', 'staff');
create type public.business_status as enum ('trial', 'active', 'suspended');

-- Perfil 1:1 con auth.users
create table public.profiles (
  id            uuid primary key references auth.users(id) on delete cascade,
  full_name     text,
  phone         text,
  platform_role public.platform_role not null default 'user',
  created_at    timestamptz not null default now()
);

-- Crea el perfil automáticamente al registrarse
create function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into public.profiles (id, full_name)
  values (new.id, new.raw_user_meta_data ->> 'full_name');
  return new;
end;
$$;

create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

create table public.businesses (
  id          uuid primary key default gen_random_uuid(),
  slug        text not null unique check (slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$'),
  name        text not null check (char_length(name) between 2 and 80),
  logo_path   text,
  brand_color text not null default '#1b3a6b' check (brand_color ~ '^#[0-9a-fA-F]{6}$'),
  status      public.business_status not null default 'trial',
  created_at  timestamptz not null default now()
);

create table public.business_branches (
  id          uuid primary key default gen_random_uuid(),
  business_id uuid not null references public.businesses(id) on delete cascade,
  name        text not null,
  city        text,
  address     text,
  active      boolean not null default true,
  created_at  timestamptz not null default now(),
  unique (business_id, id)  -- habilita FKs compuestas (anti acceso cruzado)
);

create table public.business_members (
  id          uuid primary key default gen_random_uuid(),
  business_id uuid not null references public.businesses(id) on delete cascade,
  user_id     uuid not null references public.profiles(id) on delete cascade,
  branch_id   uuid,
  role        public.member_role not null,
  active      boolean not null default true,
  created_at  timestamptz not null default now(),
  unique (business_id, user_id),
  foreign key (business_id, branch_id)
    references public.business_branches (business_id, id)
);

create index on public.business_members (user_id);
create index on public.business_branches (business_id);
