/** /sitemap-padrones-w1-<n>.xml (next.config rewrites it here). */
import { chunkCohort, loadCohort, urlsetXml, xmlResponse } from '@/lib/kasat/padrones-sitemap'
import { kasatIndexingOn } from '@/lib/kasat/seo'
import { IS_KASAT } from '@/lib/tenant'

export const dynamic = 'force-dynamic'

export async function GET(_: Request, { params }: { params: Promise<{ chunk: string }> }) {
  const notFound = () => new Response('Not found', { status: 404 })
  if (!IS_KASAT || !kasatIndexingOn()) return notFound()
  const { chunk } = await params
  if (!/^[1-9]\d{0,3}$/.test(chunk)) return notFound()
  const padrones = chunkCohort(await loadCohort())[Number(chunk) - 1]
  return padrones ? xmlResponse(urlsetXml(padrones)) : notFound()
}
