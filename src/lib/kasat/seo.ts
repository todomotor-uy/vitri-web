/** SEO rules of Kasat's public pages. */
import type { Metadata } from 'next'

/** Canonical URLs always name the real domain, also on the preview. */
export const KASAT_ORIGIN = 'https://kasat.uy'

export function kasatUrl(path: string): string {
  return new URL(path, KASAT_ORIGIN).toString()
}

/** The cutover switch. Off (preview): nothing is indexable. */
export function kasatIndexingOn(): boolean {
  return process.env.NEXT_PUBLIC_INDEXABLE === '1'
}

export function kasatRobots(indexable: boolean) {
  return { index: indexable && kasatIndexingOn(), follow: true }
}

/** Title, description, canonical, robots and social tags of one page. */
export function kasatMetadata({
  title,
  description,
  path,
  indexable,
  image = '/opengraph-image',
}: {
  title: string
  description: string
  path: string
  indexable: boolean
  image?: string
}): Metadata {
  const url = kasatUrl(path)
  return {
    title: { absolute: title },
    description,
    alternates: { canonical: url },
    robots: kasatRobots(indexable),
    openGraph: { title, description, url, siteName: 'Kasat', locale: 'es_UY', type: 'website', images: [image] },
    twitter: { card: 'summary_large_image', title, description, images: [image] },
  }
}

/** JSON for an inline script: seller-written text must not be able to close the tag. */
export function jsonLdString(data: unknown): string {
  return JSON.stringify(data).replace(/</g, '\\u003c')
}
