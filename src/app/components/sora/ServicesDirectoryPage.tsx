import { Suspense } from 'react'
import { absoluteUrl } from '@/lib/site'
import type { SiteSettings } from '@/lib/site-settings'
import { categoryChoices } from '@/lib/sora/categories'
import { fetchDirectory } from '@/lib/sora/directory'
import JsonLd from '../JsonLd'
import ServiceCard from './ServiceCard'
import ServicesDirectory from './ServicesDirectory'

/**
 * Sora's /comercios. searchParams is not read on the server, so the page stays
 * static: the filters run in the browser over the URL.
 */
export default async function ServicesDirectoryPage({ settings }: { settings: SiteSettings }) {
  const initial = await fetchDirectory({}, { revalidate: 300 }).catch(() => null)
  const itemListJsonLd = {
    '@context': 'https://schema.org',
    '@type': 'ItemList',
    itemListElement: (initial?.data ?? []).map((b, i) => ({
      '@type': 'ListItem',
      position: i + 1,
      url: absoluteUrl(`/comercios/${b.slug}`),
      name: b.name,
    })),
  }
  return (
    <div className="iv pb-16">
      {!!initial?.data.length && <JsonLd data={itemListJsonLd} />}
      <div className="mb-6">
        <h1 className="iv__title">Encontrá tu próximo turno</h1>
      </div>
      {/* The server's HTML carries the unfiltered results. */}
      <Suspense
        fallback={
          <div className="so-grid">
            {initial?.data.map((b) => <ServiceCard key={b.id} business={b} />)}
          </div>
        }
      >
        <ServicesDirectory initial={initial} categories={categoryChoices(settings)} />
      </Suspense>
    </div>
  )
}
