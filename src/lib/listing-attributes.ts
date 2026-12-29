/**
 * Listing attributes: definitions the site configures, rendered on the form,
 * the listing and the search filters.
 *
 * Everything here is inert unless the site's modules include
 * `listing_attributes`. `loadListingAttributes` does not call the network
 * otherwise, and the components that use this module render nothing.
 *
 * Contract confirmed against vitri-api main (ba239527), handler
 * publicAttributeDefinition and openapi ListingAttributeDefinition:
 *   GET /api/classifieds/attributes?category=<key>
 *     -> { data: [{ key, label, type, unit?, options?, min?, max?, categoryKeys, required, filterable }] }
 *   The public payload has no order field. The API returns the array already
 *   sorted by position, then key. `categoryKeys: []` means every category.
 *   `unit`, `options`, `min` and `max` are omitted when empty.
 *   Types: text, integer, number, boolean, select, multiselect.
 *   POST/PATCH body field `attributes` (null removes a key on update).
 *   GET /api/classifieds: `attr_<key>`, plus `attr_<key>_min` / `attr_<key>_max`
 *   for integer and number. At most 10 definitions per request; a bad value
 *   is a 400, so the index only forwards values the handler accepts.
 * The site's modules, including `listing_attributes` once enabled, come from
 * GET /api/meta/tenant (`modules`).
 */
import { formatNumber } from '@/lib/format'
import { tenantHeader } from '@/lib/tenant'
import { serverFetch } from '@/lib/server-fetch'

const API_URL = process.env.NEXT_PUBLIC_API_URL || 'https://api.todomotor.uy'
const COUNTRY = process.env.NEXT_PUBLIC_COUNTRY || 'uy'

export const LISTING_ATTRIBUTES_MODULE = 'listing_attributes' as const

const ATTRIBUTE_TYPES = ['text', 'integer', 'number', 'boolean', 'select', 'multiselect'] as const

export type ListingAttributeType = (typeof ATTRIBUTE_TYPES)[number]

export interface ListingAttributeOption {
  value: string
  label: string
}

export interface ListingAttributeDefinition {
  key: string
  label: string
  type: ListingAttributeType
  unit?: string | null
  options?: ListingAttributeOption[] | null
  min?: number | null
  max?: number | null
  categoryKeys?: string[] | null
  required?: boolean
  filterable?: boolean
}

/** What the form holds before it is validated and sent. */
export type AttributeDraftValue = string | boolean | string[]

export type AttributeDraft = Record<string, AttributeDraftValue>

export type AttributePayload = Record<string, string | number | boolean | string[] | null>

export type AttributeSerializeResult =
  | { ok: true; attributes?: AttributePayload }
  | { ok: false; errors: Record<string, string> }

const KEY_RE = /^[a-z][a-z0-9_]{0,39}$/
const OPTION_RE = /^[a-z0-9][a-z0-9_-]{0,39}$/
const TEXT_MAX = 200
const MULTI_MAX = 20
/** Matches vitri-api maxAttributeFilters. One definition counts once, min and max together. */
const MAX_ATTRIBUTE_FILTERS = 10

export type AttributeFetcher = (
  category?: string,
  signal?: AbortSignal,
) => Promise<ListingAttributeDefinition[]>

function isType(value: unknown): value is ListingAttributeType {
  return typeof value === 'string' && (ATTRIBUTE_TYPES as readonly string[]).includes(value)
}

function parseDefinition(raw: unknown): ListingAttributeDefinition | null {
  if (!raw || typeof raw !== 'object') return null
  const row = raw as Record<string, unknown>
  if (typeof row.key !== 'string' || !KEY_RE.test(row.key)) return null
  if (row.key.endsWith('_min') || row.key.endsWith('_max')) return null
  if (typeof row.label !== 'string' || row.label.trim() === '') return null
  if (!isType(row.type)) return null

  const options = Array.isArray(row.options)
    ? row.options.flatMap((option) => {
        if (!option || typeof option !== 'object') return []
        const item = option as Record<string, unknown>
        if (typeof item.value !== 'string' || typeof item.label !== 'string') return []
        return [{ value: item.value, label: item.label }]
      })
    : null

  const categoryKeys = Array.isArray(row.categoryKeys)
    ? row.categoryKeys.filter((key): key is string => typeof key === 'string')
    : null

  return {
    key: row.key,
    label: row.label,
    type: row.type,
    unit: typeof row.unit === 'string' ? row.unit : null,
    options,
    min: typeof row.min === 'number' ? row.min : null,
    max: typeof row.max === 'number' ? row.max : null,
    categoryKeys,
    required: row.required === true,
    filterable: row.filterable === true,
  }
}

