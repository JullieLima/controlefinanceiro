import type { Account, Category, Debt, Investment, PaymentMethod, Transaction } from './types'
import { dateInMonth, shiftMonth } from './format'

export const sum = (xs: number[]) => xs.reduce((a, b) => a + b, 0)
export const round2 = (v: number) => Math.round(v * 100) / 100

/** Mês de controle de um lançamento (cartão: mês do vencimento da fatura) */
export const refOf = (t: Transaction) => t.ref_date || t.date

/** prefix pode ser 'YYYY-MM' (mês) ou 'YYYY' (ano) */
export const inPeriod = (t: Transaction, prefix: string) => refOf(t).startsWith(prefix)

export interface Summary {
  income: number
  expense: number
  /**
   * Resultado = entradas - saídas do período.
   * Cada mês é fechado dentro de si mesmo: saldo negativo não é carregado para o seguinte.
   */
  result: number
  pendingExpense: number
  pendingIncome: number
}

export function summarize(txs: Transaction[], prefix: string): Summary {
  const list = txs.filter((t) => inPeriod(t, prefix))
  const income = sum(list.filter((t) => t.type === 'income').map((t) => t.amount))
  const expense = sum(list.filter((t) => t.type === 'expense').map((t) => t.amount))
  return {
    income,
    expense,
    result: income - expense,
    pendingExpense: sum(list.filter((t) => t.type === 'expense' && !t.paid).map((t) => t.amount)),
    pendingIncome: sum(list.filter((t) => t.type === 'income' && !t.paid).map((t) => t.amount)),
  }
}

export interface Slice {
  id: string
  name: string
  color: string
  value: number
}

export function spentByCategory(txs: Transaction[], cats: Category[], prefix: string) {
  const map = new Map<string, number>()
  txs
    .filter((t) => t.type === 'expense' && inPeriod(t, prefix))
    .forEach((t) => {
      const k = t.category_id ?? 'none'
      map.set(k, (map.get(k) ?? 0) + t.amount)
    })
  return Array.from(map.entries())
    .map(([id, value]) => {
      const c = cats.find((x) => x.id === id)
      return {
        id,
        name: c?.name ?? 'Sem categoria',
        color: c?.color ?? '#cdbfd0',
        kind: c?.kind ?? null,
        limit: c?.monthly_limit ?? null,
        value,
      }
    })
    .sort((a, b) => b.value - a.value)
}

const METHOD_COLORS = ['#f4a3c0', '#c9b6f2', '#a8e0c8', '#ffcfae', '#a9cff2', '#ffe29a', '#e7b3e3', '#b5ddd6']

export function spentByMethod(txs: Transaction[], methods: PaymentMethod[], prefix: string): Slice[] {
  const map = new Map<string, number>()
  txs
    .filter((t) => t.type === 'expense' && inPeriod(t, prefix))
    .forEach((t) => {
      const k = t.payment_method_id ?? 'none'
      map.set(k, (map.get(k) ?? 0) + t.amount)
    })
  return Array.from(map.entries())
    .map(([id, value], i) => ({
      id,
      name: methods.find((m) => m.id === id)?.name ?? 'Sem forma de pagamento',
      color: METHOD_COLORS[i % METHOD_COLORS.length],
      value,
    }))
    .sort((a, b) => b.value - a.value)
    .map((s, i) => ({ ...s, color: METHOD_COLORS[i % METHOD_COLORS.length] }))
}

/**
 * Regra 50/30/20 calculada automaticamente a partir dos lançamentos do mês.
 * - Metas: 50% da renda para essenciais, 30% para estilo de vida, 20% para o futuro.
 * - Essenciais / estilo de vida = gastos das categorias com essa natureza
 *   (categoria sem natureza conta como estilo de vida).
 * - Futuro = gastos em categorias "poupança/investimento/dívidas" + o que sobrou do mês.
 */
