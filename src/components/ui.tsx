import { ReactNode } from 'react'
import { useLocation } from 'react-router-dom'
import { monthLabel, shiftMonth } from '../lib/format'
import { AREAS, Icon, IconTile } from './Icon'

export function Modal({ open, onClose, title, children }: { open: boolean; onClose: () => void; title: string; children: ReactNode }) {
  if (!open) return null
  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-slate-800/40 p-0 backdrop-blur-sm md:items-center md:p-4" onClick={onClose}>
      <div
        className="max-h-[92dvh] w-full overflow-y-auto overscroll-contain rounded-t-[28px] bg-white p-5 pb-[calc(1.25rem+env(safe-area-inset-bottom))] shadow-lift md:max-w-md md:rounded-3xl"
        onClick={(e) => e.stopPropagation()}
        role="dialog"
        aria-modal="true"
        aria-label={title}
      >
        <div className="mb-4 flex items-center justify-between gap-3">
          <h3 className="text-xl font-semibold">{title}</h3>
          <button className="btn btn-icon border-0 text-slate-500" onClick={onClose} aria-label="Fechar">
            <Icon name="x" size={18} />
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
  const { pathname } = useLocation()
  const area = AREAS[pathname]
  return (
    <div className="mb-5 flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
      <div className="flex min-w-0 items-center gap-3">
        {area && <IconTile name={area.icon} tone={area.tone} size={46} />}
        <div className="min-w-0">
          <h1 className="break-words text-2xl font-semibold leading-tight sm:text-3xl">{title}</h1>
          {subtitle && <p className="text-sm text-slate-500">{subtitle}</p>}
        </div>
      </div>
      {action && <div className="w-full max-w-full self-start sm:w-auto">{action}</div>}
    </div>
  )
}

export function MonthPicker({ value, onChange }: { value: string; onChange: (v: string) => void }) {
  return (
    <div className="inline-flex items-center gap-1 rounded-full border border-slate-200 bg-white p-1 shadow-soft">
      <button className="btn btn-icon border-0" onClick={() => onChange(shiftMonth(value, -1))} aria-label="Mês anterior">
        <Icon name="chevron-left" size={18} />
      </button>
      <span className="min-w-[8.5rem] text-center font-display text-base font-semibold">{monthLabel(value)}</span>
      <button className="btn btn-icon border-0" onClick={() => onChange(shiftMonth(value, 1))} aria-label="Próximo mês">
        <Icon name="chevron-right" size={18} />
      </button>
    </div>
  )
}

export function Stat({ label, value, tone = 'default', hint }: { label: string; value: string; tone?: 'default' | 'good' | 'bad'; hint?: string }) {
  const color = tone === 'good' ? 'text-emerald-600' : tone === 'bad' ? 'text-red-600' : 'text-slate-800'
  return (
    <div className="card min-w-0">
      <div className="text-sm font-semibold text-slate-500">{label}</div>
      <div className={`money mt-1 break-words text-xl font-semibold sm:text-2xl ${color}`}>{value}</div>
      {hint && <div className="mt-1 text-xs text-slate-500">{hint}</div>}
    </div>
  )
}

export function Progress({ value, max, danger }: { value: number; max: number; danger?: boolean }) {
  const p = max > 0 ? Math.min(100, (value / max) * 100) : 0
  const over = danger ?? (max > 0 && value > max)
  return (
    <div className="h-2.5 w-full overflow-hidden rounded-full bg-slate-100">
      <div className={`h-full rounded-full ${over ? 'bg-red-500' : 'bg-brand-500'}`} style={{ width: `${p}%` }} />
    </div>
  )
}

export const Empty = ({ children }: { children: ReactNode }) => (
  <div className="flex flex-col items-center gap-2 rounded-3xl border border-dashed border-slate-300 bg-brand-50/60 p-6 text-center text-sm text-slate-500">
    <span className="tile tile-rose h-9 w-9">
      <Icon name="heart" size={18} />
    </span>
    <div>{children}</div>
  </div>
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
