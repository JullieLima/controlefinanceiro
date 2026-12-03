import { useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { Bar, BarChart, CartesianGrid, Cell, Legend, Pie, PieChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'
import { useTable } from '../hooks/useTable'
import type { Category, Debt, Goal, Investment, PaymentMethod, Transaction } from '../lib/types'
import { currentYear, money, monthShort, pct } from '../lib/format'
import { activeDebts, spentByCategory, spentByMethod, summarize, totalDebt, totalInvested, totalInvestedValue, totalOffers } from '../lib/finance'
import { PageHeader, Progress, Stat } from '../components/ui'

const kfmt = (v: number) => (Math.abs(v) >= 1000 ? `${Math.round(v / 1000)}k` : String(v))

function PieCard({ title, data }: { title: string; data: { id: string; name: string; value: number; color: string }[] }) {
  const total = data.reduce((a, b) => a + b.value, 0)
  return (
    <div className="card">
      <h3 className="mb-3 text-lg font-semibold text-slate-700">{title}</h3>
      {data.length === 0 ? (
        <p className="text-sm text-slate-500">Sem gastos neste ano.</p>
      ) : (
        <>
          <div className="h-48">
            <ResponsiveContainer>
              <PieChart>
                <Pie data={data} dataKey="value" nameKey="name" innerRadius={45} outerRadius={75} paddingAngle={2}>
                  {data.map((c) => (
                    <Cell key={c.id} fill={c.color} />
                  ))}
                </Pie>
                <Tooltip formatter={(v) => money(Number(v))} />
              </PieChart>
            </ResponsiveContainer>
          </div>
          <ul className="mt-2 space-y-1 text-xs">
            {data.slice(0, 6).map((c) => (
              <li key={c.id} className="flex justify-between gap-2">
                <span className="flex min-w-0 items-center gap-2">
                  <span className="h-2.5 w-2.5 shrink-0 rounded-full" style={{ background: c.color }} />
                  <span className="truncate">{c.name}</span>
                </span>
                <span className="shrink-0">
                  {money(c.value)} · {pct(total ? (c.value / total) * 100 : 0)}
                </span>
              </li>
            ))}
          </ul>
        </>
      )}
    </div>
  )
}

export default function Dashboard() {
  const tx = useTable<Transaction>('transactions', 'date', false)
  const cats = useTable<Category>('categories', 'name', true)
  const methods = useTable<PaymentMethod>('payment_methods', 'created_at', true)
  const debts = useTable<Debt>('debts')
  const goals = useTable<Goal>('goals')
  const inv = useTable<Investment>('investments')

  const [year, setYear] = useState(currentYear())
  const y = String(year)
  const s = summarize(tx.rows, y)

  const months = useMemo(
    () =>
      Array.from({ length: 12 }, (_, i) => {
        const m = summarize(tx.rows, `${y}-${String(i + 1).padStart(2, '0')}`)
        return { name: monthShort(i + 1), Entradas: m.income, Saídas: m.expense, Saldo: m.result }
      }),
    [tx.rows, y],
  )

  const byCat = spentByCategory(tx.rows, cats.rows, y)
  const byMethod = spentByMethod(tx.rows, methods.rows, y)

  const invested = totalInvested(inv.rows)
  const investedValue = totalInvestedValue(inv.rows)
  const gain = investedValue - invested
  const debt = totalDebt(debts.rows)
  const offers = totalOffers(debts.rows)
  const openGoals = goals.rows.filter((g) => g.current_amount < g.target_amount)
  const goalsTarget = goals.rows.reduce((a, g) => a + g.target_amount, 0)
  const goalsSaved = goals.rows.reduce((a, g) => a + Math.min(g.current_amount, g.target_amount), 0)

  return (
    <div>
      <PageHeader
        title="Panorama do ano"
        subtitle="Como está o seu ano financeiro"
        action={
          <div className="inline-flex items-center gap-1 rounded-xl border border-slate-200 bg-white px-1 py-1">
            <button className="btn border-0" onClick={() => setYear(year - 1)} aria-label="Ano anterior">
              ‹
            </button>
            <span className="min-w-[4rem] text-center text-sm font-medium">{year}</span>
            <button className="btn border-0" onClick={() => setYear(year + 1)} aria-label="Próximo ano">
              ›
            </button>
          </div>
        }
      />

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-3">
        <Stat label="Entradas no ano" value={money(s.income)} tone="good" />
        <Stat label="Saídas no ano" value={money(s.expense)} tone="bad" />
        <Stat label="Saldo do ano" value={money(s.result)} tone={s.result >= 0 ? 'good' : 'bad'} hint="entradas − saídas de todos os meses" />
        <div className="card">
          <div className="text-sm font-semibold text-slate-500">Investimentos</div>
          <div className="mt-1 money text-2xl font-semibold">{money(investedValue)}</div>
          <div className={`mt-1 text-xs ${gain >= 0 ? 'text-emerald-600' : 'text-red-600'}`}>
            {gain >= 0 ? '+' : ''}
            {money(gain)} {invested > 0 ? `(${pct((gain / invested) * 100, 1)})` : ''}
          </div>
          <Link to="/investimentos" className="text-xs text-brand-600 underline">
            Ver carteira
          </Link>
        </div>
        <div className="card">
          <div className="text-sm font-semibold text-slate-500">Dívidas negativadas</div>
          <div className={`mt-1 money text-2xl font-semibold ${debt > 0 ? 'text-red-600' : 'text-emerald-600'}`}>{money(debt)}</div>
          <div className="mt-1 text-xs text-slate-500">
            {activeDebts(debts.rows).length} em aberto{offers > 0 ? ` · quitação ofertada: ${money(offers)}` : ''}
          </div>
          <Link to="/dividas" className="text-xs text-brand-600 underline">
            Ver dívidas
          </Link>
        </div>
        <div className="card">
          <div className="text-sm font-semibold text-slate-500">Metas</div>
          <div className="mt-1 money text-2xl font-semibold">
            {money(goalsSaved)} <span className="text-sm font-normal text-slate-500">de {money(goalsTarget)}</span>
          </div>
          <div className="mt-2">
            <Progress value={goalsSaved} max={goalsTarget} danger={false} />
          </div>
          <div className="mt-1 text-xs text-slate-500">{openGoals.length} em andamento</div>
          <Link to="/metas" className="text-xs text-brand-600 underline">
            Ver metas
          </Link>
        </div>
      </div>

      <div className="card mt-4">
        <h3 className="mb-3 text-lg font-semibold text-slate-700">Entradas e saídas por mês</h3>
        <div className="h-72">
          <ResponsiveContainer>
            <BarChart data={months}>
              <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#f3e1e8" />
              <XAxis dataKey="name" fontSize={12} />
              <YAxis fontSize={12} tickFormatter={kfmt} />
              <Tooltip formatter={(v) => money(Number(v))} />
              <Legend formatter={(v) => <span className="text-slate-600">{v}</span>} />
              <Bar dataKey="Entradas" fill="#8fd5b6" radius={[8, 8, 0, 0]} />
              <Bar dataKey="Saídas" fill="#f4a3b5" radius={[8, 8, 0, 0]} />
            </BarChart>
          </ResponsiveContainer>
        </div>
      </div>

      <div className="mt-4 grid gap-4 md:grid-cols-2">
        <PieCard title="Gastos por categoria" data={byCat} />
        <PieCard title="Gastos por forma de pagamento" data={byMethod} />
      </div>

      <div className="card mt-4">
        <h3 className="mb-3 text-lg font-semibold text-slate-700">Saldo mês a mês</h3>
        <div className="grid grid-cols-2 gap-2 min-[420px]:grid-cols-3 sm:grid-cols-4 lg:grid-cols-6">
          {months.map((m) => (
            <div key={m.name} className="rounded-2xl bg-slate-50 p-2.5 text-center">
              <div className="text-xs text-slate-500">{m.name}</div>
              <div className={`money whitespace-nowrap text-sm font-semibold ${m.Saldo < 0 ? 'text-red-600' : m.Saldo > 0 ? 'text-emerald-600' : 'text-slate-400'}`}>
                {m.Entradas === 0 && m.Saídas === 0 ? '—' : money(m.Saldo)}
              </div>
            </div>
          ))}
        </div>
        <p className="mt-2 text-xs text-slate-500">Cada mês é fechado sozinho: um saldo negativo não é levado para o mês seguinte.</p>
      </div>
    </div>
  )
}
