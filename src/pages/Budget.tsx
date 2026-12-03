import { useState } from 'react'
import { Link } from 'react-router-dom'
import { useTable } from '../hooks/useTable'
import type { Category, Transaction } from '../lib/types'
import { currentMonth, money, pct } from '../lib/format'
import { budget503020 } from '../lib/finance'
import { MonthPicker, PageHeader, Progress } from '../components/ui'

export default function Budget() {
  const tx = useTable<Transaction>('transactions', 'date', false)
  const cats = useTable<Category>('categories', 'name', true)
  const [month, setMonth] = useState(currentMonth())

  const b = budget503020(tx.rows, cats.rows, month)

  const groups = [
    {
      key: 'essential' as const,
      title: 'Essenciais',
      share: 50,
      desc: 'Moradia, mercado, saúde, transporte, contas fixas…',
      value: b.essential,
      target: b.target.essential,
      over: b.essential > b.target.essential,
      color: 'bg-sky-500',
      items: b.spent.filter((c) => c.kind === 'essential'),
    },
    {
      key: 'lifestyle' as const,
      title: 'Estilo de vida',
      share: 30,
      desc: 'Lazer, restaurantes, compras, assinaturas…',
      value: b.lifestyle,
      target: b.target.lifestyle,
      over: b.lifestyle > b.target.lifestyle,
      color: 'bg-fuchsia-500',
      items: b.spent.filter((c) => c.kind !== 'essential' && c.kind !== 'savings'),
    },
    {
      key: 'future' as const,
      title: 'Futuro',
      share: 20,
      desc: 'Investimentos, pagamento de dívidas e o que sobrou no mês.',
      value: b.future,
      target: b.target.future,
      over: b.future < b.target.future, // aqui, ficar ABAIXO da meta é o problema
      color: 'bg-emerald-500',
      items: b.spent.filter((c) => c.kind === 'savings'),
    },
  ]

  return (
    <div>
      <PageHeader title="Orçamento 50 / 30 / 20" subtitle="Atualizado automaticamente com os lançamentos do mês" action={<MonthPicker value={month} onChange={setMonth} />} />

      {b.income === 0 ? (
        <div className="card text-sm text-slate-600">
          Ainda não há entradas neste mês. Lance suas entradas em{' '}
          <Link to="/controle" className="text-brand-600 underline">
            Controle financeiro
          </Link>{' '}
          para calcular as metas de cada grupo.
        </div>
      ) : (
        <>
          <div className="mb-4 grid grid-cols-1 gap-3 min-[400px]:grid-cols-2 lg:grid-cols-4">
            <div className="card">
              <div className="text-sm font-semibold text-slate-500">Renda do mês</div>
              <div className="mt-1 money text-xl font-semibold text-emerald-600">{money(b.income)}</div>
            </div>
            <div className="card">
              <div className="text-sm font-semibold text-slate-500">Saídas</div>
              <div className="mt-1 money text-xl font-semibold text-red-600">{money(b.expense)}</div>
            </div>
            <div className="card">
              <div className="text-sm font-semibold text-slate-500">Saldo do mês</div>
              <div className={`mt-1 money text-xl font-semibold ${b.result >= 0 ? 'text-emerald-600' : 'text-red-600'}`}>{money(b.result)}</div>
            </div>
            <div className="card">
              <div className="text-sm font-semibold text-slate-500">Disponível para gastar</div>
              <div className="mt-1 money text-xl font-semibold">{money(Math.max(0, b.income - b.expense))}</div>
            </div>
          </div>

          {/* barra empilhada da renda */}
          <div className="card mb-4">
            <h3 className="mb-3 text-lg font-semibold text-slate-700">Para onde foi a sua renda</h3>
            <div className="flex h-5 w-full overflow-hidden rounded-full bg-slate-100">
              <div className="bg-sky-500" style={{ width: `${Math.min(100, b.pct.essential)}%` }} title="Essenciais" />
              <div className="bg-fuchsia-500" style={{ width: `${Math.min(100 - Math.min(100, b.pct.essential), b.pct.lifestyle)}%` }} title="Estilo de vida" />
              <div
                className="bg-emerald-500"
                style={{ width: `${Math.max(0, Math.min(100 - Math.min(100, b.pct.essential + b.pct.lifestyle), b.pct.future))}%` }}
                title="Futuro"
              />
            </div>
            <div className="mt-2 flex flex-wrap gap-4 text-xs text-slate-600">
              <span className="inline-flex items-center gap-1.5">
                <span className="h-2.5 w-2.5 rounded-full bg-sky-500" />
                Essenciais {pct(b.pct.essential)}
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="h-2.5 w-2.5 rounded-full bg-fuchsia-500" />
                Estilo de vida {pct(b.pct.lifestyle)}
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="h-2.5 w-2.5 rounded-full bg-emerald-500" />
                Futuro {pct(b.pct.future)}
              </span>
            </div>
            {b.result < 0 && <p className="mt-2 text-xs text-red-600">Você gastou {money(-b.result)} acima da renda deste mês. Esse valor fica neste mês, sem passar para o próximo.</p>}
          </div>

          <div className="grid gap-4 lg:grid-cols-3">
            {groups.map((g) => {
              const diff = g.value - g.target
              return (
                <div key={g.key} className="card">
                  <div className="flex items-start justify-between">
                    <div>
                      <div className="font-semibold">
                        {g.title} <span className="text-slate-400">· {g.share}%</span>
                      </div>
                      <div className="text-xs text-slate-500">{g.desc}</div>
                    </div>
                    <span className={`badge ${g.over ? 'bg-red-100 text-red-700' : 'bg-emerald-100 text-emerald-700'}`}>{g.over ? (g.key === 'future' ? 'abaixo' : 'acima') : 'ok'}</span>
                  </div>
                  <div className="mt-3 flex items-end justify-between">
                    <div className="money text-2xl font-semibold">{money(g.value)}</div>
                    <div className="text-right text-xs text-slate-500">
                      meta {money(g.target)}
                      <br />({pct(b.income ? (g.value / b.income) * 100 : 0)} da renda)
                    </div>
                  </div>
                  <div className="mt-2">
                    <Progress value={g.value} max={g.target} danger={g.over} />
                  </div>
                  <p className="mt-2 text-xs text-slate-600">
                    {g.key === 'future'
                      ? diff >= 0
                        ? `Você passou da meta em ${money(diff)}.`
                        : `Faltam ${money(-diff)} para chegar aos 20%.`
                      : diff > 0
                        ? `${money(diff)} acima da meta de ${g.share}%.`
                        : `Ainda cabem ${money(-diff)} dentro dos ${g.share}%.`}
                  </p>
                  {g.items.length > 0 && (
                    <ul className="mt-3 space-y-1 border-t border-slate-100 pt-2 text-xs">
                      {g.items.map((c) => (
                        <li key={c.id} className="flex justify-between">
                          <span className="flex items-center gap-2">
                            <span className="h-2 w-2 rounded-full" style={{ background: c.color }} />
                            {c.name}
                          </span>
                          <span>{money(c.value)}</span>
                        </li>
                      ))}
                      {g.key === 'future' && b.leftover > 0 && (
                        <li className="flex justify-between text-emerald-700">
                          <span>Sobra do mês</span>
                          <span>{money(b.leftover)}</span>
                        </li>
                      )}
                    </ul>
                  )}
                  {g.key === 'future' && g.items.length === 0 && b.leftover > 0 && <p className="mt-3 border-t border-slate-100 pt-2 text-xs text-emerald-700">Sobra do mês: {money(b.leftover)}</p>}
                </div>
              )
            })}
          </div>

          <p className="mt-4 text-xs text-slate-500">
            A natureza de cada categoria (50/30/20) é definida em{' '}
            <Link to="/configuracoes" className="text-brand-600 underline">
              Configurações → Categorias
            </Link>
            . Categorias sem grupo contam como estilo de vida.
          </p>
        </>
      )}
    </div>
  )
}
