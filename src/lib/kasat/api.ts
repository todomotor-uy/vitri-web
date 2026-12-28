/**
 * Server-side GETs to vitri-api for Kasat's public pages. A resource that does
 * not exist and an API that cannot answer are different things: the first is a
 * 404 page, the second must never be one.
 *
 * Today prod answers 400 "Unknown tenant: kasat-uy", which is "unavailable".
 */
const API_URL = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:8080'
const COUNTRY = process.env.NEXT_PUBLIC_COUNTRY || 'uy'
export const KASAT_API_TIMEOUT_MS = 4000

export type ApiResult<T> = { kind: 'ok'; data: T } | { kind: 'not_found' } | { kind: 'unavailable'; status?: number }

export async function kasatGet<T>(
  path: string,
  { revalidate, parse }: { revalidate: number; parse: (body: unknown) => T | null },
): Promise<ApiResult<T>> {
  try {
    const res = await fetch(`${API_URL}${path}`, {
      headers: { 'X-Tenant': 'kasat-uy', 'X-Country': COUNTRY },
      ...(revalidate > 0 ? { next: { revalidate } } : { cache: 'no-store' as const }),
      signal: AbortSignal.timeout(KASAT_API_TIMEOUT_MS),
    })
    if (res.status === 404) {
      // A switched-off module also answers 404, and says nothing about the resource.
      const body = (await res.json().catch(() => null)) as { code?: unknown } | null
      return body?.code === 'module_disabled' ? { kind: 'unavailable', status: 404 } : { kind: 'not_found' }
    }
    if (!res.ok) return { kind: 'unavailable', status: res.status }
    const data = parse(await res.json())
    return data === null ? { kind: 'unavailable', status: res.status } : { kind: 'ok', data }
  } catch {
    return { kind: 'unavailable' }
  }
}
