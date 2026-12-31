import type { Metadata } from 'next'
import { notFound } from 'next/navigation'
import { OperationToggle, Pages, PropertyCards } from '@/app/components/kasat/propiedades/PropertyList'
import { loadCatalog, type SearchParams } from '@/lib/kasat/catalog-query'
import { getProperties } from '@/lib/kasat/properties'
import { kasatMetadata } from '@/lib/kasat/seo'
import { IS_KASAT } from '@/lib/tenant'

export const dynamic = 'force-dynamic'
// Room for the API's retries (lib/kasat/request).
export const maxDuration = 30

export async function generateMetadata(): Promise<Metadata> {
  if (!IS_KASAT) return {}
  // Filtered views share the canonical of the whole list.
  return kasatMetadata({
    title: 'Propiedades en venta y alquiler en Uruguay — Kasat',
    description: 'Explorá casas y apartamentos en venta y alquiler en Uruguay.',
    path: '/propiedades',
    indexable: (await getProperties()).kind === 'ok',
  })
}

const HEADINGS = { sale: 'Propiedades en venta', rent: 'Propiedades en alquiler' }

export default async function PropiedadesPage({ searchParams }: { searchParams: Promise<SearchParams> }) {
  if (!IS_KASAT) notFound()
  const { definitions, toggle, operation, page, result } = await loadCatalog(await searchParams)
  return (
    <div className="kst-container">
      <h1 className="kst-h1">{operation ? HEADINGS[operation] : 'Propiedades en venta y alquiler'}</h1>
      {toggle && <OperationToggle base="/propiedades" active={operation} />}
      {result.kind !== 'ok' ? (
        <p className="kst-state">Las propiedades todavía no están disponibles.</p>
      ) : result.data.data.length === 0 ? (
        <p className="kst-state">
          {operation || page > 1 ? 'No hay propiedades para mostrar.' : 'Todavía no hay propiedades publicadas.'}
        </p>
      ) : (
        <>
          <PropertyCards items={result.data.data} definitions={definitions} />
          <Pages base="/propiedades" operation={operation} page={page} lastPage={result.data.meta.lastPage} />
        </>
      )}
    </div>
  )
}
