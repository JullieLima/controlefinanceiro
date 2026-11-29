import { useState } from 'react'
import { useTable } from '../hooks/useTable'
import type { Goal } from '../lib/types'
import { currentMonth, dateBR, money, monthsBetween, pct } from '../lib/format'
import { Empty, Field, Modal, numberInput, PageHeader, Progress } from '../components/ui'

interface Form {
  id?: string
  name: string
  target_amount: string
  current_amount: string
  deadline: string
}

export default function Goals() {
  const goals = useTable<Goal>('goals', 'created_at', false)
  const [form, setForm] = useState<Form | null>(null)
  const [adding, setAdding] = useState<{ goal: Goal; amount: string } | null>(null)

  const save = async () => {
    if (!form || !form.name.trim()) return alert('Dê um nome para a meta.')
    const target = numberInput(form.target_amount)
    if (target <= 0) return alert('Informe o valor da meta.')
    const payload = {
      name: form.name.trim(),
      target_amount: target,
      current_amount: numberInput(form.current_amount),
      deadline: form.deadline || null,
    }
    const ok = form.id ? await goals.update(form.id, payload) : await goals.insert(payload)
    if (ok) setForm(null)
  }

  const contribute = async () => {
    if (!adding) return
    const v = numberInput(adding.amount)
    if (v === 0) return
    const ok = await goals.update(adding.goal.id, { current_amount: Math.max(0, adding.goal.current_amount + v) })
    if (ok) setAdding(null)
  }

  return (
    <div>
      <PageHeader
        title="Metas"
        subtitle="Sonhos com valor e prazo"
        action={
          <button className="btn btn-primary" onClick={() => setForm({ name: '', target_amount: '', current_amount: '', deadline: '' })}>
            + Nova meta
          </button>
        }
      />

      {goals.rows.length === 0 ? (
        <Empty>Crie sua primeira meta: reserva de emergência, moradia, viagem…</Empty>
      ) : (
        <div className="grid gap-3 sm:grid-cols-2">
          {goals.rows.map((g) => {
            const p = (g.current_amount / g.target_amount) * 100
            const left = Math.max(0, g.target_amount - g.current_amount)
            let hint = ''
            if (left === 0) hint = '🎉 Meta alcançada!'
            else if (g.deadline) {
              const m = monthsBetween(currentMonth(), g.deadline.slice(0, 7))
              hint = m > 0 ? `Guarde ${money(left / m)} por mês para chegar a tempo (${m} ${m === 1 ? 'mês' : 'meses'}).` : '⏰ O prazo já chegou: ajuste a data ou o valor.'
            }
            return (
              <div key={g.id} className="card">
                <div className="flex items-start justify-between">
                  <div>
                    <div className="font-semibold">{g.name}</div>
                    <div className="text-xs text-slate-500">{g.deadline ? `Prazo: ${dateBR(g.deadline)}` : 'Sem prazo'}</div>
                  </div>
                  <span className="text-sm font-semibold text-brand-700">{pct(Math.min(100, p))}</span>
                </div>
                <div className="my-3">
                  <Progress value={g.current_amount} max={g.target_amount} danger={false} />
                </div>
                <div className="flex justify-between text-sm">
                  <span>{money(g.current_amount)}</span>
                  <span className="text-slate-500">de {money(g.target_amount)}</span>
                </div>
                {hint && <p className="mt-2 text-xs text-slate-600">{hint}</p>}
                <div className="mt-3 flex gap-2">
                  <button className="btn btn-primary" onClick={() => setAdding({ goal: g, amount: '' })}>
                    + Guardar
                  </button>
                  <button
                    className="btn"
                    onClick={() =>
                      setForm({
                        id: g.id,
                        name: g.name,
                        target_amount: String(g.target_amount),
                        current_amount: String(g.current_amount),
                        deadline: g.deadline ?? '',
                      })
                    }
                  >
                    Editar
                  </button>
                  <button className="btn btn-danger" onClick={() => confirm('Excluir meta?') && goals.remove(g.id)}>
                    Excluir
                  </button>
                </div>
              </div>
            )
          })}
        </div>
      )}

      <Modal open={!!form} onClose={() => setForm(null)} title={form?.id ? 'Editar meta' : 'Nova meta'}>
        {form && (
          <div className="space-y-3">
            <Field label="Nome">
              <input className="input" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} placeholder="Ex.: Reserva de emergência" />
            </Field>
            <div className="grid grid-cols-1 gap-3 min-[400px]:grid-cols-2">
              <Field label="Valor da meta (R$)">
                <input className="input" inputMode="decimal" value={form.target_amount} onChange={(e) => setForm({ ...form, target_amount: e.target.value })} />
              </Field>
              <Field label="Já guardado (R$)">
                <input className="input" inputMode="decimal" value={form.current_amount} onChange={(e) => setForm({ ...form, current_amount: e.target.value })} />
              </Field>
            </div>
            <Field label="Prazo (opcional)">
              <input className="input" type="date" value={form.deadline} onChange={(e) => setForm({ ...form, deadline: e.target.value })} />
            </Field>
            <button className="btn btn-primary w-full" onClick={save}>
              Salvar
            </button>
          </div>
        )}
      </Modal>

      <Modal open={!!adding} onClose={() => setAdding(null)} title="Guardar para a meta">
        {adding && (
          <div className="space-y-3">
            <p className="text-sm text-slate-600">{adding.goal.name}</p>
            <Field label="Valor (R$) — use negativo para retirar">
              <input className="input" inputMode="decimal" value={adding.amount} onChange={(e) => setAdding({ ...adding, amount: e.target.value })} autoFocus />
            </Field>
            <button className="btn btn-primary w-full" onClick={contribute}>
              Confirmar
            </button>
          </div>
        )}
      </Modal>
    </div>
  )
}
