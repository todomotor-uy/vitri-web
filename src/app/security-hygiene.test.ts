// @vitest-environment node
import { existsSync, readdirSync } from 'node:fs'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import mainConfig from '../../next.config'
import superadminConfig from '../../superadmin/next.config'

const cache = vi.hoisted(() => ({ revalidatePath: vi.fn(), revalidateTag: vi.fn() }))
vi.mock('next/cache', () => cache)

const SECURITY_HEADERS = {
  'X-Content-Type-Options': 'nosniff',
  'X-Frame-Options': 'SAMEORIGIN',
  'Referrer-Policy': 'strict-origin-when-cross-origin',
  'Permissions-Policy': 'camera=(), microphone=(), geolocation=(self)',
}

describe.each([
  ['the portals', mainConfig, SECURITY_HEADERS],
  ['superadmin', superadminConfig, { 'X-Robots-Tag': 'noindex, nofollow', ...SECURITY_HEADERS }],
])('response headers of %s', (_, config, expected) => {
  it('are set on every path, without X-Powered-By', async () => {
    expect(config.poweredByHeader).toBe(false)
    const rules = await config.headers!()
    expect(rules.map((r) => r.source)).toEqual(['/:path*'])
    expect(Object.fromEntries(rules[0].headers.map((h) => [h.key, h.value]))).toEqual(expected)
  })
})

describe('internal notes', () => {
  it('are not served from public/', () => {
    const files = readdirSync('public', { recursive: true, encoding: 'utf8' })
    expect(files.filter((f) => f.endsWith('.md'))).toEqual([])
    expect(existsSync('docs/instagram-README.md')).toBe(true)
  })
})

describe('POST /api/revalidate', () => {
  beforeEach(() => vi.resetAllMocks())
  afterEach(() => vi.unstubAllEnvs())

  async function post(secret: string, key?: string) {
    vi.stubEnv('REVALIDATE_SECRET', secret)
    const { POST } = await import('./api/revalidate/route')
    return POST(
      new Request('http://localhost/api/revalidate', {
        method: 'POST',
        headers: key === undefined ? {} : { 'x-api-key': key },
        body: JSON.stringify({ slugs: ['a'] }),
      }),
    )
  }

  it.each([
    ['the secret is unset', '', 'anything'],
    ['the secret is unset and no key is sent', '', undefined],
    ['the key is wrong', 'right', 'wrong'],
    ['the key is only a prefix', 'right', 'righ'],
    ['no key is sent', 'right', undefined],
    ['the secret is only whitespace', '   ', ''],
  ])('answers the same 401 when %s', async (_, secret, key) => {
    const res = await post(secret, key)
    expect(res.status).toBe(401)
    expect(res.headers.get('cache-control')).toBe('no-store')
    expect(await res.json()).toEqual({ error: 'Unauthorized' })
    expect(cache.revalidatePath).not.toHaveBeenCalled()
  })

  it('revalidates with the right key', async () => {
    const res = await post('right', 'right')
    expect(res.status).toBe(200)
    expect(res.headers.get('cache-control')).toBe('no-store')
    expect(await res.json()).toEqual({ revalidated: ['/', '/vehiculo/a'] })
  })

  it('accepts the right key when the configured secret has stray whitespace', async () => {
    expect((await post(' right\n', 'right')).status).toBe(200)
  })

  it('does not let a 400 or a 207 be cached', async () => {
    vi.stubEnv('REVALIDATE_SECRET', 'right')
    const { POST } = await import('./api/revalidate/route')
    const send = (body: string) =>
      POST(new Request('http://localhost/api/revalidate', { method: 'POST', headers: { 'x-api-key': 'right' }, body }))
    const invalid = await send('{')
    expect([invalid.status, invalid.headers.get('cache-control')]).toEqual([400, 'no-store'])
    cache.revalidatePath.mockImplementation(() => {
      throw new Error('boom')
    })
    const partial = await send('{}')
    expect([partial.status, partial.headers.get('cache-control')]).toEqual([207, 'no-store'])
  })
})

const blob = vi.hoisted(() => ({ put: vi.fn(async () => ({ url: 'https://blob.example/a.png' })) }))
vi.mock('@vercel/blob', () => blob)
const indexnow = vi.hoisted(() => ({
  submitToIndexNow: vi.fn(async () => ({ submitted: true, status: 200 })),
  submitBlogPosts: vi.fn(async () => ({ submitted: true, status: 200 })),
}))
vi.mock('@/lib/indexnow', () => indexnow)

describe.each([
  ['/api/indexnow', 'INDEXNOW_TRIGGER_SECRET', () => import('./api/indexnow/route'), '{"slugs":["a"]}'],
  ['/api/upload?filename=a.png', 'UPLOAD_API_KEY', () => import('./api/upload/route'), 'bytes'],
])('POST %s', (path, variable, route, body) => {
  beforeEach(() => vi.clearAllMocks())
  afterEach(() => vi.unstubAllEnvs())

  async function post(secret: string | undefined, key?: string) {
    vi.stubEnv(variable, secret)
    const { POST } = await route()
    const headers: Record<string, string> = key === undefined ? {} : { 'x-api-key': key }
    return POST(new Request(`http://localhost${path}`, { method: 'POST', headers, body }))
  }

  it.each([
    ['the secret is unset', undefined, 'anything'],
    ['the secret is empty and no key is sent', '', undefined],
    ['the secret is only whitespace', '  ', ''],
    ['the key is wrong', 'right', 'wrong'],
    ['no key is sent', 'right', undefined],
  ])('answers the same 401 when %s', async (_, secret, key) => {
    const res = await post(secret, key)
    expect(res.status).toBe(401)
    expect(res.headers.get('cache-control')).toBe('no-store')
    expect(await res.json()).toEqual({ error: 'Unauthorized' })
    expect(blob.put).not.toHaveBeenCalled()
    expect(indexnow.submitBlogPosts).not.toHaveBeenCalled()
  })

  it('accepts the right key', async () => {
    expect((await post('right', 'right')).status).toBe(200)
  })
})
