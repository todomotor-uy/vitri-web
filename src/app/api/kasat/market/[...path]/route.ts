/**
 * What the Kasat panels in the browser read. The browser cannot call vitri-api
 * from the preview's domain, so the server does it (or answers from the bundled
 * snapshot). GET only, and only with the preview token in a header or its
 * cookie, never in the query string. Other
 * sites 404 here (next.config rewrites it away).
 */
import { NextResponse, type NextRequest } from 'next/server'
import { getDepartments, getLocalities, getMarketList, getScope } from '@/lib/kasat/oportunidades'
import { isPreviewAuthorized, PREVIEW_QUERY_PARAM } from '@/lib/kasat/previewAuth'
import { IS_KASAT } from '@/lib/tenant'

// Room for the API's retries (lib/kasat/request).
export const maxDuration = 30

const noStore = { 'Cache-Control': 'no-store' }
const json = (body: unknown) => NextResponse.json(body, { headers: noStore })
const notFound = () => NextResponse.json({ error: 'Not found' }, { status: 404 })
const unauthorized = () => NextResponse.json({ error: 'Unauthorized' }, { status: 401, headers: noStore })

export async function GET(request: NextRequest, { params }: { params: Promise<{ path: string[] }> }) {
  if (!IS_KASAT) return notFound()
  if (!(await isPreviewAuthorized(request.headers))) return unauthorized()
  const path = (await params).path.join('/')
  const query = new URLSearchParams(request.nextUrl.searchParams)
  const view = query.get('view') === 'admin' ? 'admin' : 'registered'
  query.delete('view')
  query.delete(PREVIEW_QUERY_PARAM)

  if (path === 'opportunities') return json(await getMarketList(query, view))
  // The panel's helpers, as in the API: not for a registered user.
  if (view !== 'admin') return notFound()
  if (path === 'opportunities/departments') return json(await getDepartments(query))
  if (path === 'opportunities/localities') return json(await getLocalities(query))
  if (path === 'opportunities/scope') return json(await getScope())
  return notFound()
}
