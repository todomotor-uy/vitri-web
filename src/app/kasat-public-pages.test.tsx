import { act, cleanup, fireEvent, render, screen } from '@testing-library/react'
import { renderToStaticMarkup } from 'react-dom/server'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import barrio from '@/lib/kasat/fixtures/barrio_pocitos.json'
import ficha from '@/lib/kasat/fixtures/padron_ficha_434.json'

vi.mock('next/navigation', () => ({
  notFound: () => {
    throw new Error('NEXT_NOT_FOUND')
  },
  permanentRedirect: (to: string) => {
    throw new Error(`REDIRECT ${to}`)
  },
}))

const API = vi.fn<(url: string, init?: RequestInit) => Promise<Response>>()

beforeEach(() => {
  vi.stubEnv('NEXT_PUBLIC_TENANT', 'kasat-uy')
  vi.stubGlobal('fetch', API)
  API.mockReset()
  vi.resetModules()
})

afterEach(() => {
  cleanup()
  vi.useRealTimers()
  vi.unstubAllEnvs()
  vi.unstubAllGlobals()
})

const answers = (body: unknown, status = 200) => API.mockImplementation(async () => Response.json(body, { status }))
const UNKNOWN_TENANT = { error: 'Unknown tenant: kasat-uy' }
const params = <T,>(value: T) => ({ params: Promise.resolve(value), searchParams: Promise.resolve({}) })

describe('padrón ficha', () => {
  const page = () => import('./padrones/montevideo/[padron]/page')

  it('asks as kasat-uy, caches an hour and renders the data', async () => {
    answers(ficha)
    const { default: Page } = await page()
    const html = renderToStaticMarkup(await Page(params({ padron: '434' })))
    const [url, init] = API.mock.calls[0]
    expect(url).toContain('/api/kasat/public/padrones/montevideo/434')
    expect(init).toMatchObject({ headers: { 'X-Tenant': 'kasat-uy' }, next: { revalidate: 3600 } })
    for (const text of [
      'Padrón Nº 434',
      'Montevideo · AV URUGUAY 1545',
      'Unidades de Propiedad Horizontal (25)',
      'Precio pedido mediano de venta USD 3.131/m²',
      '13 avisos de venta · Datos al 27/12/2026',
      'No es un valor fiscal ni catastral.',
      'Dirección Nacional de Catastro',
      'href="/barrios/cordon"',
      'href="/estimar?barrio=cordon"',
    ]) {
      expect(html).toContain(text)
    }
    expect(html.indexOf('2022/05')).toBeLessThan(html.indexOf('2017/02'))
    expect(html).not.toMatch(/kas[a]k|tas[a]c/i)
  })

  it('shows Parque Batlle by name, without a barrio link or PH table for a CO', async () => {
    answers({
      ...ficha,
      regime: 'CO',
      barrio_ine: 'PQUE BATLLE VILLA DOLORES',
      barrio_slug: null,
      barrio_page: false,
      barrio_market: null,
      permits: [],
    })
    const { default: Page } = await page()
    const html = renderToStaticMarkup(await Page(params({ padron: '434' })))
    expect(html).toContain('Mercado en Parque Batlle')
    expect(html).toContain('href="/estimar?barrio=parque-batlle&amp;m2=2037"')
    expect(html).toContain('No hay permisos de construcción aprobados registrados para este padrón.')
    expect(html).not.toContain('href="/barrios/')
    expect(html).not.toContain('Unidades de Propiedad Horizontal')
  })

  it('has its title, description, canonical and cohort robots', async () => {
    vi.stubEnv('NEXT_PUBLIC_INDEXABLE', '1')
    answers(ficha)
    const { generateMetadata } = await page()
    expect(await generateMetadata(params({ padron: '434' }))).toMatchObject({
      title: { absolute: 'Padrón 434 Montevideo — Av Uruguay 1545, Cordón | Kasat' },
      alternates: { canonical: 'https://kasat.uy/padrones/montevideo/434' },
      robots: { index: true, follow: true },
    })
  })

  it.each(['abc', '1234567890'])('404s %s without asking the API', async (padron) => {
    const { default: Page } = await page()
    await expect(Page(params({ padron }))).rejects.toThrow('NEXT_NOT_FOUND')
    expect(API).not.toHaveBeenCalled()
  })

  it('404s a padrón the API does not know', async () => {
    answers({ error: 'Padrón no encontrado' }, 404)
    const { default: Page } = await page()
    await expect(Page(params({ padron: '999999999' }))).rejects.toThrow('NEXT_NOT_FOUND')
  })

  it.each([
    ['400', () => answers(UNKNOWN_TENANT, 400)],
    ['503', () => answers({}, 503)],
    ['a switched-off module', () => answers({ code: 'module_disabled' }, 404)],
    ['a network error', () => API.mockRejectedValue(new TypeError('fetch failed'))],
    ['invalid JSON', () => API.mockImplementation(async () => new Response('<html>'))],
  ])('does not 404 on %s', async (_, arrange) => {
    vi.stubEnv('NEXT_PUBLIC_INDEXABLE', '1')
    arrange()
    const { default: Page, generateMetadata } = await page()
    expect(renderToStaticMarkup(await Page(params({ padron: '434' })))).toContain('No pudimos cargar el padrón 434.')
    expect((await generateMetadata(params({ padron: '434' }))).robots).toEqual({ index: false, follow: true })
  })

  it('is not found on another site', async () => {
    vi.stubEnv('NEXT_PUBLIC_TENANT', 'todomotor-uy')
    const { default: Page } = await page()
    await expect(Page(params({ padron: '434' }))).rejects.toThrow('NEXT_NOT_FOUND')
    expect(API).not.toHaveBeenCalled()
  })
})

