import { act, cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import type { User } from '@/lib/auth'
import type { ModuleName, SiteSettings } from '@/lib/site-settings'
import type { TenantId } from '@/lib/tenant'

const mocks = vi.hoisted(() => ({
  auth: { user: null as unknown, loading: false, login: vi.fn(), loginDismissals: 0 },
  modules: [] as string[],
  params: new URLSearchParams(),
  push: vi.fn(),
  apply: vi.fn(),
  update: vi.fn(),
  list: vi.fn(),
  create: vi.fn(),
  locations: vi.fn(),
}))

vi.mock('next/navigation', () => ({
  useRouter: () => ({ push: mocks.push, back: vi.fn() }),
  useSearchParams: () => mocks.params,
  notFound: () => {
    throw new Error('404')
  },
}))
vi.mock('./components/AuthProvider', () => ({ useAuth: () => mocks.auth }))
vi.mock('@/lib/locations', async (original) => ({
  ...(await original<typeof import('@/lib/locations')>()),
  fetchLocations: mocks.locations,
}))
vi.mock('@/lib/site-settings.server', () => ({
  requireModule: async () => {}, getSiteSettings: async () => ({ modules: mocks.modules, categories: [], verifiedSellersOnly: false }),
}))
vi.mock('@/lib/dealerships-api', () => ({
  applyForDealership: mocks.apply,
  updateMyDealership: mocks.update,
  uploadMyDealershipImage: vi.fn(),
  fetchDealerships: mocks.list,
  getAllDealerships: vi.fn(),
  fetchDealershipBySlug: async () => ({
    id: 'd1', slug: 'x', name: 'X', countryCode: 'uy', createdAt: '', phone: '099',
    city: 'Piriapolis', department: 'Maldonado', address: 'Calle Falsa 123', latitude: -34.86, longitude: -55.27,
  }),
}))
vi.mock('@/lib/classifieds-api', async (original) => ({
  ...(await original<typeof import('@/lib/classifieds-api')>()),
  fetchClassifieds: async () => ({ data: [], meta: { total: 0, page: 1, lastPage: 1 } }),
  createClassified: mocks.create,
}))
vi.mock('./components/map/MapPicker', () => ({ default: () => <p>selector de mapa</p> }))
vi.mock('./components/map/MapView', () => ({ default: () => <p>mapa público</p> }))
vi.mock('./components/editor/RichEditor', () => ({ RichEditor: () => null }))
vi.mock('./components/editor/ImageUploadField', () => ({ default: () => null }))
vi.mock('./comercios/[slug]/DealershipInventory', () => ({ default: () => null }))

const locationList = {
  countryCode: 'uy',
  departments: [{ name: 'Maldonado', localities: [{ code: '10021', name: 'Punta del Este' }] }],
}
const store = { id: 'd1', slug: 'x', name: 'Taller X', countryCode: 'uy', createdAt: '', city: 'Punta del Este', department: 'Maldonado' }
const page = (data: unknown[]) => ({ data, meta: { total: data.length, page: 1, limit: 50, lastPage: 1 } })
const user = (extra: Partial<User> = {}) =>
  ({ id: 'u1', email: 'a@b.c', name: 'A', avatarUrl: null, createdAt: '', updatedAt: '', ...extra }) as User

const SETTINGS = (modules: string[]): SiteSettings => ({
  modules: modules as ModuleName[],
  categories: [{ key: 'other', label: 'Otros' }],
  verifiedSellersOnly: false,
})

/** The tenant is read at first import, so every test loads its modules anew. */
async function fresh(tenant: TenantId, on: boolean) {
  vi.stubEnv('NEXT_PUBLIC_TENANT', tenant)
  vi.resetModules()
  mocks.modules = on ? ['classifieds', 'storefronts', 'seller_location'] : ['classifieds', 'storefronts']
  const { default: Provider } = await import('./components/SiteSettingsProvider')
  return function wrap(node: React.ReactNode) {
    return <Provider settings={SETTINGS(mocks.modules)}>{node}</Provider>
  }
}

const select = (name: string) => screen.getByRole('combobox', { name }) as HTMLSelectElement
const change = (el: Element, value: string) => fireEvent.change(el, { target: { value } })
const submitForm = () => fireEvent.submit(document.querySelector('form')!)

beforeEach(() => {
  // jsdom has no object URLs; the listing form revokes its previews on unmount.
  URL.revokeObjectURL = vi.fn()
  mocks.auth.user = user()
  mocks.auth.loginDismissals = 0
  mocks.params = new URLSearchParams()
  mocks.apply.mockResolvedValue({ slug: 'x' })
  mocks.update.mockResolvedValue({})
  mocks.create.mockResolvedValue({ id: 'c1' })
  mocks.locations.mockResolvedValue(locationList)
  mocks.list.mockResolvedValue(page([store]))
  window.history.replaceState(null, '', '/')
})

afterEach(() => {
  cleanup()
  vi.clearAllMocks()
  vi.unstubAllEnvs()
})

describe('the module flag', () => {
  it.each(['cuadra-uy', 'todomotor-uy', 'nauti-uy'] as const)('is off for %s when the API is unreachable', async (tenant) => {
    await fresh(tenant, false)
    const { FALLBACK_SETTINGS } = await import('@/lib/site-settings')
    expect(FALLBACK_SETTINGS.modules).not.toContain('seller_location')
  })

  it('is read from the tenant', async () => {
    await fresh('cuadra-uy', false)
    const { settingsFromTenant } = await import('@/lib/site-settings')
    expect(settingsFromTenant({ modules: ['seller_location'] }).modules).toEqual(['seller_location'])
  })
})

async function renderApply(on: boolean, tenant: TenantId = 'cuadra-uy') {
  const wrap = await fresh(tenant, on)
  const { default: Page } = await import('./comercios/solicitar/page')
  const view = render(wrap(<Page />))
  change(screen.getByLabelText(/^Nombre\*?$/), 'Taller Mar')
  return { rerender: () => view.rerender(wrap(<Page />)) }
}

describe('apply form', () => {
  it('module off: nothing required, no localidad list asked for', async () => {
    await renderApply(false)
    expect(screen.queryByRole('combobox', { name: 'Localidad' })).not.toBeInTheDocument()
    expect(screen.getByLabelText('Ciudad o barrio')).toBeInTheDocument()
    expect(screen.queryByText(/no se publican/)).not.toBeInTheDocument()
    submitForm()
    await waitFor(() => expect(mocks.apply).toHaveBeenCalled())
    expect(mocks.apply.mock.calls[0][0]).not.toHaveProperty('localityCode')
    expect(mocks.locations).not.toHaveBeenCalled()
  })

  it('module on: requires departamento and localidad, and sends the INE code', async () => {
    await renderApply(true)
    expect(screen.queryByLabelText('Ciudad o barrio')).not.toBeInTheDocument()
    expect(screen.getByText(/no se publican/)).toBeInTheDocument()
    submitForm()
    expect(screen.getByText('Elegí el departamento.')).toBeInTheDocument()
    change(select('Departamento'), 'Maldonado')
    submitForm()
    expect(screen.getByText('Elegí la localidad.')).toBeInTheDocument()
    expect(mocks.apply).not.toHaveBeenCalled()

    await screen.findByRole('option', { name: 'Punta del Este' })
    change(select('Localidad'), '10021')
    submitForm()
    await waitFor(() => expect(mocks.apply).toHaveBeenCalled())
    expect(mocks.apply.mock.calls[0][0]).toMatchObject({ department: 'Maldonado', localityCode: '10021', city: 'Punta del Este' })
  })

  it('module on: "Otra" needs its text', async () => {
    await renderApply(true)
    change(select('Departamento'), 'Maldonado')
    change(select('Localidad'), 'otra')
    submitForm()
    expect(screen.getByText('Escribí el nombre de tu localidad.')).toBeInTheDocument()
    expect(mocks.apply).not.toHaveBeenCalled()
    change(screen.getByLabelText(/Nombre de tu localidad/), 'José Ignacio')
    submitForm()
    await waitFor(() => expect(mocks.apply).toHaveBeenCalled())
    expect(mocks.apply.mock.calls[0][0]).toMatchObject({ localityCode: 'otra', city: 'José Ignacio' })
  })

  it('speaks of artists on Cuadra', async () => {
    await renderApply(false)
    expect(screen.getByRole('link', { name: 'Artistas' })).toHaveAttribute('href', '/comercios')
    expect(screen.queryByRole('link', { name: 'Clasificados' })).not.toBeInTheDocument()
    expect(screen.getByText('Así firmás tu trabajo, y define la dirección de tu perfil.')).toBeInTheDocument()
  })

  it.each(['todomotor-uy', 'nauti-uy'] as const)('keeps its crumb and hint on %s', async (tenant) => {
    await renderApply(false, tenant)
    expect(screen.getByRole('link', { name: 'Clasificados' })).toHaveAttribute('href', '/clasificados')
    expect(screen.getByText('Así te van a ver los compradores, y define la dirección de tu vidriera.')).toBeInTheDocument()
  })

  it('does not send by itself after the login was closed', async () => {
    mocks.auth.user = null
    const { rerender } = await renderApply(false)
    submitForm()
    expect(mocks.auth.login).toHaveBeenCalledTimes(1)
    mocks.auth.loginDismissals = 1
    await act(async () => rerender())
    mocks.auth.user = user()
    await act(async () => rerender())
    expect(mocks.apply).not.toHaveBeenCalled()
  })

  it('resumes a submit made again after closing the login', async () => {
    mocks.auth.user = null
    const { rerender } = await renderApply(false)
    submitForm()
    mocks.auth.loginDismissals = 1
    await act(async () => rerender())
    submitForm()
    mocks.auth.user = user()
    await act(async () => rerender())
    await waitFor(() => expect(mocks.apply).toHaveBeenCalledTimes(1))
  })
})

describe('login modal', () => {
  it.each([
    ['Cancelar', () => fireEvent.click(screen.getByRole('button', { name: 'Cancelar' }))],
    ['Escape', () => fireEvent.keyDown(document, { key: 'Escape' })],
    ['the backdrop', () => fireEvent.click(screen.getByRole('dialog').parentElement!)],
  ])('counts a close by %s', async (_, close) => {
    vi.resetModules()
    const real = await vi.importActual<typeof import('./components/AuthProvider')>('./components/AuthProvider')
    function Probe() {
      const { login, loginDismissals } = real.useAuth()
      return <button onClick={login}>abrir {loginDismissals}</button>
    }
    render(
      <real.default>
        <Probe />
      </real.default>
    )
    fireEvent.click(screen.getByRole('button', { name: 'abrir 0' }))
    await act(async () => close())
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'abrir 1' })).toBeInTheDocument()
  })
})

