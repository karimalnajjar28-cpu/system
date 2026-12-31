-- ============================================================================
-- صندوقي (Sandoqi) - مخطط قاعدة بيانات Supabase وسياسات الحماية (RLS)
-- ============================================================================
-- طريقة الاستخدام:
-- 1) افتح مشروعك في Supabase ثم ادخل إلى SQL Editor.
-- 2) الصق كامل هذا الملف واضغط Run.
-- 3) أضف المتغيرين التاليين في لوحة Secrets داخل AI Studio:
--    - VITE_SUPABASE_URL
--    - VITE_SUPABASE_PUBLISHABLE_KEY
-- ============================================================================

-- 1. جدول الملفات الشخصية والأدوار (مرتبط بـ auth.users)
create table if not exists public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  role text not null default 'admin' check (role in ('admin', 'resident', 'shop')),
  account_id text,
  full_name text,
  username text,
  created_at timestamptz not null default now()
);

-- 2. جدول المباني / العمارات
create table if not exists public.buildings (
  id text primary key,
  owner_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  name text not null,
  address text,
  floors integer,
  apartment_count integer,
  shop_count integer,
  default_subscription numeric,
  currency text default '₪',
  contact_phone text,
  whatsapp_number text,
  logo text,
  notes text,
  created_at timestamptz not null default now()
);

-- 3. جدول الوحدات (شقق ومحلات)
create table if not exists public.units (
  id text primary key,
  building_id text not null references public.buildings (id) on delete cascade,
  unit_number text not null,
  floor integer not null default 1,
  type text not null check (type in ('apartment', 'shop')),
  status text not null default 'vacant' check (status in ('occupied', 'vacant', 'maintenance')),
  monthly_subscription numeric,
  account_id text,
  resident_name text
);

-- 4. جدول الحسابات (السكان وأصحاب المحلات)
create table if not exists public.accounts (
  id text primary key,
  building_id text not null references public.buildings (id) on delete cascade,
  unit_id text,
  unit_number text,
  floor integer,
  name text not null,
  type text not null check (type in ('resident', 'shop')),
  username text not null,
  phone text,
  email text,
  monthly_subscription numeric,
  joined_date text,
  notes text
);

-- 5. جدول الدفعات
create table if not exists public.payments (
  id text primary key,
  building_id text not null references public.buildings (id) on delete cascade,
  unit_id text,
  account_id text,
  resident_name text,
  unit_number text,
  month text not null,
  amount numeric not null,
  payment_date text,
  payment_method text,
  receipt_number text,
  notes text,
  created_at timestamptz not null default now()
);

-- 6. جدول المصروفات
create table if not exists public.expenses (
  id text primary key,
  building_id text not null references public.buildings (id) on delete cascade,
  description text not null,
  amount numeric not null,
  date text,
  category text,
  receipt_number text,
  notes text,
  created_at timestamptz not null default now()
);

-- 7. جدول سجل النشاطات
create table if not exists public.audit_logs (
  id text primary key,
  building_id text references public.buildings (id) on delete cascade,
  type text not null,
  user_name text not null default '',
  date text not null,
  time text not null,
  description text not null,
  amount numeric,
  created_at timestamptz not null default now()
);

-- ============================================================================
-- الفهارس لتحسين الأداء
-- ============================================================================
create index if not exists idx_buildings_owner_id on public.buildings (owner_id);
create index if not exists idx_units_building_id on public.units (building_id);
create index if not exists idx_accounts_building_id on public.accounts (building_id);
create index if not exists idx_accounts_username on public.accounts (username);
create index if not exists idx_payments_building_id on public.payments (building_id);
create index if not exists idx_payments_account_id on public.payments (account_id);
create index if not exists idx_payments_date on public.payments (payment_date);
create index if not exists idx_expenses_building_id on public.expenses (building_id);
create index if not exists idx_expenses_date on public.expenses (date);
create index if not exists idx_audit_logs_building_id on public.audit_logs (building_id);
create index if not exists idx_audit_logs_created_at on public.audit_logs (created_at desc);

-- ============================================================================
-- دوال مساعدة لسياسات RLS
-- ============================================================================
create or replace function public.is_building_owner(target_building_id text)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1
    from public.buildings b
    where b.id = target_building_id
      and b.owner_id = auth.uid()
  );
$$;

create or replace function public.is_member_of_building(target_building_id text)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1
    from public.profiles p
    join public.accounts a on a.id = p.account_id
    where p.id = auth.uid()
      and p.role in ('resident', 'shop')
      and a.building_id = target_building_id
  );
$$;

create or replace function public.current_member_account_id()
returns text
language sql
stable
security definer
set search_path = public
as $$
  select p.account_id
  from public.profiles p
  where p.id = auth.uid()
    and p.role in ('resident', 'shop')
  limit 1;
