'use client'

import { useCallback, useEffect, useState } from 'react'
import { AlertCircle, Search } from 'lucide-react'
import {
  STATUS_LABELS,
  bookingErrorMessage,
  cancelOpsBooking,
  fetchOpsBookings,
  longDateCap,
  timeInZone,
  type Booking,
  type Paginated,
} from '@/lib/erp'
import { Badge } from '../../components/ui/Badge'
import { Button } from '../../components/ui/Button'
import { Input } from '../../components/ui/Input'
import { FilterChip } from '../../components/ui/FilterChip'
import { STATUS_TONE } from '../../reservas/BookingSummary'

const TABS = [
  { value: '', label: 'Todas' },
  { value: 'pending', label: 'A confirmar' },
  { value: 'confirmed', label: 'Confirmadas' },
  { value: 'cancelled', label: 'Canceladas' },
  { value: 'no_show', label: 'No vinieron' },
]

/**
 * Every booking on the site, for operators: to answer a customer who wrote to
 * the site instead of the business, and to cancel one that should not stand.
 * Businesses run their own agenda from /negocio.
 */
export default function OpsBookingsPage() {
  const [status, setStatus] = useState('')
  const [term, setTerm] = useState('')
  const [query, setQuery] = useState('')
  const [business, setBusiness] = useState('')
  const [page, setPage] = useState(1)
  const [result, setResult] = useState<Paginated<Booking> | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [cancelling, setCancelling] = useState<string | null>(null)
  const [reason, setReason] = useState('')

  const load = useCallback(() => {
    fetchOpsBookings({ status: status || undefined, q: query || undefined, business: business || undefined, page, limit: 50 })
      .then((r) => {
        setResult(r)
        setError(null)
      })
      .catch((err) => setError(bookingErrorMessage(err, 'No pudimos cargar las reservas.')))
  }, [status, query, business, page])
  useEffect(load, [load])

  const cancel = async (b: Booking) => {
    try {
      await cancelOpsBooking(b.id, reason.trim() || 'Cancelada por el sitio')
      setCancelling(null)
      setReason('')
      load()
    } catch (err) {
      setError(bookingErrorMessage(err, 'No pudimos cancelar.'))
    }
  }

  return (
    <div className="max-w-6xl mx-auto px-4 py-8 space-y-4">
      <h1 className="font-display text-3xl font-bold text-ink" style={{ letterSpacing: '-0.03em' }}>
        Reservas
      </h1>
      <div className="flex flex-wrap gap-2 items-center">
        {TABS.map((t) => (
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
        <form
          className="ml-auto flex gap-2"
          onSubmit={(e) => {
            e.preventDefault()
            setQuery(term.trim())
            setPage(1)
          }}
        >
          <Input size="sm" placeholder="Comercio (slug)" value={business} onChange={(e) => setBusiness(e.target.value)} />
          <Input size="sm" placeholder="Cliente" value={term} onChange={(e) => setTerm(e.target.value)} iconLeft={<Search size={14} aria-hidden="true" />} />
          <Button size="sm" variant="secondary" type="submit">
            Buscar
          </Button>
        </form>
      </div>

      {error && (
        <div className="flex items-start gap-2 p-4 rounded-[var(--radius-md)] bg-danger-soft text-danger-ink text-sm">
          <AlertCircle size={16} className="flex-shrink-0 mt-0.5" aria-hidden="true" />
          {error}
        </div>
      )}
      {!result && !error && <p className="text-sm text-muted">Cargando…</p>}
      {result && result.data.length === 0 && <p className="text-sm text-muted">No hay reservas con ese filtro.</p>}
      {result && result.data.length > 0 && (
        <div className="bg-surface border border-line rounded-[var(--radius-lg)] overflow-x-auto">
          <table className="w-full text-sm">
            <thead className="text-xs text-muted text-left border-b border-line">
              <tr>
                <th className="p-3 font-medium">Cuándo</th>
                <th className="p-3 font-medium">Comercio</th>
                <th className="p-3 font-medium">Cliente</th>
                <th className="p-3 font-medium">Qué</th>
                <th className="p-3 font-medium">Estado</th>
                <th className="p-3" />
              </tr>
            </thead>
            <tbody className="divide-y divide-line">
              {result.data.map((b) => (
                <tr key={b.id} className="align-top">
                  <td className="p-3 whitespace-nowrap">
                    {longDateCap(b.startsAt, b.timezone)}
                    <span className="block text-muted">{timeInZone(b.startsAt, b.timezone)}</span>
                  </td>
                  <td className="p-3">{b.business?.name}</td>
                  <td className="p-3">
                    {b.customerName}
                    <span className="block text-xs text-muted">{b.customerEmail || b.customerPhone}</span>
                  </td>
                  <td className="p-3">{b.offering?.name}</td>
                  <td className="p-3">
                    <Badge size="sm" tone={STATUS_TONE[b.status]} dot>
                      {STATUS_LABELS[b.status]}
                    </Badge>
                  </td>
                  <td className="p-3 text-right">
                    {(b.status === 'pending' || b.status === 'confirmed') &&
                      (cancelling === b.id ? (
                        <div className="flex gap-1 justify-end">
                          <Input size="sm" placeholder="Motivo" value={reason} onChange={(e) => setReason(e.target.value)} />
                          <Button size="sm" variant="danger" onClick={() => cancel(b)}>
                            Cancelar
                          </Button>
                          <Button size="sm" variant="ghost" onClick={() => setCancelling(null)}>
                            No
                          </Button>
                        </div>
                      ) : (
                        <Button size="sm" variant="ghost" onClick={() => setCancelling(b.id)}>
                          Cancelar
                        </Button>
                      ))}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      {result && result.meta.lastPage > 1 && (
        <div className="flex items-center gap-2">
          <Button size="sm" variant="ghost" disabled={page <= 1} onClick={() => setPage(page - 1)}>
            Anterior
          </Button>
          <span className="text-sm text-muted">
            Página {page} de {result.meta.lastPage}
          </span>
          <Button size="sm" variant="ghost" disabled={page >= result.meta.lastPage} onClick={() => setPage(page + 1)}>
            Siguiente
          </Button>
        </div>
      )}
    </div>
  )
}
