import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import SiteSettingsPage from './page'

const mocks = vi.hoisted(() => ({ fetch: vi.fn(), update: vi.fn() }))

vi.mock('@/lib/ops-api', () => ({ fetchSiteSettings: mocks.fetch, updateSiteSettings: mocks.update }))
vi.mock('../../components/AuthProvider', () => ({ useAuth: () => ({ user: {} }) }))
vi.mock('./MailCard', () => ({ default: () => null }))

const serviceCategories = [{ key: 'unas', label: 'Uñas' }]
const site = (modules: string[]) => ({
  name: 'Sora',
  hashtag: '',
  baseUrl: '',
  googleClientId: '',
  modules,
  categories: [{ key: 'other', label: 'Otros' }],
  categoryUsage: {},
  listingDays: 30,
  storefrontListingsNeverExpire: false,
  verifiedSellersOnly: false,
  timezone: '',
  moduleDefaults: {},
  moduleSettings: { bookings: { serviceCategories } },
})

async function save(modules: string[]) {
  mocks.fetch.mockResolvedValue(site(modules))
  mocks.update.mockResolvedValue(site(modules))
  render(<SiteSettingsPage />)
  fireEvent.change(await screen.findByLabelText('Días que dura un aviso'), { target: { value: '45' } })
  fireEvent.click(screen.getByRole('button', { name: 'Guardá los cambios' }))
  await waitFor(() => expect(mocks.update).toHaveBeenCalled())
  return mocks.update.mock.calls[0][0]
}

afterEach(() => {
  cleanup()
  mocks.update.mockReset()
})

describe('/admin/sitio and serviceCategories', () => {
  it.each([[['storefronts', 'bookings']], [['storefronts']]])('keeps them on save with modules %j', async (modules) => {
    expect((await save(modules)).moduleSettings.bookings).toEqual({ serviceCategories })
  })

  it('shows the editor only with bookings on', async () => {
    await save(['storefronts'])
    expect(screen.queryByText('Categorías de servicios')).toBeNull()
  })
})
