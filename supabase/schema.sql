-- SpendWise Complete Supabase Schema & Security Setup
-- Wrapped in a Transaction

BEGIN;

-- 1. Categories Table
create table if not exists public.categories (
  id uuid default gen_random_uuid() not null,
  user_id uuid references auth.users(id) on delete cascade not null,
  name text not null check (btrim(name) <> ''),
  created_at timestamp with time zone default timezone('utc'::text, now()) not null,
  primary key (id, user_id)
);

-- Unique index ignoring case and outer spaces per user
create unique index if not exists categories_user_lower_name_idx 
  on public.categories (user_id, lower(btrim(name)));

-- 2. Expenses Table (amount in bigint paise above 0)
create table if not exists public.expenses (
  id uuid default gen_random_uuid() primary key,
  user_id uuid references auth.users(id) on delete cascade not null,
  title text not null check (btrim(title) <> ''),
  amount bigint not null check (amount > 0),
  category_id uuid not null,
  date date not null,
  payment_method text not null check (payment_method in ('upi', 'card', 'cash', 'bank_transfer', 'other')),
  notes text,
  created_at bigint default (extract(epoch from now()) * 1000)::bigint not null,
  foreign key (category_id, user_id) references public.categories(id, user_id) on delete restrict
);

create index if not exists expenses_user_date_idx on public.expenses (user_id, date);
create index if not exists expenses_user_category_idx on public.expenses (user_id, category_id);

-- 3. Monthly Settings Table (Salary and Savings Target with NO defaults)
create table if not exists public.monthly_settings (
  id uuid default gen_random_uuid() primary key,
  user_id uuid references auth.users(id) on delete cascade not null,
  month text not null check (month ~ '^\d{4}-(0[1-9]|1[0-2])$'),
  salary bigint not null check (salary >= 0),
  savings_target bigint not null check (savings_target >= 0),
  created_at timestamp with time zone default timezone('utc'::text, now()) not null,
  constraint unique_user_month_settings unique (user_id, month)
);

-- 4. Category Budgets Table (Budget limit with NO defaults, cascading on category delete)
create table if not exists public.category_budgets (
  id uuid default gen_random_uuid() primary key,
  user_id uuid references auth.users(id) on delete cascade not null,
  month text not null check (month ~ '^\d{4}-(0[1-9]|1[0-2])$'),
  category_id uuid not null,
  budget_limit bigint not null check (budget_limit >= 0),
  foreign key (category_id, user_id) references public.categories(id, user_id) on delete cascade,
  constraint unique_user_month_category_budget unique (user_id, month, category_id)
);

create index if not exists category_budgets_user_month_idx on public.category_budgets (user_id, month);

-- 5. Enable Row Level Security (RLS)
alter table public.categories enable row level security;
alter table public.expenses enable row level security;
alter table public.monthly_settings enable row level security;
alter table public.category_budgets enable row level security;

-- 6. Revoke access from anon and public, grant to authenticated only
revoke all on public.categories from anon, public;
revoke all on public.expenses from anon, public;
revoke all on public.monthly_settings from anon, public;
revoke all on public.category_budgets from anon, public;

grant select, insert, update, delete on public.categories to authenticated;
grant select, insert, update, delete on public.expenses to authenticated;
grant select, insert, update, delete on public.monthly_settings to authenticated;
grant select, insert, update, delete on public.category_budgets to authenticated;

-- 7. PERMISSIVE RLS Policies for Authenticated Users
create policy "Authenticated users manage own categories" on public.categories
  as permissive for all to authenticated
  using (auth.uid() = user_id) with check (auth.uid() = user_id);

create policy "Authenticated users manage own expenses" on public.expenses
  as permissive for all to authenticated
  using (auth.uid() = user_id) with check (auth.uid() = user_id);

create policy "Authenticated users manage own monthly settings" on public.monthly_settings
  as permissive for all to authenticated
  using (auth.uid() = user_id) with check (auth.uid() = user_id);

create policy "Authenticated users manage own category budgets" on public.category_budgets
  as permissive for all to authenticated
  using (auth.uid() = user_id) with check (auth.uid() = user_id);

COMMIT;
