import { ReactNode, useState } from 'react'
import { NavLink, useLocation } from 'react-router-dom'
import { useAuth } from '../hooks/useAuth'
import { AREAS, Icon, IconTile } from './Icon'

const links = Object.entries(AREAS).map(([to, a]) => ({ to, ...a }))

function Logo() {
  return (
    <div className="flex items-center gap-2.5">
      <span className="tile tile-rose h-10 w-10">
        <Icon name="heart" size={20} />
      </span>
      <span className="font-display text-lg font-semibold leading-tight text-slate-800">Meu Financeiro</span>
    </div>
  )
}

export default function Layout({ children }: { children: ReactNode }) {
  const { session, signOut } = useAuth()
  const { pathname } = useLocation()
  const [moreOpen, setMoreOpen] = useState(false)
  const primaryLinks = links.slice(0, 4)
  const moreLinks = links.slice(4)

  return (
    <div className="min-h-screen md:flex">
      {/* Menu lateral (computador) */}
      <aside className="hidden border-r border-slate-200 bg-white/70 backdrop-blur md:flex md:w-64 md:flex-col md:p-5">
        <div className="mb-7 px-1">
          <Logo />
        </div>
        <nav className="flex-1 space-y-1">
          {links.map((l) => (
            <NavLink
              key={l.to}
              to={l.to}
              end={l.to === '/'}
              className={({ isActive }) =>
                `flex items-center gap-3 rounded-full py-1.5 pl-1.5 pr-4 text-sm transition ${
                  isActive ? 'bg-brand-50 font-semibold text-slate-800 shadow-soft' : 'font-medium text-slate-600 hover:bg-brand-50/60'
                }`
              }
            >
              <IconTile name={l.icon} tone={l.tone} size={36} />
              {l.label}
            </NavLink>
          ))}
        </nav>
        <div className="border-t border-slate-200 pt-4 text-xs text-slate-500">
          <div className="truncate">{session?.user.email}</div>
          <button className="btn mt-3 w-full text-slate-600" onClick={signOut}>
            <Icon name="logout" size={16} />
            Sair
          </button>
        </div>
      </aside>

      <main className="min-w-0 flex-1 p-3 pb-28 sm:p-4 sm:pb-28 md:p-8 md:pb-8">
        <div className="mx-auto min-w-0 max-w-5xl">{children}</div>
      </main>

      {/* Barra inferior (celular) */}
      <nav className="fixed inset-x-0 bottom-0 z-40 flex rounded-t-[28px] border-t border-slate-200 bg-white/90 px-1 pb-[env(safe-area-inset-bottom)] pt-1.5 shadow-lift backdrop-blur md:hidden">
        {primaryLinks.map((l) => (
          <NavLink
            key={l.to}
            to={l.to}
            end={l.to === '/'}
            onClick={() => setMoreOpen(false)}
            className={({ isActive }) =>
              `flex min-w-0 flex-1 flex-col items-center gap-0.5 px-0 py-1 text-[10px] tracking-tight ${isActive ? 'font-semibold text-slate-800' : 'font-medium text-slate-500'}`
            }
          >
            {({ isActive }) => (
              <>
                <IconTile name={l.icon} tone={l.tone} size={36} className={isActive ? 'shadow-soft' : 'opacity-60'} />
                <span className="max-w-full truncate">{l.label}</span>
              </>
            )}
          </NavLink>
        ))}
        <div className="relative flex min-w-0 flex-1">
          {moreOpen && (
            <div className="absolute bottom-full right-1 mb-3 w-60 rounded-3xl border border-slate-200 bg-white p-2 shadow-lift">
              {moreLinks.map((l) => (
                <NavLink
                  key={l.to}
                  to={l.to}
                  onClick={() => setMoreOpen(false)}
                  className={({ isActive }) =>
                    `flex items-center gap-3 rounded-full py-1.5 pl-1.5 pr-4 text-sm ${
                      isActive ? 'bg-brand-50 font-semibold text-slate-800' : 'font-medium text-slate-600 hover:bg-brand-50/60'
                    }`
                  }
                >
                  <IconTile name={l.icon} tone={l.tone} size={36} />
                  {l.label}
                </NavLink>
              ))}
              <button
                onClick={signOut}
                className="flex w-full items-center gap-3 rounded-full py-1.5 pl-1.5 pr-4 text-left text-sm font-medium text-red-600 hover:bg-red-50"
              >
                <span className="tile h-9 w-9 bg-red-50 text-red-600">
                  <Icon name="logout" size={18} />
                </span>
                Sair
              </button>
            </div>
          )}
          <button
            type="button"
            aria-expanded={moreOpen}
            aria-label={moreOpen ? 'Fechar mais opções' : 'Abrir mais opções'}
            onClick={() => setMoreOpen(!moreOpen)}
            className={`flex w-full flex-col items-center gap-0.5 px-0 py-1 text-[10px] tracking-tight ${
              moreOpen || moreLinks.some((l) => pathname === l.to) ? 'font-semibold text-slate-800' : 'font-medium text-slate-500'
            }`}
          >
            <span className={`tile h-9 w-9 bg-slate-100 text-slate-600 ${moreOpen ? 'shadow-soft' : 'opacity-60'}`}>
              <Icon name="grid" size={18} />
            </span>
            Mais
          </button>
        </div>
      </nav>
    </div>
  )
}
