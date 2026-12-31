/** Kasat's /estimar: the tenant gate, the form, the result, the proxy and the preview cookie. */
import { readdirSync, readFileSync } from 'node:fs'
import path from 'node:path'
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react'
import { NextRequest } from 'next/server'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

const NOT_FOUND = 'NEXT_HTTP_ERROR_FALLBACK;404'

vi.mock('next/navigation', () => ({
  notFound: () => {
    throw new Error('NEXT_HTTP_ERROR_FALLBACK;404')
  },
}))

// These tests count the form's own requests; analytics has its own tests.
vi.mock('@/lib/analytics/events', () => ({
  trackEstimateEvent: vi.fn(),
  trackStepViewed: vi.fn(),
  trackValidationError: vi.fn(),
}))

const TOKEN = 'test-preview-token'
const OTHERS = ['todomotor-uy', 'nauti-uy', 'cuadra-uy', 'sora-uy']
const URL_PATH = '/api/kasat/estimate/preview'
const MISSING_AREA = 'Indicá la superficie (total o construida) para estimar el precio.'
const FAILED = 'No pudimos calcular la estimación. Probá de nuevo.'

const api = vi.fn<(url: string, init?: RequestInit) => Promise<Response>>()

beforeEach(() => {
  vi.stubEnv('NEXT_PUBLIC_TENANT', 'kasat-uy')
  vi.stubEnv('NEXT_PUBLIC_API_URL', 'http://api.test')
  vi.stubEnv('KASAT_PREVIEW_TOKEN', TOKEN)
  vi.resetModules()
  api.mockReset()
  vi.stubGlobal('fetch', vi.fn(api))
})

afterEach(() => {
  cleanup()
  vi.unstubAllEnvs()
  vi.unstubAllGlobals()
})

async function open(searchParams: Record<string, string> = {}) {
  const { default: Page } = await import('./estimar/page')
  return render(await Page({ searchParams: Promise.resolve(searchParams) }))
}

const barrio = () => screen.getByLabelText<HTMLSelectElement>('Barrio')
const type = (label: string, value: string) => fireEvent.change(screen.getByLabelText(label), { target: { value } })
const click = (name: string) => fireEvent.click(screen.getByRole('button', { name }))
const submit = () => click('Ver mi estimación')

describe('page', () => {
  it.each(OTHERS)('%s gets a 404', async (id) => {
    vi.stubEnv('NEXT_PUBLIC_TENANT', id)
    vi.resetModules()
    await expect(open()).rejects.toThrow(NOT_FOUND)
  })

  it('renders the simple form', async () => {
    const { container } = await open()
    screen.getByRole('heading', { level: 1, name: 'Estimá el precio de tu propiedad' })
    screen.getByText('Decinos el barrio y los m², creá tu cuenta gratis y ves la estimación al instante.')
    screen.getByText('Metros cuadrados aproximados de la propiedad.')
    screen.getByText('¿Querés vender o alquilar?')
    expect(screen.getByRole('radio', { name: 'Vender' })).toBeChecked()
    expect(screen.getByRole('radio', { name: 'Alquilar' })).not.toBeChecked()
    expect(container.querySelector('details')!.open).toBe(false)
    screen.getByText('Más datos (opcional)')
    screen.getByText('¿En qué moneda?')
    expect(screen.getByRole('button', { name: 'USD' })).toHaveClass('kst-btn--secondary')
    // A sale is the default, and sales are priced in USD only.
    expect(screen.queryByRole('button', { name: 'UYU' })).toBeNull()
    fireEvent.click(screen.getByRole('radio', { name: 'Alquilar' }))
    expect(screen.getByRole('button', { name: 'UYU' })).toHaveClass('kst-btn--outline')
    fireEvent.click(screen.getByRole('radio', { name: 'Vender' }))
    expect([...screen.getByLabelText<HTMLSelectElement>('Tipo').options].map((o) => [o.value, o.text])).toEqual([
      ['apartment', 'Apartamento'],
      ['house', 'Casa'],
    ])
    screen.getByText('Solo la superficie interior cubierta (sin balcón ni terraza).')
    screen.getByText('Solo las habitaciones para dormir (el living no cuenta).')
    screen.getByRole('button', { name: 'Ver mi estimación' })
  })

  it('groups the 153 zones by department', async () => {
    const { ZONES, groupBarrios } = await import('@/lib/kasat/barrios')
    expect(ZONES).toHaveLength(153)
    expect(groupBarrios(ZONES).map((g) => [g.department, g.options.length])).toEqual([
      ['Montevideo', 70],
      ['Canelones', 41],
      ['Maldonado', 38],
    ])
    await open()
    expect(barrio().options[0].text).toBe('Elegí el barrio')
    expect(barrio().options).toHaveLength(150)
    const groups = [...barrio().querySelectorAll('optgroup')]
    expect(groups.map((g) => g.label)).toEqual(['Montevideo', 'Canelones', 'Maldonado'])
    expect(groups[0].querySelector('option')!.text).toBe('Montevideo (todo el departamento)')
  })

  it('preselects ?barrio=<slug> only for a neighborhood', async () => {
    const { ZONES } = await import('@/lib/kasat/barrios')
    const hood = ZONES.find((z) => z.kind === 'neighborhood')!
    await open({ barrio: hood.slug })
    expect(barrio().value).toBe(String(hood.id))
    cleanup()
    const department = ZONES.find((z) => z.kind === 'admin_area')!
    for (const slug of [department.slug, 'nope']) {
      await open({ barrio: slug })
      expect(barrio().value).toBe('')
      cleanup()
    }
  })
})

