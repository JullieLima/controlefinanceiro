import { useState } from 'react'
import { useTable } from '../hooks/useTable'
import { supabase } from '../lib/supabase'
import type { Debt } from '../lib/types'
import { dateBR, money, pct, todayISO } from '../lib/format'
import { activeDebts, totalDebt, totalOffers, totalSavingsWithOffers } from '../lib/finance'
import { Empty, Field, Modal, numberInput, PageHeader, Stat } from '../components/ui'

interface Form {
  id?: string
  name: string
  creditor: string
  original_amount: string
  remaining_amount: string
  offer_amount: string
  notes: string
  status: Debt['status']
}

const blank: Form = { name: '', creditor: '', original_amount: '', remaining_amount: '', offer_amount: '', notes: '', status: 'active' }

const statusLabel: Record<Debt['status'], string> = {
  active: 'Negativada',
  negotiating: 'Em negociação',
  paid: 'Quitada',
}

export default function Debts() {
  const debts = useTable<Debt>('debts', 'created_at', false)
  const [form, setForm] = useState<Form | null>(null)
  const [offer, setOffer] = useState<{ debt: Debt; amount: string } | null>(null)
  const [paying, setPaying] = useState<{ debt: Debt; amount: string; asExpense: boolean } | null>(null)

  const open = activeDebts(debts.rows)
  const savings = totalSavingsWithOffers(debts.rows)

  const save = async () => {
    if (!form || !form.name.trim()) return alert('Dê um nome para a dívida (ex.: Nubank).')
    const remaining = numberInput(form.remaining_amount)
    const offerAmount = numberInput(form.offer_amount)
    const current = form.id ? debts.rows.find((d) => d.id === form.id) : undefined
    const payload = {
      name: form.name.trim(),
      creditor: form.creditor.trim(),
      original_amount: numberInput(form.original_amount) || remaining,
      remaining_amount: remaining,
      offer_amount: offerAmount,
      offer_date: offerAmount > 0 ? (current && current.offer_amount === offerAmount ? current.offer_date : todayISO()) : null,
      status: remaining <= 0 ? 'paid' : form.status,
      notes: form.notes,
    }
    let debtId = form.id
    if (debtId) {
      if (!(await debts.update(debtId, payload))) return
    } else {
      const { data, error } = await supabase.from('debts').insert(payload).select('id').single()
      if (error) return alert('Erro ao salvar: ' + error.message)
      debtId = data.id
      await debts.reload()
    }
    // guarda o histórico da oferta
    if (offerAmount > 0 && (!current || current.offer_amount !== offerAmount)) {
      await supabase.from('debt_offers').insert({ debt_id: debtId, amount: offerAmount, date: todayISO() })
    }
    setForm(null)
  }

  const newOffer = async () => {
    if (!offer) return
    const v = numberInput(offer.amount)
    if (v <= 0) return alert('Informe o valor ofertado.')
    const { error } = await supabase.from('debt_offers').insert({ debt_id: offer.debt.id, amount: v, date: todayISO() })
    if (error) return alert('Erro: ' + error.message)
    const ok = await debts.update(offer.debt.id, { offer_amount: v, offer_date: todayISO(), status: 'negotiating' })
    if (ok) setOffer(null)
  }

  const settle = async () => {
    if (!paying) return
    const v = numberInput(paying.amount)
    if (v <= 0) return alert('Informe o valor pago.')
    const { debt } = paying
    // pagamento pelo valor da oferta (ou maior) quita a dívida; menor abate o saldo
    const settled = debt.offer_amount > 0 && v >= debt.offer_amount
    const remaining = settled ? 0 : Math.max(0, debt.remaining_amount - v)

    const { error } = await supabase.from('debt_payments').insert({ debt_id: debt.id, amount: v, date: todayISO() })
    if (error) return alert('Erro: ' + error.message)

    if (paying.asExpense) {
      const { data: cat } = await supabase.from('categories').select('id').eq('name', 'Pagamento de dívidas').limit(1)
      await supabase.from('transactions').insert({
        type: 'expense',
        amount: v,
        description: `Quitação: ${debt.name}`,
        date: todayISO(),
        ref_date: todayISO(),
        paid: true,
        category_id: cat?.[0]?.id ?? null,
      })
    }
    const ok = await debts.update(debt.id, { remaining_amount: remaining, status: remaining <= 0 ? 'paid' : debt.status })
    if (ok) setPaying(null)
  }

  const edit = (d: Debt) =>
    setForm({
      id: d.id,
      name: d.name,
      creditor: d.creditor,
      original_amount: String(d.original_amount),
      remaining_amount: String(d.remaining_amount),
      offer_amount: d.offer_amount ? String(d.offer_amount) : '',
      notes: d.notes,
      status: d.status,
    })

  return (
    <div>
      <PageHeader
        title="Dívidas negativadas"
        subtitle="Registre o valor ofertado para quitar cada uma"
        action={
          <button className="btn btn-primary" onClick={() => setForm(blank)}>
            + Nova dívida
          </button>
        }
      />

      <div className="mb-4 grid grid-cols-1 gap-3 min-[400px]:grid-cols-2 lg:grid-cols-4">
        <Stat label="Valor das dívidas" value={money(totalDebt(debts.rows))} tone={open.length ? 'bad' : 'good'} hint={`${open.length} em aberto`} />
        <Stat label="Para quitar tudo (ofertas)" value={money(totalOffers(debts.rows))} hint="soma dos valores ofertados" />
        <Stat label="Desconto das ofertas" value={money(savings)} tone={savings > 0 ? 'good' : 'default'} />
        <Stat label="Sem oferta ainda" value={String(open.filter((d) => !(d.offer_amount > 0)).length)} hint="dívidas para consultar" />
      </div>

      {debts.rows.length === 0 ? (
        <Empty>Nenhuma dívida cadastrada. Cadastre cada negativação com o valor que o credor oferece para quitar.</Empty>
      ) : (
        <div className="space-y-3">
          {debts.rows.map((d) => {
            const disc = d.remaining_amount > 0 && d.offer_amount > 0 ? ((d.remaining_amount - d.offer_amount) / d.remaining_amount) * 100 : 0
            return (
              <div key={d.id} className={`card ${d.status === 'paid' ? 'opacity-60' : ''}`}>
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div>
                    <div className="font-semibold">{d.name}</div>
                    <div className="text-xs text-slate-500">{d.creditor || 'Credor não informado'}</div>
                  </div>
                  <span className={`badge ${d.status === 'paid' ? 'bg-emerald-100 text-emerald-700' : d.status === 'negotiating' ? 'bg-amber-100 text-amber-700' : 'bg-red-100 text-red-700'}`}>
                    {statusLabel[d.status]}
                  </span>
                </div>

                <div className="mt-3 grid grid-cols-1 gap-3 min-[360px]:grid-cols-2">
                  <div>
                    <div className="text-xs text-slate-500">Valor da dívida</div>
                    <div className="break-words money text-lg font-semibold">{money(d.remaining_amount)}</div>
                  </div>
                  <div className="rounded-xl bg-emerald-50 p-2">
                    <div className="text-xs text-emerald-700">Oferta para quitar</div>
                    <div className="break-words money text-lg font-semibold text-emerald-700">{d.offer_amount > 0 ? money(d.offer_amount) : '—'}</div>
                    {d.offer_amount > 0 && (
                      <div className="text-xs text-emerald-700">
                        {pct(disc)} de desconto{d.offer_date ? ` · em ${dateBR(d.offer_date)}` : ''}
                      </div>
                    )}
                  </div>
                </div>
                {d.notes && <p className="mt-2 text-xs text-slate-600">{d.notes}</p>}

                <div className="mt-3 flex flex-wrap gap-2">
                  {d.status !== 'paid' && (
                    <>
                      <button className="btn btn-primary" onClick={() => setPaying({ debt: d, amount: d.offer_amount > 0 ? String(d.offer_amount) : '', asExpense: true })}>
                        Registrar quitação
                      </button>
                      <button className="btn" onClick={() => setOffer({ debt: d, amount: '' })}>
                        Nova oferta
                      </button>
                    </>
                  )}
                  <button className="btn" onClick={() => edit(d)}>
                    Editar
                  </button>
                  <button className="btn btn-danger" onClick={() => confirm('Excluir esta dívida?') && debts.remove(d.id)}>
                    Excluir
                  </button>
                </div>
              </div>
            )
          })}
        </div>
      )}

      <Modal open={!!form} onClose={() => setForm(null)} title={form?.id ? 'Editar dívida' : 'Nova dívida negativada'}>
        {form && (
          <div className="space-y-3">
            <Field label="Nome">
              <input className="input" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} placeholder="Ex.: Nubank" />
            </Field>
            <Field label="Credor / empresa (opcional)">
              <input className="input" value={form.creditor} onChange={(e) => setForm({ ...form, creditor: e.target.value })} />
            </Field>
            <div className="grid grid-cols-1 gap-3 min-[400px]:grid-cols-2">
              <Field label="Valor atual da dívida (R$)">
                <input className="input" inputMode="decimal" value={form.remaining_amount} onChange={(e) => setForm({ ...form, remaining_amount: e.target.value })} />
              </Field>
              <Field label="Oferta para quitar (R$)">
                <input className="input" inputMode="decimal" value={form.offer_amount} onChange={(e) => setForm({ ...form, offer_amount: e.target.value })} placeholder="Ex.: 200,00" />
              </Field>
            </div>
            <Field label="Valor original (opcional)">
              <input className="input" inputMode="decimal" value={form.original_amount} onChange={(e) => setForm({ ...form, original_amount: e.target.value })} />
            </Field>
            <Field label="Situação">
              <select className="input" value={form.status} onChange={(e) => setForm({ ...form, status: e.target.value as Debt['status'] })}>
                <option value="active">Negativada</option>
                <option value="negotiating">Em negociação</option>
                <option value="paid">Quitada</option>
              </select>
            </Field>
            <Field label="Observações">
              <textarea className="input" rows={2} value={form.notes} onChange={(e) => setForm({ ...form, notes: e.target.value })} placeholder="Prazo da oferta, canal de pagamento…" />
            </Field>
            <button className="btn btn-primary w-full" onClick={save}>
              Salvar
            </button>
          </div>
        )}
      </Modal>

      <Modal open={!!offer} onClose={() => setOffer(null)} title="Nova oferta de quitação">
        {offer && (
          <div className="space-y-3">
            <p className="text-sm text-slate-600">
              {offer.debt.name} · dívida de {money(offer.debt.remaining_amount)}
            </p>
            <Field label="Valor ofertado agora (R$)">
              <input className="input" inputMode="decimal" value={offer.amount} onChange={(e) => setOffer({ ...offer, amount: e.target.value })} autoFocus />
            </Field>
            <button className="btn btn-primary w-full" onClick={newOffer}>
              Salvar oferta
            </button>
          </div>
        )}
      </Modal>

      <Modal open={!!paying} onClose={() => setPaying(null)} title="Registrar quitação">
        {paying && (
          <div className="space-y-3">
            <p className="text-sm text-slate-600">{paying.debt.name}</p>
            <Field label="Valor pago (R$)">
              <input className="input" inputMode="decimal" value={paying.amount} onChange={(e) => setPaying({ ...paying, amount: e.target.value })} />
            </Field>
            <p className="text-xs text-slate-500">Pagando o valor da oferta (ou mais), a dívida fica como quitada. Valor menor abate do saldo.</p>
            <label className="flex items-center gap-2 text-sm">
              <input type="checkbox" checked={paying.asExpense} onChange={(e) => setPaying({ ...paying, asExpense: e.target.checked })} />
              Lançar também como saída de hoje
            </label>
            <button className="btn btn-primary w-full" onClick={settle}>
              Confirmar
            </button>
          </div>
        )}
      </Modal>
    </div>
  )
}
