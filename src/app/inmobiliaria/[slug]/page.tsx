import type { Metadata } from 'next'
import { notFound } from 'next/navigation'
import { cache } from 'react'
import { OperationToggle, Pages, PropertyCards } from '@/app/components/kasat/propiedades/PropertyList'
import StorefrontHeader from '@/app/components/kasat/propiedades/StorefrontHeader'
import Unavailable from '@/app/components/kasat/Unavailable'
import { loadCatalog, type SearchParams } from '@/lib/kasat/catalog-query'
import { httpUrl } from '@/lib/kasat/format'
import { getStorefront, validSlug } from '@/lib/kasat/properties'
import { kasatMetadata } from '@/lib/kasat/seo'
import { IS_KASAT } from '@/lib/tenant'

export const dynamic = 'force-dynamic'
// Room for the API's retries (lib/kasat/request).
export const maxDuration = 30

type Props = { params: Promise<{ slug: string }>; searchParams: Promise<SearchParams> }

/** Only approved storefronts are public. */
const load = cache(async (slug: string) => {
  const result = await getStorefront(slug)
  if (result.kind === 'ok' && result.data.status && result.data.status !== 'approved') {
    return { kind: 'not_found' } as const
  }
  return result
})

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { slug } = await params
  if (!IS_KASAT || !validSlug(slug, 80)) return {}
  const result = await load(slug)
  if (result.kind === 'not_found') return {}
  const path = `/inmobiliaria/${slug}`
  if (result.kind === 'unavailable') {
    return kasatMetadata({ title: 'Inmobiliaria — Kasat', description: 'Inmobiliarias en Kasat.', path, indexable: false })
  }
  const s = result.data
  return kasatMetadata({
    title: `${s.name} — Kasat`,
    description: s.description?.slice(0, 160) || `Propiedades publicadas por ${s.name}.`,
    path,
    indexable: true,
    image: httpUrl(s.logoUrl) ?? undefined,
  })
}

export default async function InmobiliariaPage({ params, searchParams }: Props) {
  if (!IS_KASAT) notFound()
  const { slug } = await params
  if (!validSlug(slug, 80)) notFound()
  const result = await load(slug)
  if (result.kind === 'not_found') notFound()
  if (result.kind === 'unavailable') {
    return <Unavailable title="Inmobiliaria" message="No pudimos cargar esta inmobiliaria. Probá de nuevo en un rato." />
  }
  const catalog = await loadCatalog(await searchParams, slug)
  const base = `/inmobiliaria/${slug}`
  const list = catalog.result.kind === 'ok' ? catalog.result.data : null
  return (
    <div className="kst-container">
      <StorefrontHeader storefront={result.data} />
      {catalog.toggle && <OperationToggle base={base} active={catalog.operation} />}
      {!list ? (
        <p className="kst-state">Las propiedades no están disponibles en este momento.</p>
      ) : list.data.length === 0 ? (
        <p className="kst-state">
          {catalog.operation || catalog.page > 1
            ? 'No hay propiedades para mostrar.'
            : 'Esta inmobiliaria todavía no tiene propiedades publicadas.'}
        </p>
      ) : (
        <>
          <PropertyCards items={list.data} definitions={catalog.definitions} />
          <Pages base={base} operation={catalog.operation} page={catalog.page} lastPage={list.meta.lastPage} />
        </>
      )}
    </div>
  )
}
