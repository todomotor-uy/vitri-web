/** The analytics helpers: gating, allowlist, payloads, transport, sid and dedupe. */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

const api = vi.fn<(url: string, init?: RequestInit) => Promise<Response>>()

beforeEach(() => {
  vi.stubEnv('NEXT_PUBLIC_TENANT', 'kasat-uy')
  vi.stubEnv('NEXT_PUBLIC_API_URL', 'http://api.test/')
  vi.stubEnv('NEXT_PUBLIC_ANALYTICS_EVENTS', '')
  vi.resetModules()
  api.mockReset()
  api.mockImplementation(async () => new Response(null, { status: 204 }))
  vi.stubGlobal('fetch', api)
  window.sessionStorage.clear()
  window.history.replaceState(null, '', '/')
})

afterEach(() => {
  document.cookie = 'vitri_sid=; max-age=0'
  vi.restoreAllMocks()
  vi.unstubAllEnvs()
  vi.unstubAllGlobals()
})

const load = () => import('./events')
const bodies = () => api.mock.calls.map(([, init]) => JSON.parse(String(init!.body)))

async function everything() {
  const t = await load()
  t.trackPageView('/')
  t.trackCta('cta_shown', 'barrio_alert')
  t.trackEstimateEvent('signup_viewed')
  t.trackStepViewed('form', null)
  t.trackValidationError('required', 'area_total_m2', 1)
}

describe('gating', () => {
  it.each(['todomotor-uy', 'nauti-uy', 'cuadra-uy', 'sora-uy', ''])('sends nothing on %j', async (tenant) => {
    vi.stubEnv('NEXT_PUBLIC_TENANT', tenant)
    window.history.replaceState(null, '', '/?vitri_test=1')
    await everything()
    expect(api).not.toHaveBeenCalled()
    expect(window.sessionStorage.length).toBe(0)
  })

  it('can be turned on for another tenant', async () => {
    vi.stubEnv('NEXT_PUBLIC_TENANT', 'sora-uy')
    vi.stubEnv('NEXT_PUBLIC_ANALYTICS_EVENTS', '1')
    await everything()
    expect(api).toHaveBeenCalledTimes(5)
  })

  it('sends nothing without an API URL', async () => {
    vi.stubEnv('NEXT_PUBLIC_API_URL', '')
    await everything()
    expect(api).not.toHaveBeenCalled()
  })
})

describe('pageViewPathFor', () => {
  it.each([
    ['/', '/'],
    ['/oportunidades', '/oportunidades'],
    ['/register', '/register'],
    ['/estimar', '/estimar'],
    ['/estimar/', '/estimar'],
    ['/publicar', '/publicar'],
    ['/estimar//', null],
    ['//', null],
    ['', null],
    ['/estimar/x', null],
    ['/estimarx', null],
    ['/padrones', null],
    ['/Estimar', null],
  ])('%j -> %j', async (pathname, expected) => {
    expect((await load()).pageViewPathFor(pathname)).toBe(expected)
  })
})

describe('transport', () => {
  it('posts JSON with the tenant, keepalive and no credentials', async () => {
    ;(await load()).trackPageView('/estimar')
    expect(api).toHaveBeenCalledTimes(1)
    const [url, init] = api.mock.calls[0]
    expect(url).toBe('http://api.test/api/events')
    expect(init).toMatchObject({ method: 'POST', keepalive: true, credentials: 'omit' })
    expect(init!.headers).toEqual({ 'Content-Type': 'application/json', 'X-Tenant': 'kasat-uy' })
    expect(bodies()).toEqual([{ event: 'page_view', path: '/estimar' }])
  })

  it('retries without keepalive when fetch refuses it outright', async () => {
    api.mockImplementationOnce(() => {
      throw new TypeError('keepalive')
    })
    ;(await load()).trackPageView('/')
    expect(api).toHaveBeenCalledTimes(2)
    expect(api.mock.calls[1][1]).not.toHaveProperty('keepalive')
  })

  it('swallows failures, without sending twice on a rejection', async () => {
    api.mockImplementation(() => Promise.reject(new TypeError('offline')))
    const t = await load()
    t.trackPageView('/')
    await Promise.resolve()
    expect(api).toHaveBeenCalledTimes(1)
    api.mockImplementation(() => {
      throw new Error('broken')
    })
    expect(() => t.trackPageView('/')).not.toThrow()
  })
})

