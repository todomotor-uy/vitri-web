import { afterEach, describe, expect, it, vi } from 'vitest'
import { directoryHref, directoryQuery, fetchDirectory, parseDirectoryFilters } from './directory'
import { categoryChoices } from './categories'
import { MODALITY_LABELS } from '@/lib/modality'
import type { SiteSettings } from '@/lib/site-settings'

afterEach(() => {
  vi.unstubAllGlobals()
})

describe('directory query', () => {
  it('sends only what is set, trimmed, and leaves page 1 out', () => {
    expect(directoryQuery({ q: '  corte ', category: 'unas', department: '', locality: ' ', page: 1 }).toString()).toBe(
      'q=corte&category=unas'
    )
    expect(directoryHref()).toBe('/comercios')
    expect(directoryHref({ modality: 'at_home', page: 3 })).toBe('/comercios?modality=at_home&page=3')
  })

  it('reads the URL, dropping values the API would reject', () => {
    const f = parseDirectoryFilters(new URLSearchParams('q=a+&modality=remote&page=-2&department=Montevideo'))
    expect(f).toMatchObject({ q: 'a ', modality: '', page: 1, department: 'Montevideo' })
    expect(parseDirectoryFilters(new URLSearchParams('modality=online&page=2'))).toMatchObject({
      modality: 'online',
      page: 2,
    })
  })

  it('calls the directory endpoint and keeps the status of a failure', async () => {
    const fetch = vi.fn().mockResolvedValue({ ok: false, status: 404 })
    vi.stubGlobal('fetch', fetch)
    await expect(fetchDirectory({ category: 'masajes', locality: 'Pocitos' })).rejects.toMatchObject({ status: 404 })
    expect(fetch.mock.calls[0][0]).toContain('/api/public/bookings/directory?category=masajes&locality=Pocitos&limit=20')
  })

  it('rejects an answer that is not a directory', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue({ ok: true, json: async () => ({ data: null }) }))
    await expect(fetchDirectory()).rejects.toMatchObject({ status: 502 })
  })
})

describe('service categories', () => {
  const settings = (serviceCategories?: SiteSettings['serviceCategories']) =>
    ({ modules: [], categories: [], verifiedSellersOnly: false, serviceCategories }) as SiteSettings

  it('searches the seven defaults by label', () => {
    const choices = categoryChoices(settings())
    expect(choices.map((c) => c.label)).toEqual([
      'Peluquería', 'Barbería', 'Masajes', 'Uñas', 'Estética', 'Depilación', 'Cejas y pestañas',
    ])
    expect(choices[6].value).toBe('Cejas y pestañas')
  })

  it('searches the configured ones by key', () => {
    expect(categoryChoices(settings([{ key: 'spa', label: 'Spa' }]))).toEqual([{ key: 'spa', label: 'Spa', value: 'spa' }])
  })
})

it('labels the modalities', () => {
  expect(MODALITY_LABELS).toEqual({ in_person: 'En local', at_home: 'A domicilio', online: 'Online' })
})
