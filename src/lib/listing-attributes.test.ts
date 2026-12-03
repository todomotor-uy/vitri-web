import { describe, expect, it, vi } from 'vitest'
import {
  attributeFilterPatch,
  attributeFilterValueFromParams,
  attributeQueryForApi,
  fetchListingAttributeDefinitions,
  formatListingAttributeRows,
  loadListingAttributes,
  readAttributeQuery,
  serializeListingAttributes,
  type ListingAttributeDefinition,
} from './listing-attributes'

function def(partial: ListingAttributeDefinition): ListingAttributeDefinition {
  return partial
}

const note = def({ key: 'note', label: 'Nota', type: 'text' })
const width = def({ key: 'width', label: 'Ancho', type: 'integer', unit: 'cm', min: 1, max: 500 })
const weight = def({ key: 'weight', label: 'Peso', type: 'number', unit: 'kg' })
const ready = def({ key: 'ready', label: 'Listo', type: 'boolean' })
const color = def({
  key: 'color',
  label: 'Color',
  type: 'select',
  options: [
    { value: 'rojo', label: 'Rojo' },
    { value: 'azul', label: 'Azul' },
  ],
})
const tags = def({
  key: 'tags',
  label: 'Etiquetas',
  type: 'multiselect',
  options: [
    { value: 'nuevo', label: 'Nuevo' },
    { value: 'usado', label: 'Usado' },
  ],
})

describe('loadListingAttributes', () => {
  it('does not fetch when the module is off', async () => {
    const fetcher = vi.fn(async () => [note])
    await expect(loadListingAttributes(false, 'other', fetcher)).resolves.toEqual([])
    expect(fetcher).not.toHaveBeenCalled()
  })

  it('fetches the category when the module is on', async () => {
    const fetcher = vi.fn(async () => [note])
    await expect(loadListingAttributes(true, 'other', fetcher)).resolves.toEqual([note])
    expect(fetcher).toHaveBeenCalledWith('other')
  })
})

describe('fetchListingAttributeDefinitions', () => {
  it('requests GET /api/classifieds/attributes', async () => {
    const fetchMock = vi.fn(async () => ({
      ok: true,
      json: async () => ({
        data: [
          // Public payload: no position/order field. Array order is position, then key.
          { key: 'width', label: 'Ancho', type: 'integer', unit: 'cm', min: 1, max: 500, categoryKeys: [], required: false, filterable: true },
          { key: 'note', label: 'Nota', type: 'text', categoryKeys: [], required: false, filterable: false },
          { key: 'Bad Key', label: 'No', type: 'text' },
          { key: 'area_min', label: 'No', type: 'number' },
        ],
      }),
    }))
    vi.stubGlobal('fetch', fetchMock)

    const rows = await fetchListingAttributeDefinitions('other')
    expect(rows.map((row) => row.key)).toEqual(['width', 'note'])
    expect(rows[1]).toMatchObject({ key: 'note', label: 'Nota', type: 'text', categoryKeys: [], required: false, filterable: false })
    expect(rows[1].unit).toBeNull()
    expect(rows[0]).toMatchObject({ key: 'width', type: 'integer', unit: 'cm', min: 1, max: 500, filterable: true })
    const url = String(fetchMock.mock.calls[0][0])
    expect(url).toContain('/api/classifieds/attributes?category=other')

    vi.unstubAllGlobals()
  })
})

