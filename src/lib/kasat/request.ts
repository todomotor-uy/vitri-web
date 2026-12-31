/**
 * Every server-side GET of Kasat goes through here: serverFetch's timeout per
 * attempt (8 s) and its 3 attempts, with any 5xx retried.
 */
import { serverFetch } from '@/lib/server-fetch'

/**
 * Over everything one read may do, so it ends before the function does (the
 * pages set maxDuration = 30). Longer than the 3 attempts and their waits, so it
 * does not cut them short.
 */
export const KASAT_API_DEADLINE_MS = 26_000

export function kasatFetch(
  url: string,
  init: Parameters<typeof serverFetch>[1],
  signal: AbortSignal = AbortSignal.timeout(KASAT_API_DEADLINE_MS),
): Promise<Response> {
  return serverFetch(url, { ...init, signal }, { retryAll5xx: true })
}
