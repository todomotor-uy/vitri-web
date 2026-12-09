'use client'

import Link from 'next/link'
import { usePathname } from 'next/navigation'
import { Activity, LayoutDashboard, LogOut, MessageSquare, Settings } from 'lucide-react'
import { DataProvider, useData } from './DataProvider'
import { fmt } from '@/lib/format'

const SECTIONS = [
  { href: '/', label: 'Resumen', icon: LayoutDashboard },
  { href: '/monitoreo', label: 'Monitoreo', icon: Activity },
  { href: '/comentarios', label: 'Comentarios', icon: MessageSquare },
  { href: '/configuracion', label: 'Configuración', icon: Settings },
]

function Nav() {
  const pathname = usePathname()
  const { overview } = useData()
  const m = overview?.total.metrics
  const badges: Record<string, number> = {
    '/monitoreo': m ? m.errors.api + m.errors.webClient + m.errors.webServer : 0,
    '/comentarios': m?.feedback.unread ?? 0,
  }
  return (
    <nav aria-label="Secciones" className="grid grid-cols-4 lg:flex lg:flex-col gap-1 px-2 lg:px-3 pb-2 lg:pb-0">
      {SECTIONS.map(({ href, label, icon: Icon }) => {
        const active = pathname === href
        return (
          <Link
            key={href}
            href={href}
            aria-current={active ? 'page' : undefined}
            className={[
              'relative flex flex-col lg:flex-row items-center justify-center lg:justify-start gap-1 lg:gap-2.5 lg:px-3 h-14 lg:h-10',
              'rounded-[var(--radius-md)] text-[11px] lg:text-sm',
              active ? 'bg-accent text-white! font-semibold' : 'text-white/70! hover:text-white! hover:bg-white/10',
            ].join(' ')}
          >
            <Icon size={16} aria-hidden="true" />
            {label}
            {badges[href] > 0 && (
              <span className="absolute top-1 right-1 lg:static lg:ml-auto font-mono text-[10px] lg:text-[11px] bg-white/15 rounded-full px-1.5 lg:px-2 lg:py-0.5">{fmt(badges[href])}</span>
            )}
          </Link>
        )
      })}
    </nav>
  )
}

export default function Shell({ email, onLogout, children }: { email: string; onLogout: () => void; children: React.ReactNode }) {
  return (
    <DataProvider>
      <div className="min-h-screen lg:flex">
        <aside className="bg-navy-deep text-white lg:w-60 lg:flex-shrink-0 lg:h-screen lg:sticky lg:top-0 lg:flex lg:flex-col">
          <div className="flex items-center justify-between gap-3 px-6 h-14 lg:h-20">
            <p className="font-display font-bold text-lg">
              Vitri <span className="text-white/60 font-medium text-sm">superadmin</span>
            </p>
            <button type="button" onClick={onLogout} aria-label="Salir" className="lg:hidden text-white/70 cursor-pointer p-2">
              <LogOut size={18} aria-hidden="true" />
            </button>
          </div>
          <Nav />
          <div className="hidden lg:block mt-auto p-4 border-t border-white/10">
            <p className="text-xs text-white/60 truncate" title={email}>
              {email}
            </p>
            <button type="button" onClick={onLogout} className="mt-2 flex items-center gap-2 text-sm text-white/80 hover:text-white cursor-pointer">
              <LogOut size={14} aria-hidden="true" />
              Salir
            </button>
          </div>
        </aside>
        <main className="flex-1 min-w-0">
          <div className="max-w-6xl mx-auto px-4 sm:px-6 py-6 sm:py-8 space-y-6">{children}</div>
        </main>
      </div>
    </DataProvider>
  )
}
