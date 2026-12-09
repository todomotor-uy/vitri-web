'use client'

import Link from 'next/link'
import { ExternalLink } from 'lucide-react'
import { Filters, useData } from '../DataProvider'
import { FilterChip } from '../ui/FilterChip'
import { BarChart, ErrorNote, PageHeader, Section, Surface, Tile, byWeek } from '../pieces'
import { SitesTable } from './SitesTable'
import { fmt } from '@/lib/format'
import type { SiteOverview } from '@/lib/superadmin-api'

function SiteCard({ site }: { site: SiteOverview }) {
  const m = site.metrics
  const errors = m.errors.api + m.errors.webClient + m.errors.webServer
  const figures = [
    { label: 'Usuarios', value: m.users.total },
    { label: 'Avisos', value: m.classifieds.active },
    { label: 'Por revisar', value: m.pendingModeration },
    { label: 'Errores', value: errors, warn: errors > 0 },
  ]
  return (
    <Surface className="p-4 space-y-3">
      <div className="flex items-start justify-between gap-2">
        <h3 className="font-display font-bold text-ink">{site.name}</h3>
        {site.baseUrl && (
          <a href={site.baseUrl} target="_blank" rel="noreferrer" aria-label={`Abrir ${site.name}`} className="text-muted hover:text-ink">
            <ExternalLink size={15} aria-hidden="true" />
          </a>
        )}
      </div>
      <dl className="grid grid-cols-4 gap-2">
        {figures.map((f) => (
          <div key={f.label}>
            <dt className="text-[11px] text-muted">{f.label}</dt>
            <dd className={`font-mono text-lg tabular-nums ${f.warn ? 'text-danger-ink' : 'text-ink'}`}>{fmt(f.value)}</dd>
          </div>
        ))}
      </dl>
    </Surface>
  )
}

export default function OverviewView() {
  const { overview, metrics, daily, grouping, setGrouping, selected, error } = useData()
  const series = grouping === 'week' ? byWeek(daily) : daily
  const unit = grouping === 'week' ? 'semana' : 'día'

  return (
    <>
      <PageHeader
        title={selected ? selected.name : 'Todos los sitios'}
        sub="Los conteos «en el período» dependen de las fechas; el resto es el estado de hoy."
      />
      <Filters />
      {error && <ErrorNote message={error} />}
      {!metrics && !error && <p className="text-sm text-muted">Cargando…</p>}
      {metrics && (
        <>
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
            <Tile label="Usuarios" value={metrics.users.total} sub={`+${fmt(metrics.users.new)} nuevos · ${fmt(metrics.users.active)} activos`} />
            <Tile label="Clasificados vigentes" value={metrics.classifieds.active} sub={`+${fmt(metrics.classifieds.new)} en el período`} />
            <Tile label="Comercios aprobados" value={metrics.dealerships.approved} sub={`${fmt(metrics.dealerships.pending)} pendientes`} />
            <Tile label="Pendiente de revisar" value={metrics.pendingModeration} sub="comercios y avisos" tone="warn" />
          </div>

          <Section
            title="Actividad"
            aside={
              <div className="flex gap-2">
                <FilterChip active={grouping === 'day'} onClick={() => setGrouping('day')}>
                  Por día
                </FilterChip>
                <FilterChip active={grouping === 'week'} onClick={() => setGrouping('week')}>
                  Por semana
                </FilterChip>
              </div>
            }
          >
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              <BarChart title="Usuarios nuevos" points={series} value={(p) => p.newUsers} unit={unit} />
              <BarChart title="Clasificados nuevos" points={series} value={(p) => p.classifieds} unit={unit} />
            </div>
          </Section>

          {overview && (
            <Section
              title="Sitios"
              aside={
                <Link href="/configuracion" className="text-sm text-accent hover:underline">
                  Configurar módulos
                </Link>
              }
            >
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                {overview.sites.map((s) => (
                  <SiteCard key={s.tenantId} site={s} />
                ))}
              </div>
              <details className="bg-surface border border-line rounded-[var(--radius-lg)]">
                <summary className="px-4 py-3 text-sm font-semibold text-ink cursor-pointer">Todas las métricas por sitio</summary>
                <div className="border-t border-line">
                  <SitesTable overview={overview} />
                </div>
              </details>
            </Section>
          )}
        </>
      )}
    </>
  )
}
