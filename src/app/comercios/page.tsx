import Link from 'next/link'
import type { Metadata } from 'next'
import { fetchDealerships } from '@/lib/dealerships-api'
import { absoluteUrl } from '@/lib/site'
import JsonLd from '../components/JsonLd'
import { BIZ, IS_SORA, IS_TODOMOTOR, SITE_CONFIG } from '@/lib/tenant'
import ServicesDirectoryPage from '../components/sora/ServicesDirectoryPage'
import { getSiteSettings, requireModule } from '@/lib/site-settings.server'
import { hasModule } from '@/lib/site-settings'
import DealershipCard from './DealershipCard'
import DealershipDirectory from './DealershipDirectory'
import DealerPitch from './DealerPitch'

export const revalidate = 300

const TITLE = `${BIZ.Many} en Uruguay`
const DESCRIPTION = SITE_CONFIG.copy.storefronts.indexDescription

export const metadata: Metadata = {
  title: TITLE,
  description: DESCRIPTION,
  openGraph: { title: TITLE, description: DESCRIPTION, type: 'website', url: absoluteUrl('/comercios') },
  alternates: { canonical: '/comercios' },
}

export default async function DealershipsPage() {
  await requireModule('storefronts')
  // Sora with bookings on: the directory of services takes this route.
  if (IS_SORA) {
    const settings = await getSiteSettings()
    if (hasModule(settings, 'bookings')) return <ServicesDirectoryPage settings={settings} />
  }

  const data = await fetchDealerships({ limit: 50, revalidate: 300 }).catch(() => ({
    data: [],
    meta: { total: 0, page: 1, limit: 50, lastPage: 1 },
  }))

  // searchParams is deliberately not read here: this page is static, and a
  // site that switches the module on later must not turn it dynamic under ISR.
  // The filters run in the browser.
  const filterable = hasModule(await getSiteSettings(), 'seller_location')

  const itemListJsonLd = {
    '@context': 'https://schema.org',
    '@type': 'ItemList',
    itemListElement: data.data.map((d, i) => ({
      '@type': 'ListItem',
      position: i + 1,
      url: absoluteUrl(`/comercios/${d.slug}`),
      name: d.name,
    })),
  }

  return (
    <div className="iv pb-16">
      {data.data.length > 0 && <JsonLd data={itemListJsonLd} />}

      <div className="mb-6">
        <h1 className="iv__title">{BIZ.Many}</h1>
        {!filterable && (
          <p className="iv__count">
            <span className="font-mono">{data.meta.total}</span> con vidriera en {SITE_CONFIG.shortName}
          </p>
        )}
      </div>

      {/* Spread, not `&&`: the other sites' output must not gain even an empty slot. */}
      {...(IS_TODOMOTOR ? [<DealerPitch key="dealer-pitch" />] : [])}

      {filterable ? (
        <DealershipDirectory initial={data} />
      ) : data.data.length === 0 ? (
        <div className="iv__empty">
          <h3 className="font-display text-lg font-bold text-ink mb-2">Todavía no hay {BIZ.many}</h3>
          <p className="text-sm text-muted mb-6">
            {SITE_CONFIG.copy.storefronts.emptyHint}
          </p>
          {/* TodoMotor's pitch above already carries the way in. */}
          {IS_TODOMOTOR ? null : (
            <Link href="/comercios/solicitar" className="tm-btn tm-btn--md">
              Registrá tu {BIZ.account}
            </Link>
          )}
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {data.data.map((d) => (
            <DealershipCard key={d.id} dealership={d} />
          ))}
        </div>
      )}
    </div>
  )
}