describe('submit', () => {
  const answer = {
    point: 178000, low: 111111, high: 222222, show_range: false, note: 'Una nota.', point_label: 'U$S 178.000',
    period: null, band_sentence: null, barrio: null, source: 'ml', model_version: 'v1',
  }
  const respond = (body: unknown, status = 200) => api.mockImplementation(async () => Response.json(body, { status }))

  it('asks for an area before calling anything', async () => {
    await open()
    type('Superficie', '0')
    submit()
    expect(screen.getByRole('alert').textContent).toBe(MISSING_AREA)
    expect(api).not.toHaveBeenCalled()
  })

  it('posts to our own route without any token, and shows point_label and no range', async () => {
    respond(answer)
    const { container } = await open()
    type('Superficie', '60')
    submit()
    await screen.findByRole('heading', { name: 'Tu estimación' })
    screen.getByText('U$S 178.000')
    screen.getByText('Una nota.')
    expect(container.innerHTML).not.toMatch(/111|222|mes<|\/panel|\/publicar/)
    expect(screen.queryAllByRole('link')).toEqual([])
    const [url, init] = api.mock.calls[0]
    expect(url).toBe(URL_PATH)
    expect(init).toMatchObject({ method: 'POST', credentials: 'same-origin', headers: { 'Content-Type': 'application/json' } })
    expect(Object.keys(init!.headers!)).toEqual(['Content-Type'])
    expect(JSON.parse(String(init!.body))).toEqual({
      property_type: 'apartment', operation: 'sale', currency: 'USD', location_id: null,
      area_total_m2: 60, area_covered_m2: null, bedrooms: null,
    })
  })

  it('sends USD for a sale after UYU was picked for a rent, and keeps the pick for rents', async () => {
    respond(answer)
    await open()
    fireEvent.click(screen.getByRole('radio', { name: 'Alquilar' }))
    click('UYU')
    fireEvent.click(screen.getByRole('radio', { name: 'Vender' }))
    expect(screen.queryByRole('button', { name: 'UYU' })).toBeNull()
    expect(screen.getByRole('button', { name: 'USD' })).toHaveAttribute('aria-pressed', 'true')
    fireEvent.click(screen.getByRole('radio', { name: 'Alquilar' }))
    expect(screen.getByRole('button', { name: 'UYU' })).toHaveAttribute('aria-pressed', 'true')
    fireEvent.click(screen.getByRole('radio', { name: 'Vender' }))
    type('Superficie', '60')
    submit()
    await screen.findByRole('heading', { name: 'Tu estimación' })
    expect(JSON.parse(String(api.mock.calls[0][1]!.body))).toMatchObject({ operation: 'sale', currency: 'USD' })
  })

  it('sends the chosen options and adds /mes to a rent', async () => {
    respond({ ...answer, point: 26000, point_label: '$U 26.000', period: '/mes' })
    await open()
    fireEvent.change(barrio(), { target: { value: '84' } })
    fireEvent.click(screen.getByRole('radio', { name: 'Alquilar' }))
    click('UYU')
    type('Tipo', 'house')
    type('Área construida interna', '45.5')
    type('Dormitorios', '2')
    submit()
    await screen.findByText('$U 26.000')
    screen.getByText('/mes')
    expect(JSON.parse(String(api.mock.calls[0][1]!.body))).toEqual({
      property_type: 'house', operation: 'rent', currency: 'UYU', location_id: 84,
      area_total_m2: null, area_covered_m2: 45.5, bedrooms: 2,
    })
  })

  it('explains a missing point', async () => {
    respond({ point: null })
    await open()
    type('Superficie', '60')
    submit()
    await screen.findByText('Todavía no tenemos datos suficientes para estimar esta propiedad.')
  })

  it.each([
    [401, { detail: 'No autorizado' }, FAILED],
    [400, { error: 'Unknown tenant: kasat-uy' }, FAILED],
    [500, { detail: 'x' }, FAILED],
    [429, { detail: 'Hiciste muchas estimaciones seguidas. Probá de nuevo en un rato.' }, 'Hiciste muchas estimaciones seguidas. Probá de nuevo en un rato.'],
    [422, { detail: 'La zona indicada no existe.' }, 'La zona indicada no existe.'],
    [422, { detail: [{ loc: ['body', 'bedrooms'], msg: 'Valor fuera de rango.' }] }, 'Valor fuera de rango.'],
    [413, { detail: 'El pedido es demasiado grande.' }, 'El pedido es demasiado grande.'],
    [415, {}, FAILED],
  ])('shows an error and no number on %s', async (status, body, text) => {
    respond(body, status)
    await open()
    type('Superficie', '60')
    submit()
    expect((await screen.findByRole('alert')).textContent).toBe(text)
    expect(screen.queryByText('Tu estimación')).toBeNull()
  })

  it('is busy while waiting and recovers from a network failure', async () => {
    let fail!: (e: Error) => void
    api.mockImplementation(() => new Promise((_, reject) => (fail = reject)))
    await open()
    type('Superficie', '60')
    submit()
    expect(screen.getByRole('button', { name: 'Un momento…' })).toBeDisabled()
    fail(new TypeError('fetch failed'))
    await waitFor(() => expect(screen.getByRole('alert').textContent).toBe(FAILED))
    expect(screen.getByRole('button', { name: 'Ver mi estimación' })).toBeEnabled()
  })
})

