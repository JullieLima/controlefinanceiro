-- OPCIONAL: troca as cores das categorias padrão pelas cores pastel do novo visual.
-- Só mexe nas categorias que ainda estão com a cor original; as que você mudou à mão ficam como estão.
update public.categories c
set color = v.nova
from (values
  ('Moradia',              '#ef4444', '#f4a3b5'),
  ('Mercado',              '#f97316', '#ffcfae'),
  ('Transporte',           '#eab308', '#ffe29a'),
  ('Saúde',                '#22c55e', '#a8e0c8'),
  ('Contas fixas',         '#14b8a6', '#b5ddd6'),
  ('Educação',             '#0ea5e9', '#a9cff2'),
  ('Filhos',               '#6366f1', '#a9b8f2'),
  ('Lazer',                '#a855f7', '#c9b6f2'),
  ('Restaurantes',         '#ec4899', '#f4a3c0'),
  ('Compras',              '#f43f5e', '#e7b3e3'),
  ('Assinaturas',          '#8b5cf6', '#d9ccf5'),
  ('Outros',               '#64748b', '#cdbfd0'),
  ('Investimentos',        '#10b981', '#bfe8d6'),
  ('Pagamento de dívidas', '#0ea5e9', '#c5e0f7'),
  ('Salário',              '#16a34a', '#8fd5b6'),
  ('Renda extra',          '#65a30d', '#c9e8a8'),
  ('Outras entradas',      '#0d9488', '#b5ddd6')
) as v(nome, antiga, nova)
where c.name = v.nome and lower(c.color) = v.antiga;