describe('panel', () => {
  it('module on: keeps the stored code and will not clear the location', async () => {
    mocks.auth.user = user({ dealership: { ...store, status: 'approved', localityCode: '10021' } as User['dealership'] })
    const wrap = await fresh('cuadra-uy', true)
    const { default: Page } = await import('./comercios/panel/page')
    render(wrap(<Page />))
    await screen.findByRole('option', { name: 'Punta del Este' })
    expect(select('Localidad').value).toBe('10021')
    submitForm()
    await waitFor(() => expect(mocks.update).toHaveBeenCalled())
    expect(mocks.update.mock.calls[0][0]).toMatchObject({ department: 'Maldonado', localityCode: '10021' })
    mocks.update.mockClear()
    change(select('Departamento'), '')
    submitForm()
    expect(screen.getByText('Elegí el departamento.')).toBeInTheDocument()
    expect(mocks.update).not.toHaveBeenCalled()
  })
})

describe('/comercios', () => {
  async function renderIndex(on: boolean) {
    const wrap = await fresh('cuadra-uy', on)
    const { default: Page } = await import('./comercios/page')
    render(wrap(await Page()))
  }

  it('module off: an unfiltered list', async () => {
    await renderIndex(false)
    expect(screen.queryByRole('combobox')).not.toBeInTheDocument()
    expect(screen.getByText('Taller X')).toBeInTheDocument()
    expect(mocks.locations).not.toHaveBeenCalled()
  })

  it('module on: filters by departamento and localidad', async () => {
    await renderIndex(true)
    expect(screen.getByRole('combobox', { name: 'Localidad' })).toBeDisabled()
    mocks.list.mockResolvedValue(page([]))
    change(select('Departamento'), 'Maldonado')
    await screen.findByText(/en ese lugar/)
    expect(mocks.list).toHaveBeenLastCalledWith({ limit: 50, department: 'Maldonado', city: '' })
    change(screen.getByRole('combobox', { name: 'Localidad' }), 'punta del este')
    await waitFor(() =>
      expect(mocks.list).toHaveBeenLastCalledWith({ limit: 50, department: 'Maldonado', city: 'punta del este' })
    )
    expect(window.location.search).toBe('?department=Maldonado&city=punta+del+este')
  })
})

