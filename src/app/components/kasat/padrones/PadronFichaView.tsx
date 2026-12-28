/** A padrón's ficha. Open data only: no fiscal values and nobody's name. */
import Link from 'next/link'
import type { ReactNode } from 'react'
import { formatSelectionDate, httpUrl } from '@/lib/kasat/format'
import { integer, perM2, regimeLabel, squareMetres } from '@/lib/kasat/numbers'
import {
  barrioDisplayName,
  estimarHref,
  type PadronFicha,
  type PadronPermit,
  type PadronUnit,
} from '@/lib/kasat/padrones'

const LIST_PREVIEW = 10
const UNITS_PREVIEW = 25
const DJCU: Record<string, string> = { vigente: 'Vigente', vencida: 'Vencida', sin_djcu: 'Sin DJCU' }

const djcuText = (status: string) => DJCU[status] ?? status

function djcuDetail(f: PadronFicha): string {
  const parts = [
    f.djcu_fecha && `presentada el ${formatSelectionDate(f.djcu_fecha)}`,
    f.djcu_vigencia && `vigente hasta el ${formatSelectionDate(f.djcu_vigencia)}`,
  ].filter(Boolean)
  const text = parts.join(', ')
  return text.charAt(0).toUpperCase() + text.slice(1)
}

function Metric({ label, value, note }: { label: string; value: ReactNode; note?: string }) {
  return (
    <div className="kst-card kst-card__body--sm">
      <div className="kst-note">{label}</div>
      <div className="kst-metric">{value}</div>
      {note && <div className="kst-note">{note}</div>}
    </div>
  )
}

function Addresses({ items }: { items: string[] }) {
  return (
    <ul className="kst-list">
      {items.map((a, i) => (
        <li key={i}>{a}</li>
      ))}
    </ul>
  )
}