/**
 * Active definitions for the site. Pass `category` to keep only the ones that
 * apply to it. Throws when the response is not ok; callers that must not take
 * the page down catch it.
 */
export async function fetchListingAttributeDefinitions(
  category?: string,
  signal?: AbortSignal,
): Promise<ListingAttributeDefinition[]> {
  const search = new URLSearchParams()
  if (category) search.set('category', category)
  const qs = search.toString()
  const response = await serverFetch(`${API_URL}/api/classifieds/attributes${qs ? `?${qs}` : ''}`, {
    headers: { 'X-Country': COUNTRY, ...tenantHeader() },
    cache: 'no-store',
    signal,
  })
  if (!response.ok) {
    throw new Error(`attributes ${response.status}`)
  }
  const body = (await response.json()) as { data?: unknown }
  if (!Array.isArray(body?.data)) return []
  return body.data.flatMap((row) => {
    const parsed = parseDefinition(row)
    return parsed ? [parsed] : []
  })
}

/**
 * The only way the pages load definitions. When the module is off this returns
 * [] and does not call `fetcher`, so no attribute request leaves the browser
 * or the server.
 */
export async function loadListingAttributes(
  enabled: boolean,
  category?: string,
  fetcher: AttributeFetcher = fetchListingAttributeDefinitions,
): Promise<ListingAttributeDefinition[]> {
  if (!enabled) return []
  return fetcher(category)
}

export function appliesToCategory(def: ListingAttributeDefinition, category?: string): boolean {
  if (!category) return true
  const keys = def.categoryKeys
  if (!keys || keys.length === 0) return true
  return keys.includes(category)
}

/** Definitions a filter rail should offer for the category currently selected. */
export function filterableDefinitions(
  defs: ListingAttributeDefinition[],
  category?: string,
): ListingAttributeDefinition[] {
  return defs.filter(
    (def) => def.filterable === true && def.type !== 'text' && appliesToCategory(def, category),
  )
}

function optionValue(value: string): string {
  return value.trim().toLowerCase()
}

function matchingOption(
  def: ListingAttributeDefinition,
  value: string,
): ListingAttributeOption | undefined {
  const wanted = optionValue(value)
  if (!OPTION_RE.test(wanted)) return undefined
  return def.options?.find((option) => option.value.trim().toLowerCase() === wanted)
}

function boundsMessage(value: number, min?: number | null, max?: number | null): string | null {
  const below = min != null && value < min
  const above = max != null && value > max
  if (below && above) return `Tiene que estar entre ${min} y ${max}.`
  if (min != null && max != null && (below || above)) return `Tiene que estar entre ${min} y ${max}.`
  if (below) return `Tiene que ser como mínimo ${min}.`
  if (above) return `Tiene que ser como máximo ${max}.`
  return null
}

function numberFromDraft(value: AttributeDraftValue | undefined): string {
  if (typeof value === 'number') return String(value)
  if (typeof value === 'string') return value.trim()
  return ''
}

interface BuiltAttribute {
  value: string | number | boolean | string[] | null
  error?: string
}

function buildOne(
  def: ListingAttributeDefinition,
  draft: AttributeDraft,
  mode: 'create' | 'update',
): BuiltAttribute {
  const current = draft[def.key]

  if (def.type === 'boolean') {
    return { value: current === true }
  }

  if (def.type === 'text') {
    const text = typeof current === 'string' ? current.trim() : ''
    if (!text) {
      if (def.required && mode === 'create') return { value: null, error: 'Completá este campo.' }
      return { value: null }
    }
    if (text.length > TEXT_MAX) return { value: null, error: 'Máximo 200 caracteres.' }
    return { value: text }
  }

  if (def.type === 'integer' || def.type === 'number') {
    const raw = numberFromDraft(current)
    if (!raw) {
      if (def.required && mode === 'create') return { value: null, error: 'Completá este campo.' }
      return { value: null }
    }
    const parsed = Number(raw)
    const integral = Number.isFinite(parsed) && Number.isInteger(parsed) && Math.abs(parsed) <= Number.MAX_SAFE_INTEGER
    if (def.type === 'integer' && !integral) return { value: null, error: 'Ingresá un número entero.' }
    if (def.type === 'number' && !Number.isFinite(parsed)) return { value: null, error: 'Ingresá un número.' }
    const bounds = boundsMessage(parsed, def.min, def.max)
    if (bounds) return { value: null, error: bounds }
    return { value: parsed }
  }

  if (def.type === 'select') {
    const raw = typeof current === 'string' ? current : ''
    if (!raw.trim()) {
      if (def.required && mode === 'create') return { value: null, error: 'Elegí una opción.' }
      return { value: null }
    }
    const option = matchingOption(def, raw)
    if (!option) return { value: null, error: 'Elegí una opción de la lista.' }
    return { value: option.value }
  }

  const selected = Array.isArray(current) ? current : []
  const unique = [...new Set(selected.map((item) => optionValue(String(item))).filter(Boolean))]
  if (unique.length === 0) {
    if (def.required && mode === 'create') return { value: null, error: 'Elegí al menos una opción.' }
    return { value: null }
  }
  if (unique.length > MULTI_MAX) return { value: null, error: 'Máximo 20 opciones.' }
  const canonical: string[] = []
  for (const value of unique) {
    const option = matchingOption(def, value)
    if (!option) return { value: null, error: 'Hay una opción que no corresponde.' }
    canonical.push(option.value)
  }
  canonical.sort()
  return { value: canonical }
}

