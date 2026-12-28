'use client'

import { useState } from 'react'
import { ExternalLink, Filter, TriangleAlert } from 'lucide-react'
import { bedroomsLabel, formatDiscountPct, httpUrl, money, propTypeLabel, PROPERTY_TYPE_OPTIONS, sitioDePublicacion } from '@/lib/kasat/format'
import {
  alertDraft,
  DEFAULT_FILTERS,
  describeScope,
  hasActiveFilters,
  listQuery,
  MIN_LEVEL_OPTIONS,
  ORDER_OPTIONS,
  PERIOD_OPTIONS,
  validateFilters,
  type Filters,
} from '@/lib/kasat/panel'
import type { MarketList, MarketOpportunity, MarketScope, Sourced } from '@/lib/kasat/types'
import Alerts from './Alerts'
import { H1 } from './shared'
import { Badge, Button, Card, Checkbox, Input, MultiSelect, Select, type BadgeVariant } from './ui'
import { useGet } from './useGet'

const WARNING =
  'Estas propiedades son gestionadas fuera de Kasat. La estimación es orientativa: un descuento ' +
  'grande puede deberse a un error en la publicación (precio o datos mal cargados) o a un error ' +
  'del modelo, no necesariamente a una oportunidad real. Verificá siempre los datos en el enlace ' +
  'original antes de tomar decisiones.'

const API = '/api/kasat/market/opportunities'

/** The list request of a panel state; the server renders the first one. */
export function panelUrl(filters: Filters, operation: 'sale' | 'rent', page: number): string {
  return `${API}?view=admin&${listQuery(filters, operation, page)}`
}

const LEVELS: Record<string, { label: string; variant: BadgeVariant }> = {
  excelente: { label: '★ Excelente', variant: 'success' },
  alto: { label: 'Nivel alto', variant: 'green' },
  medio: { label: 'Nivel medio', variant: 'info' },
  bajo: { label: 'Nivel bajo', variant: 'neutral' },
}

const CONDITIONS: Record<string, { label: string; variant: BadgeVariant }> = {
  a_estrenar: { label: 'A estrenar', variant: 'success' },
  excelente: { label: 'Excelente', variant: 'success' },
  buen_estado: { label: 'Buen estado', variant: 'info' },
  a_refrescar: { label: 'A refrescar', variant: 'warning' },
  a_reciclar: { label: 'A reciclar', variant: 'warning' },
  ruinoso: { label: 'Ruinoso', variant: 'danger' },
  en_obra: { label: 'En obra', variant: 'neutral' },
  indeterminado: { label: 'Estado ?', variant: 'neutral' },
}

const CONDITION_OPTIONS = Object.entries(CONDITIONS)
  .filter(([value]) => value !== 'indeterminado')
  .map(([value, c]) => ({ value, label: c.label }))

const heading = (o: MarketOpportunity) =>
  `${o.property_type ? propTypeLabel(o.property_type) : '—'}${o.zone ? ` · ${o.zone}` : ''}`

const meta = (o: MarketOpportunity) =>
  [
    o.property_type ? propTypeLabel(o.property_type) : null,
    [o.zone, o.department].filter(Boolean).join(', ') || null,
    o.area_covered_m2 ? `${o.area_covered_m2} m²` : null,
    bedroomsLabel(o.bedrooms),
    o.has_garage ? 'garage' : null,
  ]
    .filter(Boolean)
    .join(' · ')

const perMonth = (o: MarketOpportunity) => (o.operation === 'rent' ? ' /mes' : '')

/** Badges of the daily review: strong, level, verdict, off-plan and condition. */
function ReviewTags({ o }: { o: MarketOpportunity }) {
  const level = o.ai_level && o.ai_validated === true ? LEVELS[o.ai_level] : undefined
  const condition = o.ai_condition ? CONDITIONS[o.ai_condition] : undefined
  const [variant, verdict]: [BadgeVariant, string] =
    o.ai_validated === true
      ? ['success', 'Validada']
      : o.ai_validated === false
        ? ['danger', 'Descartada']
        : ['neutral', 'Sin revisar']
  return (
    <div style={{ display: 'flex', flexWrap: 'wrap', gap: 'var(--space-1)' }}>
      {o.strong && <Badge variant="terra">Fuerte</Badge>}
      {level && <Badge variant={level.variant}>{level.label}</Badge>}
      {o.strong && (
        <Badge variant={variant} title={o.ai_reason ?? 'Todavía no la revisó la validación diaria'} style={{ cursor: 'help' }}>
          {verdict}
        </Badge>
      )}
      {o.ai_flags?.includes('en_pozo') && (
        <Badge variant="warning" title="La revisión lo marcó como obra en pozo o proyecto">
          En pozo
        </Badge>
      )}
      {condition && (
        <Badge variant={condition.variant} title={o.ai_image_notes ?? undefined} style={{ cursor: o.ai_image_notes ? 'help' : undefined }}>
          {condition.label}
        </Badge>
      )}
    </div>
  )
}

