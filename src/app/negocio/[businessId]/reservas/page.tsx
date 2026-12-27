'use client'

import { useCallback, useEffect, useState } from 'react'
import { Search } from 'lucide-react'
import { Badge } from '../../../components/ui/Badge'
import { Button } from '../../../components/ui/Button'
import { Input } from '../../../components/ui/Input'
import { Select } from '../../../components/ui/Select'
import {
  bookingErrorMessage,
  dateInZone,
  fetchBizBookings,
  fetchResources,
  longDateCap,
  timeInZone,
  type Booking,
  type BookingStatus,
  type Paginated,
  type Resource,
  agree,
  statusLabel,
} from '@/lib/erp'
import { STATUS_TONE } from '../../../reservas/BookingSummary'
import { Note, PageTitle } from '../../ui'
import { useBiz } from '../BizContext'
import { BookingDetail, Drawer, ProcessingStretches } from '../BookingPanels'

const FILTERS: { value: string; label: string }[] = [
  { value: 'upcoming', label: 'Próximas' },
  { value: 'pending', label: 'A confirmar' },
  { value: 'past', label: 'Pasadas' },
  { value: 'cancelled', label: 'Canceladas' },
  { value: 'all', label: 'Todas' },
]

export default function BookingsListPage() {
  const biz = useBiz()
  const v = biz.vocabulary
  const tz = biz.timezone
  const [filter, setFilter] = useState('upcoming')
  const [term, setTerm] = useState('')
  const [query, setQuery] = useState('')
  const [resourceId, setResourceId] = useState('')
  const [page, setPage] = useState(1)
  const [result, setResult] = useState<Paginated<Booking> | null>(null)
  const [resources, setResources] = useState<Resource[]>([])
  const [error, setError] = useState<string | null>(null)
  const [selected, setSelected] = useState<Booking | null>(null)

  useEffect(() => {
    fetchResources(biz.id).then(setResources).catch(() => {})
  }, [biz.id])

  const load = useCallback(() => {
    const today = dateInZone(new Date(), tz)
    const q: Parameters<typeof fetchBizBookings>[1] = { page, limit: 50, q: query || undefined, resourceId: resourceId || undefined }
    if (filter === 'upcoming') Object.assign(q, { from: today, to: '2100-01-01', status: 'pending,confirmed' })
    if (filter === 'pending') Object.assign(q, { status: 'pending' })
    if (filter === 'past') Object.assign(q, { from: '2000-01-01', to: today, sort: 'desc' })
    if (filter === 'cancelled') Object.assign(q, { status: 'cancelled', sort: 'desc' })
    if (filter === 'all') Object.assign(q, { sort: 'desc' })
    fetchBizBookings(biz.id, q)
      .then((r) => {
        setResult(r)
        setError(null)
      })
      .catch((err) => setError(bookingErrorMessage(err, 'No pudimos cargar la lista.')))
  }, [biz.id, tz, filter, query, resourceId, page])
  useEffect(load, [load])

  return (
    <div className="space-y-4">
      <PageTitle>{v.bookings}</PageTitle>
      <div className="flex flex-wrap gap-2 items-end">
        <div className="flex gap-1 flex-wrap">
          {FILTERS.map((f) => (
            <Button
              key={f.value}
              size="sm"
              variant={filter === f.value ? 'primary' : 'ghost'}
              onClick={() => {
                setFilter(f.value)
                setPage(1)
              }}
            >
              {f.label}
            </Button>
          ))}
        </div>
        {resources.length > 1 && (
          <Select
            size="sm"
            value={resourceId}
            onChange={(e) => {
              setResourceId(e.target.value)
              setPage(1)
            }}
            options={[{ value: '', label: `${agree(v.resource, 'Todas las', 'Todos los')} ${v.resources.toLowerCase()}` }, ...resources.map((r) => ({ value: r.id, label: r.name }))]}
          />
        )}
        <form
          className="ml-auto flex gap-1"
          onSubmit={(e) => {
            e.preventDefault()
            setQuery(term.trim())
            setPage(1)
          }}
        >
          <Input size="sm" placeholder="Nombre, email o teléfono" value={term} onChange={(e) => setTerm(e.target.value)} iconLeft={<Search size={14} aria-hidden="true" />} />
          <Button size="sm" variant="secondary" type="submit">
            Buscar
          </Button>
        </form>
      </div>

      {error && <Note>{error}</Note>}
      {!result && !error && <p className="text-sm text-muted">Cargando…</p>}
      {result && result.data.length === 0 && <p className="text-sm text-muted">No hay {v.bookings.toLowerCase()} con ese filtro.</p>}
      {result && result.data.length > 0 && (
        <div className="bg-surface border border-line rounded-[var(--radius-lg)] overflow-x-auto">
          <table className="w-full text-sm">
            <thead className="text-xs text-muted text-left border-b border-line">
              <tr>
                <th className="p-3 font-medium">Cuándo</th>
                <th className="p-3 font-medium">Cliente</th>
                <th className="p-3 font-medium">{v.offering}</th>
                <th className="p-3 font-medium">{v.resource}</th>
                <th className="p-3 font-medium">Estado</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-line">
              {result.data.map((b) => (
                <tr key={b.id} className="hover:bg-sunken cursor-pointer" onClick={() => setSelected(b)}>
                  <td className="p-3 whitespace-nowrap">
                    {longDateCap(b.startsAt, tz)}
                    <span className="block text-muted">{timeInZone(b.startsAt, tz)}</span>
                    <ProcessingStretches booking={b} tz={tz} className="text-xs" />
                  </td>
                  <td className="p-3">
                    <button type="button" className="font-semibold text-ink hover:text-accent text-left" onClick={() => setSelected(b)}>
                      {b.customerName}
                    </button>
                    <span className="block text-muted text-xs">{b.customerPhone || b.customerEmail}</span>
                  </td>
                  <td className="p-3">
                    {b.offering?.name}
                    {b.partySize > 1 && <span className="text-muted"> · {b.partySize}</span>}
                  </td>
                  <td className="p-3 text-muted">{b.assigned.map((a) => a.name).join(', ') || '—'}</td>
                  <td className="p-3">
                    <Badge size="sm" tone={STATUS_TONE[b.status as BookingStatus]} dot>
                      {statusLabel(b.status, v.booking)}
                    </Badge>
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

      {selected && (
        <Drawer title={v.booking} onClose={() => setSelected(null)}>
          <BookingDetail
            key={selected.id}
            booking={selected}
            resources={resources}
            onChanged={(b) => {
              setSelected(b)
              load()
            }}
          />
        </Drawer>
      )}
    </div>
  )
}
