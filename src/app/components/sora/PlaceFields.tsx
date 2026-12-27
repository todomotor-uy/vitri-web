'use client'

import { UY_DEPARTMENTS } from '@/lib/location'
import { localitiesOf } from '@/lib/locations'
import { Select } from '../ui/Select'
import { useModule } from '../SiteSettingsProvider'
import { useLocations } from '../useLocations'

/**
 * Departamento and localidad. The INE localidades are suggested where the site
 * runs seller_location (the API only serves them there); elsewhere the
 * localidad is free text, which the directory matches against the city.
 */
export default function PlaceFields({
  department,
  locality,
  onChange,
}: {
  department: string
  locality: string
  onChange: (department: string, locality: string) => void
}) {
  const { list } = useLocations(useModule('seller_location'))
  return (
    <>
      <Select
        label="Departamento"
        aria-label="Departamento"
        value={department}
        // A localidad belongs to its departamento.
        onChange={(e) => onChange(e.target.value, '')}
        placeholder="Todos"
        options={[...UY_DEPARTMENTS]}
      />
      <label className="tm-field">
        <span className="tm-field__label">Localidad</span>
        <span className="tm-input-wrap">
          <input
            className="tm-input tm-input--md"
            type="text"
            list="so-localities"
            value={locality}
            onChange={(e) => onChange(department, e.target.value)}
            placeholder="Todas"
            maxLength={100}
          />
        </span>
        <datalist id="so-localities">
          {localitiesOf(list, department).map((l) => (
            <option key={l.code} value={l.name} />
          ))}
        </datalist>
      </label>
    </>
  )
}
