import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { Bar, BarChart, CartesianGrid, Cell, Legend, Line, LineChart, Pie, PieChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'
import { useTable } from '../hooks/useTable'
import { supabase } from '../lib/supabase'
import type { Investment, Snapshot } from '../lib/types'
import { dayMonthBR, money, pct, todayISO } from '../lib/format'
import { INVESTMENT_TYPES, round2, sum } from '../lib/finance'
import { fetchQuotes, hasQuoteToken, type Quote } from '../lib/quotes'
import { Empty, Field, Modal, numberInput, PageHeader, Stat } from '../components/ui'
import { Icon } from '../components/Icon'

const COLORS = ['#f4a3c0', '#c9b6f2', '#a8e0c8', '#ffcfae', '#a9cff2', '#ffe29a', '#e7b3e3', '#b5ddd6']
const REFRESH_MS = 30 * 60 * 1000 // o plano gratuito atualiza a cada ~30 min

interface Form {
  id?: string
  name: string
  type: string
  institution: string
  ticker: string
  quantity: string
  avg_price: string
  invested_amount: string
  current_value: string
}

const blank: Form = { name: '', type: 'acoes', institution: '', ticker: '', quantity: '', avg_price: '', invested_amount: '', current_value: '' }

type Move = { inv: Investment; kind: 'aporte' | 'resgate'; amount: string; qty: string; price: string }

const sign = (v: number) => (v >= 0 ? '+' : '')

export default function Investments() {
  const inv = useTable<Investment>('investments', 'created_at', false)
  const snaps = useTable<Snapshot>('investment_snapshots', 'date', true)

  const [form, setForm] = useState<Form | null>(null)
  const [move, setMove] = useState<Move | null>(null)
  const [value, setValue] = useState<{ inv: Investment; amount: string } | null>(null)

  const [quotes, setQuotes] = useState<Record<string, Quote>>({})
  const [errors, setErrors] = useState<Record<string, string>>({})
  const [updating, setUpdating] = useState(false)
  const [updatedAt, setUpdatedAt] = useState<Date | null>(null)

  const tickerKey = inv.rows
    .map((i) => i.ticker ?? '')
    .filter(Boolean)
    .sort()
    .join(',')

  // valor "ao vivo" de cada investimento (quantidade × cotação, quando há ticker)
  const live = useCallback(
    (i: Investment, q: Record<string, Quote>) => {
      const quote = i.ticker ? q[i.ticker.toUpperCase()] : undefined
      return quote && i.quantity ? round2(i.quantity * quote.price) : i.current_value
    },
    [],
  )

  const rowsRef = useRef(inv.rows)
  rowsRef.current = inv.rows

  const refresh = useCallback(async () => {
    setUpdating(true)
    const rows = rowsRef.current
    const tickers = rows.map((i) => i.ticker ?? '').filter(Boolean)
    let q: Record<string, Quote> = {}
    if (tickers.length > 0) {
      const res = await fetchQuotes(tickers)
      q = res.quotes
      setQuotes(res.quotes)
      setErrors(res.errors)
      // grava o valor atualizado no banco para o Início refletir
      const updates = rows.filter((i) => i.ticker && i.quantity && q[i.ticker.toUpperCase()])
      await Promise.all(
        updates.map(async (i) => {
          const v = live(i, q)
          if (Math.abs(v - i.current_value) > 0.004) await supabase.from('investments').update({ current_value: v }).eq('id', i.id)
        }),
      )
      if (updates.length > 0) await inv.reload()
    }
    // snapshot diário para o gráfico de evolução
    if (rows.length > 0) {
      await supabase.from('investment_snapshots').upsert(
        {
          date: todayISO(),
          total_invested: round2(sum(rows.map((i) => i.invested_amount))),
          total_value: round2(sum(rows.map((i) => live(i, q)))),
        },
        { onConflict: 'user_id,date' },
      )
      await snaps.reload()
    }
    setUpdatedAt(new Date())
    setUpdating(false)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [live])

  useEffect(() => {
    if (inv.loading) return
    refresh()
    const id = setInterval(refresh, REFRESH_MS)
    return () => clearInterval(id)
    // refaz quando a lista de tickers muda
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [inv.loading, tickerKey, refresh])

  // ---------- totais ----------
  const invested = sum(inv.rows.map((i) => i.invested_amount))
  const current = sum(inv.rows.map((i) => live(i, quotes)))
  const gain = current - invested
  const gainPct = invested > 0 ? (gain / invested) * 100 : 0
  const dayChange = sum(
    inv.rows.map((i) => {
      const q = i.ticker ? quotes[i.ticker.toUpperCase()] : undefined
      return q && i.quantity ? q.change * i.quantity : 0
    }),
  )
  const dayBase = current - dayChange
  const dayPct = dayBase > 0 ? (dayChange / dayBase) * 100 : 0
  const hasLive = Object.keys(quotes).length > 0

  const byType = useMemo(
    () =>
      Object.entries(
        inv.rows.reduce<Record<string, number>>((acc, i) => {
          acc[i.type] = (acc[i.type] ?? 0) + live(i, quotes)
          return acc
        }, {}),
      )
        .map(([k, v]) => ({ name: INVESTMENT_TYPES[k] ?? k, value: v }))
        .filter((x) => x.value > 0),
    [inv.rows, quotes, live],
  )

  const profitability = inv.rows
    .filter((i) => i.invested_amount > 0)
    .map((i) => ({ name: i.ticker || i.name, Rentabilidade: round2(((live(i, quotes) - i.invested_amount) / i.invested_amount) * 100) }))
    .sort((a, b) => b.Rentabilidade - a.Rentabilidade)

  const evolution = snaps.rows.map((s) => ({ name: dayMonthBR(s.date), Investido: s.total_invested, 'Valor atual': s.total_value }))

  // ---------- ações ----------
  const save = async () => {
    if (!form || !form.name.trim()) return alert('Dê um nome para o investimento.')
    const ticker = form.ticker.trim().toUpperCase() || null
    const qty = numberInput(form.quantity)
    const avg = numberInput(form.avg_price)
    let investedAmount = numberInput(form.invested_amount)
    if (!investedAmount && qty > 0 && avg > 0) investedAmount = round2(qty * avg)
    const payload = {
      name: form.name.trim(),
      type: form.type,
      institution: form.institution.trim(),
      ticker,
      quantity: ticker && qty > 0 ? qty : null,
      avg_price: ticker && avg > 0 ? avg : null,
      invested_amount: investedAmount,
      current_value: form.current_value === '' ? investedAmount : numberInput(form.current_value),
    }
    const ok = form.id ? await inv.update(form.id, payload) : await inv.insert(payload)
    if (ok) setForm(null)
  }

  const openMove = (i: Investment, kind: 'aporte' | 'resgate') => {
    const q = i.ticker ? quotes[i.ticker.toUpperCase()] : undefined
    setMove({ inv: i, kind, amount: '', qty: '', price: q ? String(q.price) : '' })
  }

  const doMove = async () => {
    if (!move) return
    const i = move.inv
    const isBuy = move.kind === 'aporte'
    let patch: Record<string, unknown>
    let movementAmount: number

    if (i.ticker && i.quantity) {
      const dq = numberInput(move.qty)
      const price = numberInput(move.price)
      if (dq <= 0 || price <= 0) return alert('Informe a quantidade e o preço.')
      const avg = i.invested_amount / i.quantity
      if (!isBuy && dq > i.quantity) return alert('Você não tem essa quantidade.')
      const newQty = isBuy ? i.quantity + dq : i.quantity - dq
      const newInvested = isBuy ? i.invested_amount + dq * price : i.invested_amount - dq * avg
      movementAmount = round2(dq * price)
      patch = {
        quantity: newQty,
        invested_amount: round2(Math.max(0, newInvested)),
        avg_price: newQty > 0 ? round2(Math.max(0, newInvested) / newQty) : null,
        current_value: round2(newQty * price),
      }
    } else {
      const v = numberInput(move.amount)
      if (v <= 0) return alert('Informe um valor maior que zero.')
      const s = isBuy ? 1 : -1
      movementAmount = v
      patch = { invested_amount: round2(Math.max(0, i.invested_amount + s * v)), current_value: round2(Math.max(0, i.current_value + s * v)) }
    }

    const { error } = await supabase.from('investment_movements').insert({ investment_id: i.id, kind: move.kind, amount: movementAmount, date: todayISO() })
    if (error) return alert('Erro: ' + error.message)
    if (await inv.update(i.id, patch)) setMove(null)
  }

  const updateValue = async () => {
    if (!value) return
    const v = numberInput(value.amount)
    if (await inv.update(value.inv.id, { current_value: v })) setValue(null)
  }

  return (
    <div>
      <PageHeader
        title="Investimentos"
        subtitle="Carteira com cotações atualizadas"
        action={
          <div className="flex flex-wrap gap-2">
            <button className="btn flex-1 sm:flex-none" onClick={refresh} disabled={updating}>
              <Icon name="refresh" size={16} />
              {updating ? 'Atualizando…' : 'Atualizar cotações'}
            </button>
            <button className="btn btn-primary flex-1 sm:flex-none" onClick={() => setForm(blank)}>
              + Novo investimento
            </button>
          </div>
        }
      />

      {!hasQuoteToken && (
        <div className="mb-4 rounded-xl border border-amber-200 bg-amber-50 p-3 text-sm text-amber-800">
          Para cotações ao vivo, crie um token gratuito em brapi.dev e coloque em <code>VITE_BRAPI_TOKEN</code> (veja o README). Sem token, só funcionam PETR4, VALE3, MGLU3 e ITUB4.
        </div>
      )}
      {Object.keys(errors).length > 0 && (
        <div className="mb-4 rounded-xl border border-red-200 bg-red-50 p-3 text-sm text-red-700">
          Não consegui cotar: {Object.entries(errors).map(([t, e]) => `${t} (${e})`).join(', ')}. Para esses, o valor atual continua o último salvo.
        </div>
      )}

      <div className="mb-1 grid grid-cols-1 gap-3 min-[400px]:grid-cols-2 lg:grid-cols-4">
        <Stat label="Total investido" value={money(invested)} />
        <Stat label="Valor atual" value={money(current)} />
        <Stat label="Rentabilidade" value={`${money(gain)}`} tone={gain >= 0 ? 'good' : 'bad'} hint={invested > 0 ? `${sign(gainPct)}${pct(gainPct, 2)} sobre o investido` : undefined} />
        <Stat
          label="Variação de hoje"
          value={hasLive ? `${sign(dayChange)}${money(dayChange)}` : '—'}
          tone={!hasLive ? 'default' : dayChange >= 0 ? 'good' : 'bad'}
          hint={hasLive ? `${sign(dayPct)}${pct(dayPct, 2)}` : 'só para ativos com ticker'}
        />
      </div>
      <p className="mb-4 text-xs text-slate-500">
        {updatedAt ? `Atualizado às ${updatedAt.toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' })}` : 'Aguardando atualização'} · cotações com cerca de 30 min de atraso (plano gratuito) · renova sozinho a cada 30 min com a página aberta.
      </p>

      {inv.rows.length === 0 ? (
        <Empty>Nenhum investimento cadastrado ainda.</Empty>
      ) : (
        <>
          <div className="grid gap-4 lg:grid-cols-3">
            <div className="card lg:col-span-2">
              <h3 className="mb-3 text-lg font-semibold text-slate-700">Evolução da carteira</h3>
              {evolution.length < 2 ? (
                <p className="text-sm text-slate-500">O gráfico aparece a partir do segundo dia de uso: o app guarda um registro por dia sempre que você abre esta página.</p>
              ) : (
                <div className="h-64">
                  <ResponsiveContainer>
                    <LineChart data={evolution}>
                      <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#f3e1e8" />
                      <XAxis dataKey="name" fontSize={12} />
                      <YAxis fontSize={12} domain={['auto', 'auto']} tickFormatter={(v) => (Math.abs(v) >= 1000 ? `${Math.round(v / 1000)}k` : String(v))} />
                      <Tooltip formatter={(v) => money(Number(v))} />
                      <Legend formatter={(v) => <span className="text-slate-600">{v}</span>} />
                      <Line type="monotone" dataKey="Investido" stroke="#c9b6f2" strokeWidth={3} dot={false} />
                      <Line type="monotone" dataKey="Valor atual" stroke="#e57aa0" strokeWidth={3} dot={false} />
                    </LineChart>
                  </ResponsiveContainer>
                </div>
              )}
            </div>

            <div className="card">
              <h3 className="mb-2 text-lg font-semibold text-slate-700">Distribuição</h3>
              <div className="h-44">
                <ResponsiveContainer>
                  <PieChart>
                    <Pie data={byType} dataKey="value" nameKey="name" innerRadius={40} outerRadius={70} paddingAngle={2}>
                      {byType.map((_, idx) => (
                        <Cell key={idx} fill={COLORS[idx % COLORS.length]} />
                      ))}
                    </Pie>
                    <Tooltip formatter={(v) => money(Number(v))} />
                  </PieChart>
                </ResponsiveContainer>
              </div>
              <ul className="mt-2 space-y-1 text-xs">
                {byType.map((b, idx) => (
                  <li key={b.name} className="flex items-center justify-between">
                    <span className="flex items-center gap-2">
                      <span className="h-2.5 w-2.5 rounded-full" style={{ background: COLORS[idx % COLORS.length] }} />
                      {b.name}
                    </span>
                    <span>{current > 0 ? pct((b.value / current) * 100) : '0%'}</span>
                  </li>
                ))}
              </ul>
            </div>
          </div>

          {profitability.length > 0 && (
            <div className="card mt-4">
              <h3 className="mb-3 text-lg font-semibold text-slate-700">Rentabilidade por investimento (%)</h3>
              <div style={{ height: Math.max(160, profitability.length * 38) }}>
                <ResponsiveContainer>
                  <BarChart data={profitability} layout="vertical" margin={{ left: 10 }}>
                    <CartesianGrid strokeDasharray="3 3" horizontal={false} stroke="#f3e1e8" />
                    <XAxis type="number" fontSize={12} tickFormatter={(v) => `${v}%`} />
                    <YAxis type="category" dataKey="name" fontSize={12} width={90} />
                    <Tooltip formatter={(v) => `${Number(v).toFixed(2).replace('.', ',')}%`} />
                    <Bar dataKey="Rentabilidade" radius={[0, 4, 4, 0]}>
                      {profitability.map((p) => (
                        <Cell key={p.name} fill={p.Rentabilidade >= 0 ? '#9bdcbf' : '#f4a3b5'} />
                      ))}
                    </Bar>
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </div>
          )}

          <div className="mt-4 space-y-3">
            {inv.rows.map((i) => {
              const q = i.ticker ? quotes[i.ticker.toUpperCase()] : undefined
              const val = live(i, quotes)
              const g = val - i.invested_amount
              return (
                <div key={i.id} className="card">
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-2 font-semibold">
                        {i.name}
                        {i.ticker && <span className="badge bg-indigo-100 text-indigo-700">{i.ticker}</span>}
                      </div>
                      <div className="text-xs text-slate-500">
                        {INVESTMENT_TYPES[i.type] ?? i.type}
                        {i.institution ? ` · ${i.institution}` : ''}
                        {i.ticker && i.quantity ? ` · ${i.quantity} cotas/ações` : ''}
                      </div>
                      {q && (
                        <div className="mt-1 text-xs">
                          Cotação {money(q.price)}{' '}
                          <span className={`font-semibold ${q.changePct >= 0 ? 'text-emerald-600' : 'text-red-600'}`}>
                            {q.changePct >= 0 ? '▲' : '▼'} {sign(q.changePct)}
                            {q.changePct.toFixed(2).replace('.', ',')}% hoje
                          </span>
                        </div>
                      )}
                      {i.ticker && !q && updating && <div className="mt-1 text-xs text-slate-400">buscando cotação…</div>}
                    </div>
                    <div className="shrink-0 text-right">
                      <div className="money font-semibold">{money(val)}</div>
                      <div className={`text-xs ${g >= 0 ? 'text-emerald-600' : 'text-red-600'}`}>
                        {sign(g)}
                        {money(g)} {i.invested_amount > 0 ? `(${sign(g)}${pct((g / i.invested_amount) * 100, 1)})` : ''}
                      </div>
                    </div>
                  </div>
                  <div className="mt-3 flex flex-wrap gap-2">
                    <button className="btn btn-primary" onClick={() => openMove(i, 'aporte')}>
                      {i.ticker && i.quantity ? '+ Comprar' : '+ Aporte'}
                    </button>
                    <button className="btn" onClick={() => openMove(i, 'resgate')}>
                      {i.ticker && i.quantity ? 'Vender' : 'Resgate'}
                    </button>
                    {!(i.ticker && i.quantity) && (
                      <button className="btn" onClick={() => setValue({ inv: i, amount: String(i.current_value) })}>
                        Atualizar valor
                      </button>
                    )}
                    <button
                      className="btn"
                      onClick={() =>
                        setForm({
                          id: i.id,
                          name: i.name,
                          type: i.type,
                          institution: i.institution,
                          ticker: i.ticker ?? '',
                          quantity: i.quantity ? String(i.quantity) : '',
                          avg_price: i.avg_price ? String(i.avg_price) : '',
                          invested_amount: String(i.invested_amount),
                          current_value: String(i.current_value),
                        })
                      }
                    >
                      Editar
                    </button>
                    <button className="btn btn-danger" onClick={() => confirm('Excluir investimento?') && inv.remove(i.id)}>
                      Excluir
                    </button>
                  </div>
                </div>
              )
            })}
          </div>
        </>
      )}

      <Modal open={!!form} onClose={() => setForm(null)} title={form?.id ? 'Editar investimento' : 'Novo investimento'}>
        {form && (
          <div className="space-y-3">
            <Field label="Nome">
              <input className="input" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} placeholder="Ex.: Fundo imobiliário XPML11, CDB 110% CDI" />
            </Field>
            <Field label="Tipo">
              <select className="input" value={form.type} onChange={(e) => setForm({ ...form, type: e.target.value })}>
                {Object.entries(INVESTMENT_TYPES).map(([k, v]) => (
                  <option key={k} value={k}>
                    {v}
                  </option>
                ))}
              </select>
            </Field>
            <Field label="Instituição / corretora">
              <input className="input" value={form.institution} onChange={(e) => setForm({ ...form, institution: e.target.value })} />
            </Field>

            <div className="rounded-xl bg-indigo-50 p-3">
              <p className="mb-2 text-xs text-indigo-700">Ação, FII ou ETF da B3? Informe o ticker e a quantidade para cotação automática. Renda fixa e fundos abertos ficam sem ticker.</p>
              <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
                <Field label="Ticker">
                  <input className="input" value={form.ticker} onChange={(e) => setForm({ ...form, ticker: e.target.value.toUpperCase() })} placeholder="MXRF11" />
                </Field>
                <Field label="Quantidade">
                  <input className="input" inputMode="decimal" value={form.quantity} onChange={(e) => setForm({ ...form, quantity: e.target.value })} />
                </Field>
                <Field label="Preço médio">
                  <input className="input" inputMode="decimal" value={form.avg_price} onChange={(e) => setForm({ ...form, avg_price: e.target.value })} />
                </Field>
              </div>
            </div>

            <div className="grid grid-cols-1 gap-3 min-[400px]:grid-cols-2">
              <Field label="Valor investido (R$)">
                <input className="input" inputMode="decimal" value={form.invested_amount} onChange={(e) => setForm({ ...form, invested_amount: e.target.value })} placeholder={form.ticker ? 'quantidade × preço médio' : ''} />
              </Field>
              {!form.ticker && (
                <Field label="Valor atual (R$)">
                  <input className="input" inputMode="decimal" value={form.current_value} onChange={(e) => setForm({ ...form, current_value: e.target.value })} placeholder="igual ao investido" />
                </Field>
              )}
            </div>
            <button className="btn btn-primary w-full" onClick={save}>
              Salvar
            </button>
          </div>
        )}
      </Modal>

      <Modal open={!!move} onClose={() => setMove(null)} title={move ? (move.inv.ticker && move.inv.quantity ? (move.kind === 'aporte' ? 'Comprar' : 'Vender') : move.kind === 'aporte' ? 'Novo aporte' : 'Resgate') : ''}>
        {move && (
          <div className="space-y-3">
            <p className="text-sm text-slate-600">{move.inv.name}</p>
            {move.inv.ticker && move.inv.quantity ? (
              <div className="grid grid-cols-1 gap-3 min-[400px]:grid-cols-2">
                <Field label="Quantidade">
                  <input className="input" inputMode="decimal" value={move.qty} onChange={(e) => setMove({ ...move, qty: e.target.value })} autoFocus />
                </Field>
                <Field label="Preço por unidade (R$)">
                  <input className="input" inputMode="decimal" value={move.price} onChange={(e) => setMove({ ...move, price: e.target.value })} />
                </Field>
              </div>
            ) : (
              <Field label="Valor (R$)">
                <input className="input" inputMode="decimal" value={move.amount} onChange={(e) => setMove({ ...move, amount: e.target.value })} autoFocus />
              </Field>
            )}
            <button className="btn btn-primary w-full" onClick={doMove}>
              Confirmar
            </button>
          </div>
        )}
      </Modal>

      <Modal open={!!value} onClose={() => setValue(null)} title="Atualizar valor atual">
        {value && (
          <div className="space-y-3">
            <p className="text-sm text-slate-600">{value.inv.name}</p>
            <Field label="Quanto vale hoje (R$)">
              <input className="input" inputMode="decimal" value={value.amount} onChange={(e) => setValue({ ...value, amount: e.target.value })} autoFocus />
            </Field>
            <button className="btn btn-primary w-full" onClick={updateValue}>
              Salvar
            </button>
          </div>
        )}
      </Modal>
    </div>
  )
}
