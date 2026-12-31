/**
 * The last successful answer of a public read, served only when the API fails.
 * It lives in this server instance's memory: a new instance starts empty, and
 * instances do not share it. Public data only, never a token-protected read.
 * Keys must come from a fixed set (no visitor input), so it stays small.
 */
export const LAST_GOOD_MAX_AGE_MS = 6 * 60 * 60 * 1000

const store = new Map<string, { data: unknown; at: number }>()

/** `at` is when the API produced the data. Replaces what was there, empty or not. */
export function remember(key: string, data: unknown, at = Date.now()): void {
  store.set(key, { data, at })
}

export function recall<T>(key: string): { data: T } | null {
  const entry = store.get(key)
  if (!entry) return null
  if (Date.now() - entry.at <= LAST_GOOD_MAX_AGE_MS) return { data: entry.data as T }
  store.delete(key)
  return null
}

export function forget(key: string): void {
  store.delete(key)
}