function ReviewNotes({ o, clamp }: { o: MarketOpportunity; clamp?: boolean }) {
  if (!o.ai_reason && !o.ai_image_notes) return null
  const className = clamp ? 'kst-note kst-clamp-3' : 'kst-note'
  return (
    <div style={{ marginTop: 'var(--space-1)', display: 'grid', gap: 2 }}>
      {o.ai_reason && (
        <span title={o.ai_reason} className={className}>
          {o.ai_reason}
        </span>
      )}
      {o.ai_image_notes && (
        <span title={o.ai_image_notes} className={className}>
          Fotos: {o.ai_image_notes}
        </span>
      )}
    </div>
  )
}

function SourceLink({ o }: { o: MarketOpportunity }) {
  const url = httpUrl(o.url)
  if (!url) return null
  return (
    <a className="kst-source" href={url} target="_blank" rel="nofollow noopener noreferrer">
      {/* The site comes from the URL: the API does not send the source. */}
      Ver en {sitioDePublicacion(url) ?? 'la publicación'} <ExternalLink size={14} aria-hidden="true" />
    </a>
  )
}

/** Admin only in Kasat. A write, so it is disabled here. */
function TeaserToggle({ o }: { o: MarketOpportunity }) {
  return (
    <div>
      <Button size="sm" variant={o.public_teaser ? 'primary' : 'outline'} disabled title="Solo lectura en la vista previa">
        {o.public_teaser ? 'Pública ✓' : 'Hacer pública'}
      </Button>
    </div>
  )
}

function Results({ data, page, onPage }: { data: MarketList; page: number; onPage: (page: number) => void }) {
  const totalPages = Math.max(1, Math.ceil(data.total / data.page_size))
  return (
    <>
      <Card padding="none" className="opps-table">
        <div className="ds-table-scroll">
          <table>
            <thead>
              <tr>
                <th>Propiedad</th>
                <th>Pedido</th>
                <th>Estimado</th>
                <th>Descuento</th>
                <th>Revisión</th>
                <th>Fecha</th>
                <th></th>
              </tr>
            </thead>
            <tbody>
              {data.items.map((o) => (
                <tr key={o.id}>
                  <td style={{ minWidth: 220, maxWidth: 340 }}>
                    <div className="kst-row__title" title={o.title ?? undefined}>
                      {o.title ?? heading(o)}
                    </div>
                    <div className="kst-note">{meta(o)}</div>
                  </td>
                  <td style={{ whiteSpace: 'nowrap' }}>
                    {money(o.asking_price_usd, o.currency)}
                    {perMonth(o)}
                  </td>
                  <td>
                    <span style={{ whiteSpace: 'nowrap' }}>
                      {money(o.predicted_price_usd, o.currency)}
                      {perMonth(o)}
                    </span>
                    {o.predicted_low_usd != null && o.predicted_high_usd != null && (
                      <div className="kst-note">
                        {money(o.predicted_low_usd, o.currency)} – {money(o.predicted_high_usd, o.currency)}
                      </div>
                    )}
                  </td>
                  <td style={{ whiteSpace: 'nowrap' }}>
                    {formatDiscountPct(o.discount_pct) && <Badge variant="green">{formatDiscountPct(o.discount_pct)}</Badge>}
                  </td>
                  <td style={{ minWidth: 220, maxWidth: 320 }}>
                    <ReviewTags o={o} />
                    <ReviewNotes o={o} clamp />
                  </td>
                  <td style={{ whiteSpace: 'nowrap' }}>{o.snapshot_date}</td>
                  <td>
                    <SourceLink o={o} />
                    <TeaserToggle o={o} />
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Card>

      <div className="opps-cards">
        {data.items.map((o) => (
          <Card key={o.id} padding="sm">
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: 'var(--space-2)' }}>
              <div style={{ minWidth: 0 }}>
                <div className="kst-row__title kst-row__title--card" title={o.title ?? undefined}>
                  {o.title ?? heading(o)}
                </div>
                <div className="kst-note">{meta(o)}</div>
              </div>
              {formatDiscountPct(o.discount_pct) && (
                <Badge variant="green" style={{ flexShrink: 0 }}>
                  {formatDiscountPct(o.discount_pct)}
                </Badge>
              )}
            </div>
            <div style={{ marginTop: 'var(--space-2)' }}>
              <ReviewTags o={o} />
            </div>
            <ReviewNotes o={o} />
            <div className="kst-row__prices">
              <span>
                Pedido: <strong>{money(o.asking_price_usd, o.currency)}{perMonth(o)}</strong>
              </span>
              <span style={{ color: 'var(--ink-500)' }}>
                Est.: {money(o.predicted_price_usd, o.currency)}{perMonth(o)}
              </span>
            </div>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginTop: 'var(--space-2)' }}>
              <span className="kst-note">{o.snapshot_date}</span>
              <SourceLink o={o} />
            </div>
            <TeaserToggle o={o} />
          </Card>
        ))}
      </div>

      <div className="kst-pages kst-pages--split">
        <span>
          {data.total} oportunidades — página {data.page} de {totalPages}
        </span>
        <div style={{ display: 'flex', gap: 'var(--space-2)' }}>
          <Button variant="outline" disabled={page <= 1} onClick={() => onPage(page - 1)}>
            Anterior
          </Button>
          <Button variant="outline" disabled={page >= totalPages} onClick={() => onPage(page + 1)}>
            Siguiente
          </Button>
        </div>
      </div>
    </>
  )
}

