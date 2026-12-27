/** Sections of a switched-off module: 404 before any call to the module's API. */
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { NextRequest } from 'next/server'
import type { ModuleName } from '@/lib/site-settings'

const NOT_FOUND = 'NEXT_HTTP_ERROR_FALLBACK;404'

const mocks = vi.hoisted(() => ({
  notFound: vi.fn(),
  modules: [] as string[],
  fetchVehicles: vi.fn(),
  fetchFilters: vi.fn(),
  getCountByCategory: vi.fn(),
  fetchBlogPosts: vi.fn(),
  fetchBlogTagCounts: vi.fn(),
  fetchBlogPostBySlug: vi.fn(),
  getAllBlogPosts: vi.fn(),
}))

vi.mock('next/navigation', () => ({ notFound: mocks.notFound }))
vi.mock('@/lib/api', () => ({ fetchVehicles: mocks.fetchVehicles, fetchFilters: mocks.fetchFilters, getHeaders: () => ({}) }))
vi.mock('@/lib/data', () => ({ getCountByCategory: mocks.getCountByCategory, getAllVehicles: vi.fn() }))
vi.mock('@/lib/blog', () => ({
  fetchBlogPosts: mocks.fetchBlogPosts,
  fetchBlogTagCounts: mocks.fetchBlogTagCounts,
  fetchBlogPostBySlug: mocks.fetchBlogPostBySlug,
  getAllBlogPosts: mocks.getAllBlogPosts,
}))

import VehiclesPage, { generateMetadata as vehiclesMetadata } from './vehiculos/page'
import BlogPage, { generateMetadata as blogMetadata } from './blog/page'
import BlogPostPage, { generateMetadata as postMetadata, generateStaticParams } from './blog/[slug]/page'
import { GET as vehiclesApi } from './api/vehicles/route'
import { GET as blogApi } from './api/blog/route'
import { GET as rss } from './blog/rss.xml/route'

/** The live modules of each site without the catalogue, and of one with everything. */
const SITES: Record<string, ModuleName[]> = {
  'todomotor-uy': ['news', 'classifieds', 'storefronts', 'catalog', 'ads'],
  'nauti-uy': ['news', 'events', 'classifieds', 'storefronts'],
  'cuadra-uy': ['news', 'events', 'classifieds', 'storefronts', 'seller_location'],
  'sora-uy': ['storefronts', 'seller_location', 'bookings'],
}

const empty = { searchParams: Promise.resolve({}) }
const post = { params: Promise.resolve({ slug: 'nota' }) }
const request = (path: string) => new NextRequest(`http://localhost${path}`)
const apiError = (code?: string) => Object.assign(new Error('upstream'), { code })
const site = (name: string) => { mocks.modules = SITES[name] }

beforeEach(() => {
  vi.resetAllMocks()
  mocks.notFound.mockImplementation(() => { throw new Error(NOT_FOUND) })
  vi.stubGlobal('fetch', vi.fn(async () => Response.json({ data: { modules: mocks.modules } })))
  mocks.fetchVehicles.mockResolvedValue({ vehicles: [], meta: { total: 0, page: 1, lastPage: 1 } })
  mocks.fetchFilters.mockResolvedValue({ brands: [] })
  mocks.getCountByCategory.mockResolvedValue([])
  mocks.fetchBlogPosts.mockResolvedValue({ posts: [], meta: { total: 0, page: 1, lastPage: 1 } })
  mocks.fetchBlogTagCounts.mockResolvedValue([])
  mocks.getAllBlogPosts.mockResolvedValue([])
})

describe.each(['nauti-uy', 'cuadra-uy', 'sora-uy'])('catalog off (%s)', (name) => {
  beforeEach(() => site(name))

  it.each([
    ['page', () => VehiclesPage(empty)],
    ['generateMetadata', () => vehiclesMetadata(empty)],
  ])('/vehiculos %s is a 404 and fetches nothing', async (_, run) => {
    await expect(run()).rejects.toThrow(NOT_FOUND)
    expect(mocks.notFound).toHaveBeenCalled()
    expect(mocks.fetchVehicles).not.toHaveBeenCalled()
    expect(mocks.fetchFilters).not.toHaveBeenCalled()
  })

  it('/api/vehicles answers 404', async () => {
    const res = await vehiclesApi(request('/api/vehicles'))
    expect(res.status).toBe(404)
    expect(mocks.fetchVehicles).not.toHaveBeenCalled()
  })
})

