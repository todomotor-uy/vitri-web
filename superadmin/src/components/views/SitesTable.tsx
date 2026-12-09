'use client'

import { ExternalLink } from 'lucide-react'
import { fmt } from '@/lib/format'
import type { Overview, SiteMetrics } from '@/lib/superadmin-api'

// ============================================
// Per-site table
// ============================================

type Row = { label: string; get: (m: SiteMetrics) => number; module?: string; hint?: string }
type Group = { title: string; rows: Row[] }

const GROUPS: Group[] = [
  {
    title: 'Usuarios',
    rows: [
      { label: 'Total', get: (m) => m.users.total },
      { label: 'Nuevos en el período', get: (m) => m.users.new },
      { label: 'Activos en el período', get: (m) => m.users.active, hint: 'Iniciaron sesión o usaron el sitio con sesión' },
      { label: 'Suspendidos', get: (m) => m.users.suspended },
    ],
  },
  {
    title: 'Clasificados',
    rows: [
      { label: 'Publicados (vigentes)', get: (m) => m.classifieds.active, module: 'classifieds' },
      { label: 'Vencidos', get: (m) => m.classifieds.expired, module: 'classifieds' },
      { label: 'Pausados', get: (m) => m.classifieds.paused, module: 'classifieds' },
      { label: 'Vendidos', get: (m) => m.classifieds.sold, module: 'classifieds' },
      { label: 'Eliminados', get: (m) => m.classifieds.deleted, module: 'classifieds' },
      { label: 'Nuevos en el período', get: (m) => m.classifieds.new, module: 'classifieds' },
    ],
  },
  {
    title: 'Comercios',
    rows: [
      { label: 'Aprobados', get: (m) => m.dealerships.approved, module: 'storefronts' },
      { label: 'Pendientes de revisión', get: (m) => m.dealerships.pending, module: 'storefronts' },
      { label: 'Rechazados', get: (m) => m.dealerships.rejected, module: 'storefronts' },
      { label: 'Suspendidos', get: (m) => m.dealerships.suspended, module: 'storefronts' },
      { label: 'Solicitudes en el período', get: (m) => m.dealerships.new, module: 'storefronts' },
    ],
  },
  {
    title: 'Contenido',
    rows: [
      { label: 'Notas publicadas', get: (m) => m.posts.published, module: 'news' },
      { label: 'Notas publicadas en el período', get: (m) => m.posts.new, module: 'news' },
      { label: 'Notas en borrador', get: (m) => m.posts.drafts, module: 'news' },
      { label: 'Notas programadas', get: (m) => m.posts.scheduled, module: 'news' },
      { label: 'Eventos publicados', get: (m) => m.events.published, module: 'events' },
      { label: 'Eventos próximos', get: (m) => m.events.upcoming, module: 'events' },
      { label: 'Comentarios visibles', get: (m) => m.comments.visible },
      { label: 'Comentarios en el período', get: (m) => m.comments.new },
      { label: 'Comentarios borrados en el período', get: (m) => m.comments.removed },
      { label: 'Vehículos en catálogo', get: (m) => m.catalog.vehicles, module: 'catalog' },
    ],
  },
  {
    title: 'Publicidad',
    rows: [
      { label: 'Campañas activas hoy', get: (m) => m.ads.activeCampaigns, module: 'ads' },
      { label: 'Impresiones', get: (m) => m.ads.impressions, module: 'ads', hint: 'Del resumen diario: los últimos días pueden faltar' },
      { label: 'Clics', get: (m) => m.ads.clicks, module: 'ads' },
    ],
  },
  {
    title: 'Salud',
    rows: [
      { label: 'Errores de la API (5xx)', get: (m) => m.errors.api },
      { label: 'Errores en el navegador', get: (m) => m.errors.webClient },
      { label: 'Errores al renderizar', get: (m) => m.errors.webServer },
      { label: 'Comentarios de usuarios', get: (m) => m.feedback.new },
      { label: 'Comentarios sin leer', get: (m) => m.feedback.unread },
    ],
  },
]

export function SitesTable({ overview }: { overview: Overview }) {
  const sites = overview.sites
  return (
    <div className="overflow-x-auto">
      <table className="w-full text-sm">
        <thead>
          <tr className="border-b border-line text-left">
            <th className="px-4 py-3 font-semibold text-ink">Métrica</th>
            {sites.map((s) => (
              <th key={s.tenantId} className="px-4 py-3 font-semibold text-ink text-right whitespace-nowrap">
                {s.baseUrl ? (
                  <a href={s.baseUrl} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 hover:underline">
                    {s.name}
                    <ExternalLink size={12} aria-hidden="true" />
                  </a>
                ) : (
                  s.name
                )}
                {!s.active && <span className="block tm-eyebrow">inactivo</span>}
              </th>
            ))}
            <th className="px-4 py-3 font-semibold text-ink text-right">Total</th>
          </tr>
        </thead>
        <tbody>
          {GROUPS.map((g) => {
            // A group nobody uses (no site has the module) is noise.
            const rows = g.rows.filter((r) => !r.module || sites.some((s) => s.modules.includes(r.module!)) || r.get(overview.total.metrics) > 0)
            if (rows.length === 0) return null
            return (
              <FragmentRows key={g.title} title={g.title} colSpan={sites.length + 2}>
                {rows.map((r) => (
                  <tr key={r.label} className="border-b border-hairline last:border-0">
                    <td className="px-4 py-2 text-muted" title={r.hint}>
                      {r.label}
                    </td>
                    {sites.map((s) => {
                      const off = r.module && !s.modules.includes(r.module) && r.get(s.metrics) === 0
                      return (
                        <td key={s.tenantId} className="px-4 py-2 text-right font-mono tabular-nums text-ink">
                          {off ? <span className="text-muted" title="Módulo apagado en este sitio">—</span> : fmt(r.get(s.metrics))}
                        </td>
                      )
                    })}
                    <td className="px-4 py-2 text-right font-mono tabular-nums font-semibold text-ink">
                      {fmt(r.get(overview.total.metrics))}
                    </td>
                  </tr>
                ))}
              </FragmentRows>
            )
          })}
        </tbody>
      </table>
    </div>
  )
}

function FragmentRows({ title, colSpan, children }: { title: string; colSpan: number; children: React.ReactNode }) {
  return (
    <>
      <tr className="bg-sunken">
        <td colSpan={colSpan} className="px-4 py-2 tm-eyebrow">
          {title}
        </td>
      </tr>
      {children}
    </>
  )
}
