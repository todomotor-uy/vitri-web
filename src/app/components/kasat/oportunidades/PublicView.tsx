import { bedroomsLabel, discountBelowLabel, formatSelectionDate, money, opportunityBadgeText, propTypeLabel } from '@/lib/kasat/format'
import type { PublicOpportunity, Sourced, PublicOpportunities } from '@/lib/kasat/types'
import { H1, LegalNote, SnapshotBanner } from './shared'
import { Badge, Button, Card } from './ui'

function Item({ o }: { o: PublicOpportunity }) {
  const title = `${o.property_type ? propTypeLabel(o.property_type) : 'Propiedad'}${o.zone ? ` en ${o.zone}` : ''}`
  const meta = [
    o.department,
    bedroomsLabel(o.bedrooms),
    o.area_covered_m2 != null ? `${Math.round(o.area_covered_m2)} m²` : null,
  ]
    .filter(Boolean)
    .join(' · ')
  const perMonth = o.operation === 'rent' ? ' /mes' : ''
  const below = discountBelowLabel(o.discount_pct)
  const badge = opportunityBadgeText(o.level)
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
        {money(o.asking_price, o.currency)}
        {perMonth}
      </p>
      <p className="kst-item__estimate">
        Valor estimado {money(o.estimated_price, o.currency)}
        {perMonth}
        {below ? ` · ${below}` : ''}
      </p>
      {o.url && (
        <a href={o.url} target="_blank" rel="nofollow noopener noreferrer">
          Ver aviso original
        </a>
      )}
    </Card>
  )
}

/** The anonymous teaser (OportunidadesPublica): at most 4 hand-picked, no photos. */
export default function PublicView({ teaser }: { teaser: Sourced<PublicOpportunities> }) {
  const { as_of, items } = teaser.data
  return (
    <div className="kst-container">
      <SnapshotBanner source={teaser.source} />
      <h1 className="kst-h1">{H1}</h1>
      <p className="kst-lead">
        Cada día seleccionamos un puñado de propiedades publicadas por debajo de su valor estimado.
        {as_of && ` Selección del ${formatSelectionDate(as_of)}.`}
      </p>

      {items.length === 0 ? (
        <p className="kst-empty">Todavía no hay oportunidades seleccionadas para hoy.</p>
      ) : (
        <div className="ds-grid-2" style={{ marginBottom: 'var(--space-6)' }}>
          {items.map((o, i) => (
            <Item key={i} o={o} />
          ))}
        </div>
      )}

      <Card style={{ margin: 'var(--space-5) 0' }}>
        <h2 className="kst-item__title">¿Querés ver todas las oportunidades?</h2>
        <p className="kst-cta__text">Registrate gratis y ves el listado completo.</p>
        {/* Inert: the preview has no accounts. */}
        <Button aria-disabled="true" title="No disponible en la vista previa">
          Crear cuenta
        </Button>
      </Card>

      <LegalNote />
    </div>
  )
}