describe('serializeListingAttributes', () => {
  const all = [note, width, weight, ready, color, tags]

  it('serializes every field type into the attributes payload', () => {
    const result = serializeListingAttributes(
      all,
      {
        note: '  hola  ',
        width: '12',
        weight: '1.5',
        ready: true,
        color: 'Rojo',
        tags: ['Usado', 'Nuevo', 'nuevo'],
      },
      'create',
    )
    expect(result).toEqual({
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

  it('omits empty optional fields on create and keeps an explicit false', () => {
    const result = serializeListingAttributes(all, { ready: false }, 'create')
    expect(result).toEqual({ ok: true, attributes: { ready: false } })
  })

  it('rejects missing required fields, fractions and out-of-range numbers in Spanish', () => {
    expect(serializeListingAttributes([{ ...note, required: true }], { note: '  ' }, 'create')).toEqual({
      ok: false,
      errors: { note: 'Completá este campo.' },
    })
    expect(serializeListingAttributes([{ ...color, required: true }], { color: '' }, 'create')).toEqual({
      ok: false,
      errors: { color: 'Elegí una opción.' },
    })
    expect(serializeListingAttributes([width], { width: '1.5' }, 'create')).toEqual({
      ok: false,
      errors: { width: 'Ingresá un número entero.' },
    })
    expect(serializeListingAttributes([width], { width: '900' }, 'create')).toEqual({
      ok: false,
      errors: { width: 'Tiene que estar entre 1 y 500.' },
    })
    expect(serializeListingAttributes([note], { note: 'a'.repeat(201) }, 'create')).toEqual({
      ok: false,
      errors: { note: 'Máximo 200 caracteres.' },
    })
  })

  it('sends null to clear a value on update, and omits attributes when nothing changed', () => {
    expect(
      serializeListingAttributes([note], { note: '' }, 'update', { initial: { note: 'hola' } }),
    ).toEqual({ ok: true, attributes: { note: null } })

    expect(
      serializeListingAttributes([note], { note: 'hola' }, 'update', { initial: { note: 'hola' } }),
    ).toEqual({ ok: true })
  })

  it('enforces required fields on update only when the category changed', () => {
    const required = { ...note, required: true }
    expect(
      serializeListingAttributes([required], { note: '' }, 'update', { initial: {} }),
    ).toEqual({ ok: true })

    expect(
      serializeListingAttributes([required], { note: '' }, 'update', {
        initial: {},
        categoryChanged: true,
      }),
    ).toEqual({ ok: false, errors: { note: 'Completá este campo.' } })
  })
})

describe('attribute filter query params', () => {
  it('maps filter state to attr_* params and back', () => {
    expect(attributeFilterPatch(width, { min: '10', max: ' 20 ' })).toEqual({
      attr_width_min: '10',
      attr_width_max: '20',
    })
    expect(attributeFilterPatch(width, { min: ' ', max: '' })).toEqual({
      attr_width_min: null,
      attr_width_max: null,
    })
    expect(attributeFilterPatch(color, { values: ['Rojo', 'azul', 'rojo'] })).toEqual({
      attr_color: 'azul,rojo',
    })
    expect(attributeFilterPatch(ready, { values: ['true'] })).toEqual({ attr_ready: 'true' })
    expect(attributeFilterPatch(ready, { values: [] })).toEqual({ attr_ready: null })
    expect(attributeFilterPatch({ ...note, filterable: true }, { values: ['x'] })).toEqual({
      attr_note: null,
    })

    const params = new URLSearchParams({
      attr_width_min: '10',
      attr_width_max: '20',
      attr_color: 'azul,rojo',
      attr_ready: 'false',
    })
    expect(attributeFilterValueFromParams(width, params)).toEqual({ values: [], min: '10', max: '20' })
    expect(attributeFilterValueFromParams(color, params).values).toEqual(['azul', 'rojo'])
    expect(attributeFilterValueFromParams(ready, params).values).toEqual(['false'])
  })

  it('keeps only well-formed attr_* params', () => {
    expect(
      readAttributeQuery({
        q: 'auto',
        category: 'other',
        attr_width_min: '10',
        attr_width_max: '20',
        attr_: 'x',
        attr_Bad: '1',
        attr_color: '',
      }),
    ).toEqual({
      attr_width_min: '10',
      attr_width_max: '20',
    })
  })

  it('forwards only values the list handler accepts', () => {
    const defs = [
      { ...width, filterable: true },
      { ...weight, filterable: true },
      { ...ready, filterable: true },
      { ...color, filterable: true },
      { ...note, filterable: true },
    ]
    expect(
      attributeQueryForApi(
        {
          attr_width_min: '10',
          attr_width_max: '1.5',
          attr_weight_min: '1.5',
          attr_ready: 'yes',
          attr_color: 'rojo,nope',
          attr_note: 'hola',
          q: 'auto',
        },
        defs,
      ),
    ).toEqual({
      attr_width_min: '10',
      attr_weight_min: '1.5',
      attr_color: 'rojo',
    })

    const many = Array.from({ length: 11 }, (_, i) => ({
      key: `n${i}`,
      label: `N${i}`,
      type: 'integer' as const,
      filterable: true,
    }))
    const params = Object.fromEntries(many.map((def) => [`attr_${def.key}_min`, '1']))
    const forwarded = attributeQueryForApi(params, many)
    expect(Object.keys(forwarded)).toHaveLength(10)
    expect(forwarded).not.toHaveProperty('attr_n10_min')
  })
})

describe('formatListingAttributeRows', () => {
  it('shows the label, the value and the unit', () => {
    expect(
      formatListingAttributeRows([width, ready, color, note], {
        width: 1200,
        ready: false,
        color: 'rojo',
        note: 'hola',
      }),
    ).toEqual([
      { key: 'width', label: 'Ancho', value: '1.200 cm' },
      { key: 'ready', label: 'Listo', value: 'No' },
      { key: 'color', label: 'Color', value: 'Rojo' },
      { key: 'note', label: 'Nota', value: 'hola' },
    ])
  })
})
