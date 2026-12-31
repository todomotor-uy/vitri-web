import type { Metadata } from 'next'
import Link from 'next/link'
import { notFound } from 'next/navigation'
import { cache } from 'react'
import { formatSelectionDate } from '@/lib/kasat/format'
import { perM2 } from '@/lib/kasat/numbers'
import { getBarrioHub } from '@/lib/kasat/market-barrios'
import { kasatMetadata } from '@/lib/kasat/seo'
import { IS_KASAT } from '@/lib/tenant'

export const dynamic = 'force-dynamic'
// Room for the API's retries (lib/kasat/request).
export const maxDuration = 30

const load = cache(getBarrioHub)

export async function generateMetadata(): Promise<Metadata> {
  if (!IS_KASAT) return {}
  const result = await load()
  return kasatMetadata({
    title: 'Propiedades por barrio en Montevideo — precio por m² — Kasat',
    description:
      'Precio por m² y avisos de venta y alquiler por barrio en Montevideo. Información orientativa del mercado.',
    path: '/barrios',
    indexable: result.kind === 'ok',
  })
}

export default async function BarriosPage() {
  if (!IS_KASAT) notFound()
  const result = await load()
  const hub = result.kind === 'ok' ? result.data : null
  return (
    <div className="kst-container">
      <h1 className="kst-h1">Propiedades por barrio en Montevideo</h1>
      {!hub || hub.items.length === 0 ? (
        <p className="kst-state">Los datos de barrios todavía no están disponibles.</p>
      ) : (
        <>
          {hub.as_of && <p className="kst-note">Datos al {formatSelectionDate(hub.as_of)}</p>}
          <ul className="kst-grid">
            {hub.items.map((b) => (
              <li key={b.slug} className="kst-card kst-card__body--sm">
                <Link href={`/barrios/${b.slug}`}>
                  <strong>{b.name}</strong>
                </Link>
                <div>{b.count} avisos</div>
                {b.avg_m2 != null && <div className="kst-note">Promedio pedido en venta: {perM2(b.avg_m2)}</div>}
              </li>
            ))}
          </ul>
        </>
      )}
      <p className="kst-chips">
        <Link href="/padrones">Consultá cualquier padrón de Montevideo</Link>
        <Link href="/estimar">Estimar precio</Link>
      </p>
    </div>
  )
}
