'use client'

import Link from 'next/link'
import { use, useCallback, useEffect, useMemo, useState } from 'react'
import { usePathname } from 'next/navigation'
import { ExternalLink } from 'lucide-react'
import RequireAuth from '../../components/RequireAuth'
import { useModule } from '../../components/SiteSettingsProvider'
import { Badge } from '../../components/ui/Badge'
import { MEMBER_ROLE_LABELS, bookingErrorMessage, fetchOrganization, type OrgPanel, agree } from '@/lib/erp'
import { BizContext, buildBizCtx, type BizCtx } from './BizContext'
import { panelTabs } from './modules'
import { Note } from '../ui'

function Shell({ id, children }: { id: string; children: React.ReactNode }) {
  const pathname = usePathname()
  const classifieds = useModule('classifieds')
  const [data, setData] = useState<OrgPanel | null>(null)
  const [error, setError] = useState<string | null>(null)

  const load = useCallback(() => {
    fetchOrganization(id)
      .then(setData)
      .catch((err) => setError(bookingErrorMessage(err, 'No pudimos abrir el panel de este negocio.')))
  }, [id])
  useEffect(load, [load])

  const ctx = useMemo<BizCtx | null>(() => (data ? buildBizCtx(id, data, load) : null), [data, id, load])

  if (error) {
    return (
      <div className="max-w-2xl mx-auto px-4 py-10 space-y-3">
        <Note>{error}</Note>
        <Link href="/negocio" className="text-sm text-accent">
          Volver a mis negocios
        </Link>
      </div>
    )
  }
  if (!ctx) return <p className="max-w-5xl mx-auto px-4 py-10 text-sm text-muted">Cargando…</p>

  const v = ctx.vocabulary
  const base = `/negocio/${id}`
  const bk = ctx.bookingsModule
  // Who sees what: the API checks the role on every call; this only keeps
  // screens that would answer 403 out of the menu.
  const tabs = panelTabs(ctx, base, { classifieds })

  return (
    <BizContext.Provider value={ctx}>
      <div className="border-b border-line bg-surface">
        <div className="max-w-6xl mx-auto px-4 pt-4">
          <div className="flex flex-wrap items-center gap-3">
            <Link href="/negocio" className="text-xs text-muted hover:text-ink">
              Mis negocios
            </Link>
            <span className="text-xs text-muted">/</span>
            <span className="font-display font-bold text-ink">{ctx.business.name}</span>
            <Badge size="sm">{MEMBER_ROLE_LABELS[ctx.role]}</Badge>
            {bk && !ctx.takesBookings && (
              <Badge size="sm" tone="warning">
                {v.bookings} {agree(v.booking, 'apagadas', 'apagados')}
              </Badge>
            )}
            <Link
              href={`/comercios/${ctx.business.slug}`}
              className="ml-auto text-xs text-muted hover:text-ink inline-flex items-center gap-1"
            >
              Ver la página <ExternalLink size={12} aria-hidden="true" />
            </Link>
          </div>
          <nav className="flex gap-1 overflow-x-auto mt-2" aria-label="Secciones del negocio">
            {tabs.map((t) => {
              const active = t.exact ? pathname === t.href : pathname.startsWith(t.href)
              return (
                <Link
                  key={t.href}
                  href={t.href}
                  aria-current={active ? 'page' : undefined}
                  className={[
                    'px-3 py-2.5 text-sm whitespace-nowrap border-b-2 -mb-px transition-colors',
                    active ? 'border-accent text-ink font-semibold' : 'border-transparent text-muted hover:text-ink',
                  ].join(' ')}
                >
                  {t.label}
                </Link>
              )
            })}
          </nav>
        </div>
      </div>
      <div className="max-w-6xl mx-auto px-4 py-6">{children}</div>
    </BizContext.Provider>
  )
}

export default function BusinessPanelLayout({
  children,
  params,
}: {
  children: React.ReactNode
  params: Promise<{ businessId: string }>
}) {
  const { businessId } = use(params)
  return (
    <RequireAuth title="Iniciá sesión para entrar al panel">
      <Shell id={businessId}>{children}</Shell>
    </RequireAuth>
  )
}
