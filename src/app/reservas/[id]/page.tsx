'use client'

import Link from 'next/link'
import { Suspense, use, useCallback, useEffect, useMemo, useState } from 'react'
import { useSearchParams } from 'next/navigation'
import { AlertCircle, CalendarClock, CheckCircle, ChevronLeft, ChevronRight, Phone, XCircle } from 'lucide-react'
import {
  addDays,
  bookingErrorMessage,
  cancelBooking,
  dateInZone,
  fetchAvailability,
  fetchBooking,
  longDate,
  rescheduleBooking,
  shortDay,
  timeInZone,
  type Availability,
  type Booking,
} from '@/lib/erp'
import { useAuth } from '../../components/AuthProvider'
import { Button, ButtonLink } from '../../components/ui/Button'
import BookingSummary from '../BookingSummary'

const WINDOW = 7

/** The length the customer picked, when it is not the service's usual one: moving keeps it. */
function chosenLength(b: Booking): number | undefined {
  const min = Math.round((new Date(b.endsAt).getTime() - new Date(b.startsAt).getTime()) / 60000)
  return b.offering && min !== b.offering.durationMin ? min : undefined
}

function Note({ tone, children }: { tone: 'error' | 'ok'; children: React.ReactNode }) {
  const Icon = tone === 'error' ? AlertCircle : CheckCircle
  return (
    <div
      role={tone === 'error' ? 'alert' : 'status'}
      className={[
        'flex items-start gap-2 p-3 rounded-[var(--radius-md)] text-sm',
        tone === 'error' ? 'bg-danger-soft text-danger-ink' : 'bg-sunken text-body',
      ].join(' ')}
    >
      <Icon size={16} className="flex-shrink-0 mt-0.5" aria-hidden="true" />
      <span>{children}</span>
    </div>
  )
}

/** Picks a new time for the same offering, location and party. */
function Reschedule({ booking, token, onDone }: { booking: Booking; token: string | null; onDone: (b: Booking) => void }) {
  const tz = booking.timezone
  const today = dateInZone(new Date(), tz)
  const [start, setStart] = useState(today)
  const [avail, setAvail] = useState<Availability | null>(null)
  const [day, setDay] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [saving, setSaving] = useState(false)
  const slug = booking.business?.slug ?? ''

  const load = useCallback(() => {
    setError(null)
    fetchAvailability(slug, {
      offeringId: booking.offeringId,
      locationId: booking.locationId ?? undefined,
      from: start,
      to: addDays(start, WINDOW - 1),
      party: booking.partySize,
      durationMin: chosenLength(booking),
    })
      .then(setAvail)
      .catch((err) => setError(bookingErrorMessage(err, 'No pudimos cargar los horarios.')))
  }, [slug, booking, start])

  useEffect(load, [load])

  const days = Array.from({ length: WINDOW }, (_, i) => addDays(start, i))
  const session = booking.offering?.mode === 'session'
  const options = useMemo(() => {
    const m: Record<string, { key: string; label: string; start?: string; sessionId?: string }[]> = {}
    for (const d of days) m[d] = []
    for (const s of avail?.slots ?? [])
      m[dateInZone(new Date(s.start), tz)]?.push({ key: s.start, label: timeInZone(s.start, tz), start: s.start })
    for (const s of avail?.sessions ?? [])
      if (s.id !== booking.sessionId && s.remaining >= booking.partySize)
        m[dateInZone(new Date(s.startsAt), tz)]?.push({ key: s.id, label: timeInZone(s.startsAt, tz), sessionId: s.id })
    return m
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [avail, start, tz])

  const pick = async (o: { start?: string; sessionId?: string }) => {
    setSaving(true)
    setError(null)
    try {
      onDone(await rescheduleBooking(booking.id, session ? { sessionId: o.sessionId } : { start: o.start }, token))
    } catch (err) {
      setError(bookingErrorMessage(err, 'No pudimos cambiar el horario.'))
      load()
    } finally {
      setSaving(false)
    }
  }

  return (
    <div className="space-y-3 border-t border-line pt-4">
      <p className="font-semibold text-ink">Elegí el nuevo horario</p>
      <div className="flex items-center gap-2">
        <Button
          variant="ghost"
          size="sm"
          iconOnly
          aria-label="Semana anterior"
          iconLeft={<ChevronLeft size={16} aria-hidden="true" />}
          disabled={start <= today}
          onClick={() => {
            setDay(null)
            const p = addDays(start, -WINDOW)
            setStart(p < today ? today : p)
          }}
        />
        <div className="grid grid-cols-7 gap-1 flex-1">
          {days.map((d) => (
            <button
              key={d}
              type="button"
              disabled={!options[d]?.length}
              aria-pressed={day === d}
              onClick={() => setDay(d)}
              className={[
                'rounded-[var(--radius-md)] border py-2 text-xs capitalize',
                day === d ? 'border-accent bg-accent-soft font-semibold' : 'border-line',
                !options[d]?.length ? 'opacity-40 cursor-not-allowed' : '',
              ].join(' ')}
            >
              {shortDay(d)}
            </button>
          ))}
        </div>
        <Button
          variant="ghost"
          size="sm"
          iconOnly
          aria-label="Semana siguiente"
          iconLeft={<ChevronRight size={16} aria-hidden="true" />}
          onClick={() => {
            setDay(null)
            setStart(addDays(start, WINDOW))
          }}
        />
      </div>
      {day && (
        <div className="flex flex-wrap gap-2">
          {options[day].map((o) => (
            <Button key={o.key} variant="secondary" size="sm" disabled={saving} onClick={() => pick(o)}>
              {o.label}
            </Button>
          ))}
        </div>
      )}
      {error && <Note tone="error">{error}</Note>}
    </div>
  )
}

export default function ManageBookingPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = use(params)
  return (
    <Suspense fallback={<p className="max-w-2xl mx-auto px-4 py-10 text-sm text-muted">Cargando…</p>}>
      <ManageBooking id={id} />
    </Suspense>
  )
}

