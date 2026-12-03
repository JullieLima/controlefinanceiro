import { useState } from 'react'
import { useTable } from '../hooks/useTable'
import type { Account, Category, CategoryKind, PaymentKind, PaymentMethod, Transaction, TxType } from '../lib/types'
import { ACCOUNT_TYPES, accountBalance, CATEGORY_KINDS, PAYMENT_KINDS } from '../lib/finance'
import { money } from '../lib/format'
import { Empty, Field, Modal, numberInput, PageHeader } from '../components/ui'
import { Icon } from '../components/Icon'

type Tab = 'pagamento' | 'categorias' | 'contas'

export default function Settings() {
  const [tab, setTab] = useState<Tab>('pagamento')
  const tabs: { id: Tab; label: string }[] = [
    { id: 'pagamento', label: 'Formas de pagamento e cartões' },
    { id: 'categorias', label: 'Categorias' },
    { id: 'contas', label: 'Contas bancárias' },
  ]
  return (
    <div>
      <PageHeader title="Configurações" subtitle="Cadastre aqui tudo o que o app usa nos lançamentos" />
      <div className="mb-5 flex flex-wrap gap-2">
        {tabs.map((t) => (
          <button key={t.id} className={`btn ${tab === t.id ? 'btn-primary' : ''}`} onClick={() => setTab(t.id)}>
            {t.label}
          </button>
        ))}
      </div>
      {tab === 'pagamento' && <PaymentMethods />}
      {tab === 'categorias' && <Categories />}
      {tab === 'contas' && <Accounts />}
    </div>
  )
}

/* ------------------------------------------------------------------ */
/* Formas de pagamento / cartões                                       */
/* ------------------------------------------------------------------ */
interface PMForm {
  id?: string
  name: string
  kind: PaymentKind
  closing_day: string
  due_day: string
  credit_limit: string
  account_id: string
}

