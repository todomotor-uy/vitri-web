'use client'

import { useCallback, useState } from 'react'
import { FilterChip } from '../ui/FilterChip'
import { Empty, ErrorNote, Pager, Section } from '../pieces'
import { translateApiError } from '@/lib/api'
import { useFetch } from '@/lib/use-fetch'
import { dateTime, fmt } from '@/lib/format'
import { fetchErrors } from '@/lib/superadmin-api'

// ============================================
// Errors
// ============================================

const SOURCES = [
  { value: 'all', label: 'Todos' },
  { value: 'api', label: 'API (5xx)' },
  { value: 'web-client', label: 'Navegador' },
  { value: 'web-server', label: 'Render' },
]

const SOURCE_LABEL: Record<string, string> = { api: 'API', 'web-client': 'Navegador', 'web-server': 'Render' }

export function ErrorsPanel({ from, to, tenant, siteName }: { from: string; to: string; tenant: string; siteName: (id: string) => string }) {
  const [source, setSource] = useState('all')
  const [page, setPage] = useState(1)
  const [open, setOpen] = useState<string | null>(null)

  const fetcher = useCallback(
    () => fetchErrors({ from, to, source, tenant: tenant || undefined, page }),
    [from, to, source, tenant, page]
  )
  const res = useFetch(fetcher)
  const loading = res.loading
  const error = res.error ? translateApiError(res.error, 'No pudimos cargar los errores') : null
  const rows = res.data?.data ?? []
  const groups = res.data?.groups ?? []
  const total = res.data?.meta.total ?? 0
  const lastPage = res.data?.meta.lastPage ?? 1

  return (
    <Section
      title="Detalle"
      aside={
        <div className="flex gap-2 flex-wrap">
          {SOURCES.map((s) => (
            <FilterChip
              key={s.value}
              active={source === s.value}
              onClick={() => {
                setSource(s.value)
                setPage(1)
              }}
            >
              {s.label}
            </FilterChip>
          ))}
        </div>
      }
    >
      {error && <ErrorNote message={error} />}
      {!error && !loading && total === 0 && (
        <Empty>Sin errores en el período.</Empty>
      )}
      {groups.length > 0 && (
        <div className="bg-surface border border-line rounded-[var(--radius-lg)] overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-line text-left">
                <th className="px-4 py-2 font-semibold text-ink">Más frecuentes</th>
                <th className="px-4 py-2 font-semibold text-ink">Sitio</th>
                <th className="px-4 py-2 font-semibold text-ink text-right">Veces</th>
                <th className="px-4 py-2 font-semibold text-ink text-right">Último</th>
              </tr>
            </thead>
            <tbody>
              {groups.map((g, i) => (
                <tr key={i} className="border-b border-hairline last:border-0 align-top">
                  <td className="px-4 py-2 min-w-[280px]">
                    <span className="tm-eyebrow mr-2">
                      {SOURCE_LABEL[g.source]}
                      {g.status ? ` ${g.status}` : ''}
                    </span>
                    <span className="font-mono text-xs text-ink break-all">{g.where || '—'}</span>
                    <p className="text-muted text-xs mt-0.5 break-words">{g.message}</p>
                  </td>
                  <td className="px-4 py-2 text-muted whitespace-nowrap">{siteName(g.tenantId)}</td>
                  <td className="px-4 py-2 text-right font-mono tabular-nums">{fmt(g.count)}</td>
                  <td className="px-4 py-2 text-right text-muted whitespace-nowrap">{dateTime(g.lastAt)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      {rows.length > 0 && (
        <div className="bg-surface border border-line rounded-[var(--radius-lg)] divide-y divide-hairline">
          <p className="px-4 py-2 tm-eyebrow">Últimos {fmt(total)} en el período</p>
          {rows.map((e) => (
            <div key={e.id} className="px-4 py-2 text-sm">
              <button
                type="button"
                className="w-full text-left flex items-start gap-3 cursor-pointer"
                aria-expanded={open === e.id}
                onClick={() => setOpen(open === e.id ? null : e.id)}
              >
                <span className="text-muted whitespace-nowrap text-xs mt-0.5 w-24 flex-shrink-0">{dateTime(e.createdAt)}</span>
                <span className="min-w-0 flex-1">
                  <span className="tm-eyebrow mr-2">
                    {SOURCE_LABEL[e.source]}
                    {e.status ? ` ${e.status}` : ''} · {siteName(e.tenantId)}
                  </span>
                  <span className="font-mono text-xs text-ink break-all">
                    {e.method ? `${e.method} ` : ''}
                    {e.path || '—'}
                  </span>
                  <span className="block text-muted text-xs break-words">{e.message}</span>
                </span>
              </button>
              {open === e.id && (
                <div className="mt-2 ml-0 sm:ml-[108px] space-y-1 text-xs">
                  {e.route && <p className="text-muted">Ruta: <span className="font-mono">{e.route}</span></p>}
                  {e.durationMs ? <p className="text-muted">Duración: {e.durationMs} ms</p> : null}
                  {e.userAgent && <p className="text-muted break-all">Navegador: {e.userAgent}</p>}
                  {e.detail && (
                    <pre className="bg-sunken rounded-[var(--radius-md)] p-3 overflow-x-auto whitespace-pre-wrap break-all font-mono text-[11px] text-ink max-h-80">
                      {e.detail}
                    </pre>
                  )}
                </div>
              )}
            </div>
          ))}
        </div>
      )}
      <Pager page={page} lastPage={lastPage} busy={loading} onPage={setPage} />
    </Section>
  )
}
