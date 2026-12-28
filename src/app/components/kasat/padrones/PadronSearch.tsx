'use client'

/** Searches padrones through our own route handler: the browser cannot call vitri-api from this domain. */
import Link from 'next/link'
import { useEffect, useRef, useState } from 'react'
import type { FormEvent } from 'react'
import { regimeLabel, squareMetres } from '@/lib/kasat/numbers'
import type { PadronSearchItem } from '@/lib/kasat/padrones'

export const SEARCH_DEBOUNCE_MS = 250
const ENDPOINT = '/api/kasat/public/padrones/search'
const LIMITED = 'Hiciste muchas búsquedas seguidas. Esperá un minuto y probá de nuevo.'
const FAILED = 'No pudimos completar la búsqueda. Probá de nuevo.'

type State =
  | { status: 'idle' }
  | { status: 'searching' }
  | { status: 'error'; message: string }
  | { status: 'done'; query: string; items: PadronSearchItem[] }

function facts(item: PadronSearchItem): string {
  return [
    item.barrio_ine,
    item.land_m2 != null && `Terreno ${squareMetres(item.land_m2)}`,
    item.built_m2 != null && `Edificado ${squareMetres(item.built_m2)}`,
    item.year_built != null && `Año ${item.year_built}`,
    item.regime === 'PH' && `${item.unit_count} ${item.unit_count === 1 ? 'unidad' : 'unidades'}`,
  ]
    .filter(Boolean)
    .join(' · ')
}

export default function PadronSearch() {
  const [query, setQuery] = useState('')
  const [state, setState] = useState<State>({ status: 'idle' })
  const request = useRef<AbortController | null>(null)
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined)

  async function search(q: string) {
    request.current?.abort()
    const controller = new AbortController()
    request.current = controller
    setState({ status: 'searching' })
    let next: State
    try {
      const res = await fetch(`${ENDPOINT}?${new URLSearchParams({ q, limit: '10' })}`, { signal: controller.signal })
      if (res.ok) {
        const body = (await res.json()) as { items: PadronSearchItem[] }
        next = { status: 'done', query: q, items: body.items }
      } else next = { status: 'error', message: res.status === 429 ? LIMITED : FAILED }
    } catch {
      next = { status: 'error', message: FAILED }
    }
    // A newer search, or a cleared box, has taken over.
    if (!controller.signal.aborted) setState(next)
  }

  function cancel() {
    clearTimeout(timer.current)
    request.current?.abort()
  }

  useEffect(() => cancel, [])

  function onChange(value: string) {
    setQuery(value)
    cancel()
    const q = value.trim()
    if (!q) return setState({ status: 'idle' })
    timer.current = setTimeout(() => void search(q), SEARCH_DEBOUNCE_MS)
  }

  function onSubmit(e: FormEvent) {
    e.preventDefault()
    cancel()
    const q = query.trim()
    if (q) void search(q)
  }

  return (
    <div className="kst-search">
      <form className="kst-search__form" role="search" onSubmit={onSubmit}>
        <input
          type="search"
          className="kst-control kst-search__input"
          aria-label="Número de padrón o dirección"
          placeholder="Número de padrón o dirección"
          maxLength={120}
          value={query}
          onChange={(e) => onChange(e.target.value)}
        />
        <button type="submit" className="kst-btn kst-btn--primary kst-btn--md">
          Buscar
        </button>
      </form>
      <div aria-live="polite">
        {state.status === 'searching' && <p className="kst-empty">Buscando…</p>}
        {state.status === 'error' && (
          <p role="alert" className="kst-error">
            {state.message}
          </p>
        )}
        {state.status === 'done' && state.items.length === 0 && (
          <p className="kst-empty">
            No encontramos padrones para «{state.query}». Revisá el número o probá con calle y número de puerta.
          </p>
        )}
        {state.status === 'done' && state.items.length > 0 && (
          <ul className="kst-results">
            {state.items.map((item) => (
              <li key={item.padron} className="kst-card kst-card__body--sm">
                <Link href={`/padrones/montevideo/${item.padron}`}>
                  <strong>Padrón {item.padron}</strong> <span className="kst-badge kst-badge--soft">{regimeLabel(item.regime)}</span>
                </Link>
                <div>{item.matched_address || 'Sin dirección registrada'}</div>
                <div className="kst-note">{facts(item)}</div>
              </li>
            ))}
          </ul>
        )}
      </div>
    </div>
  )
}
