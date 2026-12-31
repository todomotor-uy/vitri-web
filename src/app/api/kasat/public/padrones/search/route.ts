/**
 * The padrón search box calls this: the browser cannot call vitri-api from this
 * domain. The API's endpoint is public, so no preview token. Other sites 404
 * here (next.config rewrites it away).
 */
import { NextResponse, type NextRequest } from 'next/server'
import { kasatGet } from '@/lib/kasat/api'
import type { PadronSearchOut } from '@/lib/kasat/padrones'
import { IS_KASAT } from '@/lib/tenant'

// Room for the API's retries (lib/kasat/request).
export const maxDuration = 30

const json = (body: unknown, status = 200) =>
  NextResponse.json(body, { status, headers: { 'Cache-Control': 'no-store' } })

export async function GET(request: NextRequest) {
  if (!IS_KASAT) return json({ error: 'Not found' }, 404)
  const params = request.nextUrl.searchParams
  const q = (params.get('q') ?? '').trim()
  const limit = params.get('limit') ?? '10'
  if (!q || q.length > 120) return json({ error: 'q debe tener entre 1 y 120 caracteres' }, 400)
  if (!/^\d{1,2}$/.test(limit) || Number(limit) < 1 || Number(limit) > 25) {
    return json({ error: 'limit debe estar entre 1 y 25' }, 400)
  }

  const result = await kasatGet(`/api/kasat/public/padrones/search?${new URLSearchParams({ q, limit })}`, {
    revalidate: 0,
    parse: (body) => (Array.isArray((body as PadronSearchOut | null)?.items) ? (body as PadronSearchOut) : null),
  })
  if (result.kind === 'ok') return json(result.data)
  if (result.kind === 'unavailable' && result.status === 429) return json({ error: 'Too many requests' }, 429)
  return json({ error: 'Search unavailable' }, 502)
}
