/**
 * `fetch` for server-side reads of the API: a timeout on each attempt, and a
 * short retry when the connection fails (SSR → Cloudflare → API drops one now
 * and then) or the gateway answers 502/503/504.
 *
 * Next revalidates a stale Data Cache entry by calling the original fetch
 * itself, without our signal and without coming back through here. That path is
 * covered by a hook that scripts/patch-next.mjs adds to Next: see staleFetch.
 *
 * In the browser it is plain `fetch`: several callers are shared with client
 * components, and the retry header would not pass CORS there.
 */
import { cache } from 'react'

export const SERVER_FETCH_TIMEOUT_MS = 8000
/** Base wait before each retry; its length is the number of retries. */
export const SERVER_FETCH_BACKOFF_MS = [150, 400]
/** The init field the patched Next looks for. Same name in scripts/patch-next.mjs. */
export const STALE_FETCH_HOOK = 'vitriRevalidate'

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
/** For errors that lost their code on the way. */
const RETRY_MESSAGES = [
  /Client network socket disconnected before secure TLS connection was established/,
  /\bECONNRESET\b/,
  /\bETIMEDOUT\b/,
  /other side closed/,
  /socket hang up/,
]
const CERTIFICATE_CODE = /CERT|SELF_SIGNED|UNABLE_TO_|ERR_TLS|ERR_SSL/
/** Errors looked at per failure, counting causes and AggregateError members. */
const MAX_ERRORS = 16

type ServerFetchInit = RequestInit & { next?: { revalidate?: number | false; tags?: string[] } }
type Fetcher = (input: string, init: ServerFetchInit) => Promise<Response>

interface ServerFetchOptions {
  /** 0 for a caller that runs its own retry loop. */
  retries?: number
  /** Also retry every other 5xx, not only the gateway's 502/503/504. */
  retryAll5xx?: boolean
}

interface ErrorLike {
  name?: unknown
  message?: unknown
  code?: unknown
  cause?: unknown
  errors?: unknown
}

/**
 * Next does not memoise a fetch that carries a signal, so generateMetadata and
 * its page would each ask the API. This puts that back, for one render.
 */
const renderMemo = cache(() => new Map<string, Promise<Response>>())

/**
 * Why a failure is worth another attempt, or null if it is not. Looks through
 * causes and AggregateError members by shape rather than `instanceof`, since the
 * error may come from another realm.
 */
function transientReason(error: unknown): string | null {
  const queue: unknown[] = [error]
  const seen = new Set<unknown>()
  let reason: string | null = null

  while (queue.length > 0 && seen.size < MAX_ERRORS) {
    const current = queue.shift()
    if (typeof current !== 'object' || current === null || seen.has(current)) continue
    seen.add(current)

    const { name, message, code, cause, errors } = current as ErrorLike
    // A bad certificate, a bad body or an abort will not get better by asking again.
    if (name === 'SyntaxError' || name === 'AbortError') return null
    if (typeof code === 'string' && code) {
      if (CERTIFICATE_CODE.test(code)) return null
      if (RETRY_CODES.has(code)) reason ??= code
    } else if (name === 'TimeoutError') {
      reason ??= 'timeout'
    } else if (typeof message === 'string') {
      reason ??= RETRY_MESSAGES.map((known) => known.exec(message)?.[0]).find(Boolean) ?? null
    }

    queue.push(cause)
    if (Array.isArray(errors)) queue.push(...errors.slice(0, MAX_ERRORS))
  }
  return reason
}

function attemptSignal(caller?: AbortSignal | null): AbortSignal {
  const timeout = AbortSignal.timeout(SERVER_FETCH_TIMEOUT_MS)
  if (!caller) return timeout
  return typeof AbortSignal.any === 'function' ? AbortSignal.any([caller, timeout]) : caller
}

/**
 * Reads the body within the attempt, so a drop halfway through it is retried
 * too, and the returned response no longer depends on the attempt's signal.
 */
async function buffered(response: Response): Promise<Response> {
  const body = await response.arrayBuffer()
  const copy = new Response(body.byteLength > 0 ? body : null, response)
  // Next stores the url in the cache entry; a constructed Response has none.
  Object.defineProperty(copy, 'url', { value: response.url, configurable: true, enumerable: true })
  return copy
}

/** Path only: no host, query or headers. */
const logPath = (url: string) => url.split('?')[0].replace(/^https?:\/\/[^/]+/, '')

const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms))

interface RetryLoop {
  url: string
  retries: number
  retryAll5xx: boolean
  /** `retry` is 0 for the first attempt. */
  attempt: (retry: number) => Promise<Response>
  caller?: AbortSignal | null
  /** Added to the log lines, to tell a revalidation apart. */
  label?: string
  /** True when whoever is waiting for this request does its own retrying. */
  handOver?: () => Promise<boolean>
}

