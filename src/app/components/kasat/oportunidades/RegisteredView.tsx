'use client'

import { useState } from 'react'
import { discountBelowLabel, httpUrl, money, opportunityBadgeText, propTypeLabel } from '@/lib/kasat/format'
import { REGISTERED_PAGE_SIZE } from '@/lib/kasat/panel'
import type { MarketList, MarketOpportunity, Sourced } from '@/lib/kasat/types'
import { H1, LegalNote, SnapshotBanner } from './shared'
import { Badge, Button, Card } from './ui'
import { useGet } from './useGet'

function Item({ o }: { o: MarketOpportunity }) {
  const title = `${o.property_type ? propTypeLabel(o.property_type) : 'Propiedad'}${o.zone ? ` en ${o.zone}` : ''}`
  // Unlike the teaser, this view shows 0 bedrooms as "0 dorm.", as Kasat does.
  const meta = [
    o.department,
    o.bedrooms != null ? `${o.bedrooms} dorm.` : null,
    o.area_covered_m2 != null ? `${Math.round(o.area_covered_m2)} m²` : null,
  ]
    .filter(Boolean)
    .join(' · ')
  const perMonth = o.operation === 'rent' ? ' /mes' : ''
  const below = discountBelowLabel(o.discount_pct)
  const badge = opportunityBadgeText(o.ai_level)
  const url = httpUrl(o.url)
  return (
    <Card accent="terra">
      {badge && (
        <Badge variant="terra" style={{ marginBottom: 'var(--space-2)' }}>
          {badge}
        </Badge>
      )}
      <h2 className="kst-item__title">{title}</h2>
      <p className="kst-item__meta">{meta}</p>
      <p className="kst-item__price">
        {money(o.asking_price_usd, o.currency)}
        {perMonth}
      </p>
      <p className="kst-item__estimate">
        Valor estimado {money(o.predicted_price_usd, o.currency)}
        {perMonth}
        {below ? ` · ${below}` : ''}
      </p>
      {url && (
        <a href={url} target="_blank" rel="nofollow noopener noreferrer">
          Ver aviso original
        </a>
      )}
    </Card>
  )
}

export function registeredUrl(operation: 'sale' | 'rent', page: number): string {
  return `/api/kasat/market/opportunities?view=registered&operation=${operation}&page=${page}&page_size=${REGISTERED_PAGE_SIZE}`
}

/** A registered user's full list of the latest scan (OportunidadesRegistrado): no panel. */
export default function RegisteredView({ initial }: { initial: Sourced<MarketList> }) {
  const [operation, setOperation] = useState<'sale' | 'rent'>('sale')
  const [page, setPage] = useState(1)
  const query = useGet<Sourced<MarketList>>(registeredUrl(operation, page), { url: registeredUrl('sale', 1), value: initial })
  const current = query.data ?? query.previous
  const data = current?.data
  const pages = data ? Math.max(1, Math.ceil(data.total / data.page_size)) : 1
  const change = (op: 'sale' | 'rent') => {
    setOperation(op)
    setPage(1)
  }

  return (
    <div className="kst-container">
      <SnapshotBanner source={current?.source ?? initial.source} />
      <h1 className="kst-h1">{H1}</h1>
      <p className="kst-lead">Todas las propiedades del último análisis publicadas por debajo de su valor estimado.</p>

      <div className="kst-toggle">
        <Button variant={operation === 'sale' ? 'primary' : 'secondary'} onClick={() => change('sale')}>
          Venta
        </Button>
        <Button variant={operation === 'rent' ? 'primary' : 'secondary'} onClick={() => change('rent')}>
          Alquiler
        </Button>
      </div>

      {query.isLoading && !data && <p>Cargando…</p>}
      {query.isError && <p className="kst-error">No pudimos cargar las oportunidades. Probá de nuevo en un rato.</p>}
      {data && data.items.length === 0 && <p className="kst-empty">No hay oportunidades para mostrar.</p>}
      {data && data.items.length > 0 && (
        <div className="ds-grid-2" style={{ marginBottom: 'var(--space-5)' }}>
          {data.items.map((o) => (
            <Item key={o.id} o={o} />
          ))}
        </div>
      )}

      {pages > 1 && (
        <div className="kst-pages">
          <Button variant="secondary" disabled={page <= 1} onClick={() => setPage(page - 1)}>
            Anterior
          </Button>
          <span>
            Página {page} de {pages}
          </span>
          <Button variant="secondary" disabled={page >= pages} onClick={() => setPage(page + 1)}>
            Siguiente
          </Button>
        </div>
      )}

      <LegalNote />
    </div>
  )
}