describe('proxy', () => {
  const route = () => import('./api/kasat/estimate/preview/route')
  const BODY = JSON.stringify({ property_type: 'apartment', area_total_m2: 60 })
  async function post(headers: Record<string, string> = {}, body: BodyInit = BODY, query = '') {
    const { POST } = await route()
    return POST(
      new NextRequest(`http://localhost${URL_PATH}${query}`, {
        method: 'POST',
        headers: { 'content-type': 'application/json', ...headers },
        body,
        duplex: 'half',
      } as ConstructorParameters<typeof NextRequest>[1]),
    )
  }
  const authorized = { 'x-kasat-preview-token': TOKEN }

  async function expectRefused(res: Response, status: number) {
    expect(res.status).toBe(status)
    expect(res.headers.get('cache-control')).toBe('no-store')
    expect(await res.text()).not.toContain(TOKEN)
    expect(api).not.toHaveBeenCalled()
  }

  it.each([
    ['no credentials', {}, ''],
    ['a wrong header', { 'x-kasat-preview-token': 'nope' }, ''],
    ['a forged cookie', { cookie: 'kasat_preview=nope' }, ''],
    ['only ?preview_token=', {}, `?preview_token=${TOKEN}`],
  ])('is 401 with %s', async (_, headers, query) => {
    await expectRefused(await post(headers as Record<string, string>, BODY, query), 401)
  })

  it.each(['', '   '])('is 401 while the token is unset (%j)', async (configured) => {
    vi.stubEnv('KASAT_PREVIEW_TOKEN', configured)
    await expectRefused(await post({ ...authorized, authorization: `Bearer ${TOKEN}` }), 401)
  })

  it('strips every upstream key the form does not show', async () => {
    const shown = { point: 178000, point_label: 'U$S 178.000', period: null, note: 'Una nota.', detail: null }
    api.mockImplementation(async () =>
      Response.json({ ...shown, source: 'ml', model_version: 'v1', range_min: 1, range_max: 2, low: 3, high: 4 }),
    )
    const res = await post(authorized)
    expect(res.status).toBe(200)
    expect(await res.json()).toEqual(shown)
  })

  it.each([413, 415, 422, 429, 500])('forwards only detail on a %i', async (status) => {
    api.mockImplementation(async () =>
      Response.json({ detail: 'Motivo.', point: 1, source: 'ml', model_version: 'v1', trace: 'x' }, { status }),
    )
    const res = await post(authorized)
    expect(res.status).toBe(status)
    expect(res.headers.get('cache-control')).toBe('no-store')
    expect(await res.json()).toEqual({ detail: 'Motivo.' })
  })

  it.each([null, [1], 'text'])('does not pass through an answer that is not an object (%j)', async (answer) => {
    api.mockImplementation(async () => Response.json(answer))
    const res = await post(authorized)
    expect(res.status).toBe(502)
    expect(await res.json()).toEqual({ detail: 'No pudimos calcular la estimación.' })
  })

  it.each(['cookie', 'bearer', 'header'])('forwards with the server’s own headers (%s)', async (how) => {
    api.mockImplementation(async () => Response.json({ point: 1 }))
    const { previewCookieValue } = await import('@/lib/kasat/previewAuth')
    const headers: Record<string, string> = {
      cookie: { cookie: `kasat_preview=${await previewCookieValue()}` },
      bearer: { authorization: `Bearer ${TOKEN}` },
      header: authorized,
    }[how] as Record<string, string>
    const res = await post({ ...headers, 'content-type': 'application/json; charset=utf-8' }, BODY, '?x=1')
    expect(res.status).toBe(200)
    expect(res.headers.get('cache-control')).toBe('no-store')
    expect(await res.json()).toEqual({ point: 1 })
    const [url, init] = api.mock.calls[0]
    expect(url).toBe('http://api.test/api/kasat/estimate/preview')
    expect(init!.method).toBe('POST')
    expect(init!.redirect).toBe('error')
    expect(init!.headers).toEqual({
      'X-Tenant': 'kasat-uy',
      'Content-Type': 'application/json',
      'X-Kasat-Preview-Token': TOKEN,
    })
    expect(new TextDecoder().decode(init!.body as Uint8Array)).toBe(BODY)
  })

  it('passes the API’s refusals through', async () => {
    api.mockImplementation(async () => Response.json({ detail: 'x' }, { status: 429 }))
    const res = await post(authorized)
    expect([res.status, await res.json()]).toEqual([429, { detail: 'x' }])
  })

  it.each([
    ['is unreachable', async () => Promise.reject(new TypeError('fetch failed')), 502],
    ['answers 200 without JSON', async () => new Response('<html>'), 502],
    ['answers 503 without JSON', async () => new Response('down', { status: 503 }), 503],
  ])('answers generically when the API %s', async (_, respond, status) => {
    api.mockImplementation(respond)
    const res = await post(authorized)
    expect(res.status).toBe(status)
    expect(res.headers.get('cache-control')).toBe('no-store')
    expect(await res.json()).toEqual({ detail: 'No pudimos calcular la estimación.' })
  })

  it('refuses other content types and encodings', async () => {
    await expectRefused(await post({ ...authorized, 'content-type': 'text/plain' }), 415)
    await expectRefused(await post({ ...authorized, 'content-encoding': 'gzip' }), 415)
  })

  it('limits the body, whatever Content-Length says', async () => {
    const big = 'x'.repeat(16 * 1024 + 1)
    await expectRefused(await post(authorized, big), 413)
    await expectRefused(await post({ ...authorized, 'content-length': '2' }, big), 413)
  })

  it.each(['GET', 'HEAD', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'] as const)('is 405 on %s', async (method) => {
    const res = (await route())[method]()
    expect(res.headers.get('allow')).toBe('POST')
    await expectRefused(res, 405)
  })

  it.each(OTHERS)('is 404 on %s', async (id) => {
    vi.stubEnv('NEXT_PUBLIC_TENANT', id)
    vi.resetModules()
    await expectRefused(await post(authorized), 404)
    await expectRefused((await route()).GET(), 404)
  })
})

