'use client'

import { Input } from './ui/Input'
import { Select } from './ui/Select'
import { UY_DEPARTMENTS } from '@/lib/location'
import { OTHER_LOCALITY, localitiesOf, localityChoice, type LocationList, type SellerPlace } from '@/lib/locations'

/** Required departamento + localidad, with "Otra" and its free text. */
export default function LocationFields({
  list,
  failed,
  value,
  onChange,
}: {
  list: LocationList | null
  failed: boolean
  value: SellerPlace
  onChange: (place: SellerPlace) => void
}) {
  const localities = localitiesOf(list, value.department)
  const choice = localityChoice(list, value)
  return (
    <>
      <Select
        label="Departamento *"
        aria-label="Departamento"
        required
        value={value.department}
        onChange={(e) => onChange({ department: e.target.value, localityCode: '', city: '' })}
        placeholder="Elegí el departamento"
        options={[...UY_DEPARTMENTS]}
      />
      <Select
        label="Localidad *"
        aria-label="Localidad"
        required
        disabled={!value.department}
        // A stored code has no option until the list arrives.
        value={list || choice === OTHER_LOCALITY ? choice : ''}
        onChange={(e) => {
          const code = e.target.value
          const name = localities.find((l) => l.code === code)?.name
          onChange({ ...value, localityCode: code, city: name ?? '' })
        }}
        placeholder="Elegí la localidad"
        options={[
          ...localities.map((l) => ({ value: l.code, label: l.name })),
          { value: OTHER_LOCALITY, label: 'Otra' },
        ]}
      />
      {choice === OTHER_LOCALITY && (
        <Input
          label="Nombre de tu localidad"
          required
          type="text"
          value={value.city}
          onChange={(e) => onChange({ ...value, localityCode: OTHER_LOCALITY, city: e.target.value })}
          maxLength={100}
        />
      )}
      {failed && (
        <p className="text-xs text-danger-ink sm:col-span-3" role="alert">
          No pudimos cargar la lista de localidades. Recargá la página o elegí “Otra” y escribí la tuya.
        </p>
      )}
    </>
  )
}
