import { ReactNode, useState } from 'react'
import { useTable } from '../hooks/useTable'
import { supabase } from '../lib/supabase'
import type { Account, Category, PaymentMethod, Transaction, TxType } from '../lib/types'
import { addMonthsISO, currentMonth, dateBR, dayMonthBR, money, shiftMonth, todayISO } from '../lib/format'
import { inPeriod, invoiceDatesForDueMonth, invoiceFor, round2, sum, summarize } from '../lib/finance'
import { Empty, Field, Modal, MonthPicker, numberInput, PageHeader, Stat } from '../components/ui'
import { Icon } from '../components/Icon'

interface Form {
  id?: string
  type: TxType
  description: string
  amount: string
  date: string
  category_id: string
  payment_method_id: string
  paid: boolean
  is_fixed: boolean
  installments: string
  repeat: string
}

/* ------------------------------------------------------------------ */
/* Componentes de lista                                                */
/* Ficam FORA do componente da página: se fossem declarados dentro,   */
/* o React recriaria todas as linhas a cada letra digitada no formulário. */
/* ------------------------------------------------------------------ */
interface RowProps {
  t: Transaction
  cat?: Category
  method?: PaymentMethod
  onEdit: (t: Transaction) => void
  onDelete: (t: Transaction) => void
  onToggle: (t: Transaction) => void
  /** mostra a caixinha de "pago" na frente da linha */
  checkable?: boolean
}

function TxRow({ t, cat, method, onEdit, onDelete, onToggle, checkable }: RowProps) {
  return (
    <li className="flex items-center gap-2 px-3 py-3 sm:gap-3 sm:px-4">
      {checkable && (
        <button
          type="button"
          onClick={() => onToggle(t)}
          aria-pressed={t.paid}
          aria-label={t.paid ? 'Marcar como pendente' : 'Marcar como pago'}
          title={t.paid ? 'Pago: toque para desmarcar' : 'Toque para marcar como pago'}
          className="-ml-1 flex h-10 w-10 shrink-0 items-center justify-center"
        >
          <span
            className={`flex h-7 w-7 items-center justify-center rounded-full border-2 transition ${
              t.paid ? 'border-emerald-600 bg-emerald-600 text-white' : 'border-slate-300 bg-white text-transparent hover:border-emerald-600'
            }`}
          >
            <Icon name="check" size={16} />
          </span>
        </button>
      )}
      <div className="min-w-0 flex-1">
        <div className="flex flex-wrap items-center gap-2 text-sm font-medium">
          <span className={`truncate ${checkable && t.paid ? 'text-slate-400 line-through decoration-slate-300' : ''}`}>{t.description}</span>
          {t.installments > 1 && (
            <span className="badge bg-indigo-100 text-indigo-700">
              {t.installment_number}/{t.installments}
            </span>
          )}
        </div>
        <div className="truncate text-xs text-slate-500">
          {cat?.name ?? 'Sem categoria'} · {method?.name ?? 'Sem forma de pagamento'} · {dayMonthBR(t.date)}
        </div>
      </div>
      <button
        onClick={() => onToggle(t)}
        className={`badge hidden sm:inline-block ${t.paid ? 'bg-emerald-100 text-emerald-700' : 'bg-amber-100 text-amber-700'}`}
        title="Clique para alternar"
      >
        {t.paid ? (t.type === 'income' ? 'recebido' : 'pago') : t.type === 'income' ? 'a receber' : 'pendente'}
      </button>
      <div className={`w-auto min-w-[4.5rem] shrink-0 whitespace-nowrap text-right text-xs font-semibold sm:w-28 sm:text-sm ${t.type === 'income' ? 'text-emerald-600' : 'text-red-600'}`}>
        {t.type === 'income' ? '+' : '−'} {money(t.amount)}
      </div>
      <button className="btn btn-icon" aria-label="Editar" onClick={() => onEdit(t)}>
        <Icon name="pencil" size={16} />
      </button>
      <button className="btn btn-danger btn-icon" aria-label="Excluir" onClick={() => onDelete(t)}>
        <Icon name="trash" size={16} />
      </button>
    </li>
  )
}

