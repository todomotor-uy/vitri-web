import { cleanup } from '@testing-library/react'
import { renderToStaticMarkup } from 'react-dom/server'
import { afterEach, describe, expect, it, vi } from 'vitest'
import type { TenantId } from '@/lib/tenant'

const mocks = vi.hoisted(() => ({ flag: false }))

vi.mock('next/navigation', () => ({
  notFound: () => {
    throw new Error('NEXT_NOT_FOUND')
  },
  useRouter: () => ({ push: vi.fn() }),
  useSearchParams: () => new URLSearchParams(),
  usePathname: () => '/',
}))
vi.mock('@/lib/site-settings.server', () => ({
  getSiteSettings: async () => ({
    modules: ['classifieds', 'storefronts'],
    categories: [],
    verifiedSellersOnly: true,
    ...(mocks.flag ? { storefrontPublishNeverExpires: true } : {}),
  }),
}))
vi.mock('@/lib/blog', () => ({ getAllBlogPosts: async () => [] }))
vi.mock('@/lib/classifieds-api', async (original) => ({
  ...(await original<typeof import('@/lib/classifieds-api')>()),
  getAllIndexableClassifieds: async () => [],
}))
vi.mock('@/lib/dealerships-api', () => ({ getAllDealerships: async () => [] }))
vi.mock('@/lib/events', () => ({ fetchEvents: async () => [] }))

const OTHERS: TenantId[] = ['todomotor-uy', 'nauti-uy']
const LASTING =
  'Las obras y servicios publicados desde perfiles verificados no vencen: siguen visibles hasta que el vendedor los elimine o Cuadra los dé de baja según estos términos.'
const DEFAULT = 'Las publicaciones de Servicios no vencen; las demás vencen a los 30 días y se archivan.'

async function as(tenant: TenantId) {
  vi.stubEnv('NEXT_PUBLIC_TENANT', tenant)
  vi.resetModules()
}

afterEach(() => {
  cleanup()
  vi.unstubAllEnvs()
  mocks.flag = false
})

describe('/terminos', () => {
  const page = async (flag = false) => {
    mocks.flag = flag
    await as('cuadra-uy')
    const mod = await import('./terminos/page')
    return { html: renderToStaticMarkup(await mod.default()), metadata: mod.metadata }
  }

  it('renders the terms on Cuadra', async () => {
    const { html, metadata } = await page()
    expect(html).toContain('<div class="art"><h1 class="art__title">Términos y condiciones</h1>')
    expect(html).toContain('<div class="blog-content"')
    expect(html).toContain('Última actualización: 10 de diciembre de 2026')
    for (const h of [
      'Quién opera Cuadra y contacto',
      'Verificación de vendedores',
      'Reglas de contenido y bajas',
      'Propiedad intelectual',
      'Vigencia de las publicaciones',
      'Ley aplicable y jurisdicción',
    ]) {
      expect(html).toContain(`<h2>${h}</h2>`)
    }
    expect(html.match(/<h2>/g)).toHaveLength(12)
    expect(html).toContain('<a href="/privacidad">Política de privacidad</a>')
    expect(html).toContain('href="mailto:contacto@cuadra.uy"')
    expect(metadata.alternates).toEqual({ canonical: '/terminos' })
  })

  it('only says publications never expire when the flag is on', async () => {
    const off = (await page(false)).html
    expect(off).toContain('<h2>Vigencia de las publicaciones</h2>')
    expect(off).toContain(DEFAULT)
    expect(off).not.toContain('perfiles verificados no vencen')
    const on = (await page(true)).html
    expect(on).toContain('<h2>Vigencia de las publicaciones</h2>')
    expect(on).toContain(LASTING)
    expect(on).not.toContain(DEFAULT)
  })

  it.each(OTHERS)('is not found on %s, whatever the flag', async (tenant) => {
    for (const flag of [false, true]) {
      mocks.flag = flag
      await as(tenant)
      const mod = await import('./terminos/page')
      await expect(mod.default()).rejects.toThrow('NEXT_NOT_FOUND')
      expect(mod.metadata).toEqual({})
    }
  })
})

describe('portal footer', () => {
  const footer = async (tenant: TenantId) => {
    await as(tenant)
    const { default: Footer } = await import('./components/portal/PortalFooter')
    return renderToStaticMarkup(await Footer())
  }

  it('lists the terms after Privacidad on Cuadra', async () => {
    expect(await footer('cuadra-uy')).toContain(
      '<h5>Legal</h5><a href="/privacidad">Privacidad</a><a href="/terminos">Términos y condiciones</a></div>',
    )
  })

  it('keeps Nauti without the terms', async () => {
    const html = await footer('nauti-uy')
    expect(html).toContain('<h5>Legal</h5><a href="/privacidad">Privacidad</a></div>')
    expect(html).not.toContain('/terminos')
  })
})

describe('/privacidad', () => {
  it('links to the terms on Cuadra only', async () => {
    for (const tenant of ['cuadra-uy', ...OTHERS] as TenantId[]) {
      await as(tenant)
      const { default: Page } = await import('./privacidad/page')
      const html = renderToStaticMarkup(await Page())
      if (tenant === 'cuadra-uy') expect(html).toContain('<a href="/terminos">términos y condiciones</a>')
      else expect(html).not.toContain('/terminos')
    }
  })
})

describe('portal sitemap', () => {
  it.each(['cuadra-uy', 'nauti-uy'] as TenantId[])('lists /terminos on Cuadra only (%s)', async (tenant) => {
    await as(tenant)
    const { default: sitemap } = await import('./sitemap')
    const entries = await sitemap()
    const terms = entries.find((e) => e.url.endsWith('/terminos'))
    if (tenant === 'cuadra-uy') {
      expect(terms).toMatchObject({ changeFrequency: 'yearly', priority: 0.3 })
    } else {
      expect(terms).toBeUndefined()
    }
  })
})

describe('next.config /terminos rewrite', () => {
  const config = async (tenant: TenantId) => {
    await as(tenant)
    return (await import('../../next.config')).default
  }

  it.each(OTHERS)('sends /terminos to a path with no route on %s, before the filesystem', async (tenant) => {
    const rules = await (await config(tenant)).rewrites!()
    expect(rules).toEqual({
      beforeFiles: [
        { source: '/terminos', destination: '/__no-such-page__/terminos' },
        // Kasat's pages and route handlers, hidden on every other build.
        { source: '/oportunidades', destination: '/__no-such-page__/oportunidades' },
        { source: '/estimar', destination: '/__no-such-page__/estimar' },
        { source: '/api/kasat/:path*', destination: '/__no-such-page__/api-kasat' },
      ],
      afterFiles: [],
      fallback: [],
    })
  })

  it('leaves /terminos alone on Cuadra (its rewrites are in next-config-rewrites.test.ts)', async () => {
    const rules = await (await config('cuadra-uy')).rewrites!()
    expect(JSON.stringify(rules)).not.toContain('/terminos')
  })
})
