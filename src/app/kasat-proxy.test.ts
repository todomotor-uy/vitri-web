// @vitest-environment node
/** Kasat's legacy API URLs, forwarded to vitri-api with X-Tenant. */
import { NextRequest } from 'next/server'
import { afterEach, describe, expect, it, vi } from 'vitest'
import type { TenantId } from '@/lib/tenant'

const OTHERS: TenantId[] = ['todomotor-uy', 'nauti-uy', 'cuadra-uy', 'sora-uy']
const API = 'https://api.test'

async function load(tenant: TenantId, reply: () => Response = () => Response.json({ ok: true })) {
  vi.stubEnv('NEXT_PUBLIC_TENANT', tenant)
  vi.stubEnv('NEXT_PUBLIC_API_URL', API)
  const upstream = vi.fn<(url: URL, init: RequestInit) => Promise<Response>>(async () => reply())
  vi.stubGlobal('fetch', upstream)
  vi.resetModules()
  return {
    upstream,
    market: await import('./api/market/[...path]/route'),
    alerts: await import('./api/market-alerts/[...path]/route'),
    legacy: await import('./api/public/market-alerts/unsubscribe/route'),
    mailed: await import('./api/kasat/public/market-alerts/unsubscribe/route'),
  }
}

const req = (path: string, init?: ConstructorParameters<typeof NextRequest>[1]) =>
  new NextRequest(`https://kasat.uy${path}`, init)
const at = (...path: string[]) => ({ params: Promise.resolve({ path }) })

/** What reached the API. */
function sent(upstream: Awaited<ReturnType<typeof load>>['upstream']) {
  expect(upstream).toHaveBeenCalledTimes(1)
  const [url, init] = upstream.mock.calls[0]
  return {
    url: url.toString(),
    method: init.method,
    headers: Object.fromEntries(init.headers as Headers),
    body: init.body ? new TextDecoder().decode(init.body as ArrayBuffer) : undefined,
    redirect: init.redirect,
  }
}

const HOSTILE = {
  'X-Tenant': 'todomotor-uy',
  'X-Country': 'ar',
  'X-Api-Secret': 'nope',
  'X-Forwarded-For': '1.2.3.4',
  'CF-Connecting-IP': '1.2.3.4',
  Cookie: 'vitri_sid=1; other=2',
  Host: 'evil.test',
}

afterEach(() => {
  vi.unstubAllEnvs()
  vi.unstubAllGlobals()
  vi.restoreAllMocks()
})

