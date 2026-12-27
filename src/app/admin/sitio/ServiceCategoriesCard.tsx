'use client'

import { Plus, Trash2 } from 'lucide-react'
import type { ServiceCategory } from '@/lib/site-settings'
import { Button } from '../../components/ui/Button'
import { Input } from '../../components/ui/Input'

export interface ServiceCategoryRow extends ServiceCategory {
  /** The key was saved or typed by hand; stop deriving it from the label. */
  keyTouched: boolean
  rowId: string
}

const MAX_CATEGORIES = 50
let nextRow = 0
const fold = (s: string) => s.normalize('NFD').replace(/\p{Diacritic}/gu, '').toLowerCase().trim()

/** What the API would reject, in words; null when the list is fine. */
export function serviceCategoriesError(list: ServiceCategory[]): string | null {
  if (list.length > MAX_CATEGORIES) return `Puede haber hasta ${MAX_CATEGORIES} categorías de servicio.`
  if (list.some((c) => !c.label.trim() || !c.key.trim())) return 'Cada categoría de servicio necesita un nombre y una clave.'
  if (list.some((c) => !/^[a-z][a-z0-9_]{0,29}$/.test(c.key.trim()))) {
    return 'La clave de una categoría de servicio lleva minúsculas, números o “_”, y empieza con una letra.'
  }
  if (
    new Set(list.map((c) => c.key.trim())).size < list.length ||
    new Set(list.map((c) => fold(c.label))).size < list.length
  ) {
    return 'Hay categorías de servicio repetidas.'
  }
  return null
}

/** The site's taxonomy of bookable services (moduleSettings.bookings.serviceCategories). */
export default function ServiceCategoriesCard({
  rows,
  onChange,
  keyFromLabel,
  suggested,
}: {
  rows: ServiceCategoryRow[]
  onChange: (rows: ServiceCategoryRow[]) => void
  keyFromLabel: (label: string) => string
  /** A starter list to offer while there is none. */
  suggested?: ServiceCategory[]
}) {
  const row = (c: ServiceCategory, keyTouched: boolean): ServiceCategoryRow => ({
    ...c,
    keyTouched,
    rowId: `service-${nextRow++}`,
  })
  const update = (id: string, patch: Partial<ServiceCategoryRow>) =>
    onChange(rows.map((r) => (r.rowId === id ? { ...r, ...patch } : r)))

  return (
    <section className="bg-surface border border-line rounded-[var(--radius-lg)] p-6 space-y-4">
      <div>
        <h2 className="font-display text-lg font-bold text-ink">Categorías de servicios</h2>
        <p className="text-xs text-muted mt-1">
          Con una lista, los negocios eligen la categoría de cada servicio entre estas y el directorio filtra por
          ellas. Vacía, la categoría es texto libre. Cambiar un nombre no actualiza los servicios ya cargados.
        </p>
      </div>
      {rows.map((r) => (
        <div key={r.rowId} className="grid grid-cols-1 sm:grid-cols-[1fr_200px_auto] gap-3 items-end">
          <Input
            label="Categoría"
            value={r.label}
            maxLength={60}
            onChange={(e) =>
              update(r.rowId, {
                label: e.target.value,
                ...(r.keyTouched ? {} : { key: keyFromLabel(e.target.value) }),
              })
            }
          />
          <Input
            label="Clave del servicio"
            value={r.key}
            maxLength={30}
            className="[&_input]:font-mono"
            onChange={(e) => update(r.rowId, { key: e.target.value, keyTouched: true })}
          />
          <Button
            variant="ghost"
            size="sm"
            iconOnly
            iconLeft={<Trash2 size={15} aria-hidden="true" />}
            aria-label={`Quitar categoría ${r.label}`}
            onClick={() => onChange(rows.filter((x) => x.rowId !== r.rowId))}
          />
        </div>
      ))}
      <div className="flex flex-wrap gap-2">
        <Button
          variant="secondary"
          size="sm"
          iconLeft={<Plus size={15} aria-hidden="true" />}
          disabled={rows.length >= MAX_CATEGORIES}
          onClick={() => onChange([...rows, row({ key: '', label: '' }, false)])}
        >
          Agregar categoría
        </Button>
        {rows.length === 0 && suggested && (
          <Button variant="ghost" size="sm" onClick={() => onChange(suggested.map((c) => row(c, true)))}>
            Cargar las sugeridas
          </Button>
        )}
      </div>
    </section>
  )
}
