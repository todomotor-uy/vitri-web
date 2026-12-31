/**
 * Server-side GETs to vitri-api for Kasat's public pages. A resource that does
 * not exist and an API that cannot answer are different things: the first is a
 * 404 page, the second must never be one, nor look like "there is no data".
 */
import { forget, LAST_GOOD_MAX_AGE_MS, recall, remember } from './lastGood'
import { KASAT_API_DEADLINE_MS, kasatFetch } from './request'

const API_URL = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:8080'
const COUNTRY = process.env.NEXT_PUBLIC_COUNTRY || 'uy'

export type ApiResult<T> = { kind: 'ok'; data: T } | { kind: 'not_found' } | { kind: 'unavailable'; status?: number }

interface Options<T> {
  revalidate: number
  parse: (body: unknown) => T | null
  /** Serve the last good answer when the API fails. Only for a fixed set of paths. */
  lastGood?: boolean
}

interface Read<T> {
  result: ApiResult<T>
  /** When the API produced the response: earlier than now if it came from the Data Cache. */
  at: number
}

async function read<T>(
  url: string,
  revalidate: number,
  parse: Options<T>['parse'],
  signal: AbortSignal,
): Promise<Read<T>> {
  let at = Date.now()
  try {
    const res = await kasatFetch(
      url,
      {
        headers: { 'X-Tenant': 'kasat-uy', 'X-Country': COUNTRY },
        ...(revalidate > 0 ? { next: { revalidate } } : { cache: 'no-store' as const }),
      },
      signal,
    )
    at = Math.min(at, Date.parse(res.headers.get('date') ?? '') || at)
    if (res.status === 404) {
      // A switched-off module also answers 404, and says nothing about the resource.
      const body = (await res.json().catch(() => null)) as { code?: unknown } | null
      if (body?.code === 'module_disabled') return { result: { kind: 'unavailable', status: 404 }, at }
      return { result: { kind: 'not_found' }, at }
    }
    if (!res.ok) return { result: { kind: 'unavailable', status: res.status }, at }
    const data = parse(await res.json().catch(() => null))
    return { result: data === null ? { kind: 'unavailable', status: res.status } : { kind: 'ok', data }, at }
  } catch {
    return { result: { kind: 'unavailable' }, at }
  }
}

export async function kasatGet<T>(path: string, { revalidate, parse, lastGood }: Options<T>): Promise<ApiResult<T>> {
  const url = `${API_URL}${path}`
  const signal = AbortSignal.timeout(KASAT_API_DEADLINE_MS)
  let { result, at } = await read(url, revalidate, parse, signal)

  // The Data Cache keeps any 200, readable or not, and serves a stale entry for
  // as long as revalidating it fails. Neither is good enough: ask the API.
  const unreadable = result.kind === 'unavailable' && result.status === 200
  const expired = result.kind === 'ok' && Date.now() - at > LAST_GOOD_MAX_AGE_MS
  if (revalidate > 0 && (unreadable || expired)) ({ result, at } = await read(url, 0, parse, signal))

  if (!lastGood) return result
  if (result.kind === 'ok') {
    remember(path, result.data, at)
    return result
  }
  // Gone, or switched off on purpose: what was there before is not to be shown.
  if (result.kind === 'not_found' || result.status === 404) {
    forget(path)
    return result
  }
  const previous = recall<T>(path)
  return previous ? { kind: 'ok', data: previous.data } : result
}