describe('listing form', () => {
  async function renderForm(on: boolean, dealership?: object) {
    mocks.auth.user = user({ dealership: dealership as User['dealership'] })
    const wrap = await fresh('cuadra-uy', on)
    const { default: Form } = await import('./components/ClassifiedForm')
    render(wrap(<Form mode="create" facets={{ brands: [], fuelTypes: [], transmissions: [] }} />))
    change(screen.getByLabelText(/^Título/), 'Marina')
    change(screen.getByLabelText(/^Descripción/), 'Óleo')
    change(screen.getByLabelText(/^Precio/, { selector: 'input[type="number"]' }), '100')
  }

  it('module off: city is editable', async () => {
    await renderForm(false, store)
    expect(screen.getByLabelText(/Ciudad o barrio/)).toBeInTheDocument()
  })

  it('module on: shows the profile place and sends no location', async () => {
    await renderForm(true, store)
    expect(screen.queryByLabelText(/Ciudad o barrio/)).not.toBeInTheDocument()
    expect(screen.queryByText('Departamento')).not.toBeInTheDocument()
    expect(screen.queryByText('selector de mapa')).not.toBeInTheDocument()
    expect(screen.getByText('Punta del Este, Maldonado')).toBeInTheDocument()
    submitForm()
    await waitFor(() => expect(mocks.create).toHaveBeenCalled())
    for (const key of ['city', 'department', 'pin']) expect(mocks.create.mock.calls[0][0]).not.toHaveProperty(key)
  })

  it('module on: asks for the profile location first', async () => {
    await renderForm(true)
    submitForm()
    expect(screen.getByText(/Completá el departamento y la localidad/)).toBeInTheDocument()
    expect(mocks.create).not.toHaveBeenCalled()
  })
})