function Section({ title, total, children, hint }: { title: ReactNode; total?: number; children: ReactNode; hint?: string }) {
  return (
    <div className="card !p-0 overflow-hidden">
      <div className="flex items-center justify-between border-b border-slate-100 px-4 py-3">
        <div>
          <h3 className="font-semibold">{title}</h3>
          {hint && <div className="text-xs text-slate-500">{hint}</div>}
        </div>
        {total !== undefined && <div className="text-sm font-semibold">{money(total)}</div>}
      </div>
      {children}
    </div>
  )
}

function TxList({ items, emptyText, row }: { items: Transaction[]; emptyText: string; row: (t: Transaction) => ReactNode }) {
  if (items.length === 0) {
    return (
      <div className="p-4">
        <Empty>{emptyText}</Empty>
      </div>
    )
  }
  return <ul className="divide-y divide-slate-100">{items.map((t) => row(t))}</ul>
}

/* ------------------------------------------------------------------ */
/* Página                                                              */
/* ------------------------------------------------------------------ */
export default function Control() {
  const tx = useTable<Transaction>('transactions', 'date', false)
  const cats = useTable<Category>('categories', 'name', true)
  const methods = useTable<PaymentMethod>('payment_methods', 'created_at', true)
  const accs = useTable<Account>('accounts', 'created_at', true)

  const [month, setMonth] = useState(currentMonth())
  const [form, setForm] = useState<Form | null>(null)
  const [saving, setSaving] = useState(false)

  const methodOf = (id: string | null) => methods.rows.find((m) => m.id === id)
  const catOf = (id: string | null) => cats.rows.find((c) => c.id === id)
  const isCredit = (t: Transaction) => methodOf(t.payment_method_id)?.kind === 'credit'

  const blank = (type: TxType): Form => ({
    type,
    description: '',
    amount: '',
    date: todayISO(),
    category_id: '',
    payment_method_id: type === 'expense' ? (methods.rows.find((m) => m.kind !== 'credit')?.id ?? '') : '',
    paid: true,
    is_fixed: false,
    installments: '1',
    repeat: '0',
  })

  const monthTx = tx.rows.filter((t) => inPeriod(t, month))
  const incomes = monthTx.filter((t) => t.type === 'income')
  const expenses = monthTx.filter((t) => t.type === 'expense')
  const fixed = expenses.filter((t) => !isCredit(t) && t.is_fixed)
  const cardTx = expenses.filter(isCredit)
  const others = expenses.filter((t) => !isCredit(t) && !t.is_fixed)
  const s = summarize(tx.rows, month)
  const creditMethods = methods.rows.filter((m) => m.kind === 'credit')

  // ---------- salvar ----------
  const save = async () => {
    if (!form || saving) return
    const amount = numberInput(form.amount)
    if (amount <= 0) return alert('Informe um valor maior que zero.')
    if (!form.description.trim()) return alert('Dê um nome para o lançamento.')

    const method = methodOf(form.payment_method_id)
    const credit = method?.kind === 'credit'
    const accountId = method?.account_id ?? accs.rows[0]?.id ?? null
    const refFor = (iso: string) =>
      credit && method?.closing_day && method?.due_day ? invoiceFor(iso, method.closing_day, method.due_day).dueISO : iso

    const base = {
      type: form.type,
      description: form.description.trim(),
      category_id: form.category_id || null,
      payment_method_id: form.payment_method_id || null,
      account_id: accountId,
      is_fixed: form.type === 'expense' && !credit && form.is_fixed,
    }

    setSaving(true)
    try {
      if (form.id) {
        const ok = await tx.update(form.id, { ...base, amount, date: form.date, ref_date: refFor(form.date), paid: form.paid })
        if (ok) setForm(null)
        return
      }

      const n = form.type === 'expense' ? Math.max(1, Math.floor(Number(form.installments) || 1)) : 1
      const rep = n === 1 ? Math.max(0, Math.floor(Number(form.repeat) || 0)) : 0
      const count = n > 1 ? n : 1 + rep
      const group = count > 1 ? crypto.randomUUID() : null
      const per = n > 1 ? Math.floor((amount / n) * 100) / 100 : amount

      const rows = Array.from({ length: count }, (_, i) => {
        const date = addMonthsISO(form.date, i)
        const amt = n > 1 && i === n - 1 ? round2(amount - per * (n - 1)) : per
        return {
          ...base,
          amount: amt,
          date,
          ref_date: refFor(date),
          paid: i === 0 ? form.paid : false,
          installments: n,
          installment_number: n > 1 ? i + 1 : 1,
          group_id: group,
        }
      })
      const ok = await tx.insert(rows)
      if (ok) {
        // se o mês do lançamento é outro, mostra o mês onde ele caiu
        setMonth((m) => (rows.some((r) => r.ref_date.startsWith(m)) ? m : rows[0].ref_date.slice(0, 7)))
        setForm(null)
      }
    } catch (e) {
      alert('Não foi possível salvar: ' + (e instanceof Error ? e.message : 'erro de conexão'))
    } finally {
      setSaving(false)
    }
  }

  const edit = (t: Transaction) =>
    setForm({
      id: t.id,
      type: t.type,
      description: t.description,
      amount: String(t.amount).replace('.', ','),
      date: t.date,
      category_id: t.category_id ?? '',
      payment_method_id: t.payment_method_id ?? '',
      paid: t.paid,
      is_fixed: t.is_fixed,
      installments: String(t.installments),
      repeat: '0',
    })

  const del = (t: Transaction) => {
    const extra = t.installments > 1 ? ` (somente a parcela ${t.installment_number}/${t.installments})` : ''
    if (confirm(`Excluir "${t.description}"${extra}?`)) tx.remove(t.id)
  }

  const togglePaid = (t: Transaction) => tx.update(t.id, { paid: !t.paid })

  const payInvoice = async (m: PaymentMethod) => {
    if (!confirm(`Marcar todas as compras da fatura de ${m.name} deste mês como pagas?`)) return
    const { error } = await supabase
      .from('transactions')
      .update({ paid: true })
      .eq('payment_method_id', m.id)
      .eq('type', 'expense')
      .gte('ref_date', `${month}-01`)
      .lt('ref_date', `${shiftMonth(month, 1)}-01`)
    if (error) alert('Erro: ' + error.message)
    await tx.reload()
  }

  const row = (t: Transaction, checkable = false) => (
    <TxRow key={t.id} t={t} cat={catOf(t.category_id)} method={methodOf(t.payment_method_id)} onEdit={edit} onDelete={del} onToggle={togglePaid} checkable={checkable} />
  )
  // contas fixas e débito/pix: caixinha para marcar como pago
  const rowCheck = (t: Transaction) => row(t, true)

  // ---------- formulário ----------
  const formMethod = form ? methodOf(form.payment_method_id) : undefined
  const formCredit = formMethod?.kind === 'credit'
  const formInstallments = Math.max(1, Math.floor(Number(form?.installments) || 1))
  const formAmount = numberInput(form?.amount ?? '')
  const invoicePreview =
    form && formCredit && formMethod?.closing_day && formMethod?.due_day ? invoiceFor(form.date, formMethod.closing_day, formMethod.due_day) : null
  const catOptions = cats.rows.filter((c) => (form ? c.type === form.type : true))

  return (
    <div>
      <PageHeader
        title="Controle financeiro"
        subtitle="Lance e acompanhe tudo o que entra e sai no mês"
        action={
          <button className="btn btn-primary" onClick={() => setForm(blank('expense'))}>
            + Novo lançamento
          </button>
        }
      />

      <div className="mb-4">
        <MonthPicker value={month} onChange={setMonth} />
      </div>

      {tx.error && (
        <div className="mb-4 rounded-xl border border-red-200 bg-red-50 p-3 text-sm text-red-700">
          Não consegui carregar os lançamentos: {tx.error}
        </div>
      )}

      <div className="mb-5 grid grid-cols-1 gap-3 sm:grid-cols-3">
        <Stat label="Entradas do mês" value={money(s.income)} tone="good" hint={s.pendingIncome > 0 ? `${money(s.pendingIncome)} ainda a receber` : undefined} />
        <Stat label="Saídas do mês" value={money(s.expense)} tone="bad" hint={s.pendingExpense > 0 ? `${money(s.pendingExpense)} ainda a pagar` : undefined} />
        <Stat
          label="Saldo do mês"
          value={money(s.result)}
          tone={s.result >= 0 ? 'good' : 'bad'}
          hint={s.result < 0 ? 'Resolva dentro deste mês: não passa para o próximo.' : undefined}
        />
      </div>

      {tx.loading ? (
        <div className="text-sm text-slate-500">Carregando…</div>
      ) : (
        <div className="space-y-4">
          <Section title="Entradas" total={sum(incomes.map((t) => t.amount))}>
            <TxList items={incomes} emptyText="Nenhuma entrada neste mês." row={row} />
          </Section>

          <Section title="Contas fixas" total={sum(fixed.map((t) => t.amount))} hint="Aluguel, internet, luz, assinaturas…">
            <TxList items={fixed} emptyText="Nenhuma conta fixa neste mês. Ao lançar um gasto, marque “Conta fixa”." row={rowCheck} />
          </Section>

          <div className="space-y-3">
            <h2 className="px-1 text-lg font-semibold text-slate-700">Cartões de crédito</h2>
            {creditMethods.length === 0 && <Empty>Cadastre seus cartões em Configurações (com fechamento e vencimento da fatura).</Empty>}
            {creditMethods.map((m) => {
              const items = cardTx.filter((t) => t.payment_method_id === m.id)
              const total = sum(items.map((t) => t.amount))
              const pending = sum(items.filter((t) => !t.paid).map((t) => t.amount))
              const dates = m.closing_day && m.due_day ? invoiceDatesForDueMonth(month, m.closing_day, m.due_day) : null
              const overdue = dates && pending > 0 && dates.dueISO < todayISO()
              return (
                <Section
                  key={m.id}
                  title={
                    <span className="inline-flex items-center gap-2">
                      <Icon name="card" size={18} className="text-lilac-700" />
                      {m.name}
                    </span>
                  }
                  total={total}
                  hint={dates ? `Fecha em ${dateBR(dates.closeISO)} · vence em ${dateBR(dates.dueISO)}` : 'Defina fechamento e vencimento em Configurações'}
                >
                  <TxList items={items} emptyText="Nenhuma compra nesta fatura." row={row} />
                  {items.length > 0 && (
                    <div className="flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 bg-slate-50 px-4 py-2 text-sm">
                      <span className={overdue ? 'font-semibold text-red-600' : 'text-slate-600'}>
                        {pending > 0 ? (
                          `${money(pending)} em aberto${overdue ? ' · fatura vencida' : ''}`
                        ) : (
                          <span className="inline-flex items-center gap-1.5 font-semibold text-emerald-600">
                            <Icon name="check-circle" size={16} />
                            Fatura paga
                          </span>
                        )}
                      </span>
                      {pending > 0 && (
                        <button className="btn whitespace-nowrap" onClick={() => payInvoice(m)}>
                          Marcar fatura como paga
                        </button>
                      )}
                    </div>
                  )}
                </Section>
              )
            })}
            {cardTx.some((t) => !methodOf(t.payment_method_id)) && (
              <Section title="Cartão removido" total={sum(cardTx.filter((t) => !methodOf(t.payment_method_id)).map((t) => t.amount))}>
                <TxList items={cardTx.filter((t) => !methodOf(t.payment_method_id))} emptyText="" row={row} />
              </Section>
            )}
          </div>

          <Section title="Débito / Pix / outros" total={sum(others.map((t) => t.amount))}>
            <TxList items={others} emptyText="Nenhum gasto neste mês." row={rowCheck} />
          </Section>
        </div>
      )}

      <Modal open={!!form} onClose={() => !saving && setForm(null)} title={form?.id ? 'Editar lançamento' : 'Novo lançamento'}>
        {form && (
          <div className="space-y-3">
            <div className="grid grid-cols-2 gap-2">
              {(['expense', 'income'] as TxType[]).map((t) => (
                <button key={t} className={`btn ${form.type === t ? 'btn-primary' : ''}`} onClick={() => setForm({ ...form, type: t, category_id: '' })}>
                  {t === 'expense' ? 'Gasto' : 'Entrada'}
                </button>
              ))}
            </div>
            <Field label="Nome">
              <input className="input" value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} placeholder="Ex.: Mercado, Salário, Aluguel" />
            </Field>
            <div className="grid grid-cols-1 gap-3 min-[400px]:grid-cols-2">
              <Field label={!form.id && form.type === 'expense' && formInstallments > 1 ? 'Valor total (R$)' : form.id && form.installments !== '1' ? 'Valor desta parcela (R$)' : 'Valor (R$)'}>
                <input className="input" inputMode="decimal" value={form.amount} onChange={(e) => setForm({ ...form, amount: e.target.value })} placeholder="0,00" />
              </Field>
              <Field label={formCredit ? 'Data da compra' : 'Data'}>
                <input className="input" type="date" value={form.date} onChange={(e) => setForm({ ...form, date: e.target.value })} />
              </Field>
            </div>
            <Field label="Categoria">
              <select className="input" value={form.category_id} onChange={(e) => setForm({ ...form, category_id: e.target.value })}>
                <option value="">Sem categoria</option>
                {catOptions.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name}
                  </option>
                ))}
              </select>
            </Field>
            <Field label={form.type === 'income' ? 'Forma de recebimento (opcional)' : 'Forma de pagamento'}>
              <select
                className="input"
                value={form.payment_method_id}
                onChange={(e) => {
                  const m = methodOf(e.target.value)
                  setForm({ ...form, payment_method_id: e.target.value, ...(form.id ? {} : { paid: m?.kind !== 'credit' }) })
                }}
              >
                <option value="">Não informada</option>
                {methods.rows.map((m) => (
                  <option key={m.id} value={m.id}>
                    {m.name}
                  </option>
                ))}
              </select>
              {methods.rows.length === 0 && <p className="mt-1 text-xs text-amber-700">Nenhuma forma de pagamento cadastrada. Cadastre em Configurações.</p>}
            </Field>
            {invoicePreview && (
              <p className="rounded-lg bg-indigo-50 px-3 py-2 text-xs text-indigo-700">
                Entra na fatura que fecha em {dateBR(invoicePreview.closeISO)} e vence em {dateBR(invoicePreview.dueISO)}.
              </p>
            )}
            {formCredit && !formMethod?.closing_day && (
              <p className="rounded-lg bg-amber-50 px-3 py-2 text-xs text-amber-700">Cadastre o fechamento e o vencimento deste cartão em Configurações para a fatura ser calculada.</p>
            )}

            {!form.id && form.type === 'expense' && (
              <Field label="Parcelas">
                <input className="input" inputMode="numeric" value={form.installments} onChange={(e) => setForm({ ...form, installments: e.target.value })} />
                {formInstallments > 1 && formAmount > 0 && (
                  <p className="mt-1 text-xs text-slate-500">
                    {formInstallments}× de {money(formAmount / formInstallments)} (uma por mês)
                  </p>
                )}
              </Field>
            )}
            {!form.id && formInstallments <= 1 && (
              <Field label="Repetir nos próximos meses (opcional)">
                <input className="input" inputMode="numeric" value={form.repeat} onChange={(e) => setForm({ ...form, repeat: e.target.value })} placeholder="0" />
                <p className="mt-1 text-xs text-slate-500">Ex.: 11 para lançar o mesmo valor pelos próximos 11 meses (salário, aluguel, assinatura).</p>
              </Field>
            )}
            {form.type === 'expense' && !formCredit && (
              <label className="flex items-center gap-2 text-sm">
                <input type="checkbox" checked={form.is_fixed} onChange={(e) => setForm({ ...form, is_fixed: e.target.checked })} />
                Conta fixa (aparece em “Contas fixas”)
              </label>
            )}
            <label className="flex items-center gap-2 text-sm">
              <input type="checkbox" checked={form.paid} onChange={(e) => setForm({ ...form, paid: e.target.checked })} />
              {form.type === 'income' ? 'Já recebido' : 'Já pago'}
            </label>
            <button className="btn btn-primary w-full" onClick={save} disabled={saving}>
              {saving ? 'Salvando…' : 'Salvar'}
            </button>
          </div>
        )}
      </Modal>
    </div>
  )
}
