/**
 * On a verified-sellers site (Cuadra), a signed-in account without an approved
 * storefront must not get the listing form on /clasificados/nuevo, and the
 * publish buttons lead to the storefront application instead.
 */
import { cleanup, render, screen } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import type { TenantId } from '@/lib/tenant'
import type { SiteSettings } from '@/lib/site-settings'
import type { User } from '@/lib/auth'

const mocks = vi.hoisted(() => ({
  settings: { modules: ['classifieds'], categories: [], verifiedSellersOnly: false } as SiteSettings,
  user: null as Partial<User> | null,
}))

vi.mock('@/lib/classifieds-api', () => ({ fetchClassifiedFacets: async () => ({ brands: [], fuelTypes: [], transmissions: [] }) }))
vi.mock('@/lib/site-settings.server', () => ({ getSiteSettings: async () => mocks.settings, requireModule: async () => {} }))
vi.mock('next/navigation', () => ({ useSearchParams: () => new URLSearchParams(), useRouter: () => ({ push: vi.fn() }) }))
vi.mock('./components/AuthProvider', () => ({
  useAuth: () => ({ user: mocks.user, loading: false, login: vi.fn(), loginDismissals: 0 }),
}))
vi.mock('./components/useManagedBusinesses', () => ({ useManagedBusinesses: () => [] }))
vi.mock('./components/ClassifiedForm', () => ({ default: () => <form data-testid="listing-form" /> }))

async function as(tenant: TenantId, user: Partial<User> | null) {
  vi.stubEnv('NEXT_PUBLIC_TENANT', tenant)
  vi.resetModules()
  mocks.settings = { modules: ['classifieds'], categories: [], verifiedSellersOnly: tenant === 'cuadra-uy' }
  mocks.user = user
}

async function nuevo(tenant: TenantId, user: Partial<User> | null) {
  await as(tenant, user)
  const { default: Page } = await import('./clasificados/nuevo/page')
  const { default: Provider } = await import('./components/SiteSettingsProvider')
  render(<Provider settings={mocks.settings}>{await Page()}</Provider>)
  return {
    form: screen.queryByTestId('listing-form') !== null,
    join: Array.from(document.querySelectorAll('a')).some((a) => a.getAttribute('href') === '/comercios/solicitar'),
  }
}

async function publishLinks(tenant: TenantId, user: Partial<User> | null) {
  await as(tenant, user)
  const { default: PublishLink } = await import('./components/PublishLink')
  const { default: Provider } = await import('./components/SiteSettingsProvider')
  render(
    <Provider settings={mocks.settings}>
      <PublishLink join="Sumate">Publicar</PublishLink>
    </Provider>,
  )
  const a = document.querySelector('a')!
  return [a.textContent, a.getAttribute('href')]
}

afterEach(() => {
  cleanup()
  vi.unstubAllEnvs()
})

const plain = { role: 'user' } as Partial<User>
const pending = { role: 'user', dealership: { status: 'pending' } } as Partial<User>
const rejected = { role: 'user', dealership: { status: 'rejected' } } as Partial<User>
const approved = { role: 'user', dealership: { status: 'approved' } } as Partial<User>

describe('/clasificados/nuevo on Cuadra', () => {
  it.each([
    ['no storefront', plain],
    ['pending', pending],
    ['rejected', rejected],
  ])('does not show the listing form to a signed-in user with %s', async (_, user) => {
    const r = await nuevo('cuadra-uy', user)
    expect(r.form).toBe(false)
  })

  it('links to the application for a user with no storefront', async () => {
    expect((await nuevo('cuadra-uy', plain)).join).toBe(true)
  })

  it('shows the form to an approved seller', async () => {
    expect((await nuevo('cuadra-uy', approved)).form).toBe(true)
  })

  it.each(['todomotor-uy', 'nauti-uy'] as TenantId[])('shows the form on %s', async (tenant) => {
    expect((await nuevo(tenant, plain)).form).toBe(true)
  })
})

describe('publish buttons', () => {
  it('send a signed-in Cuadra user without an approved storefront to apply', async () => {
    expect(await publishLinks('cuadra-uy', plain)).toEqual(['Sumate', '/comercios/solicitar'])
  })
  it('let an approved Cuadra seller publish', async () => {
    expect(await publishLinks('cuadra-uy', approved)).toEqual(['Publicar', '/clasificados/nuevo'])
  })
  it.each(['todomotor-uy', 'nauti-uy'] as TenantId[])('are unchanged on %s', async (tenant) => {
    expect(await publishLinks(tenant, plain)).toEqual(['Publicar', '/clasificados/nuevo'])
  })
})

describe('currency filter', () => {
  it('lists USD once', async () => {
    vi.doUnmock('./components/ClassifiedFilters')
    vi.resetModules()
    vi.doMock('next/navigation', () => ({
      useSearchParams: () => new URLSearchParams(),
      useRouter: () => ({ push: vi.fn(), replace: vi.fn() }),
      usePathname: () => '/clasificados',
    }))
    const { default: Filters } = await import('./components/ClassifiedFilters')
    const { default: Provider } = await import('./components/SiteSettingsProvider')
    try {
      render(
        <Provider settings={mocks.settings}>
          <Filters facets={{ brands: [], fuelTypes: [], transmissions: [] } as never} attributeDefinitions={[]} />
        </Provider>,
      )
    } catch {
      render(<Filters facets={{ brands: [], fuelTypes: [], transmissions: [] } as never} attributeDefinitions={[]} />)
    }
    const select = document.querySelector('select[aria-label="Moneda"]') as HTMLSelectElement
    expect(select).toBeTruthy()
    const labels = Array.from(select.options).map((o) => o.textContent)
    expect(labels.filter((l) => l === 'USD')).toHaveLength(1)
    expect(select.value).toBe('USD')
  })
})