export function budget503020(txs: Transaction[], cats: Category[], ym: string) {
  const s = summarize(txs, ym)
  const spent = spentByCategory(txs, cats, ym)
  const essential = sum(spent.filter((c) => c.kind === 'essential').map((c) => c.value))
  const savingsSpent = sum(spent.filter((c) => c.kind === 'savings').map((c) => c.value))
  const lifestyle = sum(spent.filter((c) => c.kind !== 'essential' && c.kind !== 'savings').map((c) => c.value))
  const leftover = Math.max(0, s.income - s.expense)
  const future = savingsSpent + leftover
  const income = s.income
  return {
    income,
    expense: s.expense,
    result: s.result,
    essential,
    lifestyle,
    savingsSpent,
    leftover,
    future,
    target: { essential: income * 0.5, lifestyle: income * 0.3, future: income * 0.2 },
    pct: {
      essential: income > 0 ? (essential / income) * 100 : 0,
      lifestyle: income > 0 ? (lifestyle / income) * 100 : 0,
      future: income > 0 ? (future / income) * 100 : 0,
    },
    spent,
  }
}

/**
 * Fatura do cartão a que uma compra pertence.
 * Compras feitas depois do dia de fechamento entram na fatura seguinte.
 * Se o vencimento é num dia maior que o fechamento, vence no mesmo mês do fechamento;
 * senão, vence no mês seguinte (ex.: fecha dia 25, vence dia 5).
 */
export function invoiceFor(purchaseISO: string, closingDay: number, dueDay: number) {
  const ym = purchaseISO.slice(0, 7)
  const day = Number(purchaseISO.slice(8, 10))
  const closeMonth = day > closingDay ? shiftMonth(ym, 1) : ym
  const dueMonth = dueDay > closingDay ? closeMonth : shiftMonth(closeMonth, 1)
  return { closeISO: dateInMonth(closeMonth, closingDay), dueISO: dateInMonth(dueMonth, dueDay) }
}

/** Datas de fechamento e vencimento da fatura que vence em determinado mês */
export function invoiceDatesForDueMonth(dueYm: string, closingDay: number, dueDay: number) {
  const closeMonth = dueDay > closingDay ? dueYm : shiftMonth(dueYm, -1)
  return { closeISO: dateInMonth(closeMonth, closingDay), dueISO: dateInMonth(dueYm, dueDay) }
}

/** Saldo atual de cada conta (considera apenas lançamentos pagos) */
export function accountBalance(acc: Account, txs: Transaction[]) {
  const mine = txs.filter((t) => t.account_id === acc.id && t.paid)
  const inc = sum(mine.filter((t) => t.type === 'income').map((t) => t.amount))
  const exp = sum(mine.filter((t) => t.type === 'expense').map((t) => t.amount))
  return acc.initial_balance + inc - exp
}

export const activeDebts = (debts: Debt[]) => debts.filter((d) => d.status !== 'paid')
export const totalDebt = (debts: Debt[]) => sum(activeDebts(debts).map((d) => d.remaining_amount))
export const totalOffers = (debts: Debt[]) =>
  sum(activeDebts(debts).filter((d) => d.offer_amount > 0).map((d) => d.offer_amount))
/** Economia se todas as dívidas com oferta fossem quitadas pelo valor ofertado */
export const totalSavingsWithOffers = (debts: Debt[]) =>
  sum(activeDebts(debts).filter((d) => d.offer_amount > 0).map((d) => d.remaining_amount - d.offer_amount))

export const totalInvested = (inv: Investment[]) => sum(inv.map((i) => i.invested_amount))
export const totalInvestedValue = (inv: Investment[]) => sum(inv.map((i) => i.current_value))

export const INVESTMENT_TYPES: Record<string, string> = {
  reserva: 'Reserva de emergência',
  renda_fixa: 'Renda fixa',
  tesouro: 'Tesouro Direto',
  acoes: 'Ações',
  fiis: 'Fundos imobiliários',
  fundos: 'Fundos de investimento',
  cripto: 'Cripto',
  outros: 'Outros',
}

export const ACCOUNT_TYPES: Record<string, string> = {
  corrente: 'Conta corrente',
  poupanca: 'Poupança',
  carteira: 'Dinheiro / carteira',
  outro: 'Outro',
}

export const PAYMENT_KINDS: Record<string, string> = {
  credit: 'Cartão de crédito',
  debit: 'Cartão de débito',
  pix: 'Pix',
  cash: 'Dinheiro',
  boleto: 'Boleto',
  transfer: 'Transferência',
  other: 'Outro',
}

export const CATEGORY_KINDS: Record<string, string> = {
  essential: 'Essencial (50%)',
  lifestyle: 'Estilo de vida (30%)',
  savings: 'Futuro: poupança, investimento, dívidas (20%)',
}
