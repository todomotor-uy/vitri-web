/**
 * Login errors, the empty-state button, blog links and application conflicts:
 * what changes on Cuadra, and that the other sites stay as they were.
 */
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react'
import { renderToStaticMarkup } from 'react-dom/server'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import type { TenantId } from '@/lib/tenant'
import type { SiteSettings } from '@/lib/site-settings'
import type { User } from '@/lib/auth'

const OTHERS: TenantId[] = ['todomotor-uy', 'nauti-uy', 'sora-uy']
const POST_HTML = '<p><a href="https://cuadra.uy/clasificados/nuevo">Publicá tus obras en Cuadra</a></p>'

const mocks = vi.hoisted(() => ({
  settings: { modules: ['classifieds'], categories: [], verifiedSellersOnly: false } as SiteSettings,
  loginWithGoogle: vi.fn(),
}))

vi.mock('@/lib/site-settings.server', () => ({ requireModule: async () => {}, getSiteSettings: async () => mocks.settings }))
vi.mock('@/lib/auth', () => ({
  getStoredToken: () => null,
  storeToken: vi.fn(),
  removeToken: vi.fn(),
  fetchCurrentUser: vi.fn(),
  loginWithGoogle: mocks.loginWithGoogle,
}))
vi.mock('@/lib/classifieds-api', () => ({
  fetchClassifieds: async () => ({ data: [], meta: { total: 0, page: 1, lastPage: 1 } }),
  fetchClassifiedFacets: async () => ({ brands: [], fuelTypes: [], transmissions: [] }),
}))
vi.mock('@/lib/blog', () => ({
  fetchBlogPostBySlug: async () => ({
    id: '1', slug: 'nota', title: 'Nota', excerpt: '', contentHtml: POST_HTML, tags: [],
    publishedAt: '2026-01-01T00:00:00Z', updatedAt: '2026-01-01T00:00:00Z',
  }),
  fetchBlogPosts: async () => ({ posts: [] }),
  getAllBlogPosts: async () => [],
}))
vi.mock('./components/CommentsSection', () => ({ default: () => null }))
// TodoMotor's async block under articles; covered in todomotor-funnel.test.tsx.
vi.mock('./components/ContextCtas', () => ({ default: () => null }))
vi.mock('./components/ads/AdSlot', () => ({ default: () => null }))
vi.mock('./components/ClassifiedFilters', () => ({ default: () => null }))
vi.mock('./components/ClassifiedToolbar', () => ({ default: () => null }))
vi.mock('./components/LoginAutoOpener', () => ({ default: () => null }))
vi.mock('./components/Pagination', () => ({ default: () => null }))

function as(tenant: TenantId) {
  vi.stubEnv('NEXT_PUBLIC_TENANT', tenant)
  vi.resetModules()
  mocks.settings = { modules: ['classifieds'], categories: [], verifiedSellersOnly: tenant === 'cuadra-uy' }
}

afterEach(() => {
  cleanup()
  vi.unstubAllEnvs()
  vi.unstubAllGlobals()
})

describe('Google login errors', () => {
  let credential: (r: { credential: string }) => Promise<void>

  beforeEach(() => {
    mocks.loginWithGoogle.mockReset()
    vi.spyOn(console, 'error').mockImplementation(() => {})
  })

  async function open(tenant: TenantId) {
    as(tenant)
    vi.stubEnv('NEXT_PUBLIC_GOOGLE_CLIENT_ID', 'test-client')
    window.google = {
      accounts: {
        id: {
          initialize: (config) => { credential = config.callback as typeof credential },
          renderButton: () => {},
          prompt: () => {},
          revoke: () => {},
        },
      },
    }
    // The GSI script is already there and loaded.
    const script = document.createElement('script')
    script.src = 'https://accounts.google.com/gsi/client'
    document.head.replaceChildren(script)
    const { default: AuthProvider, useAuth } = await import('./components/AuthProvider')
    function Opener() {
      const { login } = useAuth()
      return <button onClick={login}>abrir</button>
    }
    render(<AuthProvider><Opener /></AuthProvider>)
    await act(async () => { fireEvent.click(screen.getByText('abrir')) })
  }

  const fail = () => mocks.loginWithGoogle.mockRejectedValue(new Error('secret backend detail'))
  const signIn = () => act(() => credential({ credential: 'the-credential' }))

  it('shows a fixed message on Cuadra, clears it on retry and on reopen', async () => {
    await open('cuadra-uy')
    fail()
    await signIn()
    const alert = screen.getByRole('alert')
    expect(alert.textContent).toBe('No pudimos iniciar sesión con Google. Probá de nuevo en un momento.')

    let finish!: (v: unknown) => void
    mocks.loginWithGoogle.mockReturnValue(new Promise((resolve) => { finish = resolve }))
    let pending!: Promise<void>
    act(() => { pending = credential({ credential: 'again' }) })
    expect(screen.queryByRole('alert')).toBeNull()
    await act(async () => { finish({ token: 't', user: {} as User }); await pending })
    expect(screen.queryByRole('dialog')).toBeNull()

    fireEvent.click(screen.getByText('abrir'))
    fail()
    await signIn()
    fireEvent.click(screen.getByText('Cancelar'))
    fireEvent.click(screen.getByText('abrir'))
    expect(screen.queryByRole('alert')).toBeNull()
  })

  it('does not carry a late failure into a reopened modal', async () => {
    await open('cuadra-uy')
    let reject!: (e: Error) => void
    mocks.loginWithGoogle.mockReturnValue(new Promise((_, r) => { reject = r }))
    let pending!: Promise<void>
    act(() => { pending = credential({ credential: 'slow' }) })
    fireEvent.click(screen.getByText('Cancelar'))
    fireEvent.click(screen.getByText('abrir'))
    await act(async () => { reject(new Error('late')); await pending })
    expect(screen.queryByRole('alert')).toBeNull()
  })

  it.each(OTHERS)('shows the same fixed message on %s', async (tenant) => {
    await open(tenant)
    fail()
    await signIn()
    expect(screen.getByRole('alert').textContent).toBe('No pudimos iniciar sesión con Google. Probá de nuevo en un momento.')
    expect(document.body.textContent).not.toContain('secret backend detail')
  })
})