function PaymentMethods() {
  const methods = useTable<PaymentMethod>('payment_methods', 'created_at', true)
  const accs = useTable<Account>('accounts', 'created_at', true)
  const [form, setForm] = useState<PMForm | null>(null)

  const day = (v: string) => (v ? Math.min(31, Math.max(1, parseInt(v) || 1)) : null)

  const save = async () => {
    if (!form || !form.name.trim()) return alert('Dê um nome.')
    const credit = form.kind === 'credit'
    if (credit && (!day(form.closing_day) || !day(form.due_day))) return alert('Informe o dia de fechamento e o dia de vencimento da fatura.')
    const payload = {
      name: form.name.trim(),
      kind: form.kind,
      closing_day: credit ? day(form.closing_day) : null,
      due_day: credit ? day(form.due_day) : null,
      credit_limit: credit && numberInput(form.credit_limit) > 0 ? numberInput(form.credit_limit) : null,
      account_id: form.account_id || null,
    }
    const ok = form.id ? await methods.update(form.id, payload) : await methods.insert(payload)
    if (ok) setForm(null)
  }

  const blank: PMForm = { name: '', kind: 'credit', closing_day: '', due_day: '', credit_limit: '', account_id: '' }

  return (
    <div>
      <div className="mb-3 flex justify-end">
        <button className="btn btn-primary" onClick={() => setForm(blank)}>
          + Nova forma de pagamento
        </button>
      </div>
      {methods.rows.length === 0 ? (
        <Empty>Nenhuma forma de pagamento cadastrada.</Empty>
      ) : (
        <div className="grid gap-3 sm:grid-cols-2">
          {methods.rows.map((m) => (
            <div key={m.id} className="card">
              <div className="flex items-start justify-between">
                <div>
                  <div className="font-semibold">{m.kind === 'credit' && <Icon name="card" size={16} className="mr-1.5 inline text-lilac-700" />}
                    {m.name}</div>
                  <div className="text-xs text-slate-500">{PAYMENT_KINDS[m.kind]}</div>
                </div>
                <div className="flex gap-1">
                  <button
                    className="btn btn-icon"
                    onClick={() =>
                      setForm({
                        id: m.id,
                        name: m.name,
                        kind: m.kind,
                        closing_day: m.closing_day ? String(m.closing_day) : '',
                        due_day: m.due_day ? String(m.due_day) : '',
                        credit_limit: m.credit_limit ? String(m.credit_limit) : '',
                        account_id: m.account_id ?? '',
                      })
                    }
                  >
                    <Icon name="pencil" size={16} />
                  </button>
                  <button className="btn btn-danger btn-icon" onClick={() => confirm('Excluir? Os lançamentos ficam sem forma de pagamento.') && methods.remove(m.id)}>
                    <Icon name="trash" size={16} />
                  </button>
                </div>
              </div>
              {m.kind === 'credit' && (
                <div className="mt-3 space-y-0.5 text-sm text-slate-600">
                  <div>Fecha dia <b>{m.closing_day ?? '—'}</b> · vence dia <b>{m.due_day ?? '—'}</b></div>
                  {m.credit_limit ? <div>Limite {money(m.credit_limit)}</div> : null}
                </div>
              )}
              {m.account_id && <div className="mt-2 text-xs text-slate-500">Conta: {accs.rows.find((a) => a.id === m.account_id)?.name ?? '—'}</div>}
            </div>
          ))}
        </div>
      )}

      <Modal open={!!form} onClose={() => setForm(null)} title={form?.id ? 'Editar forma de pagamento' : 'Nova forma de pagamento'}>
        {form && (
          <div className="space-y-3">
            <Field label="Nome">
              <input className="input" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} placeholder="Ex.: Nubank, Itaú Visa, Pix" />
            </Field>
            <Field label="Tipo">
              <select className="input" value={form.kind} onChange={(e) => setForm({ ...form, kind: e.target.value as PaymentKind })}>
                {Object.entries(PAYMENT_KINDS).map(([k, v]) => (
                  <option key={k} value={k}>
                    {v}
                  </option>
                ))}
              </select>
            </Field>
            {form.kind === 'credit' && (
              <>
                <div className="grid grid-cols-1 gap-3 min-[400px]:grid-cols-2">
                  <Field label="Dia do fechamento">
                    <input className="input" inputMode="numeric" value={form.closing_day} onChange={(e) => setForm({ ...form, closing_day: e.target.value })} placeholder="Ex.: 25" />
                  </Field>
                  <Field label="Dia do vencimento">
                    <input className="input" inputMode="numeric" value={form.due_day} onChange={(e) => setForm({ ...form, due_day: e.target.value })} placeholder="Ex.: 5" />
                  </Field>
                </div>
                <p className="text-xs text-slate-500">Compras feitas depois do dia de fechamento entram na fatura seguinte.</p>
                <Field label="Limite (R$) — opcional">
                  <input className="input" inputMode="decimal" value={form.credit_limit} onChange={(e) => setForm({ ...form, credit_limit: e.target.value })} />
                </Field>
              </>
            )}
            <Field label={form.kind === 'credit' ? 'Conta que paga a fatura (opcional)' : 'Conta de onde sai o dinheiro (opcional)'}>
              <select className="input" value={form.account_id} onChange={(e) => setForm({ ...form, account_id: e.target.value })}>
                <option value="">Conta padrão</option>
                {accs.rows.map((a) => (
                  <option key={a.id} value={a.id}>
                    {a.name}
                  </option>
                ))}
              </select>
            </Field>
            <button className="btn btn-primary w-full" onClick={save}>
              Salvar
            </button>
          </div>
        )}
      </Modal>
    </div>
  )
}

/* ------------------------------------------------------------------ */
/* Categorias                                                          */
/* ------------------------------------------------------------------ */
interface CatForm {
  id?: string
  name: string
  type: TxType
  kind: CategoryKind
  monthly_limit: string
  color: string
}