describe('padrón search', () => {
  const item = {
    padron: 7, regime: 'CO', primary_address: null, matched_address: null, barrio_ine: 'CORDON', barrio_slug: 'cordon',
    land_m2: 206, built_m2: 339, year_built: 1921, unit_count: 0, permit_count: 1,
  }

  async function renderSearch() {
    vi.useFakeTimers()
    const { default: Search } = await import('./components/kasat/padrones/PadronSearch')
    render(<Search />)
    return screen.getByRole('searchbox')
  }
  const wait = (ms: number) => act(() => vi.advanceTimersByTimeAsync(ms))

  it('waits 250 ms after typing and lists the matches', async () => {
    answers({ query: '7', total_returned: 1, items: [item] })
    const box = await renderSearch()
    expect(box).toHaveAttribute('maxlength', '120')
    fireEvent.change(box, { target: { value: '7' } })
    await wait(249)
    expect(API).not.toHaveBeenCalled()
    await wait(1)
    expect(API.mock.calls[0][0]).toBe('/api/kasat/public/padrones/search?q=7&limit=10')
    expect(screen.getByRole('link', { name: /Padrón 7/ })).toHaveAttribute('href', '/padrones/montevideo/7')
    expect(screen.getByText('Sin dirección registrada')).toBeInTheDocument()
  })

  it('searches at once on Enter', async () => {
    answers({ items: [] })
    const box = await renderSearch()
    fireEvent.change(box, { target: { value: 'pocitos' } })
    fireEvent.submit(box.closest('form')!)
    await wait(0)
    expect(API).toHaveBeenCalledTimes(1)
    expect(screen.getByText(/No encontramos padrones para «pocitos»/)).toBeInTheDocument()
    await wait(300)
    expect(API).toHaveBeenCalledTimes(1)
  })

  it.each([
    [429, 'Hiciste muchas búsquedas seguidas.'],
    [502, 'No pudimos completar la búsqueda.'],
  ])('explains a %d', async (status, text) => {
    answers({}, status)
    fireEvent.change(await renderSearch(), { target: { value: '7' } })
    await wait(250)
    expect(screen.getByRole('alert')).toHaveTextContent(text)
  })
})

describe('search proxy', () => {
  async function get(query: string) {
    const { NextRequest } = await import('next/server')
    const { GET } = await import('./api/kasat/public/padrones/search/route')
    return GET(new NextRequest(`http://localhost/api/kasat/public/padrones/search${query}`))
  }

  it.each(['', '?q=', `?q=${'a'.repeat(121)}`, '?q=7&limit=0', '?q=7&limit=26', '?q=7&limit=x'])(
    'refuses %s',
    async (query) => {
      expect((await get(query)).status).toBe(400)
      expect(API).not.toHaveBeenCalled()
    },
  )

  it.each([
    [200, 200],
    [429, 429],
    [400, 502],
    [503, 502],
  ])('answers %d as %d', async (upstream, expected) => {
    answers({ items: [] }, upstream)
    expect((await get('?q=7')).status).toBe(expected)
  })

  it('is not there on another site', async () => {
    vi.stubEnv('NEXT_PUBLIC_TENANT', 'sora-uy')
    expect((await get('?q=7')).status).toBe(404)
  })
})

