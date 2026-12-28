/**
 * /estimar's form posts here: the browser never holds the preview token. Only a
 * preview session (cookie or header, never the query string) is forwarded to
 * vitri-api, with the server's token. Other sites 404 (next.config rewrites the
 * path away).
 */
import { NextResponse, type NextRequest } from 'next/server'
import { configuredPreviewToken, isPreviewAuthorized, PREVIEW_HEADER } from '@/lib/kasat/previewAuth'
import { IS_KASAT } from '@/lib/tenant'

const API_URL = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:8080'
const MAX_BODY = 16 * 1024
// The first estimate after a deploy of the API also loads the model.
const TIMEOUT_MS = 15_000

const FAILED = 'No pudimos calcular la estimación.'
const TOO_LARGE = 'El pedido es demasiado grande.'
const ENCODED = 'No se admiten pedidos comprimidos.'
const NOT_JSON = 'El pedido debe ser JSON.'

/** All that reaches the browser: the model's range, source and version stay here. */
const OK_KEYS = ['point', 'point_label', 'period', 'note', 'detail']
const ERROR_KEYS = ['detail']

const pick = (answer: object, keys: string[]) =>
  Object.fromEntries(Object.entries(answer).filter(([key]) => keys.includes(key)))

const noStore = { 'Cache-Control': 'no-store' }
const detail = (status: number, text: string, headers: Record<string, string> = {}) =>
  NextResponse.json({ detail: text }, { status, headers: { ...noStore, ...headers } })

/** The body, or null past the limit. Content-Length can be absent or wrong. */
async function readLimited(request: NextRequest): Promise<Uint8Array<ArrayBuffer> | null> {
  if (Number(request.headers.get('content-length')) > MAX_BODY) return null
  const chunks: Uint8Array[] = []
  let size = 0
  const reader = request.body?.getReader()
  while (reader) {
    const { done, value } = await reader.read()
    if (done) break
    size += value.byteLength
    if (size > MAX_BODY) {
      await reader.cancel()
      return null
    }
    chunks.push(value)
  }
  const body = new Uint8Array(size)
  let offset = 0
  for (const chunk of chunks) {
    body.set(chunk, offset)
    offset += chunk.byteLength
  }
  return body
}

export async function POST(request: NextRequest) {
  if (!IS_KASAT) return detail(404, 'Not found')
  if (!(await isPreviewAuthorized(request.headers))) return detail(401, 'No autorizado')
  const type = (request.headers.get('content-type') ?? '').split(';')[0].trim().toLowerCase()
  if (type !== 'application/json') return detail(415, NOT_JSON)
  if (request.headers.has('content-encoding')) return detail(415, ENCODED)

  try {
    const body = await readLimited(request)
    if (!body) return detail(413, TOO_LARGE)
    const upstream = await fetch(`${API_URL}/api/kasat/estimate/preview`, {
      method: 'POST',
      // Only these: the browser's cookie and headers stay here.
      headers: {
        'X-Tenant': 'kasat-uy',
        'Content-Type': 'application/json',
        [PREVIEW_HEADER]: configuredPreviewToken(),
      },
      body,
      // A redirect would take the token along to wherever it points.
      redirect: 'error',
      cache: 'no-store',
      signal: AbortSignal.timeout(TIMEOUT_MS),
    })
    let answer: unknown
    try {
      answer = await upstream.json()
    } catch {
      return detail(upstream.ok ? 502 : upstream.status, FAILED)
    }
    if (!answer || typeof answer !== 'object' || Array.isArray(answer)) return detail(upstream.ok ? 502 : upstream.status, FAILED)
    return NextResponse.json(pick(answer, upstream.ok ? OK_KEYS : ERROR_KEYS), {
      status: upstream.status,
      headers: noStore,
    })
  } catch {
    return detail(502, FAILED)
  }
}

function otherMethod() {
  return IS_KASAT ? detail(405, 'Método no permitido.', { Allow: 'POST' }) : detail(404, 'Not found')
}

export {
  otherMethod as GET,
  otherMethod as HEAD,
  otherMethod as PUT,
  otherMethod as PATCH,
  otherMethod as DELETE,
  otherMethod as OPTIONS,
}
