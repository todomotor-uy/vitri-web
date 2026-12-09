'use client'

import { useEffect, useImperativeHandle, useMemo, useState } from 'react'
import {
  draftFromStored,
  fetchListingAttributeDefinitions,
  serializeListingAttributes,
  type AttributeDraft,
  type AttributeDraftValue,
  type AttributeSerializeResult,
  type ListingAttributeDefinition,
} from '@/lib/listing-attributes'
import { useModule } from './SiteSettingsProvider'
import { Input } from './ui/Input'
import { Select } from './ui/Select'

export interface ListingAttributeFieldsHandle {
  /** Validates and returns the `attributes` payload. `{ ok: true }` with no payload when the module is off. */
  collect: () => AttributeSerializeResult
}

/**
 * The attribute section of the listing form.
 *
 * Renders nothing, and does not request definitions, unless the site has the
 * `listing_attributes` module. Mounting it on every other site is a no-op.
 */
export default function ListingAttributeFields({
  ref,
  category,
  mode,
  initial,
  initialCategory,
}: {
  ref?: React.Ref<ListingAttributeFieldsHandle>
  category: string
  mode: 'create' | 'edit'
  initial?: Record<string, unknown> | null
  initialCategory?: string
}) {
  const enabled = useModule('listing_attributes')
  const [loaded, setLoaded] = useState<{
    category: string
    status: 'ready' | 'error'
    defs: ListingAttributeDefinition[]
  } | null>(null)
  const [draft, setDraft] = useState<AttributeDraft>({})
  const [errors, setErrors] = useState<Record<string, string>>({})

  useEffect(() => {
    if (!enabled) return
    const controller = new AbortController()
    const requested = category
    fetchListingAttributeDefinitions(requested || undefined, controller.signal)
      .then((rows) => {
        if (controller.signal.aborted) return
        setLoaded({ category: requested, status: 'ready', defs: rows })
        setDraft((prev) => {
          const base = draftFromStored(rows, initial)
          const next = { ...base }
          for (const def of rows) {
            if (Object.prototype.hasOwnProperty.call(prev, def.key)) next[def.key] = prev[def.key]
          }
          return next
        })
        setErrors({})
      })
      .catch(() => {
        if (controller.signal.aborted) return
        setLoaded({ category: requested, status: 'error', defs: [] })
      })
    return () => controller.abort()
  }, [enabled, category, initial])

  const ready = enabled && loaded?.status === 'ready' && loaded.category === category
  const failed = enabled && loaded?.status === 'error' && loaded.category === category
  const defs = useMemo(() => (ready && loaded ? loaded.defs : []), [ready, loaded])

  useImperativeHandle(
    ref,
    () => ({
      collect() {
        if (!enabled) return { ok: true }
        if (failed) {
          return { ok: false, errors: { _form: 'No pudimos cargar los campos adicionales. Recargá la página.' } }
        }
        if (!ready) {
          return { ok: false, errors: { _form: 'Esperá un momento y volvé a intentar.' } }
        }
        const result = serializeListingAttributes(defs, draft, mode === 'create' ? 'create' : 'update', {
          initial,
          categoryChanged: mode === 'edit' && !!initialCategory && initialCategory !== category,
        })
        setErrors(result.ok ? {} : result.errors)
        return result
      },
    }),
    [enabled, failed, ready, defs, draft, mode, initial, initialCategory, category],
  )

  if (!enabled) return null
  if (failed) {
    return (
      <div className="bg-surface border border-line rounded-[var(--radius-lg)] p-6">
        <p className="text-sm text-danger-ink">No pudimos cargar los campos adicionales. Recargá la página.</p>
      </div>
    )
  }
  if (!ready || defs.length === 0) return null

  const setValue = (key: string, value: AttributeDraftValue) => {
    setDraft((prev) => ({ ...prev, [key]: value }))
    setErrors((prev) => {
      if (!prev[key]) return prev
      const next = { ...prev }
      delete next[key]
      return next
    })
  }

  return (
    <div className="bg-surface border border-line rounded-[var(--radius-lg)] p-6 space-y-4">
      <h2 className="font-display text-lg font-bold text-ink">Detalles</h2>
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        {defs.map((def) => (
          <AttributeControl
            key={def.key}
            def={def}
            value={draft[def.key]}
            error={errors[def.key]}
            onChange={(value) => setValue(def.key, value)}
          />
        ))}
      </div>
    </div>
  )
}

function fieldLabel(def: ListingAttributeDefinition): string {
  return def.required ? `${def.label} *` : def.label
}

function AttributeControl({
  def,
  value,
  error,
  onChange,
}: {
  def: ListingAttributeDefinition
  value: AttributeDraftValue | undefined
  error?: string
  onChange: (value: AttributeDraftValue) => void
}) {
  const unit = def.unit?.trim()
  if (def.type === 'text') {
    return (
      <Input
        label={fieldLabel(def)}
        type="text"
        value={typeof value === 'string' ? value : ''}
        maxLength={200}
        error={error}
        onChange={(event) => onChange(event.target.value)}
      />
    )
  }

  if (def.type === 'integer' || def.type === 'number') {
    return (
      <Input
        label={fieldLabel(def)}
        type="number"
        step={def.type === 'integer' ? '1' : 'any'}
        min={def.min ?? undefined}
        max={def.max ?? undefined}
        value={typeof value === 'string' ? value : ''}
        hint={unit || undefined}
        error={error}
        onChange={(event) => onChange(event.target.value)}
        className="[&_.tm-input]:font-mono"
      />
    )
  }

  if (def.type === 'boolean') {
    return (
      <label className="flex items-center gap-2 text-sm text-body cursor-pointer sm:col-span-2">
        <input
          type="checkbox"
          checked={value === true}
          onChange={(event) => onChange(event.target.checked)}
          className="w-4 h-4 accent-[var(--accent)]"
        />
        {fieldLabel(def)}
      </label>
    )
  }

  if (def.type === 'select') {
    return (
      <div className={error ? 'tm-field tm-field--error' : undefined}>
        <Select
          label={fieldLabel(def)}
          aria-label={def.label}
          value={typeof value === 'string' ? value : ''}
          placeholder="Elegí una opción"
          options={(def.options ?? []).map((option) => ({ value: option.value, label: option.label }))}
          onChange={(event) => onChange(event.target.value)}
        />
        {error && <span className="tm-field__hint">{error}</span>}
      </div>
    )
  }

  const selected = Array.isArray(value) ? value : []
  return (
    <fieldset className={`sm:col-span-2 ${error ? 'tm-field tm-field--error' : ''}`}>
      <legend className="tm-field__label">{fieldLabel(def)}</legend>
      <div className="space-y-2 mt-2">
        {(def.options ?? []).map((option) => (
          <label key={option.value} className="flex items-center gap-2 text-sm text-body cursor-pointer">
            <input
              type="checkbox"
              checked={selected.includes(option.value)}
              onChange={() => {
                const next = selected.includes(option.value)
                  ? selected.filter((item) => item !== option.value)
                  : [...selected, option.value]
                onChange(next)
              }}
              className="w-4 h-4 accent-[var(--accent)]"
            />
            {option.label}
          </label>
        ))}
      </div>
      {error && <span className="tm-field__hint">{error}</span>}
    </fieldset>
  )
}
