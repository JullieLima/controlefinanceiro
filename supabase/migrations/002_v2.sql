-- =====================================================
-- v2 - formas de pagamento/cartões, parcelas, ofertas de dívida, cotações
-- Para quem JÁ rodou o 001: cole este arquivo no SQL Editor e clique em Run.
-- (Quem está começando do zero roda o 001 e depois este.)
-- =====================================================

-- ---------- FORMAS DE PAGAMENTO / CARTÕES ----------
create table public.payment_methods (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  name text not null,
  kind text not null default 'debit'
    check (kind in ('credit','debit','pix','cash','boleto','transfer','other')),
  closing_day int check (closing_day between 1 and 31),  -- só cartão de crédito
  due_day int check (due_day between 1 and 31),          -- só cartão de crédito
  credit_limit numeric(14,2),
  account_id uuid references public.accounts(id) on delete set null, -- conta de onde sai o dinheiro
  created_at timestamptz not null default now()
);

alter table public.payment_methods enable row level security;
create policy "own rows" on public.payment_methods for all to authenticated
  using (user_id = auth.uid()) with check (user_id = auth.uid());

-- ---------- LANÇAMENTOS ----------
alter table public.transactions
  add column payment_method_id uuid references public.payment_methods(id) on delete set null,
  add column is_fixed boolean not null default false,
  add column installments int not null default 1,        -- total de parcelas
  add column installment_number int not null default 1,  -- parcela atual
  add column group_id uuid,                              -- liga parcelas/repetições
  add column ref_date date;                              -- data que define o mês de controle
                                                         -- (cartão: vencimento da fatura)
update public.transactions set ref_date = date where ref_date is null;
alter table public.transactions alter column ref_date set not null;
alter table public.transactions alter column ref_date set default current_date;
create index on public.transactions (user_id, ref_date);

-- ---------- CATEGORIAS: novo grupo "savings" (poupança/investimento/dívidas) ----------
alter table public.categories drop constraint if exists categories_kind_check;
alter table public.categories
  add constraint categories_kind_check check (kind in ('essential','lifestyle','savings'));

-- ---------- DÍVIDAS NEGATIVADAS: oferta de quitação ----------
alter table public.debts
  add column offer_amount numeric(14,2) not null default 0,
  add column offer_date date;

create table public.debt_offers (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  debt_id uuid not null references public.debts(id) on delete cascade,
  amount numeric(14,2) not null check (amount >= 0),
  date date not null default current_date,
  note text not null default '',
  created_at timestamptz not null default now()
);
alter table public.debt_offers enable row level security;
create policy "own rows" on public.debt_offers for all to authenticated
  using (user_id = auth.uid()) with check (user_id = auth.uid());

-- ---------- INVESTIMENTOS: ticker para cotação ao vivo ----------
alter table public.investments
  add column ticker text,
  add column quantity numeric(18,6),
  add column avg_price numeric(14,4);

create table public.investment_snapshots (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  date date not null default current_date,
  total_invested numeric(14,2) not null default 0,
  total_value numeric(14,2) not null default 0,
  created_at timestamptz not null default now(),
  unique (user_id, date)
);
alter table public.investment_snapshots enable row level security;
create policy "own rows" on public.investment_snapshots for all to authenticated
  using (user_id = auth.uid()) with check (user_id = auth.uid());

-- =====================================================
-- Dados padrão para quem já tem conta
-- =====================================================
insert into public.payment_methods (user_id, name, kind)
select u.id, v.name, v.kind
from auth.users u
cross join (values ('Pix','pix'), ('Débito','debit'), ('Dinheiro','cash')) as v(name, kind)
where not exists (select 1 from public.payment_methods p where p.user_id = u.id);

insert into public.categories (user_id, name, type, kind, color)
select u.id, v.name, 'expense', 'savings', v.color
from auth.users u
cross join (values ('Investimentos','#10b981'), ('Pagamento de dívidas','#0ea5e9')) as v(name, color)
where not exists (select 1 from public.categories c where c.user_id = u.id and c.name = v.name);

-- =====================================================
-- Novos cadastros: agora também recebem formas de pagamento e categorias "savings"
-- =====================================================
create or replace function public.seed_new_user()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  insert into public.accounts (user_id, name, type) values (new.id, 'Conta principal', 'corrente');

  insert into public.payment_methods (user_id, name, kind) values
    (new.id, 'Pix', 'pix'),
    (new.id, 'Débito', 'debit'),
    (new.id, 'Dinheiro', 'cash');

  insert into public.categories (user_id, name, type, kind, color) values
    (new.id, 'Moradia',              'expense', 'essential', '#ef4444'),
    (new.id, 'Mercado',              'expense', 'essential', '#f97316'),
    (new.id, 'Transporte',           'expense', 'essential', '#eab308'),
    (new.id, 'Saúde',                'expense', 'essential', '#22c55e'),
    (new.id, 'Contas fixas',         'expense', 'essential', '#14b8a6'),
    (new.id, 'Educação',             'expense', 'essential', '#0ea5e9'),
    (new.id, 'Filhos',               'expense', 'essential', '#6366f1'),
    (new.id, 'Lazer',                'expense', 'lifestyle', '#a855f7'),
    (new.id, 'Restaurantes',         'expense', 'lifestyle', '#ec4899'),
    (new.id, 'Compras',              'expense', 'lifestyle', '#f43f5e'),
    (new.id, 'Assinaturas',          'expense', 'lifestyle', '#8b5cf6'),
    (new.id, 'Outros',               'expense', 'lifestyle', '#64748b'),
    (new.id, 'Investimentos',        'expense', 'savings',   '#10b981'),
    (new.id, 'Pagamento de dívidas', 'expense', 'savings',   '#0ea5e9'),
    (new.id, 'Salário',              'income',  null,        '#16a34a'),
    (new.id, 'Renda extra',          'income',  null,        '#65a30d'),
    (new.id, 'Outras entradas',      'income',  null,        '#0d9488');
  return new;
end $$;
