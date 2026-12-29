/**
 * `fetch` for server-side reads of the API: a timeout on each attempt, and a
 * short retry when the connection fails (SSR → Cloudflare → API drops one now
 * and then) or the gateway answers 502/503/504.
 *
 * In the browser it is plain `fetch`: several callers are shared with client
 * components, and the retry header would not pass CORS there.
 */
import { cache } from 'react'

export const SERVER_FETCH_TIMEOUT_MS = 8000
/** Base wait before each retry; its length is the number of retries. */
export const SERVER_FETCH_BACKOFF_MS = [150, 400]

const RETRY_STATUSES = new Set([502, 503, 504])
const RETRY_CODES = new Set([
  'ECONNRESET',
  'ETIMEDOUT',
  'ECONNREFUSED',
  'EAI_AGAIN',
  'EPIPE',
  'UND_ERR_SOCKET',
  'UND_ERR_CONNECT_TIMEOUT',
  'UND_ERR_HEADERS_TIMEOUT',
  'UND_ERR_BODY_TIMEOUT',
])

type ServerFetchInit = RequestInit & { next?: { revalidate?: number | false; tags?: string[] } }

interface ServerFetchOptions {
  /** 0 for a caller that runs its own retry loop. */
  retries?: number
}

/**
 * Next does not memoise a fetch that carries a signal, so generateMetadata and
 * its page would each ask the API. This puts that back, for one render.
 */
const renderMemo = cache(() => new Map<string, Promise<Response>>())

const causeCode = (error: unknown) => (error as { cause?: { code?: string } } | null)?.cause?.code

function isTransient(error: unknown): boolean {
  if ((error as { name?: string } | null)?.name === 'TimeoutError') return true
  // "terminated" is the connection dropping while the body is being read.
  return (
    error instanceof TypeError &&
    (error.message === 'fetch failed' || error.message === 'terminated') &&
    RETRY_CODES.has(causeCode(error) ?? '')
  )
}

function attemptSignal(caller?: AbortSignal | null): AbortSignal {
  const timeout = AbortSignal.timeout(SERVER_FETCH_TIMEOUT_MS)
  if (!caller) return timeout
  return typeof AbortSignal.any === 'function' ? AbortSignal.any([caller, timeout]) : caller
}

async function attemptFetch(url: string, init: ServerFetchInit): Promise<Response> {
  const response = await fetch(url, { ...init, signal: attemptSignal(init.signal) })
  // Read the body here, so a drop halfway through it is retried too, and the
  // returned response no longer depends on the attempt's signal.
  const body = await response.arrayBuffer()
  return new Response(body.byteLength > 0 ? body : null, response)
}

async function fetchWithRetry(url: string, init: ServerFetchInit, retries: number): Promise<Response> {
  for (let retry = 0; ; retry++) {
    // Only retries are tagged, so the first attempt keeps its cache key. The
    // tag is what gets past Next's memo of the failure (see lib/api.ts).
    let attemptInit = init
    if (retry > 0) {
      const headers = new Headers(init.headers)
      headers.set('X-Retry-Attempt', String(retry + 1))
      attemptInit = { ...init, headers: Object.fromEntries(headers) }
    }

    let reason: string
    let outcome: { response: Response } | { error: unknown }
    try {
      const response = await attemptFetch(url, attemptInit)
      if (!RETRY_STATUSES.has(response.status)) return response
      outcome = { response }
      reason = String(response.status)
    } catch (error) {
      if (init.signal?.aborted || !isTransient(error)) throw error
      outcome = { error }
      reason = causeCode(error) ?? 'timeout'
    }

    if (retry < retries && !init.signal?.aborted) {
      console.warn(`[server-fetch] retrying ${url.split('?')[0].replace(/^https?:\/\/[^/]+/, '')} (${reason})`)
      const base = SERVER_FETCH_BACKOFF_MS[retry]
      await new Promise((resolve) => setTimeout(resolve, base + Math.random() * (base / 2)))
      if (!init.signal?.aborted) continue
    }

    if ('response' in outcome) return outcome.response
    throw outcome.error
  }
}

export async function serverFetch(
  url: string,
  init: ServerFetchInit = {},
  { retries = SERVER_FETCH_BACKOFF_MS.length }: ServerFetchOptions = {}
): Promise<Response> {
  const method = (init.method ?? 'GET').toUpperCase()
  if (typeof window !== 'undefined' || (method !== 'GET' && method !== 'HEAD')) return fetch(url, init)

  // A caller with its own signal was never memoised.
  if (init.signal) return fetchWithRetry(url, init, retries)

  const memo = renderMemo()
  const key = JSON.stringify([url, method, [...new Headers(init.headers)], init.cache, init.next])
  let pending = memo.get(key)
  if (!pending) {
    pending = fetchWithRetry(url, init, retries)
    memo.set(key, pending)
  }
  return (await pending).clone()
}
