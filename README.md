# 💸 Meu Financeiro

Sistema de controle financeiro pessoal e de investimentos.
**Stack:** React + Vite + TypeScript + Tailwind · Supabase (banco + login) · Netlify (hospedagem).

## Telas

| Menu | Para quê |
|---|---|
| **Início** | Panorama do **ano**: entradas, saídas, saldo do ano, investimentos, dívidas e metas; gráfico de entradas × saídas por mês; gastos por categoria e por forma de pagamento |
| **Controle** | Onde você lança tudo no mês. Painel com entradas, saídas e saldo do mês; listas separadas de **Entradas**, **Contas fixas**, **Cartões de crédito** (uma fatura por cartão, com fechamento e vencimento) e **Débito/Pix/outros**. Cada linha mostra nome, categoria, forma de pagamento e parcelas (ex.: 3/10), com editar e excluir individuais |
| **Orçamento** | Método 50/30/20 calculado sozinho a partir dos lançamentos do mês |
| **Dívidas** | Dívidas negativadas com o **valor ofertado para quitar** (ex.: Nubank oferta R$ 200), desconto, histórico de ofertas e registro de quitação |
| **Metas** | Valor, prazo e quanto guardar por mês (igual à versão anterior) |
| **Investimentos** | Cotações ao vivo, variação do dia, evolução da carteira, rentabilidade por investimento e distribuição |
| **Insights** | Recomendações automáticas (50/30/20, reserva, ofertas de dívidas, limites) |
| **Configurações** | Formas de pagamento e **cartões** (fechamento, vencimento, limite), categorias (com o grupo 50/30/20 e limite mensal) e contas bancárias |

### Regras importantes
- **Saldo do mês:** é entradas − saídas **daquele mês**. Saldo negativo não é levado para o mês seguinte.
- **Cartão de crédito:** a compra entra na fatura conforme o fechamento. Comprou depois do dia de fechamento → vai para a fatura seguinte. O lançamento aparece no mês em que a **fatura vence**.
- **Parcelas:** ao lançar “10x”, o app cria as 10 parcelas, uma por mês (cartão: uma por fatura). Editar ou excluir mexe só na parcela escolhida.
- **Repetir:** para salário, aluguel e assinaturas, use “Repetir nos próximos meses”.
- **50/30/20:** cada categoria de gasto tem um grupo (essencial 50%, estilo de vida 30%, futuro 20%). O grupo “futuro” soma investimentos, pagamento de dívidas e a sobra do mês. Categoria sem grupo conta como estilo de vida.

---

## 1. Rodar no VSCode

Requisitos: [Node.js 20+](https://nodejs.org) e VSCode.

```bash
cd controle-financeiro
npm install
cp .env.example .env.local     # depois preencha (passo 2)
npm run dev                    # abre em http://localhost:5173
```

## 2. Configurar o Supabase

1. Crie um projeto em <https://supabase.com>.
2. **SQL Editor → New query**, e rode **nesta ordem**:
   1. `supabase/migrations/001_schema.sql`
   2. `supabase/migrations/002_v2.sql`

   > Se você já tinha rodado o 001 antes, rode **só o 002**. Ele adiciona o que é novo e mantém seus dados.
3. Em **Project Settings → API Keys**, copie a **URL do projeto** e a chave **pública** (`sb_publishable_...` ou `anon public`) para o `.env.local`. Nunca use a chave secret/service_role.
4. (Opcional) **Authentication → Providers → Email**: desligue *Confirm email* para entrar logo após criar a conta.

## 3. Cotações em tempo real (opcional)

As cotações vêm da [brapi.dev](https://brapi.dev) (ações, FIIs e ETFs da B3).

1. Crie uma conta gratuita na brapi.dev e gere um token.
2. Coloque em `VITE_BRAPI_TOKEN` no `.env.local` (e no Netlify).
3. Em **Investimentos**, cadastre o ativo com **ticker** (ex.: `MXRF11`), quantidade e preço médio.

**Limites do plano gratuito:** dados com cerca de 30 minutos de atraso, 15.000 requisições por mês e 1 ativo por requisição. Por isso o app atualiza ao abrir a página, no botão “Atualizar cotações” e a cada 30 minutos com a página aberta. Não inclui cripto nem câmbio.

**Sem ticker:** CDB, Tesouro e fundos abertos não têm cotação nessa fonte. Para esses, use “Atualizar valor” quando quiser.

A evolução da carteira é montada com um registro por dia, salvo quando você abre a página de Investimentos. O gráfico aparece a partir do segundo dia.

> O token fica no navegador (variável `VITE_`). Use o token gratuito apenas para isso e não reutilize em outros lugares.

## 4. Publicar no Netlify

1. Suba o projeto para o GitHub (`.env.local` já está no `.gitignore`).
2. No Netlify: **Add new site → Import an existing project**. O `netlify.toml` já define build e rotas.
3. **Site configuration → Environment variables**: `VITE_SUPABASE_URL`, `VITE_SUPABASE_ANON_KEY` e `VITE_BRAPI_TOKEN`.
4. Deploy. Depois, no Supabase, **Authentication → URL Configuration**: coloque a URL do Netlify em *Site URL*.

## Primeiros passos no app

1. **Configurações → Formas de pagamento:** cadastre seus cartões com dia de fechamento e vencimento.
2. **Configurações → Categorias:** ajuste as categorias e o grupo 50/30/20 de cada uma.
3. **Controle:** lance as entradas do mês e os gastos.

## Estrutura

```
supabase/migrations/001_schema.sql   tabelas base + RLS
supabase/migrations/002_v2.sql       formas de pagamento, parcelas, ofertas, snapshots
src/lib/finance.ts                   cálculos (resumo, 50/30/20, faturas)
src/lib/quotes.ts                    cotações (brapi.dev)
src/pages/*                          uma tela por arquivo
```
