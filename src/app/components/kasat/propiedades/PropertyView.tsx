/* eslint-disable @next/next/no-img-element -- listing photos come from hosts next/image may not allow */
import Link from 'next/link'
import type { ListingAttributeDefinition } from '@/lib/listing-attributes'
import { httpUrl } from '@/lib/kasat/format'
import { featureBadges, priceLabel, specs, validSlug, type Property } from '@/lib/kasat/properties'
import { jsonLdString, kasatUrl } from '@/lib/kasat/seo'

/** No seller, contact, address or coordinates, and no free text that could carry them. */
export function propertyJsonLd(p: Property) {
  const url = kasatUrl(`/propiedades/${p.slug}`)
  const images = (p.images ?? []).filter((i) => httpUrl(i))
  return {
    '@context': 'https://schema.org',
    '@type': 'RealEstateListing',
    name: p.title,
    url,
    ...(images.length ? { image: images } : {}),
    ...(p.priceOnRequest
      ? {}
      : { offers: { '@type': 'Offer', price: p.price, priceCurrency: p.currency, url } }),
  }
}

export default function PropertyView({ property: p, definitions }: { property: Property; definitions: ListingAttributeDefinition[] }) {
  const images = (p.images ?? []).filter((i) => httpUrl(i))
  const features = featureBadges(definitions, p.attributes)
  const storefront = p.user?.dealership
  return (
    <div className="kst-container">
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: jsonLdString(propertyJsonLd(p)) }} />
      <p className="kst-crumbs">
        <Link href="/propiedades">← Volver</Link>
      </p>
      <h1 className="kst-h1">{p.title}</h1>
      {storefront && validSlug(storefront.slug, 80) && (
        <p>
          Publicado por <Link href={`/inmobiliaria/${storefront.slug}`}>{storefront.name}</Link>
        </p>
      )}
      <p className="kst-item__price">{priceLabel(p)}</p>
      {images.length > 0 && (
        <div className="kst-gallery">
          {images.map((src, i) => (
            <a key={src} href={src} target="_blank" rel="noopener noreferrer" className={i === 0 ? 'kst-gallery__main' : undefined}>
              <img src={src} alt={`${p.title} — foto ${i + 1}`} loading={i === 0 ? 'eager' : 'lazy'} />
            </a>
          ))}
        </div>
      )}
      <ul className="kst-chips">
        {specs(definitions, p).map((s) => (
          <li key={s} className="kst-chip">
            {s}
          </li>
        ))}
      </ul>
      {p.description && (
        <section className="kst-section">
          <h2>Descripción</h2>
          <p className="kst-pre">{p.description}</p>
        </section>
      )}
      {features.length > 0 && (
        <section className="kst-section">
          <h2>Características</h2>
          <ul className="kst-chips">
            {features.map((f) => (
              <li key={f} className="kst-chip">
                {f}
              </li>
            ))}
          </ul>
        </section>
      )}
      {p.showContactInfo === true && p.contactInfo && (
        <section className="kst-section kst-card kst-card__body--md">
          <h2>Contacto</h2>
          <p className="kst-pre">{p.contactInfo}</p>
        </section>
      )}
    </div>
  )
}
