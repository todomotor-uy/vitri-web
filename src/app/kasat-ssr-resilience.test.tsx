// @vitest-environment node
/**
 * /barrios/[slug] and /oportunidades when the API is slow or failing. Node, not
 * jsdom: in a browser serverFetch is plain fetch, with no retries.
 */
import { renderToStaticMarkup } from 'react-dom/server'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import barrio from '@/lib/kasat/fixtures/barrio_pocitos.json'
import sample from '@/lib/kasat/fixtures/public_opportunities_sample.json'

vi.mock('next/navigation', () => ({
  notFound: () => {
    throw new Error('NEXT_NOT_FOUND')
  },
  permanentRedirect: (to: string) => {
    throw new Error(`REDIRECT ${to}`)
  },
}))
vi.mock('next/headers', () => ({ headers: async () => new Headers() }))

type Init = RequestInit & { next?: { revalidate?: number } }
const api = vi.fn<(url: string, init: Init) => Promise<Response>>()

const TOKEN = 'test-preview-token'
const HOUR = 60 * 60 * 1000
const EMPTY = 'Todavía no hay oportunidades seleccionadas para hoy.'
const FAILED_TEASER = 'No pudimos cargar las oportunidades en este momento.'
const FAILED_BARRIO = 'No pudimos cargar los datos del barrio en este momento.'
const realImmediate = setImmediate
const PICK = 'Apartamento en Ciudad Vieja'
const MARKET = 'Propiedades en Pocitos, Montevideo'

beforeEach(() => {
  vi.useFakeTimers()
  // AbortSignal.timeout runs on a real timer, so it is swapped for a fake one.
  vi.spyOn(AbortSignal, 'timeout').mockImplementation((ms) => {
    const controller = new AbortController()
    setTimeout(() => controller.abort(new DOMException('timed out', 'TimeoutError')), ms)
    return controller.signal
  })
  vi.spyOn(console, 'warn').mockImplementation(() => {})
  vi.stubEnv('NEXT_PUBLIC_TENANT', 'kasat-uy')
  vi.stubEnv('NEXT_PUBLIC_API_URL', 'http://api.test')
  vi.stubEnv('KASAT_PREVIEW_TOKEN', TOKEN)
  vi.stubGlobal('fetch', api)
  api.mockReset()
  vi.resetModules()
})

afterEach(() => {
  vi.useRealTimers()
  vi.unstubAllEnvs()
  vi.unstubAllGlobals()
  vi.restoreAllMocks()
})

/**
 * Runs a render to its end, skipping the waits. In steps, with a real turn of the
 * loop between them: the preview check is real async crypto, so the first timer
 * may not exist yet.
 */
async function run<T>(pending: Promise<T>): Promise<T> {
  let done = false
  const settled = pending.finally(() => (done = true))
  settled.catch(() => {})
  while (!done) {
    await new Promise((resolve) => realImmediate(resolve))
    await vi.advanceTimersByTimeAsync(100)
  }
  return settled
}

const json = (body: unknown, status = 200, headers?: Record<string, string>) => () =>
  Promise.resolve(Response.json(body, { status, headers }))
const down = () => Promise.reject(new TypeError('fetch failed', { cause: { code: 'ECONNRESET' } }))
/** Answers after `ms`, unless the attempt is aborted first. */
const slow = (ms: number, body: unknown) => (_url: string, init: Init) =>
  new Promise<Response>((resolve, reject) => {
    setTimeout(() => resolve(Response.json(body)), ms)
    init.signal!.addEventListener('abort', () => reject(init.signal!.reason))
  })

const emptyTeaser = { as_of: '2026-12-31', items: [] }
const emptyBarrio = { ...barrio, listings: [], teaser: [], own: [] }

async function openTeaser() {
  const { default: Page } = await import('./oportunidades/page')
  return renderToStaticMarkup(await run(Page({ searchParams: Promise.resolve({}) })))
}

async function openBarrio(slug = 'pocitos') {
  const { default: Page } = await import('./barrios/[slug]/page')
  return renderToStaticMarkup(await run(Page({ params: Promise.resolve({ slug }) })))
}

const PAGES = [
  { name: '/oportunidades', open: openTeaser, data: sample, empty: emptyTeaser, shows: PICK, failed: FAILED_TEASER },
  { name: '/barrios/pocitos', open: () => openBarrio(), data: barrio, empty: emptyBarrio, shows: MARKET, failed: FAILED_BARRIO },
]