function Categories() {
  const cats = useTable<Category>('categories', 'name', true)
  const [form, setForm] = useState<CatForm | null>(null)

  const save = async () => {
    if (!form || !form.name.trim()) return alert('Dê um nome para a categoria.')
    const limit = numberInput(form.monthly_limit)
    const payload = {
      name: form.name.trim(),
      type: form.type,
      kind: form.type === 'expense' ? form.kind : null,
      monthly_limit: form.type === 'expense' && limit > 0 ? limit : null,
      color: form.color,
    }
    const ok = form.id ? await cats.update(form.id, payload) : await cats.insert(payload)
    if (ok) setForm(null)
  }

  const open = (c?: Category) =>
    setForm(
      c
        ? { id: c.id, name: c.name, type: c.type, kind: c.kind ?? 'lifestyle', monthly_limit: c.monthly_limit ? String(c.monthly_limit) : '', color: c.color }
        : { name: '', type: 'expense', kind: 'lifestyle', monthly_limit: '', color: '#f4a3c0' },
    )

  const group = (title: string, list: Category[]) => (
    <div>
      <h2 className="mb-2 mt-5 text-lg font-semibold text-slate-700">{title}</h2>
      {list.length === 0 ? (
        <Empty>Nenhuma categoria.</Empty>
      ) : (
        <div className="grid gap-2 sm:grid-cols-2">
          {list.map((c) => (
            <div key={c.id} className="card flex items-center justify-between !py-3">
              <div className="flex min-w-0 flex-wrap items-center gap-2">
                <span className="h-3 w-3 shrink-0 rounded-full" style={{ background: c.color }} />
                <span className="truncate font-medium">{c.name}</span>
                {c.type === 'expense' && (
                  <span
                    className={`badge ${c.kind === 'essential' ? 'bg-sky-100 text-sky-700' : c.kind === 'savings' ? 'bg-emerald-100 text-emerald-700' : 'bg-fuchsia-100 text-fuchsia-700'}`}
                  >
                    {c.kind === 'essential' ? '50%' : c.kind === 'savings' ? '20%' : '30%'}
                  </span>
                )}
                {c.monthly_limit ? <span className="text-xs text-slate-500">limite {money(c.monthly_limit)}</span> : null}
              </div>
              <div className="flex gap-1">
                <button className="btn btn-icon" onClick={() => open(c)}>
                  <Icon name="pencil" size={16} />
                </button>
                <button className="btn btn-danger btn-icon" onClick={() => confirm('Excluir categoria?') && cats.remove(c.id)}>
                  <Icon name="trash" size={16} />
                </button>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  )

  return (
    <div>
      <div className="flex flex-col items-start justify-between gap-3 sm:flex-row sm:items-center">
        <p className="text-sm text-slate-500">A natureza de cada gasto (50/30/20) alimenta o Orçamento automaticamente.</p>
        <button className="btn btn-primary" onClick={() => open()}>
          + Categoria
        </button>
      </div>
      {group('Gastos', cats.rows.filter((c) => c.type === 'expense'))}
      {group('Entradas', cats.rows.filter((c) => c.type === 'income'))}

      <Modal open={!!form} onClose={() => setForm(null)} title={form?.id ? 'Editar categoria' : 'Nova categoria'}>
        {form && (
          <div className="space-y-3">
            <Field label="Nome">
              <input className="input" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} />
            </Field>
            <Field label="Tipo">
              <select className="input" value={form.type} onChange={(e) => setForm({ ...form, type: e.target.value as TxType })}>
                <option value="expense">Gasto</option>
                <option value="income">Entrada</option>
              </select>
            </Field>
            {form.type === 'expense' && (
              <>
                <Field label="Grupo no 50/30/20">
                  <select className="input" value={form.kind} onChange={(e) => setForm({ ...form, kind: e.target.value as CategoryKind })}>
                    {Object.entries(CATEGORY_KINDS).map(([k, v]) => (
                      <option key={k} value={k}>
                        {v}
                      </option>
                    ))}
                  </select>
                </Field>
                <Field label="Limite mensal (R$) — opcional">
                  <input className="input" inputMode="decimal" value={form.monthly_limit} onChange={(e) => setForm({ ...form, monthly_limit: e.target.value })} placeholder="0,00" />
                </Field>
              </>
            )}
            <Field label="Cor">
              <input type="color" className="h-10 w-full rounded-xl border border-slate-300" value={form.color} onChange={(e) => setForm({ ...form, color: e.target.value })} />
            </Field>
            <button className="btn btn-primary w-full" onClick={save}>
              Salvar
            </button>
          </div>
        )}
      </Modal>
    </div>
  )
}

/* ------------------------------------------------------------------ */
/* Contas bancárias                                                    */
/* ------------------------------------------------------------------ */
interface AccForm {
  id?: string
  name: string
  type: string
  initial_balance: string
}

function Accounts() {
  const accs = useTable<Account>('accounts', 'created_at', true)
  const tx = useTable<Transaction>('transactions', 'date', false)
  const [form, setForm] = useState<AccForm | null>(null)

  const save = async () => {
    if (!form || !form.name.trim()) return alert('Dê um nome para a conta.')
    const payload = { name: form.name.trim(), type: form.type, initial_balance: numberInput(form.initial_balance) }
    const ok = form.id ? await accs.update(form.id, payload) : await accs.insert(payload)
    if (ok) setForm(null)
  }

  return (
    <div>
      <div className="mb-3 flex justify-end">
        <button className="btn btn-primary" onClick={() => setForm({ name: '', type: 'corrente', initial_balance: '' })}>
          + Nova conta
        </button>
      </div>
      {accs.rows.length === 0 ? (
        <Empty>Nenhuma conta cadastrada.</Empty>
      ) : (
        <div className="grid gap-3 sm:grid-cols-2">
          {accs.rows.map((a) => {
            const bal = accountBalance(a, tx.rows)
            return (
              <div key={a.id} className="card">
                <div className="flex items-start justify-between">
                  <div>
                    <div className="font-semibold">{a.name}</div>
                    <div className="text-xs text-slate-500">{ACCOUNT_TYPES[a.type] ?? a.type}</div>
                  </div>
                  <div className="flex gap-1">
                    <button className="btn btn-icon" onClick={() => setForm({ id: a.id, name: a.name, type: a.type, initial_balance: String(a.initial_balance) })}>
                      <Icon name="pencil" size={16} />
                    </button>
                    <button className="btn btn-danger btn-icon" onClick={() => confirm('Excluir conta? Os lançamentos ficam sem conta.') && accs.remove(a.id)}>
                      <Icon name="trash" size={16} />
                    </button>
                  </div>
                </div>
                <div className={`mt-3 text-2xl font-bold ${bal < 0 ? 'text-red-600' : ''}`}>{money(bal)}</div>
                <div className="text-xs text-slate-500">Saldo atual (lançamentos pagos/recebidos)</div>
              </div>
            )
          })}
        </div>
      )}

      <Modal open={!!form} onClose={() => setForm(null)} title={form?.id ? 'Editar conta' : 'Nova conta'}>
        {form && (
          <div className="space-y-3">
            <Field label="Nome">
              <input className="input" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} placeholder="Ex.: Nubank, Caixa" />
            </Field>
            <Field label="Tipo">
              <select className="input" value={form.type} onChange={(e) => setForm({ ...form, type: e.target.value })}>
                {Object.entries(ACCOUNT_TYPES).map(([k, v]) => (
                  <option key={k} value={k}>
                    {v}
                  </option>
                ))}
              </select>
            </Field>
            <Field label="Saldo inicial (R$)">
              <input className="input" inputMode="decimal" value={form.initial_balance} onChange={(e) => setForm({ ...form, initial_balance: e.target.value })} placeholder="0,00" />
            </Field>
            <button className="btn btn-primary w-full" onClick={save}>
              Salvar
            </button>
          </div>
        )}
      </Modal>
    </div>
  )
}
