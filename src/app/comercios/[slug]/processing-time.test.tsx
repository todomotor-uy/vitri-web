import { cleanup, render, screen } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import BookingSection from './BookingSection'
import BookingFlow from './reservar/BookingFlow'
import { DEFAULT_AGENDAS, DEFAULT_POLICY, DEFAULT_VOCABULARY, type BookingInfo, type PublicOffering } from '@/lib/erp'

const fetchInfo = vi.hoisted(() => vi.fn())

vi.mock('@/app/components/AuthProvider', () => ({ useAuth: () => ({ user: null, login: vi.fn() }) }))
vi.mock('@/lib/erp', async (original) => ({
  ...(await original<typeof import('@/lib/erp')>()),
  fetchBookingInfo: fetchInfo,
}))

const offering = (over: Partial<PublicOffering>) =>
  ({
    id: 'o1', slug: 'color', name: 'Color', mode: 'appointment', durationMin: 30, durationOptions: [],
    priceFrom: false, currency: 'UYU', partyMin: 1, partyMax: 1, locationIds: [], resourceIds: [], policy: DEFAULT_POLICY,
    ...over,
  }) as PublicOffering
const info: BookingInfo = {
  business: { id: 'b', slug: 'salon', name: 'Salón' },
  locations: [],
  offerings: [
    offering({ processingMin: 45, finishMin: 30, totalDurationMin: 105 }),
    offering({ id: 'o2', name: 'Corte' }),
  ],
  resources: [],
  vocabulary: DEFAULT_VOCABULARY,
  policy: DEFAULT_POLICY,
  timezone: 'America/Montevideo',
  agendas: DEFAULT_AGENDAS,
}

afterEach(cleanup)

describe('what a customer sees of a service with processing time', () => {
  it('is its total length on the business page', () => {
    render(<BookingSection slug="salon" info={info} />)
    expect(screen.getByText('1 h 45 min')).toBeInTheDocument()
    expect(screen.getByText('30 min')).toBeInTheDocument()
  })

  it('is its total length in the service picker', async () => {
    fetchInfo.mockResolvedValue(info)
    render(<BookingFlow slug="salon" />)
    expect(await screen.findByRole('button', { name: /Color/ })).toHaveTextContent('1 h 45 min')
    expect(screen.getByRole('button', { name: /Corte/ })).toHaveTextContent('30 min')
  })
})