describe.each(PAGES)('$name', ({ open, data, shows, failed }) => {
  it.each([
    ['a dropped connection', down],
    ['a 500', json({}, 500)],
    ['a 503', json({}, 503)],
  ])('recovers from %s within the request', async (_, failure) => {
    api.mockImplementationOnce(failure).mockImplementation(json(data))
    expect(await open()).toContain(shows)
    expect(api).toHaveBeenCalledTimes(2)
  })

  it('waits for an answer that takes 5 s', async () => {
    api.mockImplementation(slow(5000, data))
    expect(await open()).toContain(shows)
    expect(api).toHaveBeenCalledTimes(1)
  })

  it('retries an attempt that takes over 8 s', async () => {
    api.mockImplementationOnce(slow(9000, data)).mockImplementation(json(data))
    expect(await open()).toContain(shows)
    expect(api).toHaveBeenCalledTimes(2)
  })

  it('gives up after 3 attempts, within the deadline', async () => {
    // Timed from the first request: what runs before it is not the API's doing.
    let started = 0
    api.mockImplementation((url, init) => {
      started ||= Date.now()
      return slow(60_000, data)(url, init)
    })
    expect(await open()).toContain(failed)
    expect(api).toHaveBeenCalledTimes(3)
    expect(Date.now() - started).toBeGreaterThanOrEqual(24_000)
    expect(Date.now() - started).toBeLessThan(26_000)
  })

  it('shows a temporary error, not an empty page, then recovers on the next request', async () => {
    api.mockImplementation(down)
    const out = await open()
    expect(out).toContain(failed)
    expect(out).not.toContain(EMPTY)
    expect(out).not.toContain(shows)
    api.mockImplementation(json(data))
    expect(await open()).toContain(shows)
  })

  it('serves the last good answer on failure, for 6 hours', async () => {
    api.mockImplementation(json(data))
    await open()
    api.mockImplementation(json({}, 500))
    vi.setSystemTime(Date.now() + 5 * HOUR)
    expect(await open()).toContain(shows)
    vi.setSystemTime(Date.now() + 2 * HOUR)
    expect(await open()).toContain(failed)
  })

  it('does not serve what was there once the module is off', async () => {
    api.mockImplementation(json(data))
    await open()
    api.mockImplementation(json({ code: 'module_disabled' }, 404))
    expect(await open()).toContain(failed)
    api.mockImplementation(down)
    expect(await open()).toContain(failed)
  })

  it('asks as kasat-uy and keeps the preview token to itself', async () => {
    api.mockImplementationOnce(down).mockImplementation(json(data))
    await open()
    for (const [url, init] of api.mock.calls) {
      const headers = new Headers(init.headers)
      expect(url).toContain('http://api.test/api/kasat/public/')
      expect(headers.get('X-Tenant')).toBe('kasat-uy')
      expect(headers.get('X-Country')).toBe(shows === MARKET ? 'uy' : null)
      expect(headers.get('X-Kasat-Preview-Token')).toBeNull()
    }
  })
})

describe('an empty answer', () => {
  it('replaces the opportunities shown before, also for later failures', async () => {
    api.mockImplementation(json(sample))
    await openTeaser()
    api.mockImplementation(json(emptyTeaser))
    expect(await openTeaser()).toContain(EMPTY)
    api.mockImplementation(down)
    const out = await openTeaser()
    expect(out).toContain(EMPTY)
    expect(out).not.toContain(PICK)
  })

  it('replaces the barrio listings shown before, also for later failures', async () => {
    api.mockImplementation(json(barrio))
    const full = await openBarrio()
    api.mockImplementation(json(emptyBarrio))
    const empty = await openBarrio()
    expect(empty).not.toBe(full)
    api.mockImplementation(down)
    expect(await openBarrio()).toBe(empty)
  })
})

describe('barrio 404s and the Data Cache', () => {
  it('stays a 404 and forgets what it had', async () => {
    api.mockImplementation(json(barrio))
    await openBarrio()
    api.mockImplementation(json({ error: 'not found' }, 404))
    await expect(openBarrio()).rejects.toThrow('NEXT_NOT_FOUND')
    api.mockImplementation(down)
    expect(await openBarrio()).toContain(FAILED_BARRIO)
  })

  it.each([
    ['unreadable', () => Promise.resolve(new Response('<html>'))],
    ['older than 6 hours', () => json(barrio, 200, { date: new Date(Date.now() - 7 * HOUR).toUTCString() })()],
  ])('asks the API when the cached answer is %s', async (_, cached) => {
    api.mockImplementation((_url, init) => (init.next ? cached() : json(barrio)()))
    expect(await openBarrio()).toContain(MARKET)
    expect(api.mock.calls.map(([, init]) => [init.next?.revalidate, init.cache])).toEqual([
      [900, undefined],
      [undefined, 'no-store'],
    ])
  })

  it('shows the error when the cached answer is too old and the API is down', async () => {
    const old = { date: new Date(Date.now() - 7 * HOUR).toUTCString() }
    api.mockImplementation((_url, init) => (init.next ? json(barrio, 200, old)() : down()))
    expect(await openBarrio()).toContain(FAILED_BARRIO)
  })
})

describe('market reads', () => {
  it('retry with the token, never cached, redirects refused, and not logged', async () => {
    api.mockImplementationOnce(json({}, 500)).mockImplementation(json({ items: [], total: 0, page: 1, page_size: 25 }))
    const { getMarketList } = await import('@/lib/kasat/oportunidades')
    expect((await run(getMarketList(new URLSearchParams({ department: 'Rocha' }), 'admin'))).source).toBe('api')
    expect(api).toHaveBeenCalledTimes(2)
    for (const [, init] of api.mock.calls) {
      expect(new Headers(init.headers).get('X-Kasat-Preview-Token')).toBe(TOKEN)
      expect(init).toMatchObject({ cache: 'no-store', redirect: 'error' })
      expect(init.next).toBeUndefined()
    }
    const logged = vi.mocked(console.warn).mock.calls.flat().join('\n')
    expect(logged).toContain('/api/kasat/market/opportunities')
    expect(logged).not.toMatch(new RegExp(`${TOKEN}|Rocha|\\?`))
  })
})
