import { afterEach, describe, expect, it, vi } from 'vitest'
import type { TenantId } from '@/lib/tenant'

/** Every build but Kasat's hides Kasat's pages and route handlers. */
const KASAT_HIDDEN = [
  { source: '/oportunidades', destination: '/__no-such-page__/oportunidades' },
  { source: '/estimar', destination: '/__no-such-page__/estimar' },
  { source: '/api/kasat/:path*', destination: '/__no-such-page__/api-kasat' },
  { source: '/api/market/:path*', destination: '/__no-such-page__/api-kasat' },
  { source: '/api/market-alerts/:path*', destination: '/__no-such-page__/api-kasat' },
  { source: '/api/public/market-alerts/unsubscribe', destination: '/__no-such-page__/api-kasat' },
  { source: '/alertas/baja', destination: '/__no-such-page__/kasat' },
  ...[
    '/padrones',
    '/padrones/:path*',
    '/barrios',
    '/barrios/:path*',
    '/propiedades',
    '/propiedades/:path*',
    '/inmobiliaria/:path*',
    '/sitemap-padrones-w1.xml',
    '/sitemap-padrones-w1-:chunk.xml',
    '/kasat-sitemap-w1/:path*',
  ].map((source) => ({ source, destination: '/__no-such-page__/kasat' })),
]

async function rewritesFor(tenant: TenantId) {
  vi.stubEnv('NEXT_PUBLIC_TENANT', tenant)
  vi.resetModules()
  const { default: config } = await import('../../next.config')
  expect(config.rewrites).toBeTypeOf('function')
  return config.rewrites!()
}

afterEach(() => {
  vi.unstubAllEnvs()
})

describe('next.config rewrites', () => {
  it('keeps the icon rewrites on Cuadra and sends /politica-publicitaria to the branded 404', async () => {
    expect(await rewritesFor('cuadra-uy')).toEqual({
      beforeFiles: [
        { source: '/favicon.ico', destination: '/brand/cuadra-mark.svg' },
        { source: '/icon.svg', destination: '/brand/cuadra-mark.svg' },
        { source: '/politica-publicitaria', destination: '/__no-such-page__/politica-publicitaria' },
        ...KASAT_HIDDEN,
      ],
      afterFiles: [],
      fallback: [],
    })
  })

  it('serves Sora its own icon and hides the other sites’ legal pages', async () => {
    expect(await rewritesFor('sora-uy')).toEqual({
      beforeFiles: [
        { source: '/favicon.ico', destination: '/brand/sora-mark.svg' },
        { source: '/icon.svg', destination: '/brand/sora-mark.svg' },
        { source: '/terminos', destination: '/__no-such-page__/terminos' },
        { source: '/politica-publicitaria', destination: '/__no-such-page__/politica-publicitaria' },
        ...KASAT_HIDDEN,
      ],
      afterFiles: [],
      fallback: [],
    })
  })

  it('only rewrites /terminos on todomotor-uy (no icon or politica rewrite)', async () => {
    expect(await rewritesFor('todomotor-uy')).toEqual({
      beforeFiles: [{ source: '/terminos', destination: '/__no-such-page__/terminos' }, ...KASAT_HIDDEN],
      afterFiles: [],
      fallback: [],
    })
  })

  it('hides none of the legacy API URLs or the baja page on Kasat', async () => {
    const { beforeFiles } = (await rewritesFor('kasat-uy')) as { beforeFiles: { source: string }[] }
    const sources = beforeFiles.map((r) => r.source)
    for (const source of KASAT_HIDDEN.map((r) => r.source).filter((s) => !s.startsWith('/sitemap-padrones-w1-'))) {
      expect(sources).not.toContain(source)
    }
  })

  it('hides TodoMotor’s advertising policy on Nauti too', async () => {
    expect(await rewritesFor('nauti-uy')).toEqual({
      beforeFiles: [
        { source: '/terminos', destination: '/__no-such-page__/terminos' },
        { source: '/politica-publicitaria', destination: '/__no-such-page__/politica-publicitaria' },
        ...KASAT_HIDDEN,
      ],
      afterFiles: [],
      fallback: [],
    })
  })
})
