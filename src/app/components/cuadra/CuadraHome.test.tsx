import { cleanup } from '@testing-library/react'
import { renderToStaticMarkup } from 'react-dom/server'
import { afterEach, describe, expect, it, vi } from 'vitest'

const iso = (d: Date) => d.toISOString()
const day = 86400000
const mocks = vi.hoisted(() => ({ fetchEvents: vi.fn() }))

vi.mock('@/lib/site-settings.server', () => ({
  getSiteSettings: async () => ({
    modules: ['classifieds', 'storefronts', 'events', 'news'],
    categories: [{ key: 'photography', label: 'Fotografía' }],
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
vi.mock('@/app/components/PublishLink', () => ({ default: () => null }))

afterEach(() => {
  cleanup()
  vi.unstubAllEnvs()
  vi.useRealTimers()
})

describe('CuadraHome', () => {
  it('puts the news before "Recién publicadas" and lists current events with ranges', async () => {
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
    expect(html.indexOf('Una nota')).toBeLessThan(html.indexOf('Recién publicadas'))
    expect(html.indexOf('cu-cats')).toBeLessThan(html.indexOf('Una nota'))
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
})
