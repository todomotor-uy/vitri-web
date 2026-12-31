/** A barrio's market: asking prices of published listings, never fiscal values. */
import Link from 'next/link'
import EstimateCtaLink from './EstimateCtaLink'
import { bedroomsLabel, formatDiscountPct, formatSelectionDate, httpUrl, money, sitioDePublicacion } from '@/lib/kasat/format'
import { integer, perM2, squareMetres } from '@/lib/kasat/numbers'
import type { BarrioDetail, BarrioListing } from '@/lib/kasat/market-barrios'

const operationLabel = (operation: string) => (operation === 'rent' ? 'Alquiler' : 'Venta')

function ListingCard({ listing: l }: { listing: BarrioListing }) {
  const url = httpUrl(l.url)
  const below = formatDiscountPct(l.discount_pct)
  return (
    <li className="kst-card kst-card__body--sm">
      <strong>{[l.property_type, l.zone].filter(Boolean).join(' · ')}</strong>
      <div className="kst-note">
        {[
          operationLabel(l.operation),
          bedroomsLabel(l.bedrooms),
          l.area_covered_m2 != null && squareMetres(l.area_covered_m2),
        ]
          .filter(Boolean)
          .join(' · ')}
      </div>
      <div className="kst-metric">
        {money(l.asking_price, l.currency)}
        {l.operation === 'rent' && ' /mes'}
      </div>
      {l.estimated_price != null && <div className="kst-note">Estimado: {money(l.estimated_price, l.currency)}</div>}
      {below && <div className="kst-note">{below} por debajo del estimado</div>}
      {url && (
        <a href={url} target="_blank" rel="noopener nofollow noreferrer">
          Ver en {sitioDePublicacion(url)}
        </a>
      )}
    </li>
  )
}

export default function BarrioView({ barrio: b }: { barrio: BarrioDetail }) {
  const stats: [string, string | null][] = [
    ['Avisos en venta', integer(b.counts.sale)],
    ['Avisos en alquiler', integer(b.counts.rent)],
    ['Mediana pedida en venta', b.stats_sale_m2.ask_median != null ? perM2(b.stats_sale_m2.ask_median) : null],
    ['Promedio pedido en venta', b.stats_sale_m2.ask_avg != null ? perM2(b.stats_sale_m2.ask_avg) : null],
    ['Promedio estimado en venta', b.stats_sale_m2.est_avg != null ? perM2(b.stats_sale_m2.est_avg) : null],
    ['Referencia apartamentos', b.zone_price?.apartment != null ? perM2(b.zone_price.apartment) : null],
  ]
  return (
    <div className="kst-container">
      <nav aria-label="Ruta de navegación" className="kst-crumbs">
        <Link href="/barrios">Barrios</Link> / <span>{b.name}</span>
      </nav>
      <h1 className="kst-h1">Propiedades en {b.name}, Montevideo</h1>
      <p className="kst-lead">
        Avisos publicados de venta y alquiler, con precio pedido y estimado por m². Información orientativa.
        {b.as_of && ` Datos al ${formatSelectionDate(b.as_of)}.`}
      </p>
      <p className="kst-chips">
        <EstimateCtaLink href={`/estimar?barrio=${b.slug}`} className="kst-cta" countShown>
          ¿Cuánto vale tu propiedad en {b.name}? Estimala gratis
        </EstimateCtaLink>
        <Link href="/padrones">Consultá cualquier padrón de {b.name}</Link>
      </p>

      <dl className="kst-metrics">
        {stats.map(
          ([label, value]) =>
            value && (
              <div key={label} className="kst-card kst-card__body--sm">
                <dt className="kst-note">{label}</dt>
                <dd className="kst-metric">{value}</dd>
              </div>
            ),
        )}
      </dl>

      {b.history_weekly.length > 0 && (
        <section className="kst-section">
          <h2>Mediana pedida en venta por semana</h2>
          <div className="ds-table-scroll">
            <table className="kst-table">
              <thead>
                <tr>
                  <th>Semana del</th>
                  <th>Mediana</th>
                  <th>Avisos</th>
                </tr>
              </thead>
              <tbody>
                {b.history_weekly.map((w) => (
                  <tr key={w.week}>
                    <td>{formatSelectionDate(w.week)}</td>
                    <td>{perM2(w.ask_median_m2)}</td>
                    <td>{integer(w.n)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      )}

      {b.listings.length > 0 && (
        <section className="kst-section">
          <h2>Avisos recientes en {b.name}</h2>
          <ul className="kst-grid">
            {b.listings.map((l, i) => (
              <ListingCard key={i} listing={l} />
            ))}
          </ul>
        </section>
      )}

      {b.own.length > 0 && (
        <section className="kst-section">
          <h2>Destacadas</h2>
          <ul className="kst-grid">
            {b.own.map((o) => (
              <li key={o.path} className="kst-card kst-card__body--sm">
                {/^\/(?!\/)/.test(o.path) ? <Link href={o.path}>{o.title}</Link> : <span>{o.title}</span>}
                <div className="kst-note">{operationLabel(o.operation)}</div>
                <div className="kst-metric">{o.price != null ? money(o.price, o.currency) : 'Precio a consultar'}</div>
              </li>
            ))}
          </ul>
        </section>
      )}

      <section className="kst-section">
        <h2>Oportunidades</h2>
        {b.teaser.length > 0 && (
          <ul className="kst-grid">
            {b.teaser.map((l, i) => (
              <ListingCard key={i} listing={l} />
            ))}
          </ul>
        )}
        <p>
          <Link href="/oportunidades">Ver las oportunidades de hoy</Link>
        </p>
      </section>

      <p className="kst-chips">
        <EstimateCtaLink href={`/estimar?barrio=${b.slug}`}>Estimar precio en {b.name}</EstimateCtaLink>
        <Link href="/barrios">Ver otros barrios</Link>
      </p>
    </div>
  )
}
