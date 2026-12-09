'use client'

import { useEffect, useState } from 'react'
import { Plus } from 'lucide-react'
import { fetchMyClassifieds } from '@/lib/classifieds-api'
import { translateApiError } from '@/lib/api-error'
import type { PaginatedClassifieds } from '@/types/classified'
import { Button, ButtonLink } from '../../../components/ui/Button'
import { FilterChip } from '../../../components/ui/FilterChip'
import ClassifiedList from '../../../components/ClassifiedList'
import { Note, PageTitle } from '../../ui'
import { useBiz } from '../BizContext'

const STATUS_TABS = [
  { value: '', label: 'Todos' },
  { value: 'active', label: 'Activos' },
  { value: 'paused', label: 'Pausados' },
  { value: 'sold', label: 'Vendidos' },
  { value: 'expired', label: 'Vencidos' },
]

/**
 * What the business sells, as listings on the site: anyone who runs it
 * (owner or manager) publishes and edits them, and they show on its page.
 */
export default function ProductsPage() {
  const biz = useBiz()
  const [status, setStatus] = useState('')
  const [page, setPage] = useState(1)
  const [result, setResult] = useState<PaginatedClassifieds | null>(null)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    let cancelled = false
    fetchMyClassifieds({ business: biz.id, status: status || undefined, page, limit: 24 })
      .then((r) => {
        if (cancelled) return
        setResult(r)
        setError(null)
      })
      .catch((err) => {
        if (!cancelled) setError(translateApiError(err, 'No pudimos cargar los productos.'))
      })
    return () => {
      cancelled = true
    }
  }, [biz.id, status, page])

  const newHref = `/clasificados/nuevo?negocio=${biz.id}`
  const lastPage = result?.meta.lastPage ?? 1

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <PageTitle sub={`Lo que vende ${biz.business.name}. Aparece en su página y cualquier encargado lo puede editar.`}>
          Productos
        </PageTitle>
        <ButtonLink href={newHref} iconLeft={<Plus size={15} aria-hidden="true" />}>
          Publicar producto
        </ButtonLink>
      </div>

      <div className="flex flex-wrap gap-2">
        {STATUS_TABS.map((t) => (
          <FilterChip
            key={t.value}
            active={status === t.value}
            onClick={() => {
              setStatus(t.value)
              setPage(1)
            }}
          >
            {t.label}
          </FilterChip>
        ))}
      </div>

      {error && <Note>{error}</Note>}
      {!result && !error && <p className="text-sm text-muted">Cargando…</p>}
      {result && (
        <ClassifiedList
          classifieds={result.data}
          showStatus
          emptyTitle={status ? 'No hay productos con ese filtro' : 'Todavía no hay productos'}
          emptyDescription="Publicalos desde acá: quedan a nombre del negocio, no de quien los carga."
          emptyCta={status ? undefined : { label: 'Publicar producto', href: newHref }}
        />
      )}
      {lastPage > 1 && (
        <div className="flex items-center gap-2">
          <Button size="sm" variant="ghost" disabled={page <= 1} onClick={() => setPage(page - 1)}>
            Anterior
          </Button>
          <span className="text-sm text-muted">
            Página {page} de {lastPage}
          </span>
          <Button size="sm" variant="ghost" disabled={page >= lastPage} onClick={() => setPage(page + 1)}>
            Siguiente
          </Button>
        </div>
      )}
    </div>
  )
}
