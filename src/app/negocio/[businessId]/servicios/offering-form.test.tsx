import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import OfferingsPage from './page'

const mocks = vi.hoisted(() => ({ biz: {} as Record<string, unknown>, create: vi.fn(), update: vi.fn(), list: vi.fn() }))

vi.mock('../BizContext', () => ({ useBiz: () => mocks.biz }))
vi.mock('@/lib/erp', async (original) => ({
  ...(await original<typeof import('@/lib/erp')>()),
  fetchOfferings: mocks.list,
  fetchResources: () => Promise.resolve([]),
  fetchLocationAgendas: () => Promise.resolve([]),
  createOffering: mocks.create,
  updateOffering: mocks.update,
}))

async function renderPage(offerings: unknown[] = [], serviceCategories?: { key: string; label: string }[]) {
  const { DEFAULT_AGENDAS, DEFAULT_POLICY, DEFAULT_VOCABULARY } = await import('@/lib/erp')
  mocks.biz = {
    id: 'b1',
    vocabulary: DEFAULT_VOCABULARY,
    policy: DEFAULT_POLICY,
    agendas: DEFAULT_AGENDAS,
    templates: [],
    bookings: { serviceCategories },
  }
  mocks.list.mockResolvedValue(offerings)
  mocks.create.mockResolvedValue({})
  mocks.update.mockResolvedValue({})
  render(<OfferingsPage />)
}

async function openForm(serviceCategories?: { key: string; label: string }[]) {
  await renderPage([], serviceCategories)
  fireEvent.click(await screen.findByRole('button', { name: /(Agregar|Nuev)/ }))
  fireEvent.change(screen.getByLabelText(/^Nombre/), { target: { value: 'Corte' } })
}

const save = async () => {
  fireEvent.click(screen.getByRole('button', { name: 'Guardar' }))
  await waitFor(() => expect(mocks.create).toHaveBeenCalled())
  return mocks.create.mock.calls[0][1]
}

afterEach(() => {
  cleanup()
  mocks.create.mockReset()
  mocks.update.mockReset()
})

describe('offering form', () => {
  it('picks a configured category and a modality', async () => {
    await openForm([{ key: 'unas', label: 'Uñas' }])
    fireEvent.change(screen.getByLabelText('Categoría (opcional)'), { target: { value: 'Uñas' } })
    fireEvent.change(screen.getByLabelText('Modalidad'), { target: { value: 'at_home' } })
    expect(await save()).toMatchObject({ category: 'Uñas', modality: 'at_home' })
  })

  it('keeps free text without a list and defaults to in person', async () => {
    await openForm()
    const category = screen.getByRole('textbox', { name: /Categoría/ })
    fireEvent.change(category, { target: { value: 'Color' } })
    expect(await save()).toMatchObject({ category: 'Color', modality: 'in_person' })
  })
})

const color = {
  id: 'o1', slug: 'color', name: 'Color', mode: 'appointment', resourceKind: '', durationMin: 30, processingMin: 45, finishMin: 30,
  totalDurationMin: 105, bufferBeforeMin: 0, bufferAfterMin: 0, currency: 'UYU', priceFrom: false, partyMin: 1, partyMax: 1,
  sessionCapacity: 0, autoSessionDays: 0, durationOptions: [], slotCapacity: 0, slotCapacityUnit: 'people', locationIds: [],
  active: true, orderPosition: 0, providers: [],
}
const toggle = () => screen.getByRole('checkbox', { name: 'Tiempo de exposición / pausa' })
const type = (label: string | RegExp, value: string) => fireEvent.change(screen.getByLabelText(label), { target: { value } })

describe('offering form, processing time', () => {
  it('is off by default and sends a service in one piece', async () => {
    await openForm()
    expect(toggle()).not.toBeChecked()
    expect(screen.queryByLabelText('Pausa / exposición (min)')).not.toBeInTheDocument()
    expect(screen.getByLabelText('Dura (min)')).toBeInTheDocument()
    expect(await save()).toMatchObject({ durationMin: 30, processingMin: 0, finishMin: 0 })
  })

  it('takes three parts, shows the total and drops other durations', async () => {
    await openForm()
    type('Otras duraciones', '60, 90')
    fireEvent.click(toggle())
    expect(screen.getByLabelText('Otras duraciones')).toBeDisabled()
    type('Pausa / exposición (min)', '45')
    type('Cierre / acabado (min)', '30')
    expect(screen.getByText('Duración total: 1 h 45 min')).toBeInTheDocument()
    expect(await save()).toMatchObject({ durationMin: 30, processingMin: 45, finishMin: 30, durationOptions: [] })
  })

  it.each([
    ['', '30', /dura la pausa/],
    ['0', '30', /dura la pausa/],
    ['45', '', /dura el cierre/],
    ['45', '0', /dura el cierre/],
    ['1400', '30', /24 horas/],
  ])('refuses a pause of "%s" with a finish of "%s"', async (processing, finish, message) => {
    await openForm()
    fireEvent.click(toggle())
    type('Pausa / exposición (min)', processing)
    type('Cierre / acabado (min)', finish)
    fireEvent.click(screen.getByRole('button', { name: 'Guardar' }))
    expect(screen.getByRole('alert')).toHaveTextContent(message)
    expect(mocks.create).not.toHaveBeenCalled()
  })

  it('is not offered for scheduled sessions', async () => {
    await openForm()
    fireEvent.click(toggle())
    type('Pausa / exposición (min)', '45')
    type('Cierre / acabado (min)', '30')
    fireEvent.change(screen.getByDisplayValue(/^Con turno/), { target: { value: 'session' } })
    expect(screen.queryByRole('checkbox', { name: 'Tiempo de exposición / pausa' })).not.toBeInTheDocument()
    expect(await save()).toMatchObject({ mode: 'session', processingMin: 0, finishMin: 0 })
  })

  it('lists the breakdown, opens with the toggle on and clears it when turned off', async () => {
    await renderPage([color])
    expect(await screen.findByText(/1 h 45 min \(30 \+ 45 pausa \+ 30\)/)).toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: 'Editar' }))
    expect(toggle()).toBeChecked()
    expect(screen.getByLabelText('Atención inicial (min)')).toHaveValue(30)
    expect(screen.getByLabelText('Pausa / exposición (min)')).toHaveValue(45)
    expect(screen.getByLabelText('Cierre / acabado (min)')).toHaveValue(30)
    fireEvent.click(toggle())
    fireEvent.click(screen.getByRole('button', { name: 'Guardar' }))
    await waitFor(() => expect(mocks.update).toHaveBeenCalled())
    expect(mocks.update.mock.calls[0][2]).toMatchObject({ durationMin: 30, processingMin: 0, finishMin: 0 })
  })
})