async function retrying(loop: RetryLoop): Promise<Response> {
  const { url, retries, retryAll5xx, attempt, caller, label = '', handOver } = loop
  const what = `${label}${logPath(url)}`

  for (let retry = 0; ; retry++) {
    let reason: string | null
    let outcome: { response: Response } | { error: unknown }
    try {
      const response = await attempt(retry)
      if (!RETRY_STATUSES.has(response.status) && !(retryAll5xx && response.status >= 500)) return response
      outcome = { response }
      reason = String(response.status)
    } catch (error) {
      reason = transientReason(error)
      if (reason === null) throw error
      outcome = { error }
    }

    if (!handOver || !(await handOver())) {
      if (retry < retries && !caller?.aborted) {
        console.warn(`[server-fetch] retrying ${what} (${reason})`)
        const base = SERVER_FETCH_BACKOFF_MS[retry]
        await sleep(base + Math.random() * (base / 2))
        if (!caller?.aborted) continue
      }
      const verdict = retry === 0 ? 'not retrying' : 'giving up on'
      const attempts = retry === 0 ? '1 attempt' : `${retry + 1} attempts`
      console.warn(`[server-fetch] ${verdict} ${what} (${reason}) after ${attempts}`)
    }

    if ('response' in outcome) return outcome.response
    throw outcome.error
  }
}

/**
 * What the patched Next calls in place of its original fetch, for requests made
 * here. A signal means the request is our own attempt, passed through as it is.
 * No signal means Next stripped it to revalidate a stale entry:
 *
 * - in the background, the caller already has the cached response and nothing
 *   else would retry, so this does;
 * - in the foreground (static regeneration), the caller is still waiting and
 *   retries by itself, so this only puts the timeout back.
 */
function staleFetch(
  url: string,
  { retries, retryAll5xx }: Required<ServerFetchOptions>,
  caller: AbortSignal | null | undefined,
  isWaiting: () => boolean
) {
  return (originFetch: Fetcher, input: string, init: ServerFetchInit): Promise<Response> => {
    if (init.signal) return originFetch(input, init)
    return retrying({
      url,
      retries,
      retryAll5xx,
      caller,
      label:'revalidation of ',
      // A signal also keeps each attempt out of React's fetch dedupe, which
      // would hand back the failure. Headers stay as they were.
      attempt: async () => buffered(await originFetch(input, { ...init, signal: attemptSignal() })),
      handOver: async () => {
        // A cached response reaches the caller within this turn of the loop.
        await sleep(0)
        return isWaiting()
      },
    })
  }
}

async function attemptFetch(url: string, init: ServerFetchInit, options: Required<ServerFetchOptions>): Promise<Response> {
  let waiting = true
  const attemptInit = {
    ...init,
    signal: attemptSignal(init.signal),
    [STALE_FETCH_HOOK]: staleFetch(url, options, init.signal, () => waiting),
  }
  try {
    return await buffered(await fetch(url, attemptInit))
  } finally {
    waiting = false
  }
}

function fetchWithRetry(url: string, init: ServerFetchInit, options: Required<ServerFetchOptions>): Promise<Response> {
  return retrying({
    url,
    ...options,
    caller: init.signal,
    attempt: (retry) => {
      // Only retries are tagged, so the first attempt keeps its cache key. The
      // tag is what gets past Next's memo of the failure (see lib/api.ts).
      if (retry === 0) return attemptFetch(url, init, options)
      const headers = new Headers(init.headers)
      headers.set('X-Retry-Attempt', String(retry + 1))
      return attemptFetch(url, { ...init, headers: Object.fromEntries(headers) }, options)
    },
  })
}

export async function serverFetch(
  url: string,
  init: ServerFetchInit = {},
  { retries = SERVER_FETCH_BACKOFF_MS.length, retryAll5xx = false }: ServerFetchOptions = {}
): Promise<Response> {
  const options = { retries, retryAll5xx }
  const method = (init.method ?? 'GET').toUpperCase()
  if (typeof window !== 'undefined' || (method !== 'GET' && method !== 'HEAD')) return fetch(url, init)

  // A caller with its own signal was never memoised.
  if (init.signal) return fetchWithRetry(url, init, options)

  const memo = renderMemo()
  const key = JSON.stringify([url, method, [...new Headers(init.headers)], init.cache, init.next])
  let pending = memo.get(key)
  if (!pending) {
    pending = fetchWithRetry(url, init, options)
    memo.set(key, pending)
  }
  return (await pending).clone()
}
