/**
 * What the Kasat panels in the browser read. The browser cannot call vitri-api
 * from the preview's domain, so the server does it (or answers from the bundled
 * snapshot). GET only. Other sites 404 here (next.config rewrites it away).
 */
import { NextResponse, type NextRequest } from 'next/server'
import { getDepartments, getLocalities, getMarketList, getScope } from '@/lib/kasat/oportunidades'
import { IS_KASAT } from '@/lib/tenant'

const notFound = () => NextResponse.json({ error: 'Not found' }, { status: 404 })

export async function GET(request: NextRequest, { params }: { params: Promise<{ path: string[] }> }) {
  if (!IS_KASAT) return notFound()
  const path = (await params).path.join('/')
  const query = new URLSearchParams(request.nextUrl.searchParams)
  const view = query.get('view') === 'admin' ? 'admin' : 'registered'
  query.delete('view')

  if (path === 'opportunities') return NextResponse.json(await getMarketList(query, view))
  // The panel's helpers, as in the API: not for a registered user.
  if (view !== 'admin') return notFound()
  if (path === 'opportunities/departments') return NextResponse.json(await getDepartments(query))
  if (path === 'opportunities/localities') return NextResponse.json(await getLocalities(query))
  if (path === 'opportunities/scope') return NextResponse.json(await getScope())
  return notFound()
}