/**
 * The admin/VIP panel (Oportunidades), with the admin's extras (date history
 * and the teaser toggle). `startFilters` is the default unless the preview's
 * ?fuertes=0 turned "strong only" off.
 */
export default function PanelView({
  initial,
  scope,
  startFilters,
}: {
  initial: Sourced<MarketList>
  scope: MarketScope | null
  startFilters: Filters
}) {
  const allowed = scope?.operations.length ? scope.operations : null
  const [operation, setOperation] = useState<'sale' | 'rent'>(
    allowed && !allowed.includes('sale') ? 'rent' : 'sale',
  )
  const [filters, setFilters] = useState<Filters>(startFilters)
  const [page, setPage] = useState(1)

  const errors = validateFilters(filters)
  const hasErrors = Object.keys(errors).length > 0

  const places = new URLSearchParams({ view: 'admin', operation })
  const departments = useGet<Sourced<string[]>>(`${API}/departments?${places}`)
  filters.department.forEach((d) => places.append('department', d))
  const localities = useGet<Sourced<string[]>>(`${API}/localities?${places}`)

  const list = useGet<Sourced<MarketList>>(hasErrors ? null : panelUrl(filters, operation, page), {
    url: panelUrl(startFilters, 'sale', 1),
    value: initial,
  })
  const data = list.data?.data

  function set<K extends keyof Filters>(k: K, v: Filters[K]) {
    setFilters((f) => ({ ...f, [k]: v }))
    setPage(1)
  }
  function reset(next?: 'sale' | 'rent') {
    if (next) setOperation(next) // zones and cities differ by operation
    setFilters(DEFAULT_FILTERS)
    setPage(1)
  }

  const types = scope?.property_types.length
    ? PROPERTY_TYPE_OPTIONS.filter((o) => scope.property_types.includes(o.label))
    : PROPERTY_TYPE_OPTIONS
  const priceSuffix = operation === 'rent' ? 'moneda public.' : 'USD'

  return (
    <div className="kst-container">
      <h1 className="kst-h1">{H1}</h1>

      <div className="kst-toggle">
        {(!allowed || allowed.includes('sale')) && (
          <Button variant={operation === 'sale' ? 'primary' : 'outline'} onClick={() => reset('sale')}>
            Venta
          </Button>
        )}
        {(!allowed || allowed.includes('rent')) && (
          <Button variant={operation === 'rent' ? 'primary' : 'outline'} onClick={() => reset('rent')}>
            Alquiler
          </Button>
        )}
      </div>

      {scope && (
        <Card accent="green" padding="sm" style={{ marginBottom: 'var(--space-3)' }}>
          <div className="kst-notice">
            <Filter size={18} aria-hidden="true" />
            <span>{describeScope(scope)}</span>
          </div>
        </Card>
      )}

      <Card accent="terra" padding="sm" style={{ marginBottom: 'var(--space-5)' }}>
        <div className="kst-notice">
          <TriangleAlert size={18} aria-hidden="true" />
          <span>{WARNING}</span>
        </div>
      </Card>

      <div className="ds-grid-4 kst-filters">
        <Select label="Período" value={filters.period} options={PERIOD_OPTIONS} onChange={(v) => set('period', v)} />
        {filters.period === 'custom' && (
          <>
            <Input label="Desde" type="date" value={filters.date_from} onChange={(e) => set('date_from', e.target.value)} />
            <Input label="Hasta" type="date" value={filters.date_to} error={errors.date_to} onChange={(e) => set('date_to', e.target.value)} />
          </>
        )}
        <Select label="Nivel de oportunidad" placeholder="Cualquier nivel" value={filters.min_level} options={MIN_LEVEL_OPTIONS} onChange={(v) => set('min_level', v)} />
        <Select label="Ordenar por" value={filters.order} options={ORDER_OPTIONS} onChange={(v) => set('order', v)} />
      </div>
      <div className="ds-grid-4 kst-filters">
        <MultiSelect
          label="Ciudad"
          placeholder={scope?.departments.length ? 'Toda tu zona' : 'Toda ciudad'}
          value={filters.department}
          options={departments.data?.data ?? []}
          // Zones are cleared: one from a removed city would stay applied, out of sight.
          onChange={(v) => {
            setFilters((f) => ({ ...f, department: v, locality: [] }))
            setPage(1)
          }}
        />
        <MultiSelect
          label="Zona"
          placeholder={scope?.localities.length ? 'Toda tu zona' : 'Toda zona'}
          value={filters.locality}
          options={localities.data?.data ?? []}
          onChange={(v) => set('locality', v)}
        />
        <Select label="Tipo" placeholder="Todo tipo" value={filters.type} options={types} onChange={(v) => set('type', v)} />
        <Input label="Dorm. mín" type="number" min={0} value={filters.bedrooms_min} error={errors.bedrooms_min} onChange={(e) => set('bedrooms_min', e.target.value)} />
      </div>
      <div className="ds-grid-4 kst-filters" style={{ marginBottom: 'var(--space-5)' }}>
        <Input
          label="Descuento mínimo"
          type="number"
          max={100}
          suffix="%"
          placeholder="Sin mínimo"
          value={filters.min_discount}
          error={errors.min_discount}
          hint="Vacío = solo precio por debajo del estimado. Un mínimo tiene que ser mayor que 0."
          onChange={(e) => set('min_discount', e.target.value)}
        />
        <Input label="Precio mínimo" type="number" min={0} suffix={priceSuffix} value={filters.min_price} error={errors.min_price} onChange={(e) => set('min_price', e.target.value)} />
        <Input label="Precio máximo" type="number" min={0} suffix={priceSuffix} value={filters.max_price} error={errors.max_price} onChange={(e) => set('max_price', e.target.value)} />
        <Select label="Estado (según fotos)" placeholder="Cualquier estado" value={filters.condition} options={CONDITION_OPTIONS} onChange={(v) => set('condition', v)} />
      </div>
      <div className="kst-checks">
        <div style={{ display: 'flex', gap: 'var(--space-5)', flexWrap: 'wrap' }}>
          <Checkbox
            label="Solo oportunidades fuertes (pedido por debajo del piso estimado)"
            checked={filters.strong_only}
            onChange={(v) => set('strong_only', v)}
          />
          <Checkbox label="Solo con garage" checked={filters.garage_only} onChange={(v) => set('garage_only', v)} />
          <Checkbox label="Solo validadas por la revisión" checked={filters.validated_only} onChange={(v) => set('validated_only', v)} />
          {!filters.validated_only && (
            <Checkbox label="Mostrar descartadas" checked={filters.include_rejected} onChange={(v) => set('include_rejected', v)} />
          )}
        </div>
        {hasActiveFilters(filters) && (
          <Button variant="ghost" onClick={() => reset()}>
            Limpiar filtros
          </Button>
        )}
      </div>

      <Alerts
        draft={hasErrors ? { error: 'Revisá los filtros marcados en rojo antes de guardar la alerta.' } : alertDraft(filters, operation)}
      />

      {hasErrors ? (
        <p role="alert" className="kst-state">Revisá los filtros marcados en rojo para ver resultados.</p>
      ) : list.isError ? (
        <div role="alert" className="kst-state">
          <p style={{ margin: '0 0 var(--space-3)' }}>No pudimos cargar las oportunidades. Puede ser un problema de conexión.</p>
          <Button variant="outline" onClick={list.refetch}>
            Reintentar
          </Button>
        </div>
      ) : list.isLoading ? (
        <p className="kst-empty">Cargando…</p>
      ) : data && data.items.length > 0 ? (
        <Results data={data} page={page} onPage={setPage} />
      ) : (
        <p className="kst-empty">No hay oportunidades con esos filtros.</p>
      )}
    </div>
  )
}
