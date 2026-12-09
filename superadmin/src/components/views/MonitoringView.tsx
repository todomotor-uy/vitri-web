'use client'

import { Filters, useData } from '../DataProvider'
import { BarChart, ErrorNote, PageHeader, Tile, byWeek } from '../pieces'
import { ErrorsPanel } from './ErrorsList'

export default function MonitoringView() {
  const { from, to, tenant, metrics, daily, grouping, siteName, error } = useData()
  const series = grouping === 'week' ? byWeek(daily) : daily

  return (
    <>
      <PageHeader title="Monitoreo" sub="Errores de la API y de los sitios en el período." />
      <Filters />
      {error && <ErrorNote message={error} />}
      {metrics && (
        <div className="grid grid-cols-1 lg:grid-cols-[1fr_2fr] gap-3">
          <div className="grid grid-cols-3 lg:grid-cols-1 gap-3">
            <Tile label="API (5xx)" value={metrics.errors.api} tone="warn" />
            <Tile label="Navegador" value={metrics.errors.webClient} tone="warn" />
            <Tile label="Render" value={metrics.errors.webServer} tone="warn" />
          </div>
          <BarChart title="Errores" points={series} value={(p) => p.errors} unit={grouping === 'week' ? 'semana' : 'día'} />
        </div>
      )}
      <ErrorsPanel key={`${from}|${to}|${tenant}`} from={from} to={to} tenant={tenant} siteName={siteName} />
    </>
  )
}
