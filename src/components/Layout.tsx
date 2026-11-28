import { ReactNode } from 'react'
import { NavLink } from 'react-router-dom'
import { useAuth } from '../hooks/useAuth'

const links = [
  { to: '/', label: 'Início', icon: '🏠' },
  { to: '/controle', label: 'Controle', icon: '🧾' },
  { to: '/orcamento', label: 'Orçamento', icon: '🎯' },
  { to: '/dividas', label: 'Dívidas', icon: '📉' },
  { to: '/metas', label: 'Metas', icon: '🏁' },
  { to: '/investimentos', label: 'Investimentos', icon: '📈' },
  { to: '/insights', label: 'Insights', icon: '💡' },
  { to: '/configuracoes', label: 'Configurações', icon: '⚙️' },
]

export default function Layout({ children }: { children: ReactNode }) {
  const { session, signOut } = useAuth()

  const cls = ({ isActive }: { isActive: boolean }) =>
    `flex items-center gap-3 rounded-xl px-3 py-2 text-sm font-medium transition ${
      isActive ? 'bg-brand-50 text-brand-700' : 'text-slate-600 hover:bg-slate-100'
    }`

  return (
    <div className="min-h-screen md:flex">
      {/* Sidebar (desktop) */}
      <aside className="hidden md:flex md:w-60 md:flex-col md:border-r md:border-slate-200 md:bg-white md:p-4">
        <div className="mb-6 px-2 text-lg font-bold text-brand-700">💸 Meu Financeiro</div>
        <nav className="flex-1 space-y-1">
          {links.map((l) => (
            <NavLink key={l.to} to={l.to} end={l.to === '/'} className={cls}>
              <span>{l.icon}</span>
              {l.label}
            </NavLink>
          ))}
        </nav>
        <div className="border-t border-slate-200 pt-3 text-xs text-slate-500">
          <div className="truncate">{session?.user.email}</div>
          <button className="mt-2 text-red-600 hover:underline" onClick={signOut}>
            Sair
          </button>
        </div>
      </aside>

      <main className="flex-1 p-4 pb-24 md:p-8 md:pb-8">
        <div className="mx-auto max-w-5xl">{children}</div>
      </main>

      {/* Barra inferior (celular) */}
      <nav className="fixed inset-x-0 bottom-0 z-40 flex overflow-x-auto border-t border-slate-200 bg-white md:hidden">
        {links.map((l) => (
          <NavLink
            key={l.to}
            to={l.to}
            end={l.to === '/'}
            className={({ isActive }) =>
              `flex min-w-[4.5rem] flex-1 flex-col items-center gap-0.5 px-2 py-2 text-[11px] ${
                isActive ? 'text-brand-700 font-semibold' : 'text-slate-500'
              }`
            }
          >
            <span className="text-lg leading-none">{l.icon}</span>
            {l.label}
          </NavLink>
        ))}
        <button onClick={signOut} className="flex min-w-[4.5rem] flex-1 flex-col items-center gap-0.5 px-2 py-2 text-[11px] text-red-500">
          <span className="text-lg leading-none">🚪</span>
          Sair
        </button>
      </nav>
    </div>
  )
}