describe('middleware', () => {
  const visit = async (query: string) => {
    const { middleware } = await import('../middleware')
    return middleware(new NextRequest(`https://kasat.test/estimar${query}`))
  }

  it('matches /estimar', async () => {
    const { config } = await import('../middleware')
    expect(config.matcher).toContain('/estimar')
  })

  it('trades a valid ?preview_token= for the cookie', async () => {
    const res = await visit(`?barrio=pocitos&preview_token=${TOKEN}`)
    expect(res.status).toBe(303)
    expect(res.headers.get('location')).toBe('https://kasat.test/estimar?barrio=pocitos')
    const cookie = res.headers.get('set-cookie')!
    expect(cookie).toMatch(/kasat_preview=.*HttpOnly/i)
    expect(cookie).not.toContain(TOKEN)
  })

  it('strips a wrong one without a cookie', async () => {
    const res = await visit('?preview_token=nope')
    expect(res.status).toBe(303)
    expect(res.headers.get('location')).toBe('https://kasat.test/estimar')
    expect(res.headers.get('set-cookie')).toBeNull()
  })

  it.each(OTHERS)('does nothing on %s', async (id) => {
    vi.stubEnv('NEXT_PUBLIC_TENANT', id)
    vi.resetModules()
    const res = await visit(`?preview_token=${TOKEN}`)
    expect(res.headers.get('location')).toBeNull()
    expect(res.headers.get('set-cookie')).toBeNull()
  })
})

