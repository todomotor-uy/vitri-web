/**
 * The onboarding and funnel additions: present on TodoMotor, absent elsewhere.
 */
import { cleanup, render, screen } from '@testing-library/react'
import { renderToStaticMarkup } from 'react-dom/server'
import { afterEach, describe, expect, it, vi } from 'vitest'
import type { TenantId } from '@/lib/tenant'
import type { SiteSettings } from '@/lib/site-settings'

const OTHERS: TenantId[] = ['nauti-uy', 'cuadra-uy', 'sora-uy']

const mocks = vi.hoisted(() => ({
  settings: { modules: [], categories: [], verifiedSellersOnly: false } as SiteSettings,
}))

vi.mock('@/lib/site-settings.server', () => ({ requireModule: async () => {}, getSiteSettings: async () => mocks.settings }))
vi.mock('next/navigation', () => ({
  useSearchParams: () => new URLSearchParams(),
  useRouter: () => ({ push: vi.fn(), back: vi.fn() }),
  notFound: () => {
    throw new Error('notFound')
  },
}))
// An anonymous visitor.
vi.mock('./components/AuthProvider', () => ({ useAuth: () => ({ user: null, loading: false, login: vi.fn() }) }))
vi.mock('./components/FeedbackButton', () => ({ default: () => null }))
vi.mock('./components/portal/PortalFooter', () => ({ default: () => <footer>portal</footer> }))
vi.mock('./components/CommentsSection', () => ({ default: () => null }))
vi.mock('./components/ads/AdSlot', () => ({ default: () => null }))
vi.mock('./components/ImageCarousel', () => ({ default: () => null }))
vi.mock('./components/SaveVehicleButton', () => ({ default: () => null }))
vi.mock('./components/PriceHistory', () => ({ default: () => null }))
vi.mock('./components/guide/GuideWizard', () => ({ default: () => <div>asistente</div> }))
vi.mock('@/lib/buying-guide', () => ({
  getGuideIndex: async () => [{ slug: 'a' }],
  getResolvedCurated: () => [],
  salesMeta: undefined,
}))
vi.mock('@/lib/dealerships-api', () => ({
  fetchDealerships: async () => ({ data: [], meta: { total: 0, page: 1, limit: 50, lastPage: 1 } }),
}))
vi.mock('@/lib/data', () => ({
  getVehicleBySlug: async () => ({
    id: '1', slug: 'vw-gol', brand: 'Volkswagen', model: 'Gol', year: 2026, category: 'autos',
    currency: 'USD', price: 20000, images: [],
  }),
  getAllVehicles: async () => [],
}))
vi.mock('@/lib/blog', () => ({
  fetchBlogPostBySlug: async () => ({
    id: '1', slug: 'nota', title: 'Nota', excerpt: '', contentHtml: '<p>Texto</p>', tags: [],
    publishedAt: '2026-01-01T00:00:00Z', updatedAt: '2026-01-01T00:00:00Z',
  }),
  fetchBlogPosts: async () => ({ posts: [] }),
  getAllBlogPosts: async () => [],
}))

function as(tenant: TenantId, modules: SiteSettings['modules'] = ['news', 'classifieds', 'storefronts', 'catalog']) {
  vi.stubEnv('NEXT_PUBLIC_TENANT', tenant)
  vi.resetModules()
  mocks.settings = { modules, categories: [], verifiedSellersOnly: false }
}

const html = async (page: Promise<React.ReactNode>) => {
  const root = document.createElement('div')
  root.innerHTML = renderToStaticMarkup(await page)
  return root
}
const hrefs = (root: Element | null) => [...(root?.querySelectorAll('a') ?? [])].map((a) => a.getAttribute('href'))
const ctas = (root: Element) => root.querySelector('aside[aria-label="Seguí en TodoMotor"]')

// ContextCtas is an async server component, which the static renderer cannot
// await from inside a tree: resolve it up front.
async function resolveCtas() {
  vi.doMock('@/app/components/ContextCtas', async () => {
    const actual = await vi.importActual<typeof import('./components/ContextCtas')>('./components/ContextCtas')
    const resolved = new Map<string, React.ReactNode>()
    for (const slug of [undefined, 'vw-gol']) resolved.set(String(slug), await actual.default({ vehicleSlug: slug }))
    return { default: ({ vehicleSlug }: { vehicleSlug?: string }) => resolved.get(String(vehicleSlug)) }
  })
}

