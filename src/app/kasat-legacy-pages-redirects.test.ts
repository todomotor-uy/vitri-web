import { existsSync } from 'node:fs'
import path from 'node:path'
import { unstable_getResponseFromNextConfig } from 'next/experimental/testing/server'
import { afterEach, describe, expect, it, vi } from 'vitest'
import type { TenantId } from '@/lib/tenant'

const LANDINGS = [
  '/en/move-to-uruguay',
  '/pt/morar-no-uruguai',
  '/es/mudarse-a-uruguay',
  '/de/auswandern-nach-uruguay',
  '/it/trasferirsi-in-uruguay',
]

const bareAndSlash = (paths: string[]) => paths.flatMap((p) => [p, `${p}/`])

const REDIRECTS: [string, string][] = [
  ...bareAndSlash(['/precios']).map((p): [string, string] => [p, '/barrios']),
  ['/precios/index.html', '/barrios'],
  ...bareAndSlash([
    '/tasar',
    '/panel/tasaciones',
    '/panel/estimaciones',
    '/admin/tasaciones',
    '/admin/tasaciones/123',
  ]).map((p): [string, string] => [p, '/estimar']),
  ...LANDINGS.flatMap((landing) =>
    ['', '/', '/index.html', '/guia', '/guia/', '/a/b/c'].map((rest): [string, string] => [`${landing}${rest}`, '/']),
  ),
]

const UNRELATED = [
  '/preciosas',
  '/precios/otra',
  '/tasar-gratis',
  '/panel',
  '/admin/tasaciones/1/editar',
  '/en/move-to-uruguay-extra',
  '/fr/move-to-uruguay',
  '/en/mudarse-a-uruguay',
  '/barrios',
  '/estimar',
  '/',
]

const OTHERS = ['todomotor-uy', 'nauti-uy', 'cuadra-uy', 'sora-uy', undefined] as const

async function load(tenant: TenantId | undefined) {
  vi.stubEnv('NEXT_PUBLIC_TENANT', tenant)
  vi.resetModules()
  return (await import('../../next.config')).default
}

async function visit(tenant: TenantId | undefined, url: string) {
  const nextConfig = await load(tenant)
  const response = await unstable_getResponseFromNextConfig({ url: `https://kasat.uy${url}`, nextConfig })
  const location = response.headers.get('location')
  return { status: response.status, location: location === null ? null : new URL(location) }
}

afterEach(() => {
  vi.unstubAllEnvs()
})

describe('Kasat legacy pages', () => {
  it.each(REDIRECTS)('%s answers 301 to %s in one hop', async (from, to) => {
    const { status, location } = await visit('kasat-uy', from)
    expect(status).toBe(301)
    expect(location?.pathname).toBe(to)
    expect(location?.search).toBe('')
  })

  it.each(REDIRECTS)('%s keeps the query string', async (from) => {
    const { status, location } = await visit('kasat-uy', `${from}?utm_source=mail&utm_campaign=a%20b`)
    expect(status).toBe(301)
    expect([...location!.searchParams]).toEqual([
      ['utm_source', 'mail'],
      ['utm_campaign', 'a b'],
    ])
  })

  it.each(UNRELATED)('leaves %s alone', async (url) => {
    expect(await visit('kasat-uy', url)).toEqual({ status: 200, location: null })
  })

  it.each(['barrios/page.tsx', 'estimar/page.tsx', 'page.tsx'])('has the destination page %s', (page) => {
    expect(existsSync(path.join(__dirname, page))).toBe(true)
  })

  it('takes over no page of this app', () => {
    for (const dir of ['precios', 'tasar', 'panel', 'admin/tasaciones', 'en', 'pt', 'es', 'de', 'it']) {
      expect(existsSync(path.join(__dirname, dir))).toBe(false)
    }
  })

  it.each(OTHERS)('does not redirect any of them on %s', async (tenant) => {
    for (const [from] of REDIRECTS) {
      const { status, location } = await visit(tenant, from)
      // A trailing slash still gets Next's own 308 to the bare path, and no more.
      if (from.endsWith('/')) {
        expect([from, status, location?.pathname]).toEqual([from, 308, from.slice(0, -1)])
      } else {
        expect([from, status, location]).toEqual([from, 200, null])
      }
    }
  })
})

describe('trailing slashes', () => {
  const PATHS = [
    '/barrios/',
    '/estimar/',
    '/barrios/pocitos/',
    '/api/market/stats/',
    '/favicon.ico/',
    '/.well-known/x/',
    '/automotoras/',
    '/automotoras/x/',
    '/para-inmobiliarias/',
  ]

  it.each(PATHS)('%s is normalised on Kasat as on every other site', async (url) => {
    const expected = { status: 308, location: new URL(`https://kasat.uy${url.slice(0, -1)}?a=1`) }
    expect(await visit('kasat-uy', `${url}?a=1`)).toEqual(expected)
    expect(await visit('todomotor-uy', `${url}?a=1`)).toEqual(expected)
  })

  it('turns Next’s own redirect off on Kasat only', async () => {
    expect((await load('kasat-uy')).skipTrailingSlashRedirect).toBe(true)
    for (const tenant of OTHERS) {
      expect(await load(tenant)).not.toHaveProperty('skipTrailingSlashRedirect')
    }
  })
})
