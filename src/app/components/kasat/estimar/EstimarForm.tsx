'use client'

/**
 * /estimar, ported from Kasat's simple step 1. The preview has no sign-up: the
 * form posts to our own route handler, which lets only the preview session
 * through, and the answer is shown right away. Nothing is stored or sent.
 */
import Link from 'next/link'
import { useState } from 'react'
import type { FormEvent } from 'react'
import type { BarrioGroup } from '@/lib/kasat/barrios'
import { PROPERTY_TYPE_OPTIONS } from '@/lib/kasat/format'
import { Button, Card, Input, Select } from '../oportunidades/ui'

type Operation = 'sale' | 'rent'
type Currency = 'USD' | 'UYU'

/** The parts of the API's answer that are shown. Its low and high are never read. */
interface Estimate {
  point: number | null
  point_label?: string | null
  period?: string | null
  note?: string | null
  detail?: string | null
}

const ENDPOINT = '/api/kasat/estimate/preview'
const FAILED = 'No pudimos calcular la estimación. Probá de nuevo.'
const MISSING_AREA = 'Indicá la superficie (total o construida) para estimar el precio.'
const NO_DATA = 'Todavía no tenemos datos suficientes para estimar esta propiedad.'

const OPERATIONS: { value: Operation; label: string }[] = [
  { value: 'sale', label: 'Vender' },
  { value: 'rent', label: 'Alquilar' },
]

const num = (s: string) => (s ? Number(s) : null)

/** The text for a refused request. A 401 gets the generic one. */
function errorText(status: number, body: unknown): string {
  if (![413, 415, 422, 429].includes(status)) return FAILED
  const detail = (body as { detail?: unknown } | null)?.detail
  if (typeof detail === 'string' && detail) return detail
  if (status === 422 && Array.isArray(detail)) {
    const msg = (detail[0] as { msg?: unknown } | undefined)?.msg
    if (typeof msg === 'string' && msg) return msg.replace(/^Value error, /, '')
  }
  return FAILED
}