function valuesEqual(left: unknown, right: string | number | boolean | string[] | null): boolean {
  const absent = left === undefined || left === null || left === ''
  if (right === null) return absent || (Array.isArray(left) && left.length === 0)
  if (typeof right === 'boolean') {
    if (right === false && absent) return true
    return left === right
  }
  if (typeof right === 'number') return typeof left === 'number' && left === right
  if (typeof right === 'string') return left === right
  if (!Array.isArray(left) || left.length !== right.length) return false
  const sorted = left.map((item) => String(item)).sort()
  return sorted.every((item, index) => item === right[index])
}

/**
 * Turns the form draft into the `attributes` object the API expects.
 *
 * On update, an unchanged draft (and a category that did not change) produces
 * no `attributes` key, so a listing from before the module existed can still
 * be edited. A null value removes that key. Empty optional fields are omitted
 * on create.
 */
export function serializeListingAttributes(
  defs: ListingAttributeDefinition[],
  draft: AttributeDraft,
  mode: 'create' | 'update',
  options?: { initial?: Record<string, unknown> | null; categoryChanged?: boolean },
): AttributeSerializeResult {
  const errors: Record<string, string> = {}
  const payload: AttributePayload = {}
  let changed = options?.categoryChanged === true

  for (const def of defs) {
    const built = buildOne(def, draft, mode)
    if (built.error) errors[def.key] = built.error
    payload[def.key] = built.value
    if (!valuesEqual(options?.initial?.[def.key], built.value)) changed = true
  }

  // An edit that does not touch attributes, and does not move category, must
  // not send the key: the API only enforces `required` once attributes are
  // present or the category changes.
  if (mode === 'update' && !changed && Object.keys(errors).length === 0) return { ok: true }

  if (mode === 'update') {
    for (const def of defs) {
      if (!def.required || errors[def.key]) continue
      const value = payload[def.key]
      const empty = value === null || (Array.isArray(value) && value.length === 0)
      if (!empty) continue
      errors[def.key] =
        def.type === 'select'
          ? 'Elegí una opción.'
          : def.type === 'multiselect'
            ? 'Elegí al menos una opción.'
            : 'Completá este campo.'
    }
  }

  if (Object.keys(errors).length > 0) return { ok: false, errors }

  if (mode === 'create') {
    const attributes: AttributePayload = {}
    for (const [key, value] of Object.entries(payload)) {
      if (value !== null) attributes[key] = value
    }
    if (Object.keys(attributes).length === 0) return { ok: true }
    return { ok: true, attributes }
  }

  // Reaching this point means a value changed or the category changed, so the
  // nulls have to be sent: that is how a cleared field is removed.
  return { ok: true, attributes: payload }
}

/** Draft state for a definition list, prefilled from a stored attribute map. */
export function draftFromStored(
  defs: ListingAttributeDefinition[],
  stored?: Record<string, unknown> | null,
): AttributeDraft {
  const draft: AttributeDraft = {}
  for (const def of defs) {
    const value = stored?.[def.key]
    if (def.type === 'boolean') {
      draft[def.key] = value === true
    } else if (def.type === 'multiselect') {
      draft[def.key] = Array.isArray(value) ? value.map((item) => String(item)) : []
    } else if (def.type === 'integer' || def.type === 'number') {
      draft[def.key] = typeof value === 'number' ? String(value) : ''
    } else {
      draft[def.key] = typeof value === 'string' ? value : ''
    }
  }
  return draft
}

export interface AttributeFilterInput {
  values?: string[]
  min?: string
  max?: string
}

export interface AttributeFilterValue {
  values: string[]
  min: string
  max: string
}

