import type { Metadata } from 'next'
import Link from 'next/link'
import { notFound } from 'next/navigation'
import { cache } from 'react'
import PropertyView from '@/app/components/kasat/propiedades/PropertyView'
import Unavailable from '@/app/components/kasat/Unavailable'
import { httpUrl } from '@/lib/kasat/format'
import { getAttributeDefinitions, getProperty, specs, validSlug } from '@/lib/kasat/properties'
import { kasatMetadata } from '@/lib/kasat/seo'
import { IS_KASAT } from '@/lib/tenant'

export const dynamic = 'force-dynamic'
// Room for the API's retries (lib/kasat/request).
export const maxDuration = 30

type Props = { params: Promise<{ slug: string }> }

const load = cache(getProperty)
const definitionsOnce = cache(getAttributeDefinitions)

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { slug } = await params
  if (!IS_KASAT || !validSlug(slug)) return {}
  const result = await load(slug)
  if (result.kind === 'not_found') return {}
  const path = `/propiedades/${slug}`
  if (result.kind === 'unavailable') {
    return kasatMetadata({ title: 'Propiedad — Kasat', description: 'Propiedades en Uruguay.', path, indexable: false })
  }
  const p = result.data
  return kasatMetadata({
    title: `${p.title} — Kasat`,
    description: specs(await definitionsOnce(), p).join(' · ') || p.title,
    path,
    indexable: true,
    image: httpUrl(p.images?.[0]) ?? undefined,
  })
}

export default async function PropiedadPage({ params }: Props) {
  if (!IS_KASAT) notFound()
  const { slug } = await params
  if (!validSlug(slug)) notFound()
  const result = await load(slug)
  if (result.kind === 'not_found') notFound()
  if (result.kind === 'unavailable') {
    return (
      <Unavailable title="Propiedad" message="No pudimos cargar esta propiedad. Probá de nuevo en un rato.">
        <p>
          <Link href="/propiedades">← Volver</Link>
        </p>
      </Unavailable>
    )
  }
  // The canonical slug is the address that was asked for.
  return <PropertyView property={{ ...result.data, slug }} definitions={await definitionsOnce()} />
}