describe('sid', () => {
  it('is omitted without the cookie, and no cookie is written', async () => {
    const write = vi.spyOn(document, 'cookie', 'set')
    await everything()
    expect(bodies().some((b) => 'sid' in b)).toBe(false)
    expect(write).not.toHaveBeenCalled()
  })

  it('is created by estimate_form_started only, and that event carries it', async () => {
    const write = vi.spyOn(document, 'cookie', 'set')
    const t = await load()
    await everything()
    t.trackEstimateEvent('estimate_form_submitted')
    t.trackEstimateEvent('estimate_result_viewed')
    t.trackEstimateEvent('estimate_publish_click')
    expect(write).not.toHaveBeenCalled()
    api.mockClear()

    t.trackEstimateEvent('estimate_form_started')
    expect(write).toHaveBeenCalledTimes(1)
    const [cookie] = write.mock.calls[0]
    // 24 random bytes, base64url. jsdom is on http here, so not Secure.
    expect(cookie).toMatch(/^vitri_sid=[A-Za-z0-9_-]{32}; Max-Age=2592000; Path=\/; SameSite=Lax$/)
    const sid = cookie.slice('vitri_sid='.length, cookie.indexOf(';'))

    t.trackPageView('/')
    t.trackCta('cta_clicked', 'barrio_estimate')
    t.trackEstimateEvent('estimate_form_submitted')
    t.trackEstimateEvent('estimate_result_viewed')
    expect(bodies()).toEqual([
      { event: 'estimate_form_started', sid },
      { event: 'page_view', path: '/', sid },
      { event: 'cta_clicked', cta: 'barrio_estimate', sid },
      { event: 'estimate_form_submitted', sid },
      { event: 'estimate_result_viewed', sid },
    ])
  })

  it('is Secure on https', async () => {
    const write = vi.spyOn(document, 'cookie', 'set')
    const t = await load()
    vi.stubGlobal('window', { location: { protocol: 'https:', search: '' }, sessionStorage: window.sessionStorage })
    t.trackEstimateEvent('estimate_form_started')
    expect(write.mock.calls[0][0]).toMatch(/; SameSite=Lax; Secure$/)
  })

  it('reuses an existing cookie without writing it again', async () => {
    document.cookie = 'vitri_sid=existing-id-123'
    const write = vi.spyOn(document, 'cookie', 'set')
    ;(await load()).trackEstimateEvent('estimate_form_started')
    expect(write).not.toHaveBeenCalled()
    expect(bodies()[0].sid).toBe('existing-id-123')
  })

  it('ignores other cookies and malformed values', async () => {
    document.cookie = 'estimate_sid=abcdefgh-old'
    document.cookie = 'vitri_sid=short'
    ;(await load()).trackPageView('/')
    expect(bodies()[0]).not.toHaveProperty('sid')
    document.cookie = 'estimate_sid=; max-age=0'
  })

  it('is not created without analytics', async () => {
    vi.stubEnv('NEXT_PUBLIC_TENANT', 'todomotor-uy')
    const write = vi.spyOn(document, 'cookie', 'set')
    ;(await load()).trackEstimateEvent('estimate_form_started')
    expect(write).not.toHaveBeenCalled()
    expect(api).not.toHaveBeenCalled()
  })
})

describe('test visits', () => {
  it('stays marked for the tab after ?vitri_test=1', async () => {
    window.history.replaceState(null, '', '/?vitri_test=1')
    const t = await load()
    t.trackPageView('/')
    window.history.replaceState(null, '', '/estimar')
    t.trackPageView('/estimar')
    expect(bodies().map((b) => b.test)).toEqual([true, true])
  })
})

describe('helpers', () => {
  it('shapes each payload', async () => {
    const t = await load()
    t.trackCta('cta_clicked', 'publish_estimate')
    t.trackEstimateEvent('estimate_publish_click')
    t.trackStepViewed('signup', 'bedrooms')
    t.trackStepViewed('result', 'Not a slug')
    t.trackValidationError('server_422', null, 1)
    t.trackValidationError('out_of_range', 'bedrooms', 1)
    expect(bodies()).toEqual([
      { event: 'cta_clicked', cta: 'publish_estimate' },
      { event: 'estimate_publish_click' },
      { event: 'estimate_step_viewed', step: 2, step_name: 'signup', last_field: 'bedrooms' },
      { event: 'estimate_step_viewed', step: 3, step_name: 'result', last_field: null },
      { event: 'estimate_validation_error', error_type: 'server_422', step: 1 },
      { event: 'estimate_validation_error', error_type: 'out_of_range', field: 'bedrooms', step: 1 },
    ])
  })

  it('dedupes per page load', async () => {
    const t = await load()
    for (let i = 0; i < 2; i++) {
      t.trackStepViewed('form', null)
      t.trackValidationError('required', 'area_total_m2', 1)
      t.trackEstimateEvent('estimate_form_started')
    }
    t.trackStepViewed('form', 'bedrooms')
    expect(api).toHaveBeenCalledTimes(3)
    t.trackValidationError('invalid_format', 'area_total_m2', 1)
    t.trackValidationError('required', 'bedrooms', 1)
    expect(api).toHaveBeenCalledTimes(5)
  })
})
