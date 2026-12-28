/** Index of the Wave 1 padrón sitemaps. Only once the site is indexable. */
import { chunkCohort, loadCohort, sitemapIndexXml, xmlResponse } from '@/lib/kasat/padrones-sitemap'
import { kasatIndexingOn } from '@/lib/kasat/seo'
import { IS_KASAT } from '@/lib/tenant'

export const dynamic = 'force-dynamic'

export async function GET() {
  if (!IS_KASAT || !kasatIndexingOn()) return new Response('Not found', { status: 404 })
  const chunks = chunkCohort(await loadCohort()).length
  // An empty index means the list could not be read: do not keep that for a day.
  return xmlResponse(sitemapIndexXml(chunks), chunks ? undefined : 300)
}