export default function EstimarForm({
  groups,
  initialLocationId = '',
  initialArea = '',
}: {
  groups: BarrioGroup[]
  initialLocationId?: string
  initialArea?: string
}) {
  const [locationId, setLocationId] = useState(initialLocationId)
  const [areaTotal, setAreaTotal] = useState(initialArea)
  const [operation, setOperation] = useState<Operation>('sale')
  const [currency, setCurrency] = useState<Currency>('USD')
  const [propertyType, setPropertyType] = useState('apartment')
  const [areaCovered, setAreaCovered] = useState('')
  const [bedrooms, setBedrooms] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<{ text: string; limited?: boolean } | null>(null)
  const [result, setResult] = useState<Estimate | null>(null)

  // The sale model predicts USD only; the choice made for a rent is kept for it.
  const currencies: Currency[] = operation === 'sale' ? ['USD'] : ['USD', 'UYU']
  const sentCurrency: Currency = operation === 'sale' ? 'USD' : currency

  async function onSubmit(e: FormEvent) {
    e.preventDefault()
    setError(null)
    if (!Number(areaTotal) && !Number(areaCovered)) {
      setError({ text: MISSING_AREA })
      return
    }
    setBusy(true)
    try {
      const res = await fetch(ENDPOINT, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'same-origin',
        body: JSON.stringify({
          property_type: propertyType,
          operation,
          currency: sentCurrency,
          location_id: num(locationId),
          area_total_m2: num(areaTotal),
          area_covered_m2: num(areaCovered),
          bedrooms: num(bedrooms),
        }),
      })
      const body: unknown = await res.json().catch(() => null)
      if (!res.ok) setError({ text: errorText(res.status, body), limited: res.status === 429 })
      else if (body && typeof body === 'object') setResult(body as Estimate)
      else setError({ text: FAILED })
    } catch {
      setError({ text: FAILED })
    } finally {
      setBusy(false)
    }
  }

  if (result) return <Result result={result} />

  return (
    <div className="kst-container kst-estimar">
      <h1 className="kst-estimar__title">Estimá el precio de tu propiedad</h1>
      <p className="kst-estimar__intro">Decinos el barrio y los m², creá tu cuenta gratis y ves la estimación al instante.</p>
      <form className="kst-estimar__form" onSubmit={onSubmit}>
        <div className="kst-field">
          <label htmlFor="sel-barrio" className="kst-label">
            Barrio
          </label>
          <select
            id="sel-barrio"
            className="kst-control kst-select"
            data-empty={!locationId || undefined}
            value={locationId}
            onChange={(e) => setLocationId(e.target.value)}
          >
            <option value="">Elegí el barrio</option>
            {groups.map((g) => (
              <optgroup key={g.department} label={g.department}>
                {g.options.map((o) => (
                  <option key={o.value} value={o.value}>
                    {o.label}
                  </option>
                ))}
              </optgroup>
            ))}
          </select>
        </div>
        <Input
          label="Superficie"
          type="number"
          inputMode="decimal"
          step="any"
          suffix="m²"
          value={areaTotal}
          onChange={(e) => setAreaTotal(e.target.value)}
          hint="Metros cuadrados aproximados de la propiedad."
        />
        <div>
          <div id="estimar-op-label" className="kst-estimar__question">
            ¿Querés vender o alquilar?
          </div>
          <div role="radiogroup" aria-labelledby="estimar-op-label" className="kst-segmented">
            {OPERATIONS.map((o) => (
              <button
                key={o.value}
                type="button"
                role="radio"
                aria-checked={operation === o.value}
                onClick={() => setOperation(o.value)}
              >
                {o.label}
              </button>
            ))}
          </div>
        </div>
        <details className="kst-more">
          <summary>Más datos (opcional)</summary>
          <div className="kst-more__body">
            <div>
              <div className="kst-estimar__question">¿En qué moneda?</div>
              <div className="kst-estimar__currencies">
                {currencies.map((c) => (
                  <Button
                    key={c}
                    variant={sentCurrency === c ? 'secondary' : 'outline'}
                    size="sm"
                    aria-pressed={sentCurrency === c}
                    onClick={() => setCurrency(c)}
                  >
                    {c}
                  </Button>
                ))}
              </div>
            </div>
            <Select label="Tipo" value={propertyType} options={PROPERTY_TYPE_OPTIONS} onChange={setPropertyType} />
            <div className="ds-form-grid-2">
              <Input
                label="Área construida interna"
                type="number"
                inputMode="decimal"
                step="any"
                suffix="m²"
                value={areaCovered}
                onChange={(e) => setAreaCovered(e.target.value)}
                hint="Solo la superficie interior cubierta (sin balcón ni terraza)."
              />
              <Input
                label="Dormitorios"
                type="number"
                inputMode="numeric"
                value={bedrooms}
                onChange={(e) => setBedrooms(e.target.value)}
                hint="Solo las habitaciones para dormir (el living no cuenta)."
              />
            </div>
          </div>
        </details>
        {error && (
          <p role="alert" className={`kst-error kst-estimar__error${error.limited ? ' kst-estimar__error--limited' : ''}`}>
            {error.text}
          </p>
        )}
        <Button type="submit" variant="secondary" className="kst-estimar__submit" disabled={busy}>
          {busy ? 'Un momento…' : 'Ver mi estimación'}
        </Button>
      </form>
      <p className="kst-estimar__lookup">
        <Link href="/padrones">¿Conocés el número de padrón? Consultá sus datos en el buscador</Link>
      </p>
    </div>
  )
}

/** point_label already carries the currency symbol. */
function Result({ result }: { result: Estimate }) {
  return (
    <div className="kst-container kst-estimar">
      <Card accent="green">
        <h1 className="kst-estimar__title">Tu estimación</h1>
        {result.point != null && result.point_label ? (
          <>
            <p className="kst-estimar__price">
              <span>{result.point_label}</span>
              {result.period === '/mes' && <span className="kst-estimar__period">/mes</span>}
            </p>
            {result.note && <p className="kst-estimar__note">{result.note}</p>}
          </>
        ) : (
          <p className="kst-estimar__intro">{result.detail || NO_DATA}</p>
        )}
      </Card>
    </div>
  )
}