// The one mention of the padrón search, required on this page (Option A SEO).
const PADRONES_LINK = /¿Conocés el número de padrón\? Consultá sus datos en el buscador|href="\/padrones"/g

describe('copy guardrails', () => {
  // The brackets keep this file from matching itself. No brand typo, no
  // appraisal wording, no fiscal values, no plan prices.
  const BAD = /kas[a]k|tas[a]ci[oó]n|tas[a]r|tas[a]dor|catastr|padr[oó]n|U\$S|\$U|USD\s*\d/i

  it('holds in the sources', () => {
    const root = path.resolve(__dirname, '..')
    const sources = ['app/estimar', 'app/components/kasat/estimar', 'app/api/kasat/estimate'].flatMap((dir) =>
      readdirSync(path.join(root, dir), { recursive: true, withFileTypes: true })
        .filter((f) => f.isFile())
        .map((f) => path.join(f.parentPath, f.name)),
    )
    sources.push(path.join(root, 'lib/kasat/barrios.ts'), path.join(root, 'lib/kasat/zones.json'))
    expect(sources.length).toBeGreaterThanOrEqual(5)
    expect(sources.filter((f) => BAD.test(readFileSync(f, 'utf8').replace(PADRONES_LINK, '')))).toEqual([])
  })

  it('holds in the rendered form', async () => {
    const { container } = await open()
    const { metadata } = await import('./estimar/page')
    const html = container.innerHTML.replace(PADRONES_LINK, '')
    expect(html + JSON.stringify(metadata)).not.toMatch(BAD)
  })
})