describe('/clasificados empty state', () => {
  async function cta(tenant: TenantId, user: Partial<User> | null) {
    as(tenant)
    vi.doMock('./components/AuthProvider', () => ({ useAuth: () => ({ user }) }))
    const { default: Page } = await import('./clasificados/page')
    const { default: Provider } = await import('./components/SiteSettingsProvider')
    render(<Provider settings={mocks.settings}>{await Page({ searchParams: Promise.resolve({}) })}</Provider>)
    const empty = document.querySelector('.iv__empty a')!
    vi.doUnmock('./components/AuthProvider')
    return [empty.textContent, empty.getAttribute('href'), empty.className]
  }

  it('invites visitors to apply on Cuadra', async () => {
    expect(await cta('cuadra-uy', null)).toEqual(['Sumate como artista', '/comercios/solicitar', 'tm-btn tm-btn--md'])
  })

  it('lets an approved Cuadra seller publish', async () => {
    const seller = { dealership: { status: 'approved' } } as User
    expect((await cta('cuadra-uy', seller)).slice(0, 2)).toEqual(['Publicá el primero', '/clasificados/nuevo'])
  })

  it.each(OTHERS)('is unchanged on %s', async (tenant) => {
    expect(await cta(tenant, null)).toEqual(['Publicá el primero', '/clasificados/nuevo', 'tm-btn tm-btn--md'])
  })
})

describe('blog post links', () => {
  async function html(tenant: TenantId) {
    as(tenant)
    vi.doMock('./components/AuthProvider', () => ({ useAuth: () => ({ user: null }) }))
    const { default: Page } = await import('./blog/[slug]/page')
    const markup = renderToStaticMarkup(await Page({ params: Promise.resolve({ slug: 'nota' }) }))
    vi.doUnmock('./components/AuthProvider')
    return markup
  }

  it('points Cuadra posts at the application', async () => {
    const out = await html('cuadra-uy')
    expect(out).toContain('href="https://cuadra.uy/comercios/solicitar"')
    expect(out).not.toContain('/clasificados/nuevo')
  })

  it.each(OTHERS)('serves %s content as stored', async (tenant) => {
    expect(await html(tenant)).toContain(POST_HTML)
  })
})

describe('storefront application conflict', () => {
  async function submit(tenant: TenantId) {
    as(tenant)
    const { ApiError } = await import('@/lib/api-error')
    vi.doMock('@/lib/dealerships-api', () => ({
      applyForDealership: async () => { throw new ApiError('x', 409, 'name_taken') },
    }))
    vi.doMock('next/navigation', () => ({ useRouter: () => ({ push: vi.fn(), back: vi.fn() }), notFound: vi.fn() }))
    vi.doMock('./components/AuthProvider', () => ({
      useAuth: () => ({ user: { id: 'u' }, loading: false, login: vi.fn(), loginDismissals: 0 }),
    }))
    vi.doMock('./components/RequireAuth', () => ({ default: ({ children }: { children: React.ReactNode }) => children }))
    vi.doMock('./components/map/MapPicker', () => ({ default: () => null }))
    const { default: Page } = await import('./comercios/solicitar/page')
    const { default: Provider } = await import('./components/SiteSettingsProvider')
    render(<Provider settings={mocks.settings}><Page /></Provider>)
    fireEvent.change(screen.getByLabelText(/Nombre/, { selector: 'input[required]' }), { target: { value: 'Taller' } })
    await act(async () => { fireEvent.submit(document.querySelector('form')!) })
    for (const m of ['@/lib/dealerships-api', 'next/navigation', './components/AuthProvider', './components/RequireAuth', './components/map/MapPicker']) {
      vi.doUnmock(m)
    }
    return document.body.textContent
  }

  it('says the name is taken on Cuadra', async () => {
    expect(await submit('cuadra-uy')).toContain('Ese nombre ya está en uso. Elegí otro.')
  })

  it.each(OTHERS)('says the name is taken on %s too', async (tenant) => {
    expect(await submit(tenant)).toContain('Ese nombre ya está en uso. Elegí otro.')
  })
})
