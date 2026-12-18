import { cleanup } from '@testing-library/react'
import { renderToStaticMarkup } from 'react-dom/server'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

const iso = (d: Date) => d.toISOString()
const day = 86400000
const mocks = vi.hoisted(() => ({
  fetchEvents: vi.fn(),
  categories: [] as { key: string; label: string }[],
}))

vi.mock('@/lib/site-settings.server', () => ({
  getSiteSettings: async () => ({
    modules: ['classifieds', 'storefronts', 'events', 'news'],
    categories: mocks.categories,
  }),
}))
vi.mock('@/lib/classifieds-api', () => ({ fetchClassifieds: async () => ({ data: [] }) }))
vi.mock('@/lib/dealerships-api', () => ({ fetchDealerships: async () => ({ data: [] }) }))
vi.mock('@/lib/blog', () => ({
  getLatestBlogPosts: async () => [
    { id: 'p1', slug: 'nota', title: 'Una nota', tags: [], coverImage: null, publishedAt: '2026-12-01T00:00:00Z' },
  ],
}))
vi.mock('@/lib/events', async (original) => ({
  ...(await original<typeof import('@/lib/events')>()),
  fetchEvents: mocks.fetchEvents,
}))
vi.mock('@/app/components/PublishLink', () => ({
  default: ({ children, join }: { children: React.ReactNode; join: React.ReactNode }) => (
    <>
      <span data-join>{join}</span>
      <span data-can-publish>{children}</span>
    </>
  ),
}))
vi.mock('@/app/components/FeedbackButton', () => ({ default: () => null }))
vi.mock('@/app/components/portal/BrandLogo', () => ({ BrandLogo: () => null }))

// The settings' own order, plus a key the site added by hand.
const SETTINGS_CATEGORIES = [
  ['custom', 'Vidrio'], ['photography', 'Fotografía'], ['paintings', 'Cuadros y pintura'],
  ['prints', 'Láminas e ilustración'], ['crafts', 'Artesanías'], ['ceramics', 'Cerámica'], ['textiles', 'Textiles'],
  ['jewelry', 'Joyería y accesorios'], ['decor', 'Decoración'], ['services', 'Servicios'], ['other', 'Otros'],
].map(([key, label]) => ({ key, label }))

beforeEach(() => {
  mocks.categories = SETTINGS_CATEGORIES.map((c) => ({ ...c }))
  mocks.fetchEvents.mockResolvedValue([])
})

async function load(tenant: string) {
  vi.stubEnv('NEXT_PUBLIC_TENANT', tenant)
  vi.resetModules()
}

const texts = (html: string, re: RegExp) => [...html.matchAll(re)].map((m) => m[1])

afterEach(() => {
  cleanup()
  vi.unstubAllEnvs()
  vi.useRealTimers()
})

