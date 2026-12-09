'use client'

import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react'
import { RefreshCw } from 'lucide-react'
import { useAuth } from './AuthProvider'
import { Button } from './ui/Button'
import { Select } from './ui/Select'
import { ApiError, translateApiError } from '@/lib/api'
import { useFetch } from '@/lib/use-fetch'
import { PRESETS, daysAgo, isoDay } from '@/lib/format'
import { type Overview, fetchOverview } from '@/lib/superadmin-api'

/**
 * The period and site being looked at, and the metrics for them. It lives in
 * the shell, so moving between sections keeps the filters.
 */
function useDataState() {
  const { logout } = useAuth()
  const [from, setFrom] = useState(() => daysAgo(29))
  const [to, setTo] = useState(() => isoDay(new Date()))
  const [tenant, setTenant] = useState('')
  const [grouping, setGrouping] = useState<'day' | 'week'>('day')
  const fetcher = useCallback(() => fetchOverview(from, to), [from, to])
  const res = useFetch<Overview>(fetcher)
  const overview = res.data ?? null

  // An expired session: back to the sign-in screen rather than a panel full
  // of 401s.
  useEffect(() => {
    if (res.error instanceof ApiError && res.error.status === 401) logout()
  }, [res.error, logout])

  const sitesById = useMemo(() => new Map((overview?.sites ?? []).map((s) => [s.tenantId, s])), [overview])
  const siteName = useCallback((id: string) => sitesById.get(id)?.name ?? id, [sitesById])
  const siteUrl = useCallback((id: string) => sitesById.get(id)?.baseUrl ?? '', [sitesById])
  const selected = tenant ? overview?.sites.find((s) => s.tenantId === tenant) : undefined

  return {
    from,
    to,
    setFrom,
    setTo,
    tenant,
    setTenant,
    grouping,
    setGrouping,
    overview,
    loading: res.loading,
    reload: res.reload,
    error: res.error ? translateApiError(res.error, 'No pudimos cargar las métricas') : null,
    siteName,
    siteUrl,
    selected,
    metrics: selected?.metrics ?? overview?.total.metrics,
    daily: selected?.series ?? overview?.total.series ?? [],
  }
}

const DataContext = createContext<ReturnType<typeof useDataState> | null>(null)

export function DataProvider({ children }: { children: React.ReactNode }) {
  return <DataContext.Provider value={useDataState()}>{children}</DataContext.Provider>
}

export function useData() {
  const data = useContext(DataContext)
  if (!data) throw new Error('useData needs a DataProvider')
  return data
}

/** The filters, in one row above everything they affect. */
export function Filters({ period = true }: { period?: boolean }) {
  const { from, to, setFrom, setTo, tenant, setTenant, setGrouping, overview, loading, reload } = useData()
  const presetActive = (days: number) => to === isoDay(new Date()) && from === daysAgo(days - 1)

  return (
    <div className="flex flex-wrap items-end gap-3 bg-surface border border-line rounded-[var(--radius-lg)] p-3">
      {period && (
        <>
          <div className="inline-flex flex-wrap rounded-[var(--radius-md)] bg-sunken p-1" role="group" aria-label="Período">
            {PRESETS.map((p) => (
              <button
                key={p.days}
                type="button"
                aria-pressed={presetActive(p.days)}
                className={[
                  'px-3 h-8 text-sm rounded-[var(--radius-sm)] cursor-pointer',
                  presetActive(p.days) ? 'bg-surface text-ink font-semibold shadow-xs' : 'text-muted hover:text-ink',
                ].join(' ')}
                onClick={() => {
                  setFrom(daysAgo(p.days - 1))
                  setTo(isoDay(new Date()))
                  setGrouping(p.days > 60 ? 'week' : 'day')
                }}
              >
                {p.label}
              </button>
            ))}
          </div>
          <label className="tm-field">
            <span className="tm-field__label">Desde</span>
            <input type="date" className="tm-input tm-input--sm" value={from} max={to} onChange={(e) => e.target.value && setFrom(e.target.value)} />
          </label>
          <label className="tm-field">
            <span className="tm-field__label">Hasta</span>
            <input type="date" className="tm-input tm-input--sm" value={to} min={from} onChange={(e) => e.target.value && setTo(e.target.value)} />
          </label>
        </>
      )}
      <div className="min-w-[180px]">
        <Select
          label="Sitio"
          size="sm"
          value={tenant}
          onChange={(e) => setTenant(e.target.value)}
          options={[{ value: '', label: 'Todos' }, ...(overview?.sites ?? []).map((s) => ({ value: s.tenantId, label: s.name }))]}
        />
      </div>
      <Button
        size="sm"
        variant="ghost"
        loading={loading}
        iconLeft={<RefreshCw size={14} aria-hidden="true" />}
        onClick={reload}
        className="ml-auto"
      >
        Actualizar
      </Button>
    </div>
  )
}
