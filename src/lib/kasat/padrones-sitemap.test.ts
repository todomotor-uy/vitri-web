// @vitest-environment node
import { afterEach, describe, expect, it, vi } from 'vitest'
import { chunkCohort, parseCohort, sitemapIndexXml, urlsetXml } from './padrones-sitemap'

afterEach(() => {
  vi.unstubAllEnvs()
  vi.unstubAllGlobals()
})

describe('builders', () => {
  it('keeps unique padrón numbers, ascending', () => {
    expect(parseCohort([3, 1, 3, 0, -2, 1.5, '4', null, 2])).toEqual([1, 2, 3])
    expect(parseCohort({ padrones: [2, 1] })).toEqual([1, 2])
    expect(parseCohort({ items: [1] })).toEqual([])
    expect(parseCohort(null)).toEqual([])
  })

  it('chunks 15,637 rows into 10,000 and 5,637', () => {
    const chunks = chunkCohort(Array.from({ length: 15_637 }, (_, i) => i + 1))
    expect(chunks.map((c) => c.length)).toEqual([10_000, 5_637])
    expect(chunks[1][0]).toBe(10_001)
  })

  it('builds the index and a urlset', () => {
    expect(sitemapIndexXml(2)).toContain(
      '<sitemap><loc>https://kasat.uy/sitemap-padrones-w1-1.xml</loc></sitemap>\n  <sitemap><loc>https://kasat.uy/sitemap-padrones-w1-2.xml</loc></sitemap>',
    )
    expect(sitemapIndexXml(0)).not.toContain('<loc>')
    expect(urlsetXml([434])).toContain('<url><loc>https://kasat.uy/padrones/montevideo/434</loc></url>')
  })
})

describe('routes', () => {
  async function load(env: { tenant?: string; indexable?: string; url?: string }, cohort: unknown = [2, 1]) {
    vi.stubEnv('NEXT_PUBLIC_TENANT', env.tenant ?? 'kasat-uy')
    vi.stubEnv('NEXT_PUBLIC_INDEXABLE', env.indexable ?? '1')
    vi.stubEnv('KASAT_PADRONES_W1_SITEMAP_URL', env.url ?? 'https://data.example/w1.json')
    const fetch = vi.fn(async () => Response.json(cohort))
    vi.stubGlobal('fetch', fetch)
    vi.resetModules()
    const index = await import('@/app/sitemap-padrones-w1.xml/route')
    const chunk = await import('@/app/kasat-sitemap-w1/[chunk]/route')
    return {
      fetch,
      index: () => index.GET(),
      chunk: (n: string) => chunk.GET(new Request('http://x'), { params: Promise.resolve({ chunk: n }) }),
    }
  }

  it('serves XML with a day of cache', async () => {
    const routes = await load({})
    const index = await routes.index()
    expect(index.headers.get('content-type')).toBe('application/xml')
    expect(index.headers.get('cache-control')).toBe('public, max-age=86400')
    expect(await index.text()).toContain('sitemap-padrones-w1-1.xml')
    expect(await (await routes.chunk('1')).text()).toContain('/padrones/montevideo/1<')
    for (const n of ['2', '0', '01', 'x']) expect((await routes.chunk(n)).status).toBe(404)
  })

  it('lists nothing without a source', async () => {
    const routes = await load({ url: ' ' })
    expect(await (await routes.index()).text()).not.toContain('<loc>')
    expect((await routes.chunk('1')).status).toBe(404)
    expect(routes.fetch).not.toHaveBeenCalled()
  })

  it.each([
    ['the preview', { indexable: '' }],
    ['another tenant', { tenant: 'nauti-uy' }],
  ])('does not exist on %s', async (_, env) => {
    const routes = await load(env)
    expect((await routes.index()).status).toBe(404)
    expect((await routes.chunk('1')).status).toBe(404)
  })
})

describe('sitemap.xml and robots.txt', () => {
  async function load(tenant: string, indexable: string) {
    vi.stubEnv('NEXT_PUBLIC_TENANT', tenant)
    vi.stubEnv('NEXT_PUBLIC_INDEXABLE', indexable)
    vi.resetModules()
    return {
      sitemap: (await import('@/app/sitemap')).default,
      robots: (await import('@/app/robots')).default,
    }
  }

  it('lists /padrones at 0.9 on Kasat', async () => {
    const { sitemap } = await load('kasat-uy', '1')
    const entries = await sitemap()
    expect(entries.map((e) => [e.url, e.priority])).toEqual([
      ['https://kasat.uy', 1],
      ['https://kasat.uy/padrones', 0.9],
      ['https://kasat.uy/barrios', 0.7],
      ['https://kasat.uy/privacidad', 0.3],
    ])
  })

  it('announces the padrón sitemaps only once indexable', async () => {
    expect((await (await load('kasat-uy', '1')).robots()).sitemap).toEqual([
      'https://kasat.uy/sitemap.xml',
      'https://kasat.uy/sitemap-padrones-w1.xml',
    ])
    expect((await (await load('kasat-uy', '')).robots()).sitemap).toBeUndefined()
    expect(JSON.stringify((await load('todomotor-uy', '1')).robots())).not.toContain('padrones')
  })
})