describe('on Kasat', () => {
  it('forwards a write with its key and body, and nothing else', async () => {
    const { upstream, market } = await load('kasat-uy')
    const res = await market.POST(
      req('/api/market/opportunities/verdicts?limit=5&limit=6', {
        method: 'POST',
        headers: { ...HOSTILE, 'X-API-Key': 'routine-key', 'Content-Type': 'application/json' },
        body: '{"verdicts":[]}',
      }),
      at('opportunities', 'verdicts'),
    )
    expect(res.status).toBe(200)
    expect(await res.json()).toEqual({ ok: true })
    const out = sent(upstream)
    expect(out).toMatchObject({
      url: `${API}/api/kasat/market/opportunities/verdicts?limit=5&limit=6`,
      method: 'POST',
      body: '{"verdicts":[]}',
      redirect: 'manual',
    })
    expect(Object.keys(out.headers).sort()).toEqual(['content-type', 'user-agent', 'x-api-key', 'x-tenant'])
    expect(out.headers['x-tenant']).toBe('kasat-uy')
    expect(out.headers['x-api-key']).toBe('routine-key')
  })

  const METHODS = ['GET', 'POST', 'PUT', 'PATCH', 'DELETE'] as const
  const blocked: [(typeof METHODS)[number], string[]][] = [
    ...METHODS.flatMap((method) =>
      [
        ['validation'],
        ['validation', 'pending'],
        ['validation', 'verdicts'],
        ['validation', 'pending-images'],
        ['validation', 'image-verdicts'],
        ['Validation', 'Pending'],
        ['VALIDATION', 'verdicts', 'extra'],
      ].map((path): [typeof method, string[]] => [method, path]),
    ),
    ...(['PUT', 'DELETE'] as const).flatMap((method) =>
      [
        ['opportunities', '12', 'teaser'],
        ['Opportunities', '12', 'TEASER'],
        ['opportunities', '12', 'teaser', 'extra'],
      ].map((path): [typeof method, string[]] => [method, path]),
    ),
  ]

  it.each(blocked)('refuses %s %j as an unknown path, without calling the API', async (method, path) => {
    const { upstream, market } = await load('kasat-uy')
    const url = `/api/market/${path.join('/')}`
    const res = await market[method](req(url, { method, headers: { 'X-API-Key': 'routine-key' } }), at(...path))
    expect(res.status).toBe(404)
    // What the API says of a path it does not have.
    expect(await res.json()).toEqual({ error: `Cannot ${method} /api/kasat/market/${path.join('/')}` })
    expect(res.headers.get('cache-control')).toBe('no-store')
    expect(upstream).not.toHaveBeenCalled()
  })

  it.each([
    ['GET', ['opportunities']],
    ['GET', ['opportunities', 'summary']],
    ['GET', ['opportunities', '12', 'teaser']],
    ['POST', ['opportunities', '12', 'teaser']],
    ['PUT', ['opportunities', '12']],
    ['DELETE', ['opportunities', 'teasers']],
    ['GET', ['validations']],
  ] as const)('still forwards %s %j', async (method, path) => {
    const { upstream, market } = await load('kasat-uy')
    await market[method](req(`/api/market/${path.join('/')}`, { method }), at(...path))
    expect(sent(upstream).url).toBe(`${API}/api/kasat/market/${path.join('/')}`)
  })

  it('limits unsubscribes per client address, across both URLs', async () => {
    const { upstream, legacy, mailed } = await load('kasat-uy')
    const post = (headers: Record<string, string>) =>
      req('/api/public/market-alerts/unsubscribe?token=1.a', { method: 'POST', headers })
    for (let i = 0; i < 20; i++) {
      const route = i % 2 ? legacy : mailed
      // A forged X-Forwarded-For does not make another client.
      const res = await route.POST(post({ 'x-real-ip': '203.0.113.7', 'x-forwarded-for': `10.0.0.${i}` }))
      expect(res.status).toBe(200)
    }
    const res = await legacy.POST(post({ 'x-real-ip': '203.0.113.7', 'x-forwarded-for': '10.9.9.9' }))
    expect(res.status).toBe(429)
    expect(Number(res.headers.get('retry-after'))).toBeGreaterThan(0)
    expect(Number(res.headers.get('retry-after'))).toBeLessThanOrEqual(60)
    expect(res.headers.get('cache-control')).toBe('no-store')
    expect(upstream).toHaveBeenCalledTimes(20)
    expect((await mailed.POST(post({ 'x-real-ip': '203.0.113.8' }))).status).toBe(200)
    expect((await mailed.POST(post({ 'x-vercel-forwarded-for': '203.0.113.9' }))).status).toBe(200)
  })

  it('forwards the preview headers but never the preview token in the query', async () => {
    const { upstream, market } = await load('kasat-uy')
    await market.GET(
      req('/api/market/opportunities?view=admin&preview_token=secret', {
        headers: { 'X-Kasat-Preview-Token': 'p', 'X-Kasat-Preview-View': 'vip' },
      }),
      at('opportunities'),
    )
    const out = sent(upstream)
    expect(out.url).toBe(`${API}/api/kasat/market/opportunities?view=admin`)
    expect(out.headers).toMatchObject({ 'x-kasat-preview-token': 'p', 'x-kasat-preview-view': 'vip' })
  })

  it.each(['GET', 'POST', 'PATCH', 'DELETE'] as const)('forwards a signed-in %s with the bearer only', async (method) => {
    const { upstream, alerts } = await load('kasat-uy')
    await alerts[method](
      req('/api/market-alerts/searches/7', {
        method,
        headers: { ...HOSTILE, Authorization: 'Bearer jwt', 'X-API-Key': 'k', 'X-Kasat-Preview-Token': 'p' },
      }),
      at('searches', '7'),
    )
    const out = sent(upstream)
    expect(out.url).toBe(`${API}/api/kasat/market-alerts/searches/7`)
    expect(out.method).toBe(method)
    expect(Object.keys(out.headers).sort()).toEqual(['authorization', 'user-agent', 'x-tenant'])
    expect(out.headers['x-tenant']).toBe('kasat-uy')
  })

  it.each(['legacy', 'mailed'] as const)('forwards the one-click POST on the %s URL', async (which) => {
    const routes = await load('kasat-uy')
    await routes[which].POST(
      req('/api/public/market-alerts/unsubscribe?token=1.a%2Bb', {
        method: 'POST',
        headers: { ...HOSTILE, Authorization: 'Bearer jwt', 'Content-Type': 'application/x-www-form-urlencoded' },
        body: 'List-Unsubscribe=One-Click',
      }),
    )
    const out = sent(routes.upstream)
    expect(out.url).toBe(`${API}/api/kasat/public/market-alerts/unsubscribe?token=1.a%2Bb`)
    expect(out.body).toBe('List-Unsubscribe=One-Click')
    expect(Object.keys(out.headers).sort()).toEqual(['content-type', 'user-agent', 'x-tenant'])
  })

  it('has no GET on the unsubscribe URLs', async () => {
    const { legacy, mailed } = await load('kasat-uy')
    expect(legacy).not.toHaveProperty('GET')
    expect(mailed).not.toHaveProperty('GET')
  })

  it.each([['..', 'admin'], ['%2e%2e', 'admin'], ['a/b'], ['a\\b'], ['.'], ['']])(
    'refuses the path %s',
    async (...path) => {
      const { upstream, market, alerts } = await load('kasat-uy')
      expect((await market.GET(req('/api/market/x'), at(...path))).status).toBe(404)
      expect((await alerts.GET(req('/api/market-alerts/x'), at(...path))).status).toBe(404)
      expect(upstream).not.toHaveBeenCalled()
    },
  )

  it('passes the API’s status on, uncached and without its cookies', async () => {
    const { alerts } = await load('kasat-uy', () =>
      Response.json({ detail: 'no' }, { status: 429, headers: { 'Set-Cookie': 'a=1', 'Retry-After': '9' } }),
    )
    const res = await alerts.GET(req('/api/market-alerts/searches'), at('searches'))
    expect(res.status).toBe(429)
    expect(res.headers.get('cache-control')).toBe('no-store')
    expect(res.headers.get('retry-after')).toBe('9')
    expect(res.headers.get('set-cookie')).toBeNull()
  })

  it('passes an empty 204 on', async () => {
    const { alerts } = await load('kasat-uy', () => new Response(null, { status: 204 }))
    const res = await alerts.DELETE(req('/api/market-alerts/searches/1', { method: 'DELETE' }), at('searches', '1'))
    expect(res.status).toBe(204)
  })

  it('does not follow or pass on a redirect', async () => {
    const { market } = await load('kasat-uy', () => new Response(null, { status: 307, headers: { Location: 'https://x.test' } }))
    const res = await market.GET(req('/api/market/opportunities'), at('opportunities'))
    expect(res.status).toBe(502)
    expect(res.headers.get('location')).toBeNull()
  })

  it('answers 502 when the API cannot be reached, without logging the URL', async () => {
    const { legacy, upstream } = await load('kasat-uy')
    upstream.mockRejectedValue(new TypeError('failed for ?token=secret'))
    const log = vi.spyOn(console, 'error').mockImplementation(() => {})
    const res = await legacy.POST(req('/api/public/market-alerts/unsubscribe?token=secret', { method: 'POST' }))
    expect(res.status).toBe(502)
    expect(JSON.stringify(log.mock.calls)).not.toContain('secret')
  })
})

describe.each(OTHERS)('on %s', (tenant) => {
  it('answers 404 and never calls the API', async () => {
    const { upstream, market, alerts, legacy, mailed } = await load(tenant)
    const post = () => req('/api/x', { method: 'POST' })
    expect((await market.GET(req('/api/market/opportunities'), at('opportunities'))).status).toBe(404)
    expect((await alerts.POST(post(), at('searches'))).status).toBe(404)
    expect((await legacy.POST(post())).status).toBe(404)
    expect((await mailed.POST(post())).status).toBe(404)
    expect(upstream).not.toHaveBeenCalled()
  })
})