describe('news off (sora-uy)', () => {
  beforeEach(() => site('sora-uy'))

  it.each([
    ['/blog page', () => BlogPage(empty)],
    ['/blog generateMetadata', () => blogMetadata(empty)],
    ['/blog/[slug] page', () => BlogPostPage(post)],
    ['/blog/[slug] generateMetadata', () => postMetadata(post)],
  ])('%s is a 404 and fetches nothing', async (_, run) => {
    await expect(run()).rejects.toThrow(NOT_FOUND)
    expect(mocks.fetchBlogPosts).not.toHaveBeenCalled()
    expect(mocks.fetchBlogPostBySlug).not.toHaveBeenCalled()
  })

  it('prerenders no articles', async () => {
    expect(await generateStaticParams()).toEqual([])
    expect(mocks.getAllBlogPosts).not.toHaveBeenCalled()
  })

  it('/api/blog and /blog/rss.xml answer 404', async () => {
    expect((await blogApi(request('/api/blog'))).status).toBe(404)
    expect((await rss()).status).toBe(404)
    expect(mocks.fetchBlogPosts).not.toHaveBeenCalled()
    expect(mocks.getAllBlogPosts).not.toHaveBeenCalled()
  })
})

describe('modules on (todomotor-uy)', () => {
  beforeEach(() => site('todomotor-uy'))

  it('renders the pages and serves the routes', async () => {
    await VehiclesPage(empty)
    await BlogPage(empty)
    expect((await vehiclesApi(request('/api/vehicles'))).status).toBe(200)
    expect((await blogApi(request('/api/blog'))).status).toBe(200)
    expect((await rss()).status).toBe(200)
    expect(mocks.notFound).not.toHaveBeenCalled()
  })

  // The cached settings can lag behind a module being switched off.
  it('turns module_disabled from the API into a 404', async () => {
    mocks.fetchVehicles.mockRejectedValue(apiError('module_disabled'))
    mocks.fetchBlogPosts.mockRejectedValue(apiError('module_disabled'))
    await expect(VehiclesPage(empty)).rejects.toThrow(NOT_FOUND)
    await expect(BlogPage(empty)).rejects.toThrow(NOT_FOUND)
    expect((await vehiclesApi(request('/api/vehicles'))).status).toBe(404)
    expect((await blogApi(request('/api/blog'))).status).toBe(404)
  })

  it.each([apiError(), apiError('rate_limited'), new TypeError('fetch failed')])('keeps failing on %s', async (error) => {
    mocks.fetchVehicles.mockRejectedValue(error)
    mocks.fetchBlogPosts.mockRejectedValue(error)
    await expect(VehiclesPage(empty)).rejects.toBe(error)
    await expect(BlogPage(empty)).rejects.toBe(error)
    await expect(vehiclesApi(request('/api/vehicles'))).rejects.toBe(error)
    await expect(blogApi(request('/api/blog'))).rejects.toBe(error)
    expect(mocks.notFound).not.toHaveBeenCalled()
  })
})

describe('the fetch helpers', () => {
  it.each([
    ['fetchVehicles', async () => (await vi.importActual<typeof import('@/lib/api')>('@/lib/api')).fetchVehicles()],
    ['fetchBlogPosts', async () => (await vi.importActual<typeof import('@/lib/blog')>('@/lib/blog')).fetchBlogPosts()],
  ])('%s keeps the API error code', async (_, run) => {
    vi.stubGlobal('fetch', vi.fn(async () => Response.json({ code: 'module_disabled' }, { status: 404 })))
    await expect(run()).rejects.toMatchObject({ code: 'module_disabled' })
    vi.stubGlobal('fetch', vi.fn(async () => new Response('<html>', { status: 502 })))
    await expect(run()).rejects.toMatchObject({ code: undefined })
  })
})