describe('barrios', () => {
  const page = () => import('./barrios/[slug]/page')

  it('renders the market, hiding figures it lacks', async () => {
    answers({ ...barrio, zone_price: null, stats_sale_m2: { ...barrio.stats_sale_m2, est_avg: null } })
    const { default: Page } = await page()
    const html = renderToStaticMarkup(await Page(params({ slug: 'pocitos' })))
    expect(html).toContain('Propiedades en Pocitos, Montevideo')
    expect(html).toContain('Consultá cualquier padrón de Pocitos')
    expect(html).toContain('rel="noopener nofollow noreferrer"')
    expect(html).toContain('16% por debajo del estimado')
    expect(html).not.toContain('-18%')
    expect(html).not.toContain('Referencia apartamentos')
    expect(html).not.toContain('Promedio estimado en venta')
  })

  it('404s a slug outside the list without asking', async () => {
    const { default: Page } = await page()
    await expect(Page(params({ slug: 'nope' }))).rejects.toThrow('NEXT_NOT_FOUND')
    expect(API).not.toHaveBeenCalled()
  })

  it('redirects, 404s or stays unindexed as the API says', async () => {
    vi.stubEnv('NEXT_PUBLIC_INDEXABLE', '1')
    const { default: Page, generateMetadata } = await page()
    answers({ ...barrio, status: 'redirect_to_hub' })
    await expect(Page(params({ slug: 'pocitos' }))).rejects.toThrow('REDIRECT /barrios')
    answers({ ...barrio, status: 'not_found' })
    await expect(Page(params({ slug: 'pocitos' }))).rejects.toThrow('NEXT_NOT_FOUND')
    answers({ ...barrio, indexable: false })
    expect((await generateMetadata(params({ slug: 'palermo' }))).robots).toEqual({ index: false, follow: true })
  })

  it('degrades when the module is off', async () => {
    answers(UNKNOWN_TENANT, 400)
    const detail = await (await page()).default(params({ slug: 'pocitos' }))
    expect(renderToStaticMarkup(detail)).toContain('No pudimos cargar los datos del barrio en este momento.')
    const hub = await (await import('./barrios/page')).default()
    expect(renderToStaticMarkup(hub)).toContain('Los datos de barrios todavía no están disponibles.')
  })
})

