/**
 * Kasat's legacy API URLs (/api/market, /api/market-alerts and the alerts'
 * unsubscribe), forwarded to vitri-api's /api/kasat. A rewrite cannot add
 * X-Tenant, so these are route handlers. They 404 on every other site.
 *
 * The request upstream is built from nothing: only the headers a route names are
 * copied, so no cookie or client header reaches the API and X-Tenant is always
 * ours. The API authenticates; nothing here adds a credential.
 */
import { NextResponse, type NextRequest } from 'next/server'
import { PREVIEW_QUERY_PARAM } from '@/lib/kasat/previewAuth'
import { IS_KASAT } from '@/lib/tenant'

const API_URL = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:8080'

/** Ends before the functions do (the routes set maxDuration = 30). */
const TIMEOUT_MS = 25_000

/** Every path the API has here fits. No dots or escapes, so none can climb out of the prefix. */
const SEGMENT = /^[A-Za-z0-9_-]+$/

const RESPONSE_HEADERS = ['content-type', 'retry-after', 'www-authenticate']

const noStore = { 'Cache-Control': 'no-store' }
const answer = (status: number, detail: string) => NextResponse.json({ detail }, { status, headers: noStore })

/** One request, once: these include writes, so nothing is retried. */
async function forward(request: NextRequest, path: string, headerNames: string[]): Promise<Response> {
  const headers = new Headers()
  for (const name of ['accept', 'content-type', ...headerNames]) {
    const value = request.headers.get(name)
    if (value !== null) headers.set(name, value)
  }
  headers.set('X-Tenant', 'kasat-uy')
  headers.set('User-Agent', 'Mozilla/5.0 (compatible; Kasat-WebProxy/1.0; +https://kasat.uy)')

  const url = new URL(`${API_URL}/api/kasat/${path}`)
  const query = new URLSearchParams(request.nextUrl.search)
  // The site's preview secret is never sent in a URL, which gets logged.
  const hadPreviewToken = query.has(PREVIEW_QUERY_PARAM)
  query.delete(PREVIEW_QUERY_PARAM)
  url.search = hadPreviewToken ? query.toString() : request.nextUrl.search

  try {
    const body = request.method === 'GET' || request.method === 'HEAD' ? undefined : await request.arrayBuffer()
    const upstream = await fetch(url, {
      method: request.method,
      headers,
      body: body?.byteLength ? body : undefined,
      cache: 'no-store',
      // A redirect would carry the credentials somewhere else.
      redirect: 'manual',
      signal: AbortSignal.timeout(TIMEOUT_MS),
    })
    if (upstream.status < 200 || (upstream.status >= 300 && upstream.status < 400)) {
      return answer(502, 'Servicio no disponible')
    }
    const out = new Headers(noStore)
    for (const name of RESPONSE_HEADERS) {
      const value = upstream.headers.get(name)
      if (value !== null) out.set(name, value)
    }
    const empty = upstream.status === 204 || upstream.status === 205
    return new Response(empty ? null : await upstream.arrayBuffer(), { status: upstream.status, headers: out })
  } catch (error) {
    // Only the kind of failure: the URL can hold an unsubscribe token.
    console.error('kasat proxy:', error instanceof Error ? error.name : 'error')
    return answer(502, 'Servicio no disponible')
  }
}

type Context = { params: Promise<{ path: string[] }> }

/** A handler for every method of a catch-all route under /api/kasat/<prefix>. */
export function kasatProxy(prefix: 'market' | 'market-alerts', headerNames: string[]) {
  return async (request: NextRequest, { params }: Context): Promise<Response> => {
    if (!IS_KASAT) return answer(404, 'Not found')
    const { path } = await params
    if (!path.every((segment) => SEGMENT.test(segment))) return answer(404, 'Not found')
    return forward(request, `${prefix}/${path.join('/')}`, headerNames)
  }
}

/**
 * The unsubscribe POST: the mail's one-click (token in the query, form body) and
 * /alertas/baja (JSON body). The token is the only credential. POST only, so a
 * mail scanner following the link changes nothing.
 */
export async function kasatUnsubscribe(request: NextRequest): Promise<Response> {
  if (!IS_KASAT) return answer(404, 'Not found')
  return forward(request, 'public/market-alerts/unsubscribe', [])
}
