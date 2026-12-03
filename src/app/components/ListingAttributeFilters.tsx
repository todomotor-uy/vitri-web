'use client'

import { useEffect, useMemo, useRef, useState } from 'react'
import {
  attributeFilterPatch,
  attributeFilterValueFromParams,
  fetchListingAttributeDefinitions,
  filterableDefinitions,
  type ListingAttributeDefinition,
} from '@/lib/listing-attributes'
import { useModule } from './SiteSettingsProvider'
import { Select } from './ui/Select'

const TYPING_DEBOUNCE_MS = 500

type QueryReader = { get(name: string): string | null; toString(): string }

/**
 * Filter controls for the site's filterable attributes.
 *
 * Renders nothing and performs no request when `listing_attributes` is off.
 * Pass `definitions` from the server render of /clasificados so the controls
 * are in the first paint; without them, and only with the module on, this
 * fetches the same endpoint itself.
 */
export default function ListingAttributeFilters({
  definitions,
  searchParams,
  category,
  onChange,
}: {
  definitions?: ListingAttributeDefinition[]
  searchParams: QueryReader
  category?: string
  onChange: (updates: Record<string, string | null>) => void
}) {
  const enabled = useModule('listing_attributes')
  const [fetched, setFetched] = useState<ListingAttributeDefinition[] | null>(null)

  useEffect(() => {
    if (!enabled || definitions) return
    const controller = new AbortController()
    fetchListingAttributeDefinitions(undefined, controller.signal)
      .then((rows) => {
        if (!controller.signal.aborted) setFetched(rows)
      })
      .catch(() => {
        if (!controller.signal.aborted) setFetched([])
      })
    return () => controller.abort()
  }, [enabled, definitions])

  const source = definitions ?? fetched
  const defs = useMemo(
    () => filterableDefinitions(source ?? [], category),
    [source, category],
  )
  const urlKey = defs
    .filter((def) => def.type === 'integer' || def.type === 'number')
    .map((def) => {
      const value = attributeFilterValueFromParams(def, searchParams)
      return `${def.key}:${value.min}:${value.max}`
    })
    .join('|')

  const [ranges, setRanges] = useState<Record<string, { min: string; max: string }>>(() =>
    readRanges(defs, searchParams),
  )
  const [prevUrlKey, setPrevUrlKey] = useState(urlKey)
  if (prevUrlKey !== urlKey) {
    setPrevUrlKey(urlKey)
    setRanges(readRanges(defs, searchParams))
  }

  const isInitialMount = useRef(true)
  useEffect(() => {
    if (!enabled) return
    if (isInitialMount.current) {
      isInitialMount.current = false
      return
    }
    const numeric = defs.filter((def) => def.type === 'integer' || def.type === 'number')
    const typed = numeric.map((def) => `${def.key}:${ranges[def.key]?.min ?? ''}:${ranges[def.key]?.max ?? ''}`).join('|')
    if (typed === urlKey) return
    const timeout = setTimeout(() => {
      const updates: Record<string, string | null> = {}
      for (const def of numeric) {
        Object.assign(updates, attributeFilterPatch(def, ranges[def.key] ?? { min: '', max: '' }))
      }
      onChange(updates)
    }, TYPING_DEBOUNCE_MS)
    return () => clearTimeout(timeout)
  }, [enabled, defs, ranges, urlKey, onChange])

  if (!enabled || defs.length === 0) return null

  return (
    <>
      {defs.map((def) => (
        <AttributeFilter
          key={def.key}
          def={def}
          searchParams={searchParams}
          range={ranges[def.key] ?? { min: '', max: '' }}
          onRange={(next) => setRanges((prev) => ({ ...prev, [def.key]: next }))}
          onChange={onChange}
        />
      ))}
    </>
  )
}

function readRanges(
  defs: ListingAttributeDefinition[],
  searchParams: QueryReader,
): Record<string, { min: string; max: string }> {
  const ranges: Record<string, { min: string; max: string }> = {}
  for (const def of defs) {
    if (def.type !== 'integer' && def.type !== 'number') continue
    const value = attributeFilterValueFromParams(def, searchParams)
    ranges[def.key] = { min: value.min, max: value.max }
  }
  return ranges
}

function heading(def: ListingAttributeDefinition): string {
  const unit = def.unit?.trim()
  return unit ? `${def.label} (${unit})` : def.label
}

function AttributeFilter({
  def,
  searchParams,
  range,
  onRange,
  onChange,
}: {
  def: ListingAttributeDefinition
  searchParams: QueryReader
  range: { min: string; max: string }
  onRange: (next: { min: string; max: string }) => void
  onChange: (updates: Record<string, string | null>) => void
}) {
  if (def.type === 'integer' || def.type === 'number') {
    return (
      <div className="fgroup">
        <h4>{heading(def)}</h4>
        <div className="fprice">
          <input
            type="number"
            aria-label={`${def.label} desde`}
            value={range.min}
            min={def.min ?? undefined}
            max={def.max ?? undefined}
            step={def.type === 'integer' ? '1' : 'any'}
            placeholder="Desde"
            onChange={(event) => onRange({ ...range, min: event.target.value })}
          />
          <span>—</span>
          <input
            type="number"
            aria-label={`${def.label} hasta`}
            value={range.max}
            min={def.min ?? undefined}
            max={def.max ?? undefined}
            step={def.type === 'integer' ? '1' : 'any'}
            placeholder="Hasta"
            onChange={(event) => onRange({ ...range, max: event.target.value })}
          />
        </div>
      </div>
    )
  }

  if (def.type === 'boolean') {
    const current = attributeFilterValueFromParams(def, searchParams).values[0] ?? ''
    return (
      <div className="fgroup">
        <h4>{def.label}</h4>
        <Select
          size="sm"
          aria-label={def.label}
          value={current}
          placeholder="Cualquiera"
          options={[
            { value: 'true', label: 'Sí' },
            { value: 'false', label: 'No' },
          ]}
          onChange={(event) => onChange(attributeFilterPatch(def, { values: event.target.value ? [event.target.value] : [] }))}
        />
      </div>
    )
  }

  const selected = attributeFilterValueFromParams(def, searchParams).values
  return (
    <div className="fgroup">
      <h4>{def.label}</h4>
      <div className="fcat">
        {(def.options ?? []).map((option) => {
          const on = selected.includes(option.value.toLowerCase())
          const next = on
            ? selected.filter((value) => value !== option.value.toLowerCase())
            : [...selected, option.value]
          return (
            <button
              key={option.value}
              type="button"
              className={on ? 'on' : ''}
              aria-pressed={on}
              onClick={() => onChange(attributeFilterPatch(def, { values: next }))}
            >
              {option.label}
            </button>
          )
        })}
      </div>
    </div>
  )
}