describe('propiedades', () => {
  const property = {
    id: '1', slug: 'apto-pocitos', title: 'Apto </script> en Pocitos', description: 'Línea 1\nLínea 2',
    status: 'active', price: 178000, currency: 'USD', city: 'Montevideo', images: ['https://x.example/a.jpg'],
    expiresAt: '2999-01-01T00:00:00Z', showContactInfo: false, contactInfo: '099 123 456',
    attributes: { bedrooms: 2, piscina: true, gimnasio: false, sourced_by: 'captador-x' },
    user: { id: 'u', name: 'Persona', dealership: { slug: 'sur', name: 'Sur Propiedades' } },
  }
  const byPath = (detail: unknown) =>
    API.mockImplementation(async (url) =>
      Response.json(String(url).includes('/attributes') ? { data: [] } : detail),
    )
  const page = () => import('./propiedades/[slug]/page')
  const html = async (value: unknown) => {
    byPath(value)
    const { default: Page } = await page()
    return renderToStaticMarkup(await Page(params({ slug: 'apto-pocitos' })))
  }

  it('shows the asking price and features, and no hidden contact', async () => {
    const out = await html(property)
    expect(out).toContain('U$S 178.000')
    expect(out).toContain('Piscina')
    expect(out).toContain('href="/inmobiliaria/sur"')
    expect(out).not.toMatch(/099 123 456|captador-x|Gimnasio/)
    expect(out).not.toContain('</script> en Pocitos')
  })

  it('shows the contact only when the seller does', async () => {
    expect(await html({ ...property, showContactInfo: true })).toContain('099 123 456')
  })

  it('keeps contact and people out of the JSON-LD', async () => {
    const { propertyJsonLd } = await import('./components/kasat/propiedades/PropertyView')
    const json = JSON.stringify(propertyJsonLd({ ...property, showContactInfo: true } as never))
    expect(json).toContain('"priceCurrency":"USD"')
    expect(json).not.toMatch(/099|Persona|Línea|latitude/)
    expect(JSON.stringify(propertyJsonLd({ ...property, priceOnRequest: true } as never))).not.toContain('Offer')
  })

  it.each(['paused', 'sold'])('404s a %s listing', async (status) => {
    await expect(html({ ...property, status })).rejects.toThrow('NEXT_NOT_FOUND')
  })

  it('404s an invalid slug and a missing listing, not an unavailable API', async () => {
    const { default: Page } = await page()
    await expect(Page(params({ slug: 'No_Vale' }))).rejects.toThrow('NEXT_NOT_FOUND')
    answers({}, 404)
    await expect(Page(params({ slug: 'no-existe' }))).rejects.toThrow('NEXT_NOT_FOUND')
    answers(UNKNOWN_TENANT, 400)
    expect(renderToStaticMarkup(await Page(params({ slug: 'otra' })))).toContain('No pudimos cargar esta propiedad.')
  })

  it('has an empty state and an unavailable one', async () => {
    const list = async () => {
      const { default: Page } = await import('./propiedades/page')
      return renderToStaticMarkup(await Page(params({})))
    }
    byPath({ data: [], meta: { total: 0, page: 1, lastPage: 0 } })
    expect(await list()).toContain('Todavía no hay propiedades publicadas.')
    answers(UNKNOWN_TENANT, 400)
    expect(await list()).toContain('Las propiedades todavía no están disponibles.')
  })

  it('filters by operation only with the values the site defines', async () => {
    const operation = {
      key: 'operation', label: 'Operación', type: 'select', filterable: true,
      options: [{ value: 'venta', label: 'Venta' }, { value: 'alquiler', label: 'Alquiler' }],
    }
    API.mockImplementation(async (url) =>
      Response.json(String(url).includes('/attributes') ? { data: [operation] } : { data: [property], meta: {} }),
    )
    const { default: Page } = await import('./propiedades/page')
    const out = renderToStaticMarkup(await Page({ searchParams: Promise.resolve({ operation: 'rent' }) }))
    expect(API.mock.calls.some(([url]) => String(url).includes('attr_operation=alquiler'))).toBe(true)
    expect(out).toContain('Propiedades en alquiler')
    expect(out).toContain('href="/propiedades/apto-pocitos"')
  })
})

describe('inmobiliaria', () => {
  const storefront = {
    slug: 'sur', name: 'Sur Propiedades', status: 'approved', contactEmail: 'hola@sur.example',
    website: 'javascript:alert(1)', instagram: 'surprop', facebookUrl: 'https://facebook.com/sur',
  }
  const render = async (value: unknown) => {
    API.mockImplementation(async (url) => {
      const u = String(url)
      if (u.includes('/attributes')) return Response.json({ data: [] })
      return Response.json(u.includes('/dealerships/') ? value : { data: [], meta: {} })
    })
    const { default: Page } = await import('./inmobiliaria/[slug]/page')
    return renderToStaticMarkup(await Page(params({ slug: 'sur' })))
  }

  it('shows the contact and only http links', async () => {
    const out = await render(storefront)
    expect(out).toContain('hola@sur.example')
    expect(out).toContain('https://www.instagram.com/surprop')
    expect(out).toContain('https://facebook.com/sur')
    expect(out).not.toContain('javascript:')
    expect(out).toContain('Esta inmobiliaria todavía no tiene propiedades publicadas.')
  })

  it('404s one that is not approved', async () => {
    await expect(render({ ...storefront, status: 'pending' })).rejects.toThrow('NEXT_NOT_FOUND')
  })
})

describe('/estimar', () => {
  it('prefills a valid m² and links to the padrón search', async () => {
    const { default: Page } = await import('./estimar/page')
    render(await Page({ searchParams: Promise.resolve({ m2: '85', barrio: 'pocitos' }) }))
    expect(screen.getByRole('spinbutton', { name: 'Superficie' })).toHaveValue(85)
    expect(
      screen.getByRole('link', { name: '¿Conocés el número de padrón? Consultá sus datos en el buscador' }),
    ).toHaveAttribute('href', '/padrones')
  })

  it.each(['-1', '0', '1e3', 'abc'])('ignores m2=%s', async (m2) => {
    const { default: Page } = await import('./estimar/page')
    render(await Page({ searchParams: Promise.resolve({ m2 }) }))
    expect(screen.getByRole('spinbutton', { name: 'Superficie' })).toHaveValue(null)
  })
})
