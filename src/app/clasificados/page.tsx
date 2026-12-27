import { Suspense } from 'react'
import type { Metadata } from 'next'
import { Plus } from 'lucide-react'
import { fetchClassifieds, fetchClassifiedFacets } from '@/lib/classifieds-api'
import { getSiteSettings, requireModule } from '@/lib/site-settings.server'
import { categoryLabel, hasModule, isCategory } from '@/lib/site-settings'
import { attributeQueryForApi, loadListingAttributes, readAttributeQuery } from '@/lib/listing-attributes'
import { absoluteUrl } from '@/lib/site'
import JsonLd from '../components/JsonLd'
import ClassifiedFilters from '../components/ClassifiedFilters'
import ClassifiedToolbar from '../components/ClassifiedToolbar'
import ClassifiedList from '../components/ClassifiedList'
import Pagination from '../components/Pagination'
import LoginAutoOpener from '../components/LoginAutoOpener'
import PublishLink from '../components/PublishLink'
import { translateApiError } from '@/lib/api-error'
import { BIZ, SITE_CONFIG } from '@/lib/tenant'

export const dynamic = 'force-dynamic'

interface PageProps {
  searchParams: Promise<{
    page?: string
    category?: string
    city?: string
    department?: string
    q?: string
    currency?: string
    min_price?: string
    max_price?: string
    sort?: string
    brand?: string
    fuel?: string
    transmission?: string
    min_year?: string
    max_year?: string
    max_mileage?: string
    login?: string
  }>
}

const BASE_TITLE = SITE_CONFIG.copy.classifieds.title
const BASE_DESCRIPTION = SITE_CONFIG.copy.classifieds.description

export async function generateMetadata({ searchParams }: PageProps): Promise<Metadata> {
  await requireModule('classifieds')
  const params = await searchParams
  const { category, city, department, page } = params
  // Attribute params only count as filters on a site that actually runs the
  // module. Anywhere else the URL means the same thing it does today.
  let hasAttributeFilters = false
  if (Object.keys(params).some((key) => key.startsWith('attr_'))) {
    const settings = await getSiteSettings()
    hasAttributeFilters =
      hasModule(settings, 'listing_attributes') && Object.keys(readAttributeQuery(params)).length > 0
  }
  const hasFilters = Boolean(category || city || department || (page && page !== '1') || hasAttributeFilters)

  if (hasFilters) {
    const settings = await getSiteSettings()
    const label = category && isCategory(settings, category) ? categoryLabel(settings, category) : undefined
    const parts = [label, city || department].filter(Boolean).join(' en ')
    const title = parts ? `Clasificados de ${parts}` : BASE_TITLE

    return {
      title,
      description: BASE_DESCRIPTION,
      // Filtered and paginated views are query-string facets over one list —
      // let crawlers follow through to the listings without indexing the facets.
      robots: { index: false, follow: true },
      alternates: { canonical: '/clasificados' },
    }
  }

  return {
    title: BASE_TITLE,
    description: BASE_DESCRIPTION,
    openGraph: {
      title: BASE_TITLE,
      description: BASE_DESCRIPTION,
      type: 'website',
      url: absoluteUrl('/clasificados'),
    },
    twitter: { card: 'summary_large_image', title: BASE_TITLE, description: BASE_DESCRIPTION },
    alternates: { canonical: '/clasificados' },
  }
}

