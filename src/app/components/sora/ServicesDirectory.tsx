'use client'

import { useSearchParams } from 'next/navigation'
import { useEffect, useState } from 'react'
import { ApiError } from '@/lib/api-error'
import { MODALITIES, MODALITY_LABELS } from '@/lib/modality'
import { SITE_CONFIG } from '@/lib/tenant'
import type { CategoryChoice } from '@/lib/sora/categories'
import {
  DIRECTORY_PATH,
  EMPTY_FILTERS,
  directoryQuery,
  fetchDirectory,
  parseDirectoryFilters,
  type Directory,
  type DirectoryFilters,
} from '@/lib/sora/directory'
import { Button, ButtonLink } from '../ui/Button'
import { Select } from '../ui/Select'
import PlaceFields from './PlaceFields'
import ServiceCard from './ServiceCard'

const TYPING_DEBOUNCE_MS = 300

type Failure = 'unavailable' | 'error'

const fold = (s: string) => s.normalize('NFD').replace(/\p{Diacritic}/gu, '').toLowerCase().trim()

/**
 * The directory's filters and results. The URL is the state, so a search can
 * be shared and Back works; `initial` is the unfiltered first page the server
 * rendered (null when that request failed).
 */
export default function ServicesDirectory({
  initial,
  categories,
}: {
  initial: Directory | null
  categories: CategoryChoice[]
}) {
  const params = useSearchParams()
  const filters = parseDirectoryFilters(params)
  const query = directoryQuery(filters).toString()
  const [attempt, setAttempt] = useState(0)
  const key = `${attempt}:${query}`
  const fromServer = key === '0:' && initial !== null
  const [result, setResult] = useState<{ key: string; data?: Directory; failure?: Failure } | null>(null)

  useEffect(() => {
    if (fromServer) return
    let live = true
    const t = setTimeout(() => {
      fetchDirectory(parseDirectoryFilters(new URLSearchParams(query)))
        .then((data) => live && setResult({ key, data }))
        .catch((err) => {
          const failure = err instanceof ApiError && err.status === 404 ? 'unavailable' : 'error'
          if (live) setResult({ key, failure })
        })
    }, TYPING_DEBOUNCE_MS)
    return () => {
      live = false
      clearTimeout(t)
    }
  }, [key, query, fromServer])

  /** Any change of filter goes back to the first page. */
  const apply = (patch: Partial<DirectoryFilters>, history: 'push' | 'replace' = 'replace') => {
    const next = directoryQuery({ ...filters, page: 1, ...patch }, false).toString()
    const url = next ? `${DIRECTORY_PATH}?${next}` : DIRECTORY_PATH
    if (history === 'push') window.history.pushState(null, '', url)
    else window.history.replaceState(null, '', url)
  }

  const shown = fromServer ? initial : result?.key === key ? result.data : undefined
  const failure = !fromServer && result?.key === key ? result.failure : undefined
  const loading = !shown && !failure
  const filtered = directoryQuery({ ...filters, page: 1 }).toString() !== ''
  // A link may carry the label where the options use the key.
  const category =
    categories.find((c) => c.value === filters.category || fold(c.label) === fold(filters.category))?.value ??
    filters.category

  return (
    <>
      <form role="search" className="so-filters" onSubmit={(e) => e.preventDefault()}>
        <label className="tm-field so-filters__q">
          <span className="tm-field__label">Buscar</span>
          <span className="tm-input-wrap">
            <input
              className="tm-input tm-input--md"
              type="search"
              value={filters.q}
              onChange={(e) => apply({ q: e.target.value })}
              placeholder="Servicio o nombre del negocio"
              maxLength={100}
            />
          </span>
        </label>
        <Select
          label="Categoría"
          aria-label="Categoría"
          value={category}
          onChange={(e) => apply({ category: e.target.value })}
          placeholder="Todas"
          options={[
            ...categories.map((c) => ({ value: c.value, label: c.label })),
            ...(category && !categories.some((c) => c.value === category) ? [{ value: category, label: category }] : []),
          ]}
        />
        <PlaceFields
          department={filters.department}
          locality={filters.locality}
          onChange={(department, locality) => apply({ department, locality })}
        />
        <div className="so-filters__modes" role="group" aria-label="Modalidad">
          {(['', ...MODALITIES] as const).map((m) => (
            <button
              key={m || 'all'}
              type="button"
              className="so-pill"
              aria-pressed={filters.modality === m}
              onClick={() => apply({ modality: m })}
            >
              {m ? MODALITY_LABELS[m] : 'Cualquier modalidad'}
            </button>
          ))}
          {filtered && (
            <button type="button" className="so-clear" onClick={() => apply(EMPTY_FILTERS)}>
              Limpiar filtros
            </button>
          )}
        </div>
      </form>

      <p className="iv__count mb-4" aria-live="polite">
        {loading && 'Buscando…'}
        {shown && (
          <>
            <span className="font-mono">{shown.meta.total}</span>{' '}
            {shown.meta.total === 1 ? 'negocio' : 'negocios'} en {SITE_CONFIG.shortName}
          </>
        )}
      </p>

      {failure && (
        <div className="so-empty">
          <h2>
            {failure === 'unavailable' ? 'Las reservas todavía no están disponibles' : 'No pudimos cargar los negocios'}
          </h2>
          <p>{failure === 'unavailable' ? 'Volvé a visitarnos pronto.' : 'Probá de nuevo en un momento.'}</p>
          <Button variant="secondary" onClick={() => setAttempt((n) => n + 1)}>Reintentar</Button>
        </div>
      )}

      {shown && shown.data.length === 0 && (
        <div className="so-empty">
          <h2>{filtered || filters.page > 1 ? 'No encontramos resultados' : 'Todavía no hay negocios'}</h2>
          <p>
            {filtered || filters.page > 1
              ? 'Probá con otra categoría, zona o modalidad.'
              : SITE_CONFIG.copy.storefronts.emptyHint}
          </p>
          {filtered || filters.page > 1 ? (
            <Button variant="secondary" onClick={() => apply(EMPTY_FILTERS)}>Ver todos</Button>
          ) : (
            <ButtonLink href="/comercios/solicitar">Sumá tu negocio o estudio</ButtonLink>
          )}
        </div>
      )}

      {shown && shown.data.length > 0 && (
        <>
          <div className="so-grid">
            {shown.data.map((b) => (
              <ServiceCard key={b.id} business={b} />
            ))}
          </div>
          {shown.meta.lastPage > 1 && (
            <nav className="so-pages" aria-label="Páginas">
              <Button
                variant="secondary"
                size="sm"
                disabled={filters.page <= 1}
                onClick={() => apply({ page: filters.page - 1 }, 'push')}
              >
                Anterior
              </Button>
              <span className="text-sm text-muted">
                Página {filters.page} de {shown.meta.lastPage}
              </span>
              <Button
                variant="secondary"
                size="sm"
                disabled={filters.page >= shown.meta.lastPage}
                onClick={() => apply({ page: filters.page + 1 }, 'push')}
              >
                Siguiente
              </Button>
            </nav>
          )}
        </>
      )}
    </>
  )
}