function Units({ units }: { units: PadronUnit[] }) {
  return (
    <div className="ds-table-scroll">
      <table className="kst-table">
        <thead>
          <tr>
            <th>Unidad / Block / EP-SS</th>
            <th>Destino</th>
            <th>Edificado</th>
            <th>Año</th>
            <th>DJCU</th>
          </tr>
        </thead>
        <tbody>
          {units.map((u, i) => (
            <tr key={i}>
              <td>{[u.unidad, u.block, u.epss].filter((v) => v !== '').join(' / ')}</td>
              <td>{u.destino ?? '—'}</td>
              <td>{squareMetres(u.built_m2)}</td>
              <td>{u.year_built ?? '—'}</td>
              <td>{djcuText(u.djcu_status)}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}

export const newestFirst = (permits: PadronPermit[]) =>
  [...permits].sort((a, b) => (b.anio ?? 0) - (a.anio ?? 0) || (b.mes ?? 0) - (a.mes ?? 0))

const yearMonth = (p: PadronPermit) =>
  p.anio == null ? '—' : p.mes == null ? String(p.anio) : `${p.anio}/${String(p.mes).padStart(2, '0')}`

export default function PadronFichaView({ ficha: f }: { ficha: PadronFicha }) {
  const barrio = barrioDisplayName(f.barrio_ine)
  const barrioHref = f.barrio_slug && f.barrio_page ? `/barrios/${f.barrio_slug}` : null
  const market = f.barrio_market
  const addresses = f.addresses.map((a) => a.full_address)
  const hasPoint = f.centroid_lat != null && f.centroid_lng != null
  const point = hasPoint ? `${f.centroid_lat!.toFixed(6)}, ${f.centroid_lng!.toFixed(6)}` : ''

  return (
    <div className="kst-container">
      <nav aria-label="Ruta de navegación" className="kst-crumbs">
        <Link href="/padrones">Padrones</Link> / <span>Montevideo</span> / <span>Padrón Nº {f.padron}</span>
      </nav>
      <h1 className="kst-h1">Padrón Nº {f.padron}</h1>
      <p className="kst-lead">Montevideo{f.primary_address ? ` · ${f.primary_address}` : ''}</p>
      <p className="kst-chips">
        <span className="kst-badge kst-badge--soft">
          {regimeLabel(f.regime)} ({f.regime})
        </span>
        {barrio && (barrioHref ? <Link href={barrioHref} className="kst-chip">{barrio}</Link> : <span className="kst-chip">{barrio}</span>)}
        <Link href="/padrones">Buscar otro padrón</Link>
      </p>

      <div className="kst-metrics">
        <Metric label="Superficie de terreno" value={squareMetres(f.land_m2)} />
        <Metric label="Superficie edificada" value={squareMetres(f.built_m2)} />
        <Metric label="Año de construcción" value={f.year_built ?? '—'} />
        <Metric
          label="Régimen"
          value={regimeLabel(f.regime)}
          note={f.regime === 'PH' ? `${f.unit_count} ${f.unit_count === 1 ? 'unidad' : 'unidades'}` : undefined}
        />
        <Metric label="DJCU" value={djcuText(f.djcu_status)} note={djcuDetail(f) || undefined} />
        <Metric label="Barrio" value={barrio || '—'} />
      </div>

      {addresses.length > 0 && (
        <section className="kst-section">
          <h2>Direcciones oficiales</h2>
          <Addresses items={addresses.slice(0, LIST_PREVIEW)} />
          {addresses.length > LIST_PREVIEW && (
            <details>
              <summary>Ver todas ({addresses.length})</summary>
              <Addresses items={addresses.slice(LIST_PREVIEW)} />
            </details>
          )}
        </section>
      )}

      {f.regime === 'PH' && f.units.length > 0 && (
        <section className="kst-section">
          <h2>Unidades de Propiedad Horizontal ({f.units.length})</h2>
          <Units units={f.units.slice(0, UNITS_PREVIEW)} />
          {f.units.length > UNITS_PREVIEW && (
            <details>
              <summary>Mostrar todas ({f.units.length})</summary>
              <Units units={f.units.slice(UNITS_PREVIEW)} />
            </details>
          )}
        </section>
      )}

      <section className="kst-section">
        <h2>Permisos de construcción aprobados</h2>
        {f.permits.length === 0 ? (
          <p className="kst-empty">No hay permisos de construcción aprobados registrados para este padrón.</p>
        ) : (
          <div className="ds-table-scroll">
            <table className="kst-table">
              <thead>
                <tr>
                  <th>Año/Mes</th>
                  <th>Tipo de obra</th>
                  <th>Destino</th>
                  <th>Área</th>
                  <th>Expediente</th>
                  <th>Dirección</th>
                </tr>
              </thead>
              <tbody>
                {newestFirst(f.permits).map((p, i) => (
                  <tr key={i}>
                    <td>{yearMonth(p)}</td>
                    <td>{p.tipo_obra ?? '—'}</td>
                    <td>{p.destino?.replace(/,/g, ', ') ?? '—'}</td>
                    <td>{squareMetres(p.area_m2)}</td>
                    <td>{p.expediente ?? '—'}</td>
                    <td>{p.address ?? '—'}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      {hasPoint && (
        <section className="kst-section">
          <h2>Ubicación</h2>
          <p>Coordenadas del centro de la parcela: {point}</p>
          <p className="kst-chips">
            <a
              href={`https://www.openstreetmap.org/?mlat=${f.centroid_lat}&mlon=${f.centroid_lng}#map=18/${f.centroid_lat}/${f.centroid_lng}`}
              target="_blank"
              rel="noopener noreferrer"
            >
              Ver en OpenStreetMap
            </a>
            <a
              href={`https://www.google.com/maps/search/?api=1&query=${f.centroid_lat},${f.centroid_lng}`}
              target="_blank"
              rel="noopener noreferrer"
            >
              Ver en Google Maps
            </a>
          </p>
        </section>
      )}

      <section className="kst-section kst-card kst-card__body--md">
        <h2>Mercado en {barrio || 'el barrio'}</h2>
        {market ? (
          <>
            <p className="kst-metric">Precio pedido mediano de venta {perM2(market.sale_ask_median_m2)}</p>
            <p>
              {integer(market.sale_count)} avisos de venta · Datos al {formatSelectionDate(market.as_of)}
            </p>
            <p className="kst-note">
              Dato orientativo del mercado de avisos publicados en el barrio. No es un valor fiscal ni catastral.
            </p>
          </>
        ) : (
          <p className="kst-empty">Todavía no tenemos suficientes avisos para mostrar datos de mercado de este barrio.</p>
        )}
        <p className="kst-chips">
          <Link href="/oportunidades">Ver oportunidades</Link>
          {barrioHref && <Link href={barrioHref}>Ver el barrio</Link>}
        </p>
      </section>

      <section className="kst-section">
        <h2>¿Querés estimar el valor de mercado de una propiedad en este padrón?</h2>
        <Link href={estimarHref(f)} className="kst-cta">
          Estimar gratis
        </Link>
      </section>

      <section className="kst-section">
        <h2>Trámites y consultas oficiales</h2>
        <ul className="kst-list">
          <li>
            <a href="https://www.montevideo.gub.uy" target="_blank" rel="noopener noreferrer">
              Intendencia de Montevideo: Contribución Inmobiliaria
            </a>
          </li>
          <li>
            <a href="https://www.dgi.gub.uy" target="_blank" rel="noopener noreferrer">
              DGI: Impuesto de Primaria
            </a>
          </li>
        </ul>
      </section>

      <footer className="kst-legal">
        <p>Datos al {f.sources.data_vintage}. Fuentes:</p>
        <ul className="kst-list">
          {f.sources.items.map((s) => (
            <li key={s.name}>
              {httpUrl(s.url) ? (
                <a href={s.url} target="_blank" rel="noopener noreferrer">
                  {s.name}
                </a>
              ) : (
                s.name
              )}
              : {s.dataset}. {s.license}.
            </li>
          ))}
        </ul>
      </footer>
    </div>
  )
}
