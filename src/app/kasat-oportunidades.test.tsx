/** Kasat's /oportunidades: the tenant gate, the legal whitelist, the views and the fixture fallback. */
import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { NextRequest } from 'next/server'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

const NOT_FOUND = 'NEXT_HTTP_ERROR_FALLBACK;404'

vi.mock('next/navigation', () => ({
  notFound: () => {
    throw new Error('NEXT_HTTP_ERROR_FALLBACK;404')
  },
}))

const WHITELIST = [
  'operation', 'property_type', 'zone', 'department', 'area_covered_m2', 'bedrooms',
  'currency', 'asking_price', 'estimated_price', 'discount_pct', 'level', 'url',
]
const BANNER = 'Vista previa Step 1 · snapshot de solo lectura (2026-12-27)'

const unknownTenant = () => Response.json({ error: 'Unknown tenant: kasat-uy' }, { status: 400 })
const api = vi.fn<(url: string, init?: RequestInit) => Promise<Response>>()

/** The browser's requests go to our route handler; the server's go to `api`. */
async function fakeFetch(url: string, init?: RequestInit): Promise<Response> {
  if (!url.startsWith('/api/kasat/')) return api(url, init)
  const { GET } = await import('./api/kasat/market/[...path]/route')
  const request = new NextRequest(`http://localhost${url}`)
  const segments = request.nextUrl.pathname.replace('/api/kasat/market/', '').split('/')
  return GET(request, { params: Promise.resolve({ path: segments }) })
}

beforeEach(() => {
  vi.stubEnv('NEXT_PUBLIC_TENANT', 'kasat-uy')
  vi.stubEnv('NEXT_PUBLIC_API_URL', 'http://api.test')
  vi.resetModules()
  api.mockReset()
  api.mockImplementation(async () => unknownTenant())
  vi.stubGlobal('fetch', vi.fn(fakeFetch))
})

afterEach(() => {
  cleanup()
  vi.unstubAllEnvs()
  vi.unstubAllGlobals()
})

async function open(searchParams: Record<string, string> = {}) {
  const { default: Page } = await import('./oportunidades/page')
  return render(await Page({ searchParams: Promise.resolve(searchParams) }))
}

describe('other sites', () => {
  it.each(['todomotor-uy', 'nauti-uy', 'cuadra-uy', 'sora-uy'])('%s gets a 404 and nothing is fetched', async (id) => {
    vi.stubEnv('NEXT_PUBLIC_TENANT', id)
    vi.resetModules()
    await expect(open()).rejects.toThrow(NOT_FOUND)
    expect((await fakeFetch('/api/kasat/market/opportunities')).status).toBe(404)
    expect(api).not.toHaveBeenCalled()
  })
})

describe('data', () => {
  const data = () => import('@/lib/kasat/oportunidades')
  const none = new URLSearchParams()

  it.each([
    ['400 unknown tenant', async () => unknownTenant()],
    ['404 module off', async () => new Response('', { status: 404 })],
    ['500', async () => new Response('', { status: 500 })],
    ['unreachable', async () => Promise.reject(new TypeError('fetch failed'))],
    ['a timeout', async () => Promise.reject(new DOMException('timed out', 'TimeoutError'))],
    ['not JSON', async () => new Response('<html>')],
  ])('falls back to the snapshots on %s', async (_, respond) => {
    api.mockImplementation(respond)
    const { getPublicTeaser, getMarketList } = await data()
    expect(await getPublicTeaser()).toEqual({ source: 'fixture', data: { as_of: null, items: [] } })
    const list = await getMarketList(none, 'registered')
    expect(list.source).toBe('fixture')
    expect(list.data).toMatchObject({ total: 25, page: 1, page_size: 25 })
  })

  it('uses the API when it answers, with the tenant header and only GETs', async () => {
    api.mockImplementation(async () => Response.json({ items: [], total: 0, page: 1, page_size: 25 }))
    const { getMarketList } = await data()
    expect((await getMarketList(none, 'admin')).source).toBe('api')
    const [url, init] = api.mock.calls[0]
    expect(url).toBe('http://api.test/api/kasat/market/opportunities?view=admin')
    expect(init).toMatchObject({ headers: { 'X-Tenant': 'kasat-uy' } })
    expect(init?.method).toBeUndefined()
    expect(init?.signal).toBeDefined()
  })

  it('lets only the 12 whitelisted fields into the public view', async () => {
    const { getSampleTeaser } = await data()
    const item = getSampleTeaser().data.items[0]
    api.mockImplementation(async () =>
      Response.json({
        as_of: '2026-12-27',
        items: Array.from({ length: 6 }, () => ({
          ...item,
          id: 7,
          title: 'SECRET title',
          ai_reason: 'SECRET reason',
          source: 'SECRET source',
          address: 'SECRET street 1',
          image_url: 'https://example.com/SECRET.jpg',
          url: 'javascript:alert(1)',
        })),
      }),
    )
    const { getPublicTeaser } = await data()
    const { items } = (await getPublicTeaser()).data
    expect(items).toHaveLength(4)
    expect(Object.keys(items[0])).toEqual(WHITELIST)
    expect(items[0].url).toBeNull()
    expect(JSON.stringify(items)).not.toContain('SECRET')
    const { container } = await open()
    expect(container.innerHTML).not.toContain('SECRET')
    expect(container.querySelector('img')).toBeNull()
  })

  it('applies Kasat’s list rules to the snapshot', async () => {
    const { snapshotList } = await import('@/lib/kasat/snapshot')
    const list = (q: string, view: 'registered' | 'admin' = 'admin') => snapshotList(new URLSearchParams(q), view)
    expect(list('strong_only=true').total).toBe(0)
    expect(list('operation=rent').total).toBe(0)
    expect(list('page_size=24&page=2').items).toHaveLength(1)
    const discounts = list('order=discount&page_size=100').items.map((o) => o.discount_pct)
    expect(discounts).toEqual([...discounts].sort((a, b) => b - a))
    expect(list('min_discount=5').items.every((o) => o.discount_pct >= 5)).toBe(true)
    expect(list('department=Montevideo&page_size=100').items.every((o) => o.department === 'Montevideo')).toBe(true)
    // Date history is the admin's.
    expect(list('date_from=2027-01-01').total).toBe(0)
    expect(list('date_from=2027-01-01', 'registered').total).toBe(25)
  })
})