const params = (slug: string) => ({ params: Promise.resolve({ slug }) })

async function vehiclePage() {
  await resolveCtas()
  const { default: Page } = await import('./vehiculo/[slug]/page')
  return html(Page(params('vw-gol')))
}

async function blogPage() {
  await resolveCtas()
  const { default: Page } = await import('./blog/[slug]/page')
  return html(Page(params('nota')))
}

afterEach(() => {
  cleanup()
  vi.unstubAllEnvs()
  vi.doUnmock('@/app/components/ContextCtas')
})

describe('buying guide', () => {
  it('shows the wizard to an anonymous visitor', async () => {
    as('todomotor-uy')
    const { default: Page } = await import('./guia-de-compra/page')
    render(await Page())
    expect(screen.getByText('asistente')).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: /Iniciá sesión/ })).not.toBeInTheDocument()
    expect(screen.queryByText(/Creá tu cuenta/)).not.toBeInTheDocument()
  })
})

describe('dealer pitch on /comercios', () => {
  const page = async () => {
    const { default: Page } = await import('./comercios/page')
    return html(Page())
  }

  it('invites dealers on TodoMotor, with a single way in while the directory is empty', async () => {
    as('todomotor-uy')
    const root = await page()
    for (const text of ['Vidriera verificada gratis', '0% de comisión', 'Avisos que no vencen', 'WhatsApp']) {
      expect(root.textContent).toContain(text)
    }
    expect(root.textContent).toContain('Sumá tu automotora gratis')
    expect(hrefs(root).filter((h) => h === '/comercios/solicitar')).toHaveLength(1)
  })

  it.each(['nauti-uy', 'cuadra-uy'] as const)('is absent on %s, which keeps its button', async (tenant) => {
    as(tenant)
    const root = await page()
    expect(root.textContent).not.toContain('automotora')
    expect(root.textContent).toContain('Registrá tu')
  })

  it('is absent on sora-uy', async () => {
    as('sora-uy')
    const root = await page()
    expect(root.textContent).not.toContain('automotora')
  })
})

describe('contextual CTAs', () => {
  it('link a spec page to the comparator, the classifieds and the request form', async () => {
    as('todomotor-uy')
    expect(hrefs(ctas(await vehiclePage()))).toEqual(['/compare?vehicles=vw-gol', '/clasificados', '/comercios/solicitar'])
  })

  it('do the same from an article', async () => {
    as('todomotor-uy')
    expect(hrefs(ctas(await blogPage()))).toEqual(['/compare', '/clasificados', '/comercios/solicitar'])
  })

  it('follow the module switches', async () => {
    as('todomotor-uy', ['news', 'catalog'])
    expect(hrefs(ctas(await blogPage()))).toEqual(['/compare'])
  })

  // The other sites have no catalogue, so only articles exist on them.
  it.each(OTHERS)('are absent from articles on %s', async (tenant) => {
    as(tenant, ['news', 'classifieds', 'storefronts'])
    const root = await blogPage()
    expect(ctas(root)).toBeNull()
    expect(root.textContent).not.toContain('automotora')
  })

  it.each(OTHERS)('are absent from spec pages on %s', async (tenant) => {
    as(tenant)
    expect(ctas(await vehiclePage())).toBeNull()
  })
})

describe('footer', () => {
  const footer = async () => {
    const { default: SiteFooter } = await import('./components/SiteFooter')
    render(await SiteFooter())
  }

  it('links to Instagram on TodoMotor', async () => {
    as('todomotor-uy')
    await footer()
    const link = screen.getByRole('link', { name: /@todomotoruy/ })
    expect(link).toHaveAttribute('href', 'https://www.instagram.com/todomotoruy/')
    expect(link).toHaveAttribute('target', '_blank')
    expect(link).toHaveAttribute('rel', 'noopener noreferrer')
  })

  it.each(OTHERS)('does not on %s', async (tenant) => {
    as(tenant)
    await footer()
    expect(screen.queryByRole('link', { name: /@todomotoruy/ })).not.toBeInTheDocument()
  })
})
