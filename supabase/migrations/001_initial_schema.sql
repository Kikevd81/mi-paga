-- Mi Paga - Esquema inicial multi-tenant (Supabase PostgreSQL)
-- Todas las entidades de negocio incluyen family_id y políticas RLS.

create extension if not exists "pgcrypto";

-- 1. Familias
create table if not exists public.families (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  family_code text not null unique,
  owner_user_id uuid not null references auth.users(id) on delete cascade,
  created_at timestamptz not null default now()
);

-- 2. Miembros de familia (padres/tutores e hijos)
create table if not exists public.family_members (
  id uuid primary key default gen_random_uuid(),
  family_id uuid not null references public.families(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  role text not null check (role in ('owner', 'parent', 'child')),
  display_name text not null,
  alias text,
  pin_hash text,
  failed_pin_attempts int not null default 0,
  pin_locked_until timestamptz,
  created_at timestamptz not null default now(),
  unique (family_id, user_id)
);

create unique index if not exists idx_family_members_alias_unique
  on public.family_members (family_id, lower(alias))
  where alias is not null;

-- 3. Invitaciones por código de 8 caracteres (solo hash)
create table if not exists public.family_invitations (
  id uuid primary key default gen_random_uuid(),
  family_id uuid not null references public.families(id) on delete cascade,
  role text not null check (role in ('parent', 'child')),
  code_hash text not null unique,
  expires_at timestamptz not null,
  used_at timestamptz,
  used_by_user_id uuid references auth.users(id),
  created_by_user_id uuid not null references auth.users(id),
  revoked_at timestamptz,
  created_at timestamptz not null default now()
);

-- 4. Configuración de paga por hijo
create table if not exists public.allowance_configurations (
  id uuid primary key default gen_random_uuid(),
  family_id uuid not null references public.families(id) on delete cascade,
  child_member_id uuid not null references public.family_members(id) on delete cascade,
  amount numeric(10, 2) not null check (amount > 0),
  currency text not null default 'EUR',
  frequency text not null check (frequency in ('weekly', 'monthly')),
  pay_day int not null check (pay_day between 1 and 31),
  start_date date not null default current_date,
  bonus_percent numeric(5, 2) not null default 10 check (bonus_percent >= 0 and bonus_percent <= 100),
  updated_at timestamptz not null default now(),
  unique (child_member_id)
);

-- 5. Periodos de paga
create table if not exists public.allowance_periods (
  id uuid primary key default gen_random_uuid(),
  family_id uuid not null references public.families(id) on delete cascade,
  child_member_id uuid not null references public.family_members(id) on delete cascade,
  start_date date not null,
  end_date date not null,
  base_amount numeric(10, 2) not null check (base_amount > 0),
  bonus_percent_snapshot numeric(5, 2) not null check (bonus_percent_snapshot >= 0 and bonus_percent_snapshot <= 100),
  status text not null default 'pending' check (status in ('pending', 'received_by_child', 'paid')),
  created_at timestamptz not null default now()
);

create index if not exists idx_allowance_periods_lookup
  on public.allowance_periods (family_id, child_member_id, start_date desc);

-- 6. Pagos / confirmaciones (incluye método de pago: efectivo o Bizum/transferencia)
create table if not exists public.allowance_payments (
  id uuid primary key default gen_random_uuid(),
  family_id uuid not null references public.families(id) on delete cascade,
  period_id uuid not null unique references public.allowance_periods(id) on delete cascade,
  status text not null default 'pending' check (status in ('pending', 'received_by_child', 'paid')),
  payment_method text check (payment_method in ('cash', 'bizum_transfer')),
  received_at timestamptz,
  paid_at timestamptz,
  confirmed_by_user_id uuid references auth.users(id),
  revert_reason text
);

-- 7. Registro de ahorro declarado (versionado)
create table if not exists public.savings_entries (
  id uuid primary key default gen_random_uuid(),
  family_id uuid not null references public.families(id) on delete cascade,
  period_id uuid not null references public.allowance_periods(id) on delete cascade,
  amount numeric(10, 2) not null check (amount >= 0),
  version int not null default 1,
  created_by_user_id uuid not null references auth.users(id),
  created_at timestamptz not null default now()
);

-- 8. Bonus calculado
create table if not exists public.bonuses (
  id uuid primary key default gen_random_uuid(),
  family_id uuid not null references public.families(id) on delete cascade,
  period_id uuid not null unique references public.allowance_periods(id) on delete cascade,
  savings_base numeric(10, 2) not null check (savings_base >= 0),
  percent_applied numeric(5, 2) not null check (percent_applied >= 0 and percent_applied <= 100),
  amount numeric(10, 2) not null check (amount >= 0),
  calculated_at timestamptz not null default now()
);

-- 9. Auditoría
create table if not exists public.audit_logs (
  id uuid primary key default gen_random_uuid(),
  family_id uuid not null references public.families(id) on delete cascade,
  user_id uuid references auth.users(id),
  action text not null,
  entity text not null,
  entity_id uuid,
  detail jsonb,
  created_at timestamptz not null default now()
);

-- Funciones auxiliares para RLS
create or replace function public.current_user_family_id()
returns uuid
language sql
stable
security definer
as $$
  select family_id from public.family_members where user_id = auth.uid() limit 1;
$$;

create or replace function public.is_family_parent(target_family_id uuid)
returns boolean
language sql
stable
security definer
as $$
  select exists (
    select 1 from public.family_members
    where user_id = auth.uid()
      and family_id = target_family_id
      and role in ('owner', 'parent')
  );
$$;

-- Activar RLS en todas las tablas
alter table public.families enable row level security;
alter table public.family_members enable row level security;
alter table public.family_invitations enable row level security;
alter table public.allowance_configurations enable row level security;
alter table public.allowance_periods enable row level security;
alter table public.allowance_payments enable row level security;
alter table public.savings_entries enable row level security;
alter table public.bonuses enable row level security;
alter table public.audit_logs enable row level security;

-- Políticas básicas de aislamiento por family_id
create policy "family_read_own" on public.families
  for select using (id = public.current_user_family_id());

create policy "family_insert_owner" on public.families
  for insert with check (owner_user_id = auth.uid());

create policy "members_read_own_family" on public.family_members
  for select using (family_id = public.current_user_family_id());

create policy "members_manage_parents" on public.family_members
  for all using (public.is_family_parent(family_id));

create policy "invitations_parents_only" on public.family_invitations
  for all using (public.is_family_parent(family_id));

create policy "configs_read_family" on public.allowance_configurations
  for select using (family_id = public.current_user_family_id());

create policy "configs_write_parents" on public.allowance_configurations
  for all using (public.is_family_parent(family_id));

create policy "periods_read_family" on public.allowance_periods
  for select using (family_id = public.current_user_family_id());

create policy "periods_write_parents" on public.allowance_periods
  for all using (public.is_family_parent(family_id));

create policy "payments_read_family" on public.allowance_payments
  for select using (family_id = public.current_user_family_id());

create policy "payments_update_family" on public.allowance_payments
  for all using (family_id = public.current_user_family_id());

create policy "savings_family" on public.savings_entries
  for all using (family_id = public.current_user_family_id());

create policy "bonuses_read_family" on public.bonuses
  for select using (family_id = public.current_user_family_id());

create policy "bonuses_write_family" on public.bonuses
  for all using (family_id = public.current_user_family_id());

create policy "audit_read_parents" on public.audit_logs
  for select using (public.is_family_parent(family_id));

create policy "audit_insert_family" on public.audit_logs
  for insert with check (family_id = public.current_user_family_id());
