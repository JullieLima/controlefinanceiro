import { useState } from 'react'
import { useTable } from '../hooks/useTable'
import type { Category, Debt, Investment, Transaction } from '../lib/types'
import { currentMonth, money, pct, shiftMonth } from '../lib/format'
import { activeDebts, budget503020, sum, summarize, totalOffers, totalSavingsWithOffers } from '../lib/finance'
import { MonthPicker, PageHeader } from '../components/ui'
import { Icon, type IconName } from '../components/Icon'

type Tone = 'good' | 'warn' | 'bad' | 'info'
interface Tip {
  tone: Tone
  title: string
  text: string
}

const toneCls: Record<Tone, string> = {
  good: 'border-emerald-200 bg-emerald-50 text-emerald-800',
  warn: 'border-amber-200 bg-amber-50 text-amber-800',
  bad: 'border-red-200 bg-red-50 text-red-800',
  info: 'border-sky-200 bg-sky-50 text-sky-800',
}
const toneIcon: Record<Tone, IconName> = { good: 'check-circle', warn: 'alert', bad: 'alert-circle', info: 'sparkles' }

export default function Insights() {
  const tx = useTable<Transaction>('transactions', 'date', false)
  const cats = useTable<Category>('categories', 'name', true)
  const debts = useTable<Debt>('debts')
  const inv = useTable<Investment>('investments')
  const [month, setMonth] = useState(currentMonth())

  const b = budget503020(tx.rows, cats.rows, month)
  const s = summarize(tx.rows, month)
  const prev = summarize(tx.rows, shiftMonth(month, -1))

  const avgExpense = sum([0, 1, 2].map((i) => summarize(tx.rows, shiftMonth(month, -i)).expense)) / 3
  const reserve = sum(inv.rows.filter((i) => i.type === 'reserva').map((i) => i.current_value))
  const reserveMonths = avgExpense > 0 ? reserve / avgExpense : 0
  const savingsRate = b.income > 0 ? (b.result / b.income) * 100 : 0
  const open = activeDebts(debts.rows)
  const noOffer = open.filter((d) => !(d.offer_amount > 0))
  const withOffer = open.filter((d) => d.offer_amount > 0)

  const tips: Tip[] = []

  if (b.income === 0 && s.expense === 0) {
    tips.push({ tone: 'info', title: 'Comece pelos lançamentos', text: 'Registre suas entradas e gastos deste mês em Controle financeiro para ver as análises.' })
  } else {
    if (b.result < 0) {
      tips.push({
        tone: 'bad',
        title: 'Mês no vermelho',
        text: `Você gastou ${money(-b.result)} a mais do que recebeu. Esse valor fica neste mês, sem entrar na conta do próximo. Comece cortando estilo de vida (${money(b.lifestyle)}) antes de mexer nos essenciais.`,
      })
    } else if (b.income > 0 && savingsRate >= 20) {
      tips.push({ tone: 'good', title: 'Ótima taxa de poupança', text: `Você guardou ${pct(savingsRate)} da renda do mês (${money(b.result)}).` })
    } else if (b.result > 0 && b.income > 0) {
      tips.push({ tone: 'warn', title: 'Sobrou pouco', text: `Taxa de poupança de ${pct(savingsRate)}. A referência saudável é 20% ou mais da renda.` })
    }

    if (b.income > 0) {
      if (b.essential > b.target.essential) tips.push({ tone: 'warn', title: 'Essenciais acima de 50%', text: `Gastos essenciais usaram ${pct(b.pct.essential)} da renda (${money(b.essential - b.target.essential)} acima da meta). Revise moradia, contas fixas e mercado.` })
      if (b.lifestyle > b.target.lifestyle) tips.push({ tone: 'warn', title: 'Estilo de vida acima de 30%', text: `Lazer, compras e afins consumiram ${pct(b.pct.lifestyle)} da renda (${money(b.lifestyle - b.target.lifestyle)} acima da meta). Aqui costuma estar o corte mais fácil.` })
      if (b.future < b.target.future) tips.push({ tone: 'info', title: 'Futuro abaixo de 20%', text: `Faltam ${money(b.target.future - b.future)} para a meta de 20% em investimentos, dívidas e sobra.` })
    }

    if (prev.expense > 0) {
      const diff = ((s.expense - prev.expense) / prev.expense) * 100
      if (diff > 15) tips.push({ tone: 'warn', title: 'Saídas subiram', text: `As saídas estão ${pct(diff)} maiores que no mês anterior (${money(prev.expense)} → ${money(s.expense)}).` })
      else if (diff < -10) tips.push({ tone: 'good', title: 'Saídas caíram', text: `Você gastou ${pct(-diff)} menos que no mês anterior. Continue assim!` })
    }

    b.spent
      .filter((c) => c.limit && c.value > c.limit)
      .forEach((c) => tips.push({ tone: 'bad', title: `Limite estourado: ${c.name}`, text: `Gasto de ${money(c.value)} para um limite de ${money(c.limit ?? 0)}.` }))

    if (b.spent[0] && s.expense > 0 && b.spent[0].value / s.expense > 0.4) {
      tips.push({ tone: 'info', title: `${b.spent[0].name} concentra seus gastos`, text: `Essa categoria é ${pct((b.spent[0].value / s.expense) * 100)} de tudo o que você gastou no mês.` })
    }

    if (s.pendingExpense > 0) tips.push({ tone: 'info', title: 'Contas a pagar', text: `Ainda há ${money(s.pendingExpense)} pendentes neste mês.` })
  }

  // dívidas negativadas
  if (open.length > 0) {
    if (withOffer.length > 0) {
      tips.push({
        tone: 'good',
        title: 'Ofertas de quitação',
        text: `Quitando tudo pelas ofertas você paga ${money(totalOffers(debts.rows))} e economiza ${money(totalSavingsWithOffers(debts.rows))} sobre o valor das dívidas.`,
      })
      const best = [...withOffer].sort((a, b) => b.remaining_amount - b.offer_amount - (a.remaining_amount - a.offer_amount))[0]
      if (best && withOffer.length > 1) tips.push({ tone: 'info', title: 'Maior desconto', text: `“${best.name}” tem o melhor desconto: ${money(best.remaining_amount - best.offer_amount)} a menos que o valor da dívida.` })
      const cheapest = [...withOffer].sort((a, b) => a.offer_amount - b.offer_amount)[0]
      if (cheapest && withOffer.length > 1) tips.push({ tone: 'info', title: 'Comece pelas menores', text: `Quitar primeiro as ofertas menores (ex.: “${cheapest.name}” por ${money(cheapest.offer_amount)}) limpa o nome em mais frentes com menos dinheiro.` })
      if (b.result > 0) {
        const fits = withOffer.filter((d) => d.offer_amount <= b.result)
        if (fits.length > 0) tips.push({ tone: 'good', title: 'Dá para quitar este mês', text: `A sobra de ${money(b.result)} cobre a oferta de: ${fits.map((d) => `${d.name} (${money(d.offer_amount)})`).join(', ')}.` })
      }
    }
    if (noOffer.length > 0) tips.push({ tone: 'info', title: 'Consulte ofertas', text: `${noOffer.length} ${noOffer.length === 1 ? 'dívida ainda está' : 'dívidas ainda estão'} sem oferta de quitação: ${noOffer.map((d) => d.name).join(', ')}.` })
  }

  if (avgExpense > 0) {
    if (reserveMonths >= 6) tips.push({ tone: 'good', title: 'Reserva de emergência completa', text: `Sua reserva cobre ${reserveMonths.toFixed(1).replace('.', ',')} meses de gastos.` })
    else
      tips.push({
        tone: reserveMonths < 3 ? 'warn' : 'info',
        title: 'Reserva de emergência',
        text: `Hoje ela cobre ${reserveMonths.toFixed(1).replace('.', ',')} meses de gastos. Meta: 6 meses (${money(avgExpense * 6)}). Cadastre um investimento do tipo “Reserva de emergência” para acompanhar.`,
      })
  }

  return (
    <div>
      <PageHeader title="Insights" subtitle="Onde você pode melhorar" action={<MonthPicker value={month} onChange={setMonth} />} />
      <div className="space-y-2">
        {tips.length === 0 ? (
          <div className="card text-sm text-slate-500">Tudo em ordem por aqui.</div>
        ) : (
          tips.map((t, i) => (
            <div key={i} className={`rounded-2xl border p-3.5 text-sm ${toneCls[t.tone]}`}>
              <div className="flex items-center gap-1.5 font-semibold">
                <Icon name={toneIcon[t.tone]} size={16} />
                {t.title}
              </div>
              <div className="mt-0.5">{t.text}</div>
            </div>
          ))
        )}
      </div>
    </div>
  )
}