$$;

-- إنشاء ملف شخصي تلقائياً عند تسجيل مدير جديد عبر Supabase Auth
-- كل مدير جديد يُعزل في مساحته الخاصة عبر owner_id = auth.uid()
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  insert into public.profiles (id, role, full_name, username)
  values (
    new.id,
    'admin',
    coalesce(new.raw_user_meta_data ->> 'full_name', split_part(new.email, '@', 1)),
    coalesce(new.raw_user_meta_data ->> 'username', split_part(new.email, '@', 1))
  )
  on conflict (id) do nothing;
  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute procedure public.handle_new_user();

-- ============================================================================
-- تفعيل Row Level Security (RLS) على جميع الجداول
-- ============================================================================
alter table public.profiles enable row level security;
alter table public.buildings enable row level security;
alter table public.units enable row level security;
alter table public.accounts enable row level security;
alter table public.payments enable row level security;
alter table public.expenses enable row level security;
alter table public.audit_logs enable row level security;

-- ---- profiles ----
drop policy if exists "profiles_select_own" on public.profiles;
create policy "profiles_select_own" on public.profiles
  for select using (id = auth.uid());

drop policy if exists "profiles_update_own_safe" on public.profiles;
create policy "profiles_update_own_safe" on public.profiles
  for update using (id = auth.uid())
  with check (
    id = auth.uid()
    and role = (select p.role from public.profiles p where p.id = auth.uid())
    and account_id is not distinct from (select p.account_id from public.profiles p where p.id = auth.uid())
  );

-- ---- buildings ----
drop policy if exists "buildings_select" on public.buildings;
create policy "buildings_select" on public.buildings
  for select using (
    owner_id = auth.uid()
    or public.is_member_of_building(id)
  );

drop policy if exists "buildings_insert" on public.buildings;
create policy "buildings_insert" on public.buildings
  for insert with check (
    owner_id = auth.uid()
    and exists (
      select 1 from public.profiles p
      where p.id = auth.uid() and p.role = 'admin'
    )
  );

drop policy if exists "buildings_update" on public.buildings;
create policy "buildings_update" on public.buildings
  for update using (owner_id = auth.uid())
  with check (owner_id = auth.uid());

drop policy if exists "buildings_delete" on public.buildings;
create policy "buildings_delete" on public.buildings
  for delete using (owner_id = auth.uid());

-- ---- units ----
drop policy if exists "units_select" on public.units;
create policy "units_select" on public.units
  for select using (
    public.is_building_owner(building_id)
    or account_id = public.current_member_account_id()
  );

drop policy if exists "units_write_owner" on public.units;
create policy "units_write_owner" on public.units
  for all using (public.is_building_owner(building_id))
  with check (public.is_building_owner(building_id));

-- ---- accounts ----
drop policy if exists "accounts_select" on public.accounts;
create policy "accounts_select" on public.accounts
  for select using (
    public.is_building_owner(building_id)
    or id = public.current_member_account_id()
  );

drop policy if exists "accounts_write_owner" on public.accounts;
create policy "accounts_write_owner" on public.accounts
  for all using (public.is_building_owner(building_id))
  with check (public.is_building_owner(building_id));

-- ---- payments ----
drop policy if exists "payments_select" on public.payments;
create policy "payments_select" on public.payments
  for select using (
    public.is_building_owner(building_id)
    or account_id = public.current_member_account_id()
  );

drop policy if exists "payments_write_owner" on public.payments;
create policy "payments_write_owner" on public.payments
  for all using (public.is_building_owner(building_id))
  with check (public.is_building_owner(building_id));

-- ---- expenses ----
drop policy if exists "expenses_select" on public.expenses;
create policy "expenses_select" on public.expenses
  for select using (
    public.is_building_owner(building_id)
    or public.is_member_of_building(building_id)
  );

drop policy if exists "expenses_write_owner" on public.expenses;
create policy "expenses_write_owner" on public.expenses
  for all using (public.is_building_owner(building_id))
  with check (public.is_building_owner(building_id));

-- ---- audit_logs ----
drop policy if exists "audit_logs_select_owner" on public.audit_logs;
create policy "audit_logs_select_owner" on public.audit_logs
  for select using (
    building_id is not null and public.is_building_owner(building_id)
  );

drop policy if exists "audit_logs_insert_owner" on public.audit_logs;
create policy "audit_logs_insert_owner" on public.audit_logs
  for insert with check (
    building_id is not null and public.is_building_owner(building_id)
  );

drop policy if exists "audit_logs_delete_owner" on public.audit_logs;
create policy "audit_logs_delete_owner" on public.audit_logs
  for delete using (
    building_id is not null and public.is_building_owner(building_id)
  );