function ManageBooking({ id }: { id: string }) {
  const token = useSearchParams().get('token')
  const { user, loading: authLoading, login } = useAuth()
  const [booking, setBooking] = useState<Booking | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [message, setMessage] = useState<string | null>(null)
  const [mode, setMode] = useState<'view' | 'reschedule' | 'cancel'>('view')
  const [busy, setBusy] = useState(false)

  useEffect(() => {
    if (authLoading) return
    if (!token && !user) {
      setError('Iniciá sesión con la cuenta con la que reservaste, o abrí el enlace que te dimos al reservar.')
      return
    }
    setError(null)
    fetchBooking(id, token)
      .then(setBooking)
      .catch((err) => setError(bookingErrorMessage(err, 'No pudimos cargar la reserva.')))
  }, [id, token, user, authLoading])

  const doCancel = async () => {
    if (!booking) return
    setBusy(true)
    try {
      setBooking(await cancelBooking(booking.id, token))
      setMessage('Listo: se canceló.')
      setMode('view')
    } catch (err) {
      setError(bookingErrorMessage(err, 'No pudimos cancelar.'))
    } finally {
      setBusy(false)
    }
  }

  if (error && !booking) {
    return (
      <div className="max-w-2xl mx-auto px-4 py-10 space-y-4">
        <Note tone="error">{error}</Note>
        {!user && !token && <Button onClick={login}>Iniciar sesión</Button>}
      </div>
    )
  }
  if (!booking) return <p className="max-w-2xl mx-auto px-4 py-10 text-sm text-muted">Cargando…</p>

  const active = booking.status === 'pending' || booking.status === 'confirmed'
  const cancellable = active && booking.canCancel
  const movable = active && booking.canReschedule
  const until = (at: string) => `hasta el ${longDate(at, booking.timezone)} a las ${timeInZone(at, booking.timezone)}`
  // One sentence when both deadlines coincide, one each when they differ.
  const deadlines =
    cancellable && movable && booking.changeUntil === booking.rescheduleUntil
      ? [`Podés cambiar el horario o cancelar ${until(booking.changeUntil!)}.`]
      : [
          movable && booking.rescheduleUntil ? `Podés cambiar el horario ${until(booking.rescheduleUntil)}.` : '',
          cancellable && booking.changeUntil ? `Podés cancelar ${until(booking.changeUntil)}.` : '',
        ].filter(Boolean)

  return (
    <div className="max-w-2xl mx-auto px-4 py-8 space-y-4">
      {user && (
        <nav className="iv__crumb">
          <Link href="/reservas">Mis reservas</Link>
          <span>/</span>
          <span>{booking.offering?.name}</span>
        </nav>
      )}
      <div className="bg-surface border border-line rounded-[var(--radius-lg)] p-6 space-y-4">
        <BookingSummary booking={booking} />
        {booking.partySize > 1 && <p className="text-sm text-muted">Para {booking.partySize}</p>}
        {booking.notes && <p className="text-sm text-body">“{booking.notes}”</p>}
        {booking.business?.phone && (
          <p className="text-sm text-muted inline-flex items-center gap-1.5">
            <Phone size={13} aria-hidden="true" />
            {booking.business.phone}
          </p>
        )}
        {active && booking.changeUntil && (
          <p className="text-xs text-muted">
            {deadlines.length > 0 ? deadlines.join(' ') : 'Ya pasó el plazo para cambiar o cancelar desde acá. Comunicate con el comercio.'}
          </p>
        )}

        {message && <Note tone="ok">{message}</Note>}
        {error && <Note tone="error">{error}</Note>}

        {(cancellable || movable) && mode === 'view' && (
          <div className="flex flex-wrap gap-2">
            {movable && (
              <Button variant="secondary" iconLeft={<CalendarClock size={16} aria-hidden="true" />} onClick={() => setMode('reschedule')}>
                Cambiar horario
              </Button>
            )}
            {cancellable && (
              <Button variant="ghost" iconLeft={<XCircle size={16} aria-hidden="true" />} onClick={() => setMode('cancel')}>
                Cancelar
              </Button>
            )}
          </div>
        )}
        {mode === 'cancel' && (
          <div className="border-t border-line pt-4 space-y-3">
            <p className="text-sm text-body">¿Seguro que querés cancelar? El horario queda libre para otra persona.</p>
            <div className="flex gap-2">
              <Button variant="danger" loading={busy} onClick={doCancel}>
                Sí, cancelar
              </Button>
              <Button variant="ghost" onClick={() => setMode('view')}>
                No
              </Button>
            </div>
          </div>
        )}
        {mode === 'reschedule' && (
          <>
            <Reschedule
              booking={booking}
              token={token}
              onDone={(b) => {
                setBooking(b)
                setMode('view')
                setMessage('Listo, cambiamos el horario.')
              }}
            />
            <Button variant="ghost" size="sm" onClick={() => setMode('view')}>
              Volver
            </Button>
          </>
        )}
      </div>
      {booking.business && (
        <ButtonLink href={`/comercios/${booking.business.slug}`} variant="secondary">
          Ir a {booking.business.name}
        </ButtonLink>
      )}
    </div>
  )
}
