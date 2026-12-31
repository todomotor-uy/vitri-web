import { unstable_getResponseFromNextConfig } from 'next/experimental/testing/server'
import { stringifyQuery } from 'next/dist/server/server-route-utils'
import { prepareDestination } from 'next/dist/shared/lib/router/utils/prepare-destination'
import { afterEach, describe, expect, it, vi } from 'vitest'
import type { TenantId } from '@/lib/tenant'

const LEGACY = ['/para-inmobiliarias', '/plantilla-propiedades.csv']

async function visit(tenant: TenantId, path: string) {
  vi.stubEnv('NEXT_PUBLIC_TENANT', tenant)
  vi.resetModules()
  const { default: nextConfig } = await import('../../next.config')
  return unstable_getResponseFromNextConfig({ url: `https://kasat.uy${path}`, nextConfig })
}

afterEach(() => {
  vi.unstubAllEnvs()
})

describe.each(LEGACY)('legacy Kasat URL %s', (path) => {
  it('answers 301 to the application form', async () => {
    const response = await visit('kasat-uy', path)
    expect(response.status).toBe(301)
    expect(response.headers.get('location')).toBe('https://kasat.uy/comercios/solicitar')
  })

  it('keeps the query string', async () => {
    const response = await visit('kasat-uy', `${path}?utm_source=mail&utm_campaign=a%20b`)
    expect(response.status).toBe(301)
    const location = new URL(response.headers.get('location')!)
    expect(location.pathname).toBe('/comercios/solicitar')
    expect([...location.searchParams]).toEqual([
      ['utm_source', 'mail'],
      ['utm_campaign', 'a b'],
    ])
  })

  // Next's testing helper above joins repeated parameters ("1,2"), which its
  // server does not: these are the two steps of server/lib/router-utils/resolve-routes.
  it('keeps repeated parameters as the server writes them', async () => {
    vi.stubEnv('NEXT_PUBLIC_TENANT', 'kasat-uy')
    vi.resetModules()
    const { default: nextConfig } = await import('../../next.config')
    const route = (await nextConfig.redirects!()).find((r) => r.source === path)!
    const { parsedDestination } = prepareDestination({
      appendParamsToQuery: false,
      destination: route.destination,
      params: {},
      query: { utm_source: 'mail', tag: ['1', '2'] },
    })
    const request = {} as Parameters<typeof stringifyQuery>[0]
    expect(parsedDestination.pathname).toBe('/comercios/solicitar')
    expect(stringifyQuery(request, parsedDestination.query)).toBe('utm_source=mail&tag=1&tag=2')
  })

  it.each(['todomotor-uy', 'nauti-uy', 'cuadra-uy', 'sora-uy'] as const)('is not redirected on %s', async (tenant) => {
    const response = await visit(tenant, `${path}?utm_source=mail`)
    expect(response.status).toBe(200)
    expect(response.headers.get('location')).toBeNull()
  })
})