export default async function ClassifiedsPage({ searchParams }: PageProps) {
  await requireModule('classifieds')
  const params = await searchParams
  const settings = await getSiteSettings()
  const attributesOn = hasModule(settings, 'listing_attributes')
  const attributeDefinitions = attributesOn
    ? await loadListingAttributes(true).catch(() => [])
    : undefined
  // Only values the handler accepts. With the module off this stays unset, so
  // the classifieds request is built exactly as before.
  const attributeQuery = attributesOn
    ? attributeQueryForApi(params, attributeDefinitions ?? [])
    : undefined
  const page = parseInt(params.page || '1', 10)
  const limit = 12
  const hasFilters = Boolean(
    params.q ||
      params.category ||
      params.city ||
      params.department ||
      params.min_price ||
      params.max_price ||
      params.currency ||
      params.brand ||
      params.fuel ||
      params.transmission ||
      params.min_year ||
      params.max_year ||
      params.max_mileage ||
      (attributeQuery != null && Object.keys(attributeQuery).length > 0)
  )

  // Cached for an hour; a failure here must not take the whole page down, so
  // the controls degrade to empty rather than 500ing.
  const facets = await fetchClassifiedFacets().catch(() => ({
    brands: [],
    fuelTypes: [],
    transmissions: [],
  }))

  let data
  let errorMessage: string | null = null
  try {
    data = await fetchClassifieds({
      page,
      limit,
      // An unknown category would otherwise reach the API, come back empty and
      // read as "there is nothing here" while the category select silently
      // reset itself to "Todas".
      category: isCategory(settings, params.category) ? params.category : undefined,
      city: params.city || undefined,
      department: params.department || undefined,
      q: params.q || undefined,
      currency: params.currency || undefined,
      minPrice: params.min_price || undefined,
      maxPrice: params.max_price || undefined,
      sort: params.sort || undefined,
      brand: params.brand || undefined,
      fuel: params.fuel || undefined,
      transmission: params.transmission || undefined,
      minYear: params.min_year || undefined,
      maxYear: params.max_year || undefined,
      maxMileage: params.max_mileage || undefined,
      ...(attributeQuery && Object.keys(attributeQuery).length > 0 ? { attributeQuery } : {}),
    })
  } catch (err) {
    errorMessage = translateApiError(err, 'Error al cargar clasificados')
    data = { data: [], meta: { total: 0, page: 1, lastPage: 1 } }
  }

  const itemListJsonLd = {
    '@context': 'https://schema.org',
    '@type': 'ItemList',
    itemListElement: data.data.map((classified, i) => ({
      '@type': 'ListItem',
      position: (data.meta.page - 1) * limit + i + 1,
      url: absoluteUrl(`/clasificados/${classified.id}`),
      name: classified.title,
    })),
  }

  return (
    <div className="iv pb-16">
      {data.data.length > 0 && <JsonLd data={itemListJsonLd} />}

      <Suspense fallback={null}>
        <LoginAutoOpener />
      </Suspense>

      <div className="mb-6 flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="iv__title">{SITE_CONFIG.copy.classifieds.heading}</h1>
          <p className="iv__count">
            {data.meta.total} {SITE_CONFIG.copy.classifieds.countNoun} ·{' '}
            {SITE_CONFIG.copy.classifieds.summary}
          </p>
        </div>
        <PublishLink className="tm-btn tm-btn--md" join={<>Sumate como {BIZ.one}</>}>
          <Plus size={16} aria-hidden="true" />
          {SITE_CONFIG.copy.classifieds.publishCta}
        </PublishLink>
      </div>

      {/* The catalogue's sidebar layout: eleven filters will not fit across
          the top, and this one is already sticky above 1000px and stacked
          below it. */}
      <div className="iv__body">
        <Suspense fallback={<div className="h-96 bg-sunken rounded-[var(--radius-md)] animate-pulse" />}>
          <ClassifiedFilters facets={facets} attributeDefinitions={attributeDefinitions} />
        </Suspense>

        <div>
          <Suspense fallback={<div className="h-20 bg-sunken rounded-[var(--radius-md)] animate-pulse mb-4" />}>
            <ClassifiedToolbar facets={facets} attributeDefinitions={attributeDefinitions} />
          </Suspense>

          <div className="mb-4 text-sm text-muted">
            Mostrando <span className="font-mono text-ink">{data.data.length}</span> de{' '}
            <span className="font-mono text-ink">{data.meta.total}</span> publicaciones
          </div>

          {errorMessage && (
            <div className="p-4 mb-4 rounded-[var(--radius-md)] bg-danger-soft text-danger-ink text-sm">
              {errorMessage}
            </div>
          )}

          {/* An empty result under filters is a different situation from an
              empty marketplace, and telling someone to "publicá el primero"
              when there are hundreds of listings behind their filters reads as
              broken. */}
          <ClassifiedList
            classifieds={data.data}
            {...(hasFilters
              ? {
                  emptyTitle: 'No encontramos avisos con esos filtros',
                  emptyDescription: 'Probá con menos filtros o buscando otra palabra.',
                  emptyCta: { label: 'Ver todos los avisos', href: '/clasificados' },
                }
              : {
                  emptyTitle: 'Todavía no hay clasificados acá',
                  emptyDescription: 'Publicá el tuyo y conectá con compradores de todo el país.',
                  emptyCta: { label: 'Publicá el primero', href: '/clasificados/nuevo' },
                  // Where only verified sellers publish, everyone else is invited to apply.
                  ...(settings.verifiedSellersOnly && {
                    emptyAction: (
                      <PublishLink className="tm-btn tm-btn--md" join={<>Sumate como {BIZ.one}</>}>
                        Publicá el primero
                      </PublishLink>
                    ),
                  }),
                })}
          />

          <Suspense fallback={null}>
            <Pagination
              currentPage={data.meta.page}
              totalPages={data.meta.lastPage}
              total={data.meta.total}
              basePath="/clasificados"
            />
          </Suspense>
        </div>
      </div>
    </div>
  )
}