describe('classifieds city filter', () => {
  async function renderFilters(on: boolean) {
    mocks.params = new URLSearchParams('department=Maldonado')
    const wrap = await fresh('cuadra-uy', on)
    const { default: Filters } = await import('./components/ClassifiedFilters')
    render(wrap(<Filters facets={{ brands: [], fuelTypes: [], transmissions: [] }} />))
  }

  it('module off: free text only', async () => {
    await renderFilters(false)
    expect(screen.getByLabelText('Ciudad')).not.toHaveAttribute('list')
    expect(document.querySelector('datalist')).toBeNull()
  })

  it('module on: suggests the departamento localidades', async () => {
    await renderFilters(true)
    await waitFor(() => expect(document.querySelector('datalist option[value="Punta del Este"]')).not.toBeNull())
    expect(screen.getByLabelText('Ciudad')).toHaveAttribute('list', 'filter-localities')
  })
})

describe('public profile', () => {
  async function renderProfile(on: boolean) {
    const wrap = await fresh('cuadra-uy', on)
    const { default: Page } = await import('./comercios/[slug]/page')
    return render(wrap(await Page({ params: Promise.resolve({ slug: 'x' }) }))).container.innerHTML
  }

  it('module off: address, map and coordinates', async () => {
    const html = await renderProfile(false)
    expect(screen.getByText('mapa público')).toBeInTheDocument()
    expect(html).toContain('Calle Falsa 123')
    expect(html).toContain('GeoCoordinates')
  })

  it('module on: city and departamento only', async () => {
    const html = await renderProfile(true)
    expect(screen.queryByText('mapa público')).not.toBeInTheDocument()
    expect(html).not.toContain('Calle Falsa')
    expect(html).not.toContain('streetAddress')
    expect(html).not.toContain('GeoCoordinates')
    expect(html).not.toContain('-34.86')
    expect(html).toContain('"addressLocality":"Piriapolis"')
    expect(screen.getByText('Piriapolis, Maldonado')).toBeInTheDocument()
  })
})