/**
 * Maps one filter control to the query params the API reads.
 * `null` deletes the param so a cleared filter disappears from the shareable URL.
 */
export function attributeFilterPatch(
  def: ListingAttributeDefinition,
  input: AttributeFilterInput,
): Record<string, string | null> {
  // Text is never filterable. Drop the param rather than invent an equality filter.
  if (def.type === 'text') return { [`attr_${def.key}`]: null }
  if (def.type === 'integer' || def.type === 'number') {
    return {
      [`attr_${def.key}_min`]: input.min?.trim() || null,
      [`attr_${def.key}_max`]: input.max?.trim() || null,
    }
  }
  if (def.type === 'boolean') {
    const value = input.values?.[0]
    return { [`attr_${def.key}`]: value === 'true' || value === 'false' ? value : null }
  }
  const values = [
    ...new Set((input.values ?? []).map((value) => optionValue(value)).filter((value) => OPTION_RE.test(value))),
  ]
    .sort()
    .slice(0, MULTI_MAX)
  return { [`attr_${def.key}`]: values.length > 0 ? values.join(',') : null }
}

export function attributeFilterValueFromParams(
  def: ListingAttributeDefinition,
  params: { get(name: string): string | null },
): AttributeFilterValue {
  if (def.type === 'integer' || def.type === 'number') {
    return {
      values: [],
      min: params.get(`attr_${def.key}_min`) ?? '',
      max: params.get(`attr_${def.key}_max`) ?? '',
    }
  }
  const raw = params.get(`attr_${def.key}`) ?? ''
  if (def.type === 'boolean') {
    return { values: raw === 'true' || raw === 'false' ? [raw] : [], min: '', max: '' }
  }
  return {
    values: raw
      .split(',')
      .map((value) => optionValue(value))
      .filter((value) => OPTION_RE.test(value)),
    min: '',
    max: '',
  }
}

const ATTR_PARAM_RE = /^attr_[a-z][a-z0-9_]{0,43}$/

function attributeParamKey(name: string): { key: string; part: 'eq' | 'min' | 'max' } | null {
  if (!name.startsWith('attr_') || !ATTR_PARAM_RE.test(name)) return null
  let rest = name.slice('attr_'.length)
  let part: 'eq' | 'min' | 'max' = 'eq'
  if (rest.endsWith('_min')) {
    part = 'min'
    rest = rest.slice(0, -'_min'.length)
  } else if (rest.endsWith('_max')) {
    part = 'max'
    rest = rest.slice(0, -'_max'.length)
  }
  if (!KEY_RE.test(rest)) return null
  return { key: rest, part }
}

/**
 * `attr_*` params present in a URL. Anything else is dropped. Callers must
 * skip this entirely when the module is off.
 */
export function readAttributeQuery(source: object): Record<string, string> {
  const query: Record<string, string> = {}
  for (const [key, raw] of Object.entries(source)) {
    const parsed = attributeParamKey(key)
    if (!parsed) continue
    const value = Array.isArray(raw) ? raw[0] : raw
    if (typeof value !== 'string' || value.trim() === '') continue
    query[key] = value
  }
  return query
}

function isIntegralParam(raw: string): boolean {
  const value = raw.trim()
  if (!/^-?\d+$/.test(value)) return false
  const parsed = Number(value)
  return Number.isSafeInteger(parsed)
}

function isFiniteParam(raw: string): boolean {
  const value = raw.trim()
  if (value === '' || /[eE]/.test(value)) return false
  return Number.isFinite(Number(value))
}

/**
 * The attr_* params safe to send to GET /api/classifieds.
 *
 * The handler returns 400 for a boolean that is not true/false, an integer
 * that is not a whole number, or more than 10 definitions. Unknown names and
 * text are ignored there; this drops them too so a shared link cannot take
 * the index down. Definitions stay in the order the attributes endpoint
 * returned (position, then key).
 */
