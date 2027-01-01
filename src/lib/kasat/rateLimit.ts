/**
 * A fixed-window limit per client, in memory. Serverless instances share
 * nothing, so each one counts on its own: the limit is per instance, and the
 * API's own limit stays behind it.
 */
const MAX_KEYS = 10_000

export function createRateLimiter(limit: number, windowMs: number) {
  const windows = new Map<string, { count: number; resetAt: number }>()
  return {
    /** 0 if the request may pass, else the seconds until it may. */
    retryAfter(key: string, now = Date.now()): number {
      let window = windows.get(key)
      if (!window || now >= window.resetAt) {
        windows.delete(key)
        if (windows.size >= MAX_KEYS) {
          for (const [k, w] of windows) if (now >= w.resetAt) windows.delete(k)
          // Still full: the oldest goes. The map keeps insertion order.
          if (windows.size >= MAX_KEYS) windows.delete(windows.keys().next().value as string)
        }
        window = { count: 0, resetAt: now + windowMs }
        windows.set(key, window)
      }
      if (window.count >= limit) return Math.max(1, Math.ceil((window.resetAt - now) / 1000))
      window.count++
      return 0
    },
  }
}

/**
 * The client's address as Vercel saw it. Vercel sets these itself, over
 * whatever the client sent; X-Forwarded-For is not read, since a proxy in front
 * may leave the client's own value in it. Without either (not on Vercel) every
 * request shares one key.
 */
export function clientIp(headers: Headers): string {
  for (const name of ['x-real-ip', 'x-vercel-forwarded-for']) {
    const value = headers.get(name)?.split(',')[0].trim().toLowerCase()
    if (value) return value
  }
  return 'unknown'
}
