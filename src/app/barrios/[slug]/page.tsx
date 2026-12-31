import type { Metadata } from 'next'
import Link from 'next/link'
import { notFound, permanentRedirect } from 'next/navigation'
import { cache } from 'react'
import BarrioView from '@/app/components/kasat/barrios/BarrioView'
import Unavailable from '@/app/components/kasat/Unavailable'
import { BARRIO_PAGE_SLUGS, getBarrio } from '@/lib/kasat/market-barrios'
import { kasatMetadata } from '@/lib/kasat/seo'
import { IS_KASAT } from '@/lib/tenant'

export const dynamic = 'force-dynamic'
// Room for the API's retries (lib/kasat/request).
export const maxDuration = 30

type Props = { params: Promise<{ slug: string }> }

const load = cache(getBarrio)

const UNAVAILABLE = 'No pudimos cargar los datos del barrio en este momento. Probá de nuevo en unos minutos.'

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { slug } = await params
  if (!IS_KASAT || !BARRIO_PAGE_SLUGS.includes(slug)) return {}
  const result = await load(slug)
  if (result.kind === 'not_found') return {}
  const barrio = result.kind === 'ok' ? result.data : null
  const name = barrio?.name
  return kasatMetadata({
    title: name ? `Propiedades en ${name}, Montevideo — precio por m² y avisos — Kasat` : 'Barrios de Montevideo — Kasat',
    description: `Avisos de venta y alquiler en ${name ?? 'Montevideo'}${name ? ', Montevideo' : ''}. Precio pedido y estimado por m², tendencia reciente y oportunidades seleccionadas. Información orientativa.`,
    path: `/barrios/${slug}`,
    indexable: barrio?.status === 'served' && barrio.indexable === true,
  })
}

export default async function BarrioPage({ params }: Props) {
  if (!IS_KASAT) notFound()
  const { slug } = await params
  if (!BARRIO_PAGE_SLUGS.includes(slug)) notFound()
  const result = await load(slug)
  if (result.kind === 'not_found') notFound()
  if (result.kind === 'unavailable') {
    return (
      <Unavailable title="Barrios de Montevideo" message={UNAVAILABLE}>
        <p className="kst-chips">
          <Link href="/barrios">Ver los barrios</Link>
          <a href="/padrones">Consultá cualquier padrón de Montevideo</a>
        </p>
      </Unavailable>
    )
  }
  if (result.data.status === 'redirect_to_hub') permanentRedirect('/barrios')
  if (result.data.status === 'not_found') notFound()
  return <BarrioView barrio={result.data} />
}