export function attributeQueryForApi(
  source: object,
  defs: ListingAttributeDefinition[],
): Record<string, string> {
  const raw = readAttributeQuery(source)
  const reader = { get: (name: string) => raw[name] ?? null }
  const query: Record<string, string> = {}
  let used = 0
  for (const def of defs) {
    if (used >= MAX_ATTRIBUTE_FILTERS) break
    if (!def.filterable || def.type === 'text') continue
    if (def.type === 'integer' || def.type === 'number') {
      const accept = def.type === 'integer' ? isIntegralParam : isFiniteParam
      const eq = raw[`attr_${def.key}`]
      const min = raw[`attr_${def.key}_min`]
      const max = raw[`attr_${def.key}_max`]
      const keepEq = eq && accept(eq) ? eq.trim() : ''
      const keepMin = min && accept(min) ? min.trim() : ''
      const keepMax = max && accept(max) ? max.trim() : ''
      if (!keepEq && !keepMin && !keepMax) continue
      used += 1
      if (keepEq) query[`attr_${def.key}`] = keepEq
      if (keepMin) query[`attr_${def.key}_min`] = keepMin
      if (keepMax) query[`attr_${def.key}_max`] = keepMax
      continue
    }
    if (def.type === 'boolean') {
      const value = raw[`attr_${def.key}`]?.trim().toLowerCase()
      if (value !== 'true' && value !== 'false') continue
      used += 1
      query[`attr_${def.key}`] = value
      continue
    }
    const allowed = new Set((def.options ?? []).map((option) => option.value.trim().toLowerCase()))
    const values = attributeFilterValueFromParams(def, reader).values.filter((value) => allowed.has(value)).slice(0, MULTI_MAX)
    if (values.length === 0) continue
    used += 1
    query[`attr_${def.key}`] = values.join(',')
  }
  return query
}

export interface AttributeFilterChip {
  key: string
  label: string
  clear: Record<string, null>
}

function optionLabel(def: ListingAttributeDefinition, value: string): string {
  return def.options?.find((option) => option.value === value)?.label ?? value
}

function rangeChipLabel(def: ListingAttributeDefinition, min: string, max: string): string {
  const unit = def.unit?.trim()
  const withUnit = (value: string) => (unit ? `${value} ${unit}` : value)
  if (min && max) return `${def.label}: ${withUnit(min)}–${withUnit(max)}`
  if (min) return `${def.label}: desde ${withUnit(min)}`
  return `${def.label}: hasta ${withUnit(max)}`
}

/** Chips for the attribute filters currently in the URL. */
export function attributeFilterChips(
  params: { get(name: string): string | null },
  defs: ListingAttributeDefinition[],
): AttributeFilterChip[] {
  const chips: AttributeFilterChip[] = []
  for (const def of defs) {
    if (!def.filterable || def.type === 'text') continue
    if (def.type === 'integer' || def.type === 'number') {
      const { min, max } = attributeFilterValueFromParams(def, params)
      if (!min && !max) continue
      chips.push({
        key: def.key,
        label: rangeChipLabel(def, min, max),
        clear: { [`attr_${def.key}_min`]: null, [`attr_${def.key}_max`]: null },
      })
      continue
    }
    const { values } = attributeFilterValueFromParams(def, params)
    if (values.length === 0) continue
    const label =
      def.type === 'boolean'
        ? `${def.label}: ${values[0] === 'true' ? 'Sí' : 'No'}`
        : `${def.label}: ${values.map((value) => optionLabel(def, value)).join(', ')}`
    chips.push({ key: def.key, label, clear: { [`attr_${def.key}`]: null } })
  }
  return chips
}

export interface AttributeDisplayRow {
  key: string
  label: string
  value: string
}

function formatNumeric(value: number, unit?: string | null): string {
  const suffix = unit?.trim()
  return suffix ? `${formatNumber(value)} ${suffix}` : formatNumber(value)
}

/** Label, value and unit for the listing page. Skips empty and unknown keys. */
export function formatListingAttributeRows(
  defs: ListingAttributeDefinition[],
  attributes?: Record<string, unknown> | null,
): AttributeDisplayRow[] {
  if (!attributes) return []
  const rows: AttributeDisplayRow[] = []
  for (const def of defs) {
    const value = attributes[def.key]
    if (value == null || value === '') continue
    if (def.type === 'boolean') {
      if (typeof value !== 'boolean') continue
      rows.push({ key: def.key, label: def.label, value: value ? 'Sí' : 'No' })
      continue
    }
    if (def.type === 'integer' || def.type === 'number') {
      if (typeof value !== 'number' || !Number.isFinite(value)) continue
      rows.push({ key: def.key, label: def.label, value: formatNumeric(value, def.unit) })
      continue
    }
    if (def.type === 'text') {
      if (typeof value !== 'string' || value.trim() === '') continue
      rows.push({ key: def.key, label: def.label, value: value })
      continue
    }
    if (def.type === 'select') {
      if (typeof value !== 'string' || value.trim() === '') continue
      rows.push({ key: def.key, label: def.label, value: optionLabel(def, value) })
      continue
    }
    if (!Array.isArray(value) || value.length === 0) continue
    const labels = value.map((item) => optionLabel(def, String(item)))
    rows.push({ key: def.key, label: def.label, value: labels.join(', ') })
  }
  return rows
}
