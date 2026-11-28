const brl = new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' })

export const money = (v: number) => brl.format(v || 0)
export const pct = (v: number, digits = 0) => `${(v || 0).toFixed(digits).replace('.', ',')}%`

export const todayISO = () => {
  const d = new Date()
  const off = d.getTimezoneOffset()
  return new Date(d.getTime() - off * 60000).toISOString().slice(0, 10)
}

/** 'YYYY-MM' do mês atual (horário local) */
export const currentMonth = () => todayISO().slice(0, 7)
export const currentYear = () => Number(todayISO().slice(0, 4))

export const monthOf = (isoDate: string) => isoDate.slice(0, 7)

export const shiftMonth = (ym: string, delta: number) => {
  const [y, m] = ym.split('-').map(Number)
  const d = new Date(y, m - 1 + delta, 1)
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`
}

export const daysInMonth = (ym: string) => {
  const [y, m] = ym.split('-').map(Number)
  return new Date(y, m, 0).getDate()
}

/** Monta 'YYYY-MM-DD' limitando o dia ao último dia do mês (ex.: dia 31 em fevereiro → 28) */
export const dateInMonth = (ym: string, day: number) =>
  `${ym}-${String(Math.min(Math.max(day, 1), daysInMonth(ym))).padStart(2, '0')}`

/** Soma meses a uma data ISO mantendo o dia (limitado ao fim do mês) */
export const addMonthsISO = (iso: string, n: number) => {
  const day = Number(iso.slice(8, 10))
  return dateInMonth(shiftMonth(iso.slice(0, 7), n), day)
}

export const monthLabel = (ym: string, short = false) => {
  const [y, m] = ym.split('-').map(Number)
  const s = new Date(y, m - 1, 1).toLocaleDateString('pt-BR', {
    month: short ? 'short' : 'long',
    year: short ? '2-digit' : 'numeric',
  })
  return s.charAt(0).toUpperCase() + s.slice(1)
}

export const monthShort = (m: number) => {
  const s = new Date(2000, m - 1, 1).toLocaleDateString('pt-BR', { month: 'short' }).replace('.', '')
  return s.charAt(0).toUpperCase() + s.slice(1)
}

export const dateBR = (iso: string) => {
  const [y, m, d] = iso.split('-')
  return `${d}/${m}/${y}`
}

export const dayMonthBR = (iso: string) => {
  const [, m, d] = iso.split('-')
  return `${d}/${m}`
}

export const monthsBetween = (fromISO: string, toISO: string) => {
  const [y1, m1] = fromISO.split('-').map(Number)
  const [y2, m2] = toISO.split('-').map(Number)
  return (y2 - y1) * 12 + (m2 - m1)
}
