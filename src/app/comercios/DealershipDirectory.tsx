'use client'

import { useEffect, useState } from 'react'
import { fetchDealerships, type PaginatedDealerships } from '@/lib/dealerships-api'
import { UY_DEPARTMENTS } from '@/lib/location'
import { localitiesOf } from '@/lib/locations'
import { BIZ, IS_TODOMOTOR, SITE_CONFIG } from '@/lib/tenant'
import { ButtonLink } from '../components/ui/Button'
import { Select } from '../components/ui/Select'
import { useLocations } from '../components/useLocations'
import DealershipCard from './DealershipCard'

const TYPING_DEBOUNCE_MS = 400

/**
 * /comercios on a site with seller_location: the first 50 as rendered by the
 * server, filtered by departamento and localidad in the browser.
 */
export default function DealershipDirectory({ initial }: { initial: PaginatedDealerships }) {
  const { list } = useLocations(true)
  const [department, setDepartment] = useState('')
  const [city, setCity] = useState('')
  const [result, setResult] = useState<{ key: string; data?: PaginatedDealerships } | null>(null)

  // A shared link carries the filter. Read after mount, so the static HTML is
  // the same for everyone.
  useEffect(() => {
    const params = new URLSearchParams(window.location.search)
    queueMicrotask(() => {
      setDepartment(params.get('department') ?? '')
      setCity(params.get('city') ?? '')
    })
  }, [])

  const key = department || city.trim() ? JSON.stringify([department, city.trim()]) : ''

  useEffect(() => {
    if (!key) return
    let live = true
    const [dep, town] = JSON.parse(key) as [string, string]
    const t = setTimeout(() => {
      fetchDealerships({ limit: 50, department: dep, city: town })
        .then((data) => live && setResult({ key, data }))
        .catch(() => live && setResult({ key }))
    }, TYPING_DEBOUNCE_MS)
    return () => {
      live = false
      clearTimeout(t)
    }
  }, [key])

  const apply = (dep: string, town: string) => {
    setDepartment(dep)
    setCity(town)
    const params = new URLSearchParams()
    if (dep) params.set('department', dep)
    if (town.trim()) params.set('city', town.trim())
    const query = params.toString()
    window.history.replaceState(null, '', query ? `?${query}` : window.location.pathname)
  }

  const loading = key !== '' && result?.key !== key
  const failed = key !== '' && !loading && !result?.data
  const shown = key === '' ? initial : result?.data

  return (
    <>
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 mb-4 max-w-2xl">
        <Select
          label="Departamento"
          aria-label="Departamento"
          value={department}
          // A localidad belongs to its departamento.
          onChange={(e) => apply(e.target.value, '')}
          placeholder="Todos"
          options={[...UY_DEPARTMENTS]}
        />
        <label className="tm-field">
          <span className="tm-field__label">Localidad</span>
          <span className="tm-input-wrap">
            <input
              className="tm-input tm-input--md"
              type="text"
              list="directory-localities"
              value={city}
              disabled={!department && !city}
              onChange={(e) => apply(department, e.target.value)}
              placeholder={department ? 'Todas' : 'Elegí un departamento'}
              maxLength={100}
            />
          </span>
          <datalist id="directory-localities">
            {localitiesOf(list, department).map((l) => (
              <option key={l.code} value={l.name} />
            ))}
          </datalist>
        </label>
      </div>

      <p className="iv__count mb-4" aria-live="polite">
        {loading ? (
          'Buscando…'
        ) : failed ? (
          'No pudimos filtrar. Probá de nuevo en un momento.'
        ) : (
          <>
            <span className="font-mono">{shown?.meta.total ?? 0}</span> con vidriera en {SITE_CONFIG.shortName}
          </>
        )}
      </p>

      {loading || failed || !shown ? null : shown.data.length === 0 ? (
        <div className="iv__empty">
          <h3 className="font-display text-lg font-bold text-ink mb-2">
            {key ? `No hay ${BIZ.many} en ese lugar` : `Todavía no hay ${BIZ.many}`}
          </h3>
          <p className="text-sm text-muted mb-6">
            {key ? 'Probá con otra localidad o departamento.' : SITE_CONFIG.copy.storefronts.emptyHint}
          </p>
          {IS_TODOMOTOR ? null : <ButtonLink href="/comercios/solicitar">Registrá tu {BIZ.account}</ButtonLink>}
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {shown.data.map((d) => (
            <DealershipCard key={d.id} dealership={d} />
          ))}
        </div>
      )}
    </>
  )
}
