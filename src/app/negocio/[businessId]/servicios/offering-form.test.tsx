import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import OfferingsPage from './page'

const mocks = vi.hoisted(() => ({ biz: {} as Record<string, unknown>, create: vi.fn(), list: vi.fn() }))

vi.mock('../BizContext', () => ({ useBiz: () => mocks.biz }))
vi.mock('@/lib/erp', async (original) => ({
  ...(await original<typeof import('@/lib/erp')>()),
  fetchOfferings: mocks.list,
  fetchResources: () => Promise.resolve([]),
  fetchLocationAgendas: () => Promise.resolve([]),
  createOffering: mocks.create,
}))

async function openForm(serviceCategories?: { key: string; label: string }[]) {
  const { DEFAULT_AGENDAS, DEFAULT_POLICY, DEFAULT_VOCABULARY } = await import('@/lib/erp')
  mocks.biz = {
    id: 'b1',
    vocabulary: DEFAULT_VOCABULARY,
    policy: DEFAULT_POLICY,
    agendas: DEFAULT_AGENDAS,
    templates: [],
    bookings: { serviceCategories },
  }
  mocks.list.mockResolvedValue([])
  mocks.create.mockResolvedValue({})
  render(<OfferingsPage />)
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