describe('views', () => {
  const LABELS = ['Pública (vacía — estado real hoy)', 'Pública (muestra 4 picks)', 'Registrado', 'Admin / VIP']
  const current = () => screen.getByRole('link', { current: 'page' }).textContent

  it('defaults to the empty public state', async () => {
    await open({ vista: 'nope' })
    expect(LABELS.map((name) => screen.getByRole('link', { name }))).toHaveLength(4)
    expect(current()).toBe(LABELS[0])
    screen.getByText('Todavía no hay oportunidades seleccionadas para hoy.')
    screen.getByText(BANNER)
    screen.getByRole('button', { name: 'Crear cuenta' })
    expect(screen.getByRole('note').textContent).toContain('Kasat no es parte de la publicación original')
    // The public view never asks for the list.
    expect(api.mock.calls.map(([url]) => url)).toEqual(['http://api.test/api/kasat/public/opportunities'])
  })

  it('shows the 4 sample picks', async () => {
    await open({ vista: 'muestra' })
    expect(current()).toBe(LABELS[1])
    expect(screen.getAllByRole('link', { name: 'Ver aviso original' })).toHaveLength(4)
    screen.getByText('Apartamento en Ciudad Vieja')
    screen.getByText('U$S 120.000')
    screen.getByText('Valor estimado U$S 164.543 · 27% por debajo')
    screen.getByText(/Selección del 25\/12\/2026\./)
    expect(screen.getAllByText('Oportunidad media')).toHaveLength(4)
  })

  it('pages the registered list and shows the empty rent state', async () => {
    await open({ vista: 'registrado' })
    expect(current()).toBe(LABELS[2])
    expect(screen.getAllByRole('link', { name: 'Ver aviso original' })).toHaveLength(24)
    screen.getByText('Página 1 de 2')
    fireEvent.click(screen.getByRole('button', { name: 'Alquiler' }))
    await screen.findByText('No hay oportunidades para mostrar.')
  })

  it('starts the panel on strong only, and reading is all it can do', async () => {
    await open({ vista: 'admin' })
    expect(current()).toBe(LABELS[3])
    const strong = screen.getByRole('checkbox', { name: /Solo oportunidades fuertes/ })
    expect(strong).toBeChecked()
    screen.getByText('No hay oportunidades con esos filtros.')
    expect(screen.getByRole('button', { name: 'Crear alerta con estos filtros' })).toBeDisabled()
    fireEvent.click(strong)
    await screen.findByText('25 oportunidades — página 1 de 1')
    for (const toggle of screen.getAllByRole('button', { name: 'Hacer pública' })) expect(toggle).toBeDisabled()
    fireEvent.change(screen.getByLabelText('Descuento mínimo'), { target: { value: '150' } })
    screen.getByText('Tiene que ser un número mayor que 0 y de hasta 100.')
    screen.getByText('Revisá los filtros marcados en rojo para ver resultados.')
  })

  it('can open the panel with strong only off', async () => {
    await open({ vista: 'admin', fuertes: '0' })
    screen.getByText('25 oportunidades — página 1 de 1')
    screen.getByRole('button', { name: 'Limpiar filtros' })
  })
})
