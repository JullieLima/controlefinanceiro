import { ReactNode } from 'react'
import { monthLabel, shiftMonth } from '../lib/format'

export function Modal({ open, onClose, title, children }: { open: boolean; onClose: () => void; title: string; children: ReactNode }) {
  if (!open) return null
  return (
    <div className="fixed inset-0 z-50 flex items-end md:items-center justify-center bg-slate-900/50 p-0 md:p-4" onClick={onClose}>
      <div
        className="w-full md:max-w-md max-h-[92dvh] overflow-y-auto overscroll-contain rounded-t-2xl md:rounded-2xl bg-white p-5 pb-[calc(1.25rem+env(safe-area-inset-bottom))] shadow-xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="mb-4 flex items-center justify-between">
          <h3 className="text-lg font-semibold">{title}</h3>
          <button className="text-slate-400 hover:text-slate-700 text-xl leading-none" onClick={onClose} aria-label="Fechar">
            ×
          </button>
        </div>
        {children}
      </div>
    </div>
  )
}

export function Field({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div>
      <label className="label">{label}</label>
      {children}
    </div>
  )
}

export function PageHeader({ title, subtitle, action }: { title: string; subtitle?: string; action?: ReactNode }) {
  return (
    <div className="mb-5 flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
      <div className="min-w-0">
        <h1 className="break-words text-xl font-bold sm:text-2xl">{title}</h1>
        {subtitle && <p className="text-sm text-slate-500">{subtitle}</p>}
      </div>
      {action && <div className="w-full max-w-full self-start sm:w-auto">{action}</div>}
    </div>
  )
}

export function MonthPicker({ value, onChange }: { value: string; onChange: (v: string) => void }) {
  return (
    <div className="inline-flex items-center gap-1 rounded-xl border border-slate-200 bg-white px-1 py-1">
      <button className="btn border-0" onClick={() => onChange(shiftMonth(value, -1))} aria-label="Mês anterior">
        ‹
      </button>
      <span className="min-w-[8.5rem] text-center text-sm font-medium">{monthLabel(value)}</span>
      <button className="btn border-0" onClick={() => onChange(shiftMonth(value, 1))} aria-label="Próximo mês">
        ›
      </button>
    </div>
  )
}

export function Stat({ label, value, tone = 'default', hint }: { label: string; value: string; tone?: 'default' | 'good' | 'bad'; hint?: string }) {
  const color = tone === 'good' ? 'text-emerald-600' : tone === 'bad' ? 'text-red-600' : 'text-slate-900'
  return (
    <div className="card min-w-0">
      <div className="text-xs font-medium uppercase tracking-wide text-slate-500">{label}</div>
      <div className={`mt-1 break-words text-xl font-bold sm:text-2xl ${color}`}>{value}</div>
      {hint && <div className="mt-1 text-xs text-slate-500">{hint}</div>}
    </div>
  )
}

export function Progress({ value, max, danger }: { value: number; max: number; danger?: boolean }) {
  const p = max > 0 ? Math.min(100, (value / max) * 100) : 0
  const over = danger ?? (max > 0 && value > max)
  return (
    <div className="h-2 w-full overflow-hidden rounded-full bg-slate-100">
      <div className={`h-full rounded-full ${over ? 'bg-red-500' : 'bg-brand-500'}`} style={{ width: `${p}%` }} />
    </div>
  )
}

export const Empty = ({ children }: { children: ReactNode }) => (
  <div className="rounded-xl border border-dashed border-slate-300 p-6 text-center text-sm text-slate-500">{children}</div>
)

/**
 * Lê valores digitados no padrão brasileiro:
 * "701,57" → 701.57 · "1.500,00" → 1500 · "1.500" → 1500 · "12.5" → 12.5
 */
export const numberInput = (v: string) => {
  const s = v.trim().replace(/\s/g, '')
  if (!s) return 0
  let n = s
  if (s.includes(',')) n = s.replace(/\./g, '').replace(',', '.')
  else if (/^\d{1,3}(\.\d{3})+$/.test(s)) n = s.replace(/\./g, '')
  return parseFloat(n) || 0
}
