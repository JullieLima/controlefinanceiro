/**
 * Ícones próprios (SVG), de traço arredondado e macio.
 * Sem dependência externa: tudo fica dentro do app.
 */
const PATHS = {
  home: ['M3 11 12 3l9 8', 'M5 10v9a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2v-9', 'M10 21v-6h4v6'],
  book: ['M5 4h11a3 3 0 0 1 3 3v13H8a3 3 0 0 1-3-3z', 'M5 17a3 3 0 0 1 3-3h11', 'M9 8h6'],
  pie: ['M21 12a9 9 0 1 1-9-9v9z', 'M15 3.5a9 9 0 0 1 5.5 5.5H15z'],
  tag: ['M20.5 13.5l-7 7a2 2 0 0 1-2.8 0L3 12.8V3h9.8l7.7 7.7a2 2 0 0 1 0 2.8z', 'M7.5 7.5h.01'],
  flag: ['M5 21V4', 'M5 4h12l-2 4 2 4H5'],
  sprout: ['M12 21v-9', 'M12 13c0-3.5 2.5-6 7-6 0 4-3 6-7 6z', 'M12 16c0-3-2-5-6-5 0 3.5 2.5 5 6 5z'],
  sparkles: [
    'M12 3l1.9 5.1L19 10l-5.1 1.9L12 17l-1.9-5.1L5 10l5.1-1.9z',
    'M19 16l.7 1.8 1.8.7-1.8.7L19 21l-.7-1.8-1.8-.7 1.8-.7z',
  ],
  sliders: ['M4 7h9', 'M17 7h3', 'M4 17h3', 'M11 17h9', 'M15 4.5v5', 'M9 14.5v5'],
  grid: ['M4 4h6v6H4z', 'M14 4h6v6h-6z', 'M4 14h6v6H4z', 'M14 14h6v6h-6z'],
  logout: ['M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4', 'm16 17 5-5-5-5', 'M21 12H9'],
  plus: ['M12 5v14', 'M5 12h14'],
  x: ['M6 6l12 12', 'M18 6 6 18'],
  pencil: ['M4 20l1-4L16.5 4.5a2.1 2.1 0 0 1 3 3L8 19z', 'M14.5 6.5l3 3'],
  trash: ['M4 7h16', 'M10 11v6', 'M14 11v6', 'M6 7l1 12a2 2 0 0 0 2 2h6a2 2 0 0 0 2-2l1-12', 'M9 7V4h6v3'],
  card: ['M3 7a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2v10a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z', 'M3 10h18', 'M7 15h3'],
  wallet: [
    'M4 7a2 2 0 0 1 2-2h11v4',
    'M4 7v11a2 2 0 0 0 2 2h13a1 1 0 0 0 1-1v-9a1 1 0 0 0-1-1H6a2 2 0 0 1-2-2z',
    'M16 14.5h.01',
  ],
  heart: [
    'M19 14c1.5-1.5 3-3.2 3-5.5A5.5 5.5 0 0 0 16.5 3c-1.8 0-3 .5-4.5 2-1.5-1.5-2.7-2-4.5-2A5.5 5.5 0 0 0 2 8.5c0 2.3 1.5 4.1 3 5.5l7 7z',
  ],
  check: ['m5 12.5 4.5 4.5L19 7.5'],
  'check-circle': ['M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18z', 'm8.5 12.2 2.5 2.5 4.5-5'],
  alert: ['M12 3 2.5 19.5a1 1 0 0 0 .9 1.5h17.2a1 1 0 0 0 .9-1.5z', 'M12 10v4', 'M12 17.5h.01'],
  'alert-circle': ['M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18z', 'M12 8v5', 'M12 16.5h.01'],
  'chevron-left': ['m15 18-6-6 6-6'],
  'chevron-right': ['m9 18 6-6-6-6'],
  refresh: ['M20 12a8 8 0 1 1-2.4-5.7', 'M20 4v4h-4'],
} as const

export type IconName = keyof typeof PATHS

export function Icon({ name, size = 20, className }: { name: IconName; size?: number; className?: string }) {
  return (
    <svg
      viewBox="0 0 24 24"
      width={size}
      height={size}
      fill="none"
      stroke="currentColor"
      strokeWidth={1.8}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      className={className}
    >
      {PATHS[name].map((d, i) => (
        <path key={i} d={d} />
      ))}
    </svg>
  )
}

export type Tone = 'rose' | 'lilac' | 'mint' | 'peach' | 'butter' | 'sky'

// classes escritas por extenso para o Tailwind não descartá-las
const TILE: Record<Tone, string> = {
  rose: 'tile tile-rose',
  lilac: 'tile tile-lilac',
  mint: 'tile tile-mint',
  peach: 'tile tile-peach',
  butter: 'tile tile-butter',
  sky: 'tile tile-sky',
}

/** Quadradinho pastel com um ícone dentro */
export function IconTile({ name, tone = 'rose', size = 40, className = '' }: { name: IconName; tone?: Tone; size?: number; className?: string }) {
  return (
    <span className={`${TILE[tone]} ${className}`} style={{ width: size, height: size }}>
      <Icon name={name} size={Math.round(size * 0.5)} />
    </span>
  )
}

/** Cada área do app tem a sua cor e o seu ícone: o mesmo no menu e no título da página */
export const AREAS: Record<string, { label: string; icon: IconName; tone: Tone }> = {
  '/': { label: 'Início', icon: 'home', tone: 'rose' },
  '/controle': { label: 'Controle', icon: 'book', tone: 'lilac' },
  '/investimentos': { label: 'Investimentos', icon: 'sprout', tone: 'sky' },
  '/dividas': { label: 'Dívidas', icon: 'tag', tone: 'peach' },
  '/orcamento': { label: 'Orçamento', icon: 'pie', tone: 'mint' },
  '/metas': { label: 'Metas', icon: 'flag', tone: 'butter' },
  '/insights': { label: 'Insights', icon: 'sparkles', tone: 'rose' },
  '/configuracoes': { label: 'Configurações', icon: 'sliders', tone: 'lilac' },
}