describe('CuadraHome', () => {
  it('puts the news after the fairs and lists current events with ranges', async () => {
    vi.stubEnv('NEXT_PUBLIC_TENANT', 'cuadra-uy')
    vi.resetModules()
    const start = new Date(Date.now() + 2 * day)
    start.setUTCHours(0, 0, 0, 0)
    const end = new Date(start.getTime() + 2 * day)
    const ended = new Date(Date.now() - 5 * day)
    mocks.fetchEvents.mockResolvedValue([
      { id: 'old', slug: 'vieja', title: 'Vieja', startsAt: iso(ended), endsAt: iso(ended), allDay: true, tags: [], status: 'published' },
      { id: 'new', slug: 'nueva', title: 'Nueva', startsAt: iso(start), endsAt: iso(end), allDay: true, tags: [], status: 'published' },
    ])
    const { default: CuadraHome } = await import('./CuadraHome')
    const html = renderToStaticMarkup(await CuadraHome())
    expect(mocks.fetchEvents).toHaveBeenCalledWith({ limit: 40, current: true })
    expect(html.indexOf('Una nota')).toBeGreaterThan(0)
    expect(html.indexOf('Una nota')).toBeGreaterThan(html.indexOf('Ferias, muestras y talleres'))
    expect(html).toContain('Nueva')
    expect(html).not.toContain('Vieja')
    expect(html).toContain('ev-item__date--range')
  })

  it('shows at most two events in progress, then the next upcoming one', async () => {
    vi.stubEnv('NEXT_PUBLIC_TENANT', 'cuadra-uy')
    vi.useFakeTimers({ toFake: ['Date'] })
    vi.setSystemTime(new Date('2026-12-15T15:00:00Z'))
    vi.resetModules()
    const event = (title: string, startDay: string, endDay: string) => ({
      id: title, slug: title, title, startsAt: `${startDay}T00:00:00Z`, endsAt: `${endDay}T00:00:00Z`,
      allDay: true, tags: [], status: 'published',
    })
    mocks.fetchEvents.mockResolvedValue([
      event('Curso uno', '2026-12-01', '2026-12-20'),
      event('Curso dos', '2026-12-05', '2026-12-20'),
      event('Curso tres', '2026-12-10', '2026-12-20'),
      event('Proxima uno', '2026-12-18', '2026-12-18'),
      event('Proxima dos', '2026-12-22', '2026-12-23'),
    ])
    const { default: CuadraHome } = await import('./CuadraHome')
    const html = renderToStaticMarkup(await CuadraHome())
    const titles = [...html.matchAll(/ev-item__title">([^<]*)</g)].map((m) => m[1])
    expect(titles).toEqual(['Curso uno', 'Curso dos', 'Proxima uno'])
  })

  it('shows the v2 sections in order with their copy', async () => {
    await load('cuadra-uy')
    const { default: CuadraHome } = await import('./CuadraHome')
    const html = renderToStaticMarkup(await CuadraHome())
    expect(texts(html, /<h2[^>]*>([^<]*)</g)).toEqual([
      'Explorá por oficio',
      'Hecho por personas',
      'Artesanos y artistas',
      'Recién publicadas',
      '¿Hacés artesanías, arte u oficios?',
      'Ferias, muestras y talleres',
      'Novedades',
    ])
    expect(texts(html, /<h1>([^<]*)</g)).toEqual(['Hecho por personas.'])
    expect(texts(html, /<h3>([^<]*)</g)).toEqual([
      'Manos y oficio', 'Con nombre e historia', 'Hablás directo con quien lo hizo',
    ])
    expect(html).toContain('<span data-join="true">Sumate como artesano o artista</span>')
    for (const copy of [
      'Hecho por personas · Hecho en Uruguay',
      'Artesanías, arte y oficios de Uruguay, con manos reales, oficio e historia detrás de cada pieza. Conocé a quien la hizo y hablale directo.',
      'Conocé las piezas',
      'Detrás de cada pieza hay alguien: sus manos, su taller y su forma de hacer las cosas.',
      'Cerámica, madera, textil, cuero, joyería y más: piezas hechas a mano, con el tiempo y el cuidado de un oficio.',
      'Cada artesano y artista tiene su propia página para mostrar y compartir su trabajo, con su nombre, su historia y su contacto.',
      'Si una pieza te gusta, le escribís a la persona que la hizo. Te cuenta cómo la hizo, de qué materiales y qué más tiene en su taller.',
      'Cada uno con su propia página: su trabajo, su historia y cómo contactarlo',
      'Pronto, los primeros artesanos y artistas',
      'Si hacés artesanías, arte u oficios, pedí tu perfil: tu propia página para mostrar y compartir tu trabajo hoy, con tu nombre y tu contacto.',
      'Lo último que subieron artesanos, artistas y fotógrafos',
      'Pronto, las primeras piezas hechas por personas',
      '¿Hacés artesanías, arte u oficios? Pedí tu perfil y, una vez verificado, mostrá tu trabajo.',
      'Pedir mi perfil',
      'En Cuadra, cada pieza tiene a una persona detrás. Pedí tu perfil y tené tu propia página para mostrar y compartir tu trabajo hoy, con tu nombre, tu historia y tu contacto. Revisamos cada perfil a mano y, si a alguien le interesa tu trabajo, te escribe directo a vos.',
      'Dónde conocer a quienes lo hacen y ver su trabajo en persona',
      'Entrevistas a quienes hacen, guías y lo que pasa en ferias, talleres y oficios',
    ]) {
      expect(html).toContain(copy)
    }
    expect(html).not.toMatch(/gratis|gratuit|sin costo|sin cargo/i)
  })

  it('reorders a copy of the categories, unknown keys last', async () => {
    await load('cuadra-uy')
    const { default: CuadraHome } = await import('./CuadraHome')
    const html = renderToStaticMarkup(await CuadraHome())
    expect(texts(html, /class="cu-cat"[^>]*>.*?<span>([^<]*)</g)).toEqual([
      'Artesanías', 'Cerámica', 'Textiles', 'Joyería y accesorios', 'Decoración', 'Cuadros y pintura',
      'Láminas e ilustración', 'Fotografía', 'Servicios', 'Otros', 'Vidrio',
    ])
    expect(mocks.categories).toEqual(SETTINGS_CATEGORIES)
  })
})

describe('tenant scope of the v2 copy', () => {
  async function footer(tenant: string) {
    await load(tenant)
    const { default: PortalFooter } = await import('../portal/PortalFooter')
    return renderToStaticMarkup(await PortalFooter())
  }
  const footerCategories = (html: string) => texts(html, /href="\/clasificados\?category=[^"]*">([^<]*)</g)

  it('gives Cuadra its footer text and category list', async () => {
    const html = await footer('cuadra-uy')
    expect(footerCategories(html)).toEqual([
      'Artesanías', 'Cerámica', 'Cuadros y pintura', 'Láminas e ilustración', 'Fotografía',
    ])
    expect(html).toContain(
      'Artesanías, arte y oficios hechos por personas en Uruguay. Sin intermediarios: hablás directo con quien lo hace.',
    )
    expect(html).toContain(`© ${new Date().getFullYear()} Cuadra · Hecho por personas, en Uruguay`)
    expect(html).toContain('Hecho en Montevideo, Uruguay')
  })

  it('skips a footer category the site lacks, and never empties the column', async () => {
    mocks.categories = SETTINGS_CATEGORIES.filter((c) => c.key !== 'ceramics')
    expect(footerCategories(await footer('cuadra-uy'))).toEqual([
      'Artesanías', 'Cuadros y pintura', 'Láminas e ilustración', 'Fotografía',
    ])
    mocks.categories = [{ key: 'custom', label: 'Vidrio' }]
    expect(footerCategories(await footer('cuadra-uy'))).toEqual(['Vidrio'])
  })

  it('keeps the first five categories elsewhere', async () => {
    const html = await footer('nauti-uy')
    expect(footerCategories(html)).toEqual(SETTINGS_CATEGORIES.slice(0, 5).map((c) => c.label))
    expect(html).not.toContain('Hecho por personas')
  })

  it('sets the home metadata for Cuadra', async () => {
    await load('cuadra-uy')
    const { metadata } = await import('@/app/page')
    const social = {
      title: 'Cuadra · Hecho por personas',
      description: 'Artesanías, arte y oficios hechos por personas en Uruguay. Conocé a quien lo hizo y hablale directo.',
    }
    expect(metadata.title).toEqual({ absolute: 'Cuadra | Hecho por personas: artesanías, arte y oficios de Uruguay' })
    expect(metadata.description).toBe(
      'Artesanías, arte y oficios hechos por personas en Uruguay. Conocé a artesanos y artistas con nombre e historia, y hablá directo con quien hizo cada pieza.',
    )
    expect(metadata.openGraph).toMatchObject({ ...social, siteName: 'Cuadra', locale: 'es_UY', type: 'website' })
    expect(metadata.twitter).toMatchObject({ ...social, card: 'summary_large_image' })
    const { SITE_CONFIG } = await import('@/lib/tenant')
    expect(SITE_CONFIG.copy.homeOg).toEqual({
      alt: 'Cuadra — Hecho por personas: artesanías, arte y oficios de Uruguay',
      eyebrow: 'HECHO EN URUGUAY',
      title: 'Hecho por personas.',
      subtitle: 'Artesanías, arte y oficios con nombre, manos e historia.',
    })
  })

  it.each(['todomotor-uy', 'nauti-uy'])('adds no home metadata on %s', async (tenant) => {
    await load(tenant)
    const { metadata } = await import('@/app/page')
    expect(metadata).toEqual({})
  })
})
