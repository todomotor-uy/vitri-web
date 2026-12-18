import { cleanup, render, screen, within } from '@testing-library/react'
import { renderToStaticMarkup } from 'react-dom/server'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import type { TenantId } from '@/lib/tenant'

const mocks = vi.hoisted(() => ({ fetchEvents: vi.fn(), fetchEventBySlug: vi.fn() }))

vi.mock('@/lib/events', async (original) => ({
  ...(await original<typeof import('@/lib/events')>()),
  fetchEvents: mocks.fetchEvents,
  fetchEventBySlug: mocks.fetchEventBySlug,
}))

const event = {
  id: 'e1', slug: 'taller', title: 'Un taller', startsAt: '2026-12-20T00:00:00Z', endsAt: null,
  allDay: true, tags: ['Taller', 'Arte & oficio'], status: 'published',
}
const window = { from: '2026-11-30', to: '2027-01-11', limit: 500 }
const NAME = 'Ferias, muestras y talleres'

beforeEach(() => {
  vi.useFakeTimers({ toFake: ['Date'] })
  vi.setSystemTime(new Date('2026-12-15T15:00:00Z'))
  mocks.fetchEvents.mockReset().mockResolvedValue([event])
  mocks.fetchEventBySlug.mockResolvedValue(event)
})

afterEach(() => {
  cleanup()
  vi.unstubAllEnvs()
  vi.useRealTimers()
})

async function as(tenant: TenantId) {
  vi.stubEnv('NEXT_PUBLIC_TENANT', tenant)
  vi.resetModules()
}

async function calendar(tenant: TenantId, params: Record<string, string | string[]> = {}) {
  await as(tenant)
  const { default: Page } = await import('./eventos/page')
  return render(await Page({ searchParams: Promise.resolve(params) })).container
}

const hrefs = (label: string) => screen.getByLabelText(label).getAttribute('href')
const pills = () => within(screen.getByRole('navigation', { name: 'Filtrar eventos' })).getAllByRole('link')
const described = () =>
  pills().map((a) => [a.textContent, a.getAttribute('href'), a.getAttribute('aria-current')])

describe('/eventos on Cuadra', () => {
  it('shows Todos and Talleres, with Todos active', async () => {
    await calendar('cuadra-uy')
    expect(described()).toEqual([
      ['Todos', '/eventos', 'page'],
      ['Talleres', '/eventos?tags=Taller', null],
    ])
    expect(mocks.fetchEvents).toHaveBeenCalledWith(window)
    expect(screen.getByRole('heading', { level: 1 }).textContent).toBe(NAME)
  })

  it.each([{ tags: 'Taller' }, { tag: 'Taller' }] as Record<string, string>[])('filters by %o', async (params) => {
    await calendar('cuadra-uy', params)
    expect(mocks.fetchEvents).toHaveBeenCalledWith({ ...window, tags: ['Taller'] })
    expect(described()).toEqual([
      ['Todos', '/eventos', null],
      ['Talleres', '/eventos?tags=Taller', 'page'],
    ])
  })

  it('shows any other tag with a way back to Todos', async () => {
    await calendar('cuadra-uy', { tags: 'Arte & oficio' })
    expect(mocks.fetchEvents).toHaveBeenCalledWith({ ...window, tags: ['Arte & oficio'] })
    expect(described()[2]).toEqual(['Filtrando por: Arte & oficio', '/eventos', 'page'])
  })

  it('reads a repeated param as a list', async () => {
    await calendar('cuadra-uy', { tags: ['a', 'b'] })
    expect(mocks.fetchEvents).toHaveBeenCalledWith({ ...window, tags: ['a', 'b'] })
  })

  it('keeps the tags when changing month', async () => {
    await calendar('cuadra-uy', { tags: 'Arte & oficio', mes: '2026-10' })
    expect(hrefs('Mes anterior')).toBe('/eventos?mes=2026-09&tags=Arte%20%26%20oficio')
    expect(hrefs('Mes siguiente')).toBe('/eventos?mes=2026-11&tags=Arte%20%26%20oficio')
    expect(screen.getByText('Hoy').getAttribute('href')).toBe('/eventos?tags=Arte%20%26%20oficio')
  })

  it('has its own empty state for a filtered month', async () => {
    mocks.fetchEvents.mockResolvedValue([])
    const page = await calendar('cuadra-uy', { tags: 'Taller' })
    const empty = page.querySelector('.nh-empty')!
    expect(empty.textContent).toBe(
      'No hay eventos con la etiqueta Taller en diciembre de 2026Probá con otro mes o mirá todos los eventos.'
    )
    expect(empty.querySelector('a')!.getAttribute('href')).toBe('/eventos?mes=2026-12')
  })
})

describe('/eventos on Cardinal Sur', () => {
  it('ignores ?tags', async () => {
    const plain = (await calendar('nauti-uy', { mes: '2026-10' })).innerHTML
    cleanup()
    const tagged = (await calendar('nauti-uy', { mes: '2026-10', tags: 'Taller', tag: 'x' })).innerHTML
    expect(tagged).toBe(plain)
    for (const [args] of mocks.fetchEvents.mock.calls) expect(args).not.toHaveProperty('tags')
    expect(screen.queryByRole('navigation', { name: 'Filtrar eventos' })).toBeNull()
    expect(hrefs('Mes anterior')).toBe('/eventos?mes=2026-09')
    expect(screen.getByText('Hoy').getAttribute('href')).toBe('/eventos')
  })
})

describe('event tag chips', () => {
  const chips = async (tenant: TenantId) => {
    await as(tenant)
    const { default: Page } = await import('./eventos/[slug]/page')
    const html = renderToStaticMarkup(await Page({ params: Promise.resolve({ slug: 'taller' }) }))
    const doc = new DOMParser().parseFromString(html, 'text/html')
    return {
      crumb: doc.querySelector('.iv__crumb a')!.textContent,
      hrefs: [...doc.querySelectorAll('a.tm-chip')].map((a) => a.getAttribute('href')),
    }
  }

  it('stay on the calendar on Cuadra', async () => {
    expect(await chips('cuadra-uy')).toEqual({
      crumb: NAME,
      hrefs: ['/eventos?tags=Taller', '/eventos?tags=Arte%20%26%20oficio'],
    })
  })

  it('still go to the news on Cardinal Sur', async () => {
    expect(await chips('nauti-uy')).toEqual({
      crumb: 'Eventos',
      hrefs: ['/blog?tags=Taller', '/blog?tags=Arte%20%26%20oficio'],
    })
  })
})

describe('section name', () => {
  it.each([
    ['cuadra-uy', NAME, NAME],
    ['nauti-uy', 'Eventos', 'Eventos'],
    ['todomotor-uy', undefined, 'Eventos'],
  ] as [TenantId, string | undefined, string][])('on %s', async (tenant, nav, title) => {
    await as(tenant)
    const { SITE_CONFIG } = await import('@/lib/tenant')
    expect(SITE_CONFIG.nav.find((l) => l.href === '/eventos')?.label).toBe(nav)
    expect(SITE_CONFIG.copy.events.title).toBe(title)
  })
})
