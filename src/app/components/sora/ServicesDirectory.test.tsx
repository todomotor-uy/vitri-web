import { cleanup, render, screen } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { ApiError } from '@/lib/api-error'
import ServicesDirectory from './ServicesDirectory'

const mocks = vi.hoisted(() => ({ search: '', fetch: vi.fn() }))

vi.mock('next/navigation', () => ({ useSearchParams: () => new URLSearchParams(mocks.search) }))
vi.mock('../SiteSettingsProvider', () => ({ useModule: () => false }))
vi.mock('@/lib/sora/directory', async (original) => ({
  ...(await original<typeof import('@/lib/sora/directory')>()),
  fetchDirectory: mocks.fetch,
}))

const empty = { data: [], meta: { total: 0, page: 1, limit: 20, lastPage: 1 } }
const categories = [{ key: 'unas', label: 'Uñas', value: 'unas' }]

afterEach(() => {
  cleanup()
  mocks.search = ''
  mocks.fetch.mockReset()
})

describe('ServicesDirectory', () => {
  it('uses the server page when nothing is filtered, and offers to join when empty', () => {
    render(<ServicesDirectory initial={empty} categories={categories} />)
    expect(screen.getByText('Todavía no hay negocios')).toBeTruthy()
    expect(mocks.fetch).not.toHaveBeenCalled()
  })

  it('searches with the filters of the URL and shows no results', async () => {
    mocks.search = 'category=unas&modality=at_home'
    mocks.fetch.mockResolvedValue(empty)
    render(<ServicesDirectory initial={empty} categories={categories} />)
    expect(await screen.findByText('No encontramos resultados')).toBeTruthy()
    expect(mocks.fetch).toHaveBeenCalledWith(expect.objectContaining({ category: 'unas', modality: 'at_home' }))
    expect((screen.getByLabelText('Categoría') as HTMLSelectElement).value).toBe('unas')
  })

  it.each([
    [404, 'Las reservas todavía no están disponibles'],
    [500, 'No pudimos cargar los negocios'],
  ])('explains a %i', async (status, title) => {
    mocks.fetch.mockRejectedValue(new ApiError('x', status))
    render(<ServicesDirectory initial={null} categories={categories} />)
    expect(await screen.findByText(title)).toBeTruthy()
  })
})
