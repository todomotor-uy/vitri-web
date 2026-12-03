import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { createRef } from 'react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import ListingAttributeFields, { type ListingAttributeFieldsHandle } from './ListingAttributeFields'
import ListingAttributeFilters from './ListingAttributeFilters'
import SiteSettingsProvider from './SiteSettingsProvider'
import type { SiteSettings } from '@/lib/site-settings'

const off: SiteSettings = {
  modules: ['classifieds'],
  categories: [{ key: 'other', label: 'Otros' }],
  verifiedSellersOnly: false,
}

const on: SiteSettings = { ...off, modules: ['classifieds', 'listing_attributes'] }

const definitions = [
  { key: 'note', label: 'Nota', type: 'text' as const },
  { key: 'width', label: 'Ancho', type: 'integer' as const, unit: 'cm' },
  { key: 'weight', label: 'Peso', type: 'number' as const, unit: 'kg' },
  { key: 'ready', label: 'Listo', type: 'boolean' as const },
  {
    key: 'color',
    label: 'Color',
    type: 'select' as const,
    options: [
      { value: 'rojo', label: 'Rojo' },
      { value: 'azul', label: 'Azul' },
    ],
  },
  {
    key: 'tags',
    label: 'Etiquetas',
    type: 'multiselect' as const,
    options: [
      { value: 'nuevo', label: 'Nuevo' },
      { value: 'usado', label: 'Usado' },
    ],
  },
]

function jsonResponse(data: unknown) {
  return { ok: true, json: async () => ({ data }) }
}

afterEach(() => {
  cleanup()
  vi.unstubAllGlobals()
})

describe('listing attribute module gate', () => {
  it('renders nothing and does not fetch on the form when the module is off', async () => {
    const fetchMock = vi.fn()
    vi.stubGlobal('fetch', fetchMock)
    const ref = createRef<ListingAttributeFieldsHandle>()

    const { container } = render(
      <SiteSettingsProvider settings={off}>
        <ListingAttributeFields ref={ref} category="other" mode="create" />
      </SiteSettingsProvider>,
    )

    expect(container).toBeEmptyDOMElement()
    expect(ref.current?.collect()).toEqual({ ok: true })
    expect(fetchMock).not.toHaveBeenCalled()
  })

  it('renders nothing and does not fetch filters when the module is off', () => {
    const fetchMock = vi.fn()
    vi.stubGlobal('fetch', fetchMock)

    const { container } = render(
      <SiteSettingsProvider settings={off}>
        <ListingAttributeFilters searchParams={new URLSearchParams()} onChange={() => {}} />
      </SiteSettingsProvider>,
    )

    expect(container).toBeEmptyDOMElement()
    expect(fetchMock).not.toHaveBeenCalled()
  })
})

describe('ListingAttributeFields', () => {
  it('renders one control per type and serializes them into attributes', async () => {
    vi.stubGlobal('fetch', vi.fn(async (url: string) => {
      expect(String(url)).toContain('/api/classifieds/attributes?category=other')
      return jsonResponse(definitions)
    }))
    const ref = createRef<ListingAttributeFieldsHandle>()

    render(
      <SiteSettingsProvider settings={on}>
        <ListingAttributeFields ref={ref} category="other" mode="create" />
      </SiteSettingsProvider>,
    )

    expect(await screen.findByRole('heading', { name: 'Detalles' })).toBeInTheDocument()
    fireEvent.change(screen.getByLabelText('Nota'), { target: { value: '  hola  ' } })
    fireEvent.change(screen.getByLabelText('Ancho'), { target: { value: '12' } })
    fireEvent.change(screen.getByLabelText('Peso'), { target: { value: '1.5' } })
    fireEvent.click(screen.getByLabelText('Listo'))
    fireEvent.change(screen.getByRole('combobox', { name: 'Color' }), { target: { value: 'rojo' } })
    fireEvent.click(screen.getByLabelText('Nuevo'))
    fireEvent.click(screen.getByLabelText('Usado'))

    expect(ref.current?.collect()).toEqual({
      ok: true,
      attributes: {
        note: 'hola',
        width: 12,
        weight: 1.5,
        ready: true,
        color: 'rojo',
        tags: ['nuevo', 'usado'],
      },
    })
  })
})

describe('ListingAttributeFilters', () => {
  const filterDefs = definitions.map((item) =>
    item.type === 'text' ? item : { ...item, filterable: true },
  )

  it('writes the selected option to attr_<key> and skips text fields', () => {
    const onChange = vi.fn()
    render(
      <SiteSettingsProvider settings={on}>
        <ListingAttributeFilters
          definitions={filterDefs}
          searchParams={new URLSearchParams()}
          onChange={onChange}
        />
      </SiteSettingsProvider>,
    )

    expect(screen.queryByText('Nota')).not.toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: 'Rojo' }))
    expect(onChange).toHaveBeenCalledWith({ attr_color: 'rojo' })

    fireEvent.change(screen.getByRole('combobox', { name: 'Listo' }), { target: { value: 'true' } })
    expect(onChange).toHaveBeenCalledWith({ attr_ready: 'true' })
  })

  it('fetches definitions when the module is on and none were provided', async () => {
    const fetchMock = vi.fn(async () => jsonResponse(filterDefs))
    vi.stubGlobal('fetch', fetchMock)

    render(
      <SiteSettingsProvider settings={on}>
        <ListingAttributeFilters searchParams={new URLSearchParams()} onChange={() => {}} />
      </SiteSettingsProvider>,
    )

    expect(await screen.findByRole('button', { name: 'Rojo' })).toBeInTheDocument()
    expect(String(fetchMock.mock.calls[0][0])).toContain('/api/classifieds/attributes')
  })
})
