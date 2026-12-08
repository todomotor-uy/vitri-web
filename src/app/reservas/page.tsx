'use client'

import { useEffect, useState } from 'react'
import { AlertCircle } from 'lucide-react'
import RequireAuth from '../components/RequireAuth'
import { bookingErrorMessage, fetchMyBookings, type Booking } from '@/lib/erp'
import BookingSummary from './BookingSummary'

function MyBookings() {
  const [list, setList] = useState<Booking[] | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [now, setNow] = useState(0)

  useEffect(() => {
    fetchMyBookings()
      .then((l) => {
        setNow(Date.now())
        setList(l)
      })
      .catch((err) => setError(bookingErrorMessage(err, 'No pudimos cargar tus reservas.')))
  }, [])

  const upcoming = (list ?? []).filter((b) => new Date(b.endsAt).getTime() >= now && b.status !== 'cancelled')
  const past = (list ?? []).filter((b) => !upcoming.includes(b))

  return (
    <div className="max-w-3xl mx-auto px-4 py-8 space-y-6">
      <h1 className="font-display text-3xl font-bold text-ink" style={{ letterSpacing: '-0.03em' }}>
        Mis reservas
      </h1>
      {error && (
        <div className="flex items-start gap-2 p-4 rounded-[var(--radius-md)] bg-danger-soft text-danger-ink text-sm">
          <AlertCircle size={16} className="flex-shrink-0 mt-0.5" aria-hidden="true" />
          {error}
        </div>
      )}
      {!list && !error && <p className="text-sm text-muted">Cargando…</p>}
      {list && list.length === 0 && (
        <p className="text-sm text-muted">Todavía no reservaste nada. Cuando lo hagas, vas a ver tus reservas acá.</p>
      )}
      {[
        { title: 'Próximas', items: upcoming },
        { title: 'Anteriores y canceladas', items: past },
      ].map(
        (g) =>
          g.items.length > 0 && (
            <section key={g.title} className="space-y-2">
              <h2 className="font-display text-lg font-bold text-ink">{g.title}</h2>
              <ul className="bg-surface border border-line rounded-[var(--radius-lg)] divide-y divide-line">
                {g.items.map((b) => (
                  <li key={b.id} className="p-4">
                    <BookingSummary booking={b} href={`/reservas/${b.id}`} />
                  </li>
                ))}
              </ul>
            </section>
          )
      )}
    </div>
  )
}

export default function MyBookingsPage() {
  return (
    <RequireAuth title="Iniciá sesión para ver tus reservas" description="Las reservas que hiciste con tu cuenta están acá.">
      <MyBookings />
    </RequireAuth>
  )
}
