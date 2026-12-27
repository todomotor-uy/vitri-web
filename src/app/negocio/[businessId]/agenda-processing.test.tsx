import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import AgendaPage from './page'

const mocks = vi.hoisted(() => ({ biz: {} as Record<string, unknown>, agenda: vi.fn(), booking: vi.fn() }))

vi.mock('./BizContext', () => ({ useBiz: () => mocks.biz }))
vi.mock('@/lib/erp', async (original) => ({
  ...(await original<typeof import('@/lib/erp')>()),
  fetchAgenda: mocks.agenda,
  fetchLocationAgendas: () => Promise.resolve([]),
  fetchOfferings: () => Promise.resolve([]),
  fetchBizBooking: mocks.booking,
}))

// The grid opens on today in UTC, so the bookings are today's.
const today = new Date().toISOString().slice(0, 10)
const at = (hhmm: string) => `${today}T${hhmm}:00Z`
const booking = (id: string, name: string, from: string, to: string, stretches: [string, string][]) => ({
  id,
  customerName: name,
  startsAt: at(from),
  endsAt: at(to),
  status: 'confirmed',
  partySize: 1,
  source: 'panel',
  timezone: 'UTC',
  offering: { id: 'o', name: 'Color', mode: 'appointment', durationMin: 30 },
  assigned: [{ id: 'r1', name: 'Ana', kind: 'staff' }],
  resources: stretches.map(([a, b]) => ({ resourceId: 'r1', startsAt: at(a), endsAt: at(b) })),
})
const color = booking('b1', 'Lucía', '10:00', '11:45', [['10:00', '10:30'], ['11:15', '11:45']])
const cut = booking('b2', 'Marta', '10:30', '11:00', [['10:30', '11:00']])

async function open(bookings: ReturnType<typeof booking>[]) {
  const { DEFAULT_AGENDAS, DEFAULT_POLICY, DEFAULT_VOCABULARY } = await import('@/lib/erp')
  mocks.biz = {
    id: 'b',
    timezone: 'UTC',
    vocabulary: DEFAULT_VOCABULARY,
    policy: DEFAULT_POLICY,
    agendas: { ...DEFAULT_AGENDAS, locations: false },
    bookingsModule: true,
    takesBookings: true,
    business: { name: 'Salón' },
  }
  mocks.booking.mockResolvedValue(bookings[0])
  mocks.agenda.mockResolvedValue({
    resources: [{ id: 'r1', name: 'Ana', open: [] }],
    open: [],
    bookings,
    sessions: [],
  })
  render(<AgendaPage />)
  await screen.findByRole('button', { name: 'Ana' })
}

const blocks = (name: string) => screen.getAllByTitle(new RegExp(`^${name} ·`))

afterEach(cleanup)

describe('agenda with processing time', () => {
  it('draws two blocks around a pause, with a booking inside it at full width', async () => {
    await open([color, cut])
    const [first, last] = blocks('Lucía')
    const gap = screen.getByTestId('processing-gap')
    const [inside] = blocks('Marta')
    expect(gap).toHaveTextContent('Pausa · Libre')
    expect(last).toHaveTextContent('Cierre')
    // 56px an hour, from 10:00.
    expect([first.style.top, gap.style.top, last.style.top]).toEqual(['1px', '29px', '71px'])
    expect(inside.style.top).toBe('29px')
    for (const el of [first, inside, last]) expect(el.style.width).toBe('calc(100% - 4px)')
    // The pause is painted under the booking taken in it.
    expect(gap.compareDocumentPosition(inside) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy()
  })

  it('puts a booking that collides with a working block in another lane', async () => {
    await open([color, booking('b3', 'Rosa', '11:00', '11:30', [['11:00', '11:30']])])
    for (const el of [...blocks('Lucía'), ...blocks('Rosa')]) expect(el.style.width).toBe('calc(50% - 4px)')
  })

  it('opens the booking from either block, with its stretches', async () => {
    await open([color])
    fireEvent.click(blocks('Lucía')[1])
    expect(screen.getByRole('dialog')).toHaveTextContent('Atención 10:00–10:30 y 11:15–11:45')
    expect(screen.getByRole('dialog')).toHaveTextContent('Pausa 10:30–11:15')
  })

  it('leaves a booking in one piece as it was', async () => {
    await open([cut])
    expect(blocks('Marta')).toHaveLength(1)
    expect(screen.queryByTestId('processing-gap')).not.toBeInTheDocument()
    expect(screen.queryByText(/Pausa/)).not.toBeInTheDocument()
  })
})
