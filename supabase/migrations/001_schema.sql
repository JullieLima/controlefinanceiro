-- =====================================================
-- Controle Financeiro Pessoal - schema inicial
-- Cole este arquivo inteiro em: Supabase > SQL Editor > Run
-- =====================================================

create extension if not exists "pgcrypto";

-- ---------- CONTAS ----------
create table public.accounts (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  name text not null,
  type text not null default 'corrente', -- corrente | poupanca | carteira | cartao | outro
  initial_balance numeric(14,2) not null default 0,
  created_at timestamptz not null default now()
);

-- ---------- CATEGORIAS ----------
create table public.categories (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  name text not null,
  type text not null check (type in ('income','expense')),
  kind text check (kind in ('essential','lifestyle')), -- só para despesas (regra 50/30/20)
  monthly_limit numeric(14,2),                          -- limite mensal opcional
  color text not null default '#6366f1',
  created_at timestamptz not null default now()
);

-- ---------- LANÇAMENTOS ----------
create table public.transactions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  account_id uuid references public.accounts(id) on delete set null,
  category_id uuid references public.categories(id) on delete set null,
  type text not null check (type in ('income','expense')),
  amount numeric(14,2) not null check (amount > 0),
  description text not null default '',
  date date not null default current_date,
  paid boolean not null default true,
  created_at timestamptz not null default now()
);
create index on public.transactions (user_id, date);

-- ---------- DÍVIDAS ----------
create table public.debts (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  name text not null,
  creditor text not null default '',
  original_amount numeric(14,2) not null default 0,
  remaining_amount numeric(14,2) not null default 0,
  interest_rate numeric(6,3) not null default 0,   -- % ao mês
  monthly_payment numeric(14,2) not null default 0,
  due_day int check (due_day between 1 and 31),
  status text not null default 'active' check (status in ('active','paid','negotiating')),
  notes text not null default '',
  created_at timestamptz not null default now()
);

create table public.debt_payments (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  debt_id uuid not null references public.debts(id) on delete cascade,
  amount numeric(14,2) not null check (amount > 0),
  date date not null default current_date,
  created_at timestamptz not null default now()
);

-- ---------- METAS ----------
create table public.goals (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  name text not null,
  target_amount numeric(14,2) not null check (target_amount > 0),
  current_amount numeric(14,2) not null default 0,
  deadline date,
  created_at timestamptz not null default now()
);

-- ---------- INVESTIMENTOS ----------
create table public.investments (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  name text not null,
  type text not null default 'renda_fixa', -- reserva | renda_fixa | tesouro | acoes | fiis | cripto | outros
  institution text not null default '',
  invested_amount numeric(14,2) not null default 0,
  current_value numeric(14,2) not null default 0,
  created_at timestamptz not null default now()
);

create table public.investment_movements (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  investment_id uuid not null references public.investments(id) on delete cascade,
  kind text not null check (kind in ('aporte','resgate','rendimento')),
  amount numeric(14,2) not null check (amount > 0),
  date date not null default current_date,
  created_at timestamptz not null default now()
);

-- =====================================================
-- RLS: cada usuária enxerga e altera somente os próprios dados
-- =====================================================
do $$
declare t text;
begin
  foreach t in array array[
    'accounts','categories','transactions','debts','debt_payments',
    'goals','investments','investment_movements'
  ] loop
    execute format('alter table public.%I enable row level security', t);
    execute format(
      'create policy "own rows" on public.%I for all to authenticated
         using (user_id = auth.uid()) with check (user_id = auth.uid())', t);
  end loop;
end $$;

-- =====================================================
-- Categorias e conta padrão criadas automaticamente no cadastro
-- =====================================================
create or replace function public.seed_new_user()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  insert into public.accounts (user_id, name, type) values (new.id, 'Conta principal', 'corrente');

  insert into public.categories (user_id, name, type, kind, color) values
    (new.id, 'Moradia',       'expense', 'essential', '#ef4444'),
    (new.id, 'Mercado',       'expense', 'essential', '#f97316'),
    (new.id, 'Transporte',    'expense', 'essential', '#eab308'),
    (new.id, 'Saúde',         'expense', 'essential', '#22c55e'),
    (new.id, 'Contas fixas',  'expense', 'essential', '#14b8a6'),
    (new.id, 'Educação',      'expense', 'essential', '#0ea5e9'),
    (new.id, 'Filhos',        'expense', 'essential', '#6366f1'),
    (new.id, 'Lazer',         'expense', 'lifestyle', '#a855f7'),
    (new.id, 'Restaurantes',  'expense', 'lifestyle', '#ec4899'),
    (new.id, 'Compras',       'expense', 'lifestyle', '#f43f5e'),
    (new.id, 'Assinaturas',   'expense', 'lifestyle', '#8b5cf6'),
    (new.id, 'Outros',        'expense', 'lifestyle', '#64748b'),
    (new.id, 'Salário',       'income',  null,        '#16a34a'),
    (new.id, 'Renda extra',   'income',  null,        '#65a30d'),
    (new.id, 'Outras entradas','income', null,        '#0d9488');
  return new;
end $$;

create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.seed_new_user();
