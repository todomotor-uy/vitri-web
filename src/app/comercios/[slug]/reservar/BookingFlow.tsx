'use client'

import Link from 'next/link'
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { AlertCircle, CalendarCheck, CheckCircle, ChevronLeft, ChevronRight, Clock, LogIn, MapPin, Users } from 'lucide-react'
import {
  addDays,
  bookingErrorMessage,
  createBooking,
  dateInZone,
  durationChoices,
  fetchAvailability,
  fetchBookingInfo,
  formatDuration,
  hasProcessingTime,
  offeringDurations,
  formatPrice,
  longDateCap,
  newIdempotencyKey,
  shortDay,
  timeInZone,
  type Availability,
  type Booking,
  type BookingInfo,
  type PublicOffering,
  type Session,
  type Slot,
} from '@/lib/erp'
import { IS_SORA } from '@/lib/tenant'
import { MODALITY_LABELS, isModality } from '@/lib/modality'
import { useAuth } from '../../../components/AuthProvider'
import { Button, ButtonLink } from '../../../components/ui/Button'
import { Input, Textarea } from '../../../components/ui/Input'
import { Select } from '../../../components/ui/Select'

const WINDOW_DAYS = 7

function Step({ n, title, children, done }: { n: number; title: string; children: React.ReactNode; done?: boolean }) {
  return (
    <section className="bg-surface border border-line rounded-[var(--radius-lg)] p-5 space-y-3">
      <h2 className="font-display text-base font-bold text-ink flex items-center gap-2">
        <span
          className={[
            'w-6 h-6 rounded-full text-xs flex items-center justify-center',
            done ? 'bg-accent text-white' : 'bg-sunken text-muted',
          ].join(' ')}
          aria-hidden="true"
        >
          {n}
        </span>
        {title}
      </h2>
      {children}
    </section>
  )
}

function Choice({
  selected,
  onClick,
  children,
  disabled,
}: {
  selected: boolean
  onClick: () => void
  children: React.ReactNode
  disabled?: boolean
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled}
      aria-pressed={selected}
      className={[
        'text-left rounded-[var(--radius-md)] border px-3 py-2 text-sm transition-colors',
        selected ? 'border-accent bg-accent-soft text-ink' : 'border-line bg-surface text-body hover:border-line-strong',
        disabled ? 'opacity-40 cursor-not-allowed' : '',
      ].join(' ')}
    >
      {children}
    </button>
  )
}

function ErrorNote({ children }: { children: React.ReactNode }) {
  return (
    <div role="alert" className="flex items-start gap-2 p-3 rounded-[var(--radius-md)] bg-danger-soft text-danger-ink text-sm">
      <AlertCircle size={16} className="flex-shrink-0 mt-0.5" aria-hidden="true" />
      <span>{children}</span>
    </div>
  )
}

/** Locations an offering is available at: its own list, or all of them. */
function locationsFor(info: BookingInfo, o: PublicOffering | null) {
  if (!o) return []
  return info.locations.filter((l) => o.locationIds.length === 0 || o.locationIds.includes(l.id))
}

export default function BookingFlow({ slug, initialOffering }: { slug: string; initialOffering?: string }) {
  const { user, login } = useAuth()
  const [info, setInfo] = useState<BookingInfo | null>(null)
  const [loadError, setLoadError] = useState<string | null>(null)

  const [offeringId, setOfferingId] = useState<string | null>(initialOffering ?? null)
  const [locationId, setLocationId] = useState<string | null>(null)
  const [party, setParty] = useState(1)
  const [resourceId, setResourceId] = useState<string>('') // '' = any
  const [length, setLength] = useState(0) // 0 = the service's usual length
  const [windowStart, setWindowStart] = useState<string | null>(null)
  const [day, setDay] = useState<string | null>(null)
  const [avail, setAvail] = useState<Availability | null>(null)
  const [availLoading, setAvailLoading] = useState(false)
  const [availError, setAvailError] = useState<string | null>(null)
  const [slot, setSlot] = useState<Slot | null>(null)
  const [session, setSession] = useState<Session | null>(null)

  const [name, setName] = useState('')
  const [phone, setPhone] = useState('')
  const [email, setEmail] = useState('')
  const [notes, setNotes] = useState('')
  const [submitting, setSubmitting] = useState(false)
  const [submitError, setSubmitError] = useState<string | null>(null)
  const [done, setDone] = useState<Booking | null>(null)
  // One key per attempt: a retry after a timeout must not book twice, a
  // changed choice is a new booking.
  const idemKey = useRef(newIdempotencyKey())

  useEffect(() => {
    fetchBookingInfo(slug)
      .then((i) => {
        setInfo(i)
        if (i.offerings.length === 1) setOfferingId(i.offerings[0].id)
      })
      .catch((err) => setLoadError(bookingErrorMessage(err, 'No pudimos cargar las opciones de reserva.')))
  }, [slug])

  useEffect(() => {
    if (user) {
      setName((n) => n || user.name || '')
      setEmail((e) => e || user.email || '')
    }
  }, [user])

  const offering = useMemo(() => info?.offerings.find((o) => o.id === offeringId) ?? null, [info, offeringId])
  // A business without an agenda per location takes bookings for itself: no place to pick.
  const byLocation = info?.agendas.locations ?? true
  const locs = useMemo(() => (info && byLocation ? locationsFor(info, offering) : []), [info, offering, byLocation])
  const location = locs.find((l) => l.id === locationId) ?? (locs.length === 1 ? locs[0] : null)
  const tz = avail?.timezone || location?.timezone || info?.timezone || 'America/Montevideo'
  const policy = offering?.policy ?? info?.policy
  const v = info?.vocabulary
  const providers = useMemo(
    () => (info?.agendas.resources && offering ? info.resources.filter((r) => offering.resourceIds.includes(r.id)) : []),
    [info, offering]
  )
  const lengths =
    offering && offering.mode !== 'session' && !hasProcessingTime(offering) ? durationChoices(offering.durationMin, offering.durationOptions) : []
  const durationMin = lengths.length > 1 && lengths.includes(length) ? length : undefined
  const today = dateInZone(new Date(), tz)
  const lastDay = policy ? addDays(today, policy.maxAdvanceDays) : addDays(today, 60)

  // Reset the downstream choices whenever an upstream one changes.
  useEffect(() => {
    setSlot(null)
    setSession(null)
    setDay(null)
    idemKey.current = newIdempotencyKey()
  }, [offeringId, locationId, party, resourceId, durationMin])

  useEffect(() => {
    if (offering) setParty((p) => Math.min(Math.max(p, offering.partyMin), offering.partyMax))
    setResourceId('')
    setLength(0)
  }, [offering])

  useEffect(() => {
    if (!windowStart && info) setWindowStart(dateInZone(new Date(), info.timezone))
  }, [info, windowStart])

  const ready = !!(offering && (!byLocation || (locs.length === 0 ? offering.mode === 'session' : location)) && windowStart)

  const loadAvailability = useCallback(async () => {
    if (!offering || !windowStart || !ready) return
    setAvailLoading(true)
    setAvailError(null)
    try {
      const a = await fetchAvailability(slug, {
        offeringId: offering.id,
        locationId: location?.id,
        resourceId: resourceId || undefined,
        from: windowStart,
        to: addDays(windowStart, WINDOW_DAYS - 1),
        party,
        durationMin,
      })
      setAvail(a)
    } catch (err) {
      setAvail(null)
      setAvailError(bookingErrorMessage(err, 'No pudimos cargar los horarios.'))
    } finally {
      setAvailLoading(false)
    }
  }, [slug, offering, location, resourceId, windowStart, party, durationMin, ready])

  useEffect(() => {
    loadAvailability()
  }, [loadAvailability])

  const days = useMemo(() => (windowStart ? Array.from({ length: WINDOW_DAYS }, (_, i) => addDays(windowStart, i)) : []), [windowStart])
  const byDay = useMemo(() => {
    const m: Record<string, { slots: Slot[]; sessions: Session[] }> = {}
    for (const d of days) m[d] = { slots: [], sessions: [] }
    for (const s of avail?.slots ?? []) m[dateInZone(new Date(s.start), tz)]?.slots.push(s)
    for (const s of avail?.sessions ?? []) m[dateInZone(new Date(s.startsAt), tz)]?.sessions.push(s)
    return m
  }, [avail, days, tz])

  // Land on the first day with something free.
  useEffect(() => {
    if (!avail || day) return
    const first = days.find((d) => byDay[d].slots.length > 0 || byDay[d].sessions.some((s) => s.remaining >= party))
    if (first) setDay(first)
  }, [avail, byDay, days, day, party])

  if (loadError) {
    return (
      <div className="max-w-2xl mx-auto px-4 py-10 space-y-4">
        <ErrorNote>{loadError}</ErrorNote>
        <ButtonLink href={`/comercios/${slug}`} variant="secondary">
          Volver al comercio
        </ButtonLink>
      </div>
    )
  }
  if (!info || !v || !policy) {
    return <p className="max-w-2xl mx-auto px-4 py-10 text-sm text-muted">Cargando…</p>
  }

  if (done) {
    const manage = done.manageToken ? `/reservas/${done.id}?token=${encodeURIComponent(done.manageToken)}` : `/reservas/${done.id}`
    return (
      <div className="max-w-2xl mx-auto px-4 py-10 space-y-5">
        <div className="bg-surface border border-line rounded-[var(--radius-lg)] p-6 space-y-3">
          <p className="inline-flex items-center gap-2 text-accent font-semibold">
            <CheckCircle size={18} aria-hidden="true" />
            {done.status === 'pending' ? 'Pedido enviado: el comercio lo tiene que confirmar' : '¡Listo! Quedó reservado'}
          </p>
          <h1 className="font-display text-2xl font-bold text-ink">{done.offering?.name}</h1>
          <p className="text-body">
            {longDateCap(done.startsAt, done.timezone)}, {timeInZone(done.startsAt, done.timezone)} a{' '}
            {timeInZone(done.endsAt, done.timezone)}
          </p>
          {done.location && (
            <p className="text-sm text-muted inline-flex items-center gap-1.5">
              <MapPin size={13} aria-hidden="true" />
              {done.location.name}
              {done.location.address ? ` · ${done.location.address}` : ''}
            </p>
          )}
          {done.assigned.length > 0 && (
            <p className="text-sm text-muted">
              {v.resource}: {done.assigned.map((a) => a.name).join(', ')}
            </p>
          )}
          {done.partySize > 1 && (
            <p className="text-sm text-muted">
              {v.party}: {done.partySize}
            </p>
          )}
        </div>
        {done.manageToken && (
          <div className="p-4 rounded-[var(--radius-md)] bg-sunken text-sm text-body space-y-2">
            <p className="font-semibold text-ink">Guardá este enlace</p>
            <p>Es la forma de ver, cambiar o cancelar tu {v.booking.toLowerCase()} sin cuenta.</p>
            <Link href={manage} className="text-accent break-all underline">
              {typeof window !== 'undefined' ? `${window.location.origin}${manage}` : manage}
            </Link>
          </div>
        )}
        <div className="flex flex-wrap gap-2">
          <ButtonLink href={manage}>Ver mi {v.booking.toLowerCase()}</ButtonLink>
          <ButtonLink href={`/comercios/${slug}`} variant="secondary">
            Volver a {info.business.name}
          </ButtonLink>
        </div>
      </div>
    )
  }

  const mustLogin = !policy.allowGuest && !user
  const picked = offering?.mode === 'session' ? !!session : !!slot

  const submit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!offering) return
    setSubmitError(null)
    if (!name.trim()) return setSubmitError('Necesitamos tu nombre.')
    if (!phone.trim() && !email.trim()) return setSubmitError('Dejanos un teléfono o un email para avisarte cualquier cambio.')
    setSubmitting(true)
    try {
      const b = await createBooking(
        {
          businessSlug: slug,
          offeringId: offering.id,
          locationId: location?.id,
          resourceId: resourceId || null,
          sessionId: session?.id ?? null,
          start: slot?.start,
          partySize: party,
          durationMin,
          name: name.trim(),
          phone: phone.trim() || undefined,
          email: email.trim() || undefined,
          notes: notes.trim() || undefined,
        },
        idemKey.current
      )
      setDone(b)
      window.scrollTo({ top: 0 })
    } catch (err) {
      setSubmitError(bookingErrorMessage(err, 'No pudimos hacer la reserva. Revisá los datos.'))
      // The slot may have just gone: show what is free now.
      idemKey.current = newIdempotencyKey()
      setSlot(null)
      setSession(null)
      loadAvailability()
    } finally {
      setSubmitting(false)
    }
  }

  let n = 0
  const daySel = day ? byDay[day] : null

  return (
    <div className="max-w-2xl mx-auto px-4 py-8 space-y-4">
      <nav className="iv__crumb">
        <Link href={`/comercios/${slug}`}>{info.business.name}</Link>
        <span>/</span>
        <span>Reservar</span>
      </nav>
      <h1 className="font-display text-2xl sm:text-3xl font-bold text-ink" style={{ letterSpacing: '-0.025em' }}>
        {v.booking} en {info.business.name}
      </h1>

      {IS_SORA && info.offerings.length === 1 && isModality(info.offerings[0].modality) && (
        <p className="text-sm text-muted">
          {info.offerings[0].name} · {MODALITY_LABELS[info.offerings[0].modality]}
        </p>
      )}

      {info.offerings.length === 0 && <p className="text-sm text-muted">Todavía no hay nada para reservar.</p>}

      {info.offerings.length > 1 && (
        <Step n={++n} title={`Elegí ${v.offering.toLowerCase()}`} done={!!offering}>
          <div className="grid gap-2">
            {info.offerings.map((o) => {
              const price = formatPrice(o.price, o.currency, o.priceFrom)
              return (
                <Choice key={o.id} selected={o.id === offeringId} onClick={() => setOfferingId(o.id)}>
                  <span className="flex flex-wrap items-center gap-x-3">
                    <span className="font-semibold text-ink flex-1">{o.name}</span>
                    <span className="text-muted inline-flex items-center gap-1">
                      <Clock size={12} aria-hidden="true" />
                      {offeringDurations(o).map(formatDuration).join(' o ')}
                    </span>
                    {price && <span className="font-semibold">{price}</span>}
                    {IS_SORA && isModality(o.modality) && <span className="text-muted">{MODALITY_LABELS[o.modality]}</span>}
                  </span>
                  {o.description && <span className="block text-xs text-muted mt-0.5 line-clamp-2">{o.description}</span>}
                </Choice>
              )
            })}
          </div>
        </Step>
      )}

      {offering && (locs.length > 1 || offering.partyMax > 1 || providers.length > 0 || lengths.length > 1) && (
        <Step n={++n} title="Detalles" done>
          {lengths.length > 1 && (
            <div>
              <p className="tm-field__label mb-2">Duración</p>
              <div className="flex flex-wrap gap-2">
                {lengths.map((m) => (
                  <Choice key={m} selected={(durationMin ?? offering.durationMin) === m} onClick={() => setLength(m)}>
                    {formatDuration(m)}
                  </Choice>
                ))}
              </div>
            </div>
          )}
          {locs.length > 1 && (
            <div>
              <p className="tm-field__label mb-2">{v.location}</p>
              <div className="grid sm:grid-cols-2 gap-2">
                {locs.map((l) => (
                  <Choice key={l.id} selected={l.id === location?.id} onClick={() => setLocationId(l.id)}>
                    <span className="font-semibold text-ink block">{l.name}</span>
                    {l.address && <span className="text-xs text-muted">{l.address}</span>}
                  </Choice>
                ))}
              </div>
            </div>
          )}
          {offering.partyMax > 1 && (
            <div className="max-w-[200px]">
              <Select
                label={v.party}
                value={String(party)}
                onChange={(e) => setParty(Number(e.target.value))}
                options={Array.from({ length: offering.partyMax - offering.partyMin + 1 }, (_, i) => String(offering.partyMin + i))}
              />
            </div>
          )}
          {providers.length > 0 && (
            <div>
              <p className="tm-field__label mb-2">{v.resource}</p>
              <div className="flex flex-wrap gap-2">
                <Choice selected={resourceId === ''} onClick={() => setResourceId('')}>
                  Cualquiera
                </Choice>
                {providers
                  .filter((r) => !location || r.locationIds.length === 0 || r.locationIds.includes(location.id))
                  .map((r) => (
                    <Choice key={r.id} selected={resourceId === r.id} onClick={() => setResourceId(r.id)}>
                      {r.name}
                    </Choice>
                  ))}
              </div>
            </div>
          )}
        </Step>
      )}

      {offering && ready && windowStart && (
        <Step n={++n} title="Día y horario" done={picked}>
          <div className="flex items-center gap-2">
            <Button
              variant="ghost"
              size="sm"
              iconOnly
              aria-label="Semana anterior"
              iconLeft={<ChevronLeft size={16} aria-hidden="true" />}
              disabled={windowStart <= today}
              onClick={() => {
                setDay(null)
                const prev = addDays(windowStart, -WINDOW_DAYS)
                setWindowStart(prev < today ? today : prev)
              }}
            />
            <div className="grid grid-cols-7 gap-1 flex-1">
              {days.map((d) => {
                const count = byDay[d].slots.length + byDay[d].sessions.filter((s) => s.remaining >= party).length
                return (
                  <button
                    key={d}
                    type="button"
                    disabled={count === 0}
                    onClick={() => setDay(d)}
                    aria-pressed={day === d}
                    className={[
                      'rounded-[var(--radius-md)] border py-2 text-xs capitalize',
                      day === d ? 'border-accent bg-accent-soft text-ink font-semibold' : 'border-line text-body',
                      count === 0 ? 'opacity-40 cursor-not-allowed' : 'hover:border-line-strong',
                    ].join(' ')}
                  >
                    {shortDay(d)}
                  </button>
                )
              })}
            </div>
            <Button
              variant="ghost"
              size="sm"
              iconOnly
              aria-label="Semana siguiente"
              iconLeft={<ChevronRight size={16} aria-hidden="true" />}
              disabled={addDays(windowStart, WINDOW_DAYS) > lastDay}
              onClick={() => {
                setDay(null)
                setWindowStart(addDays(windowStart, WINDOW_DAYS))
              }}
            />
          </div>

          {availError && <ErrorNote>{availError}</ErrorNote>}
          {availLoading && <p className="text-sm text-muted">Buscando horarios…</p>}
          {!availLoading && avail && !day && (
            <p className="text-sm text-muted">No hay horarios libres esta semana. Probá con la siguiente.</p>
          )}

          {!availLoading && daySel && (
            <div className="space-y-2">
              <p className="text-sm text-muted">{longDateCap(`${day}T12:00:00Z`, 'UTC')}</p>
              {offering.mode === 'session' ? (
                <div className="grid sm:grid-cols-2 gap-2">
                  {daySel.sessions.map((s) => (
                    <Choice
                      key={s.id}
                      selected={session?.id === s.id}
                      disabled={s.remaining < party}
                      onClick={() => setSession(s)}
                    >
                      <span className="font-semibold text-ink">
                        {timeInZone(s.startsAt, tz)}–{timeInZone(s.endsAt, tz)}
                      </span>
                      <span className="block text-xs text-muted">
                        {s.remaining > 0 ? `Quedan ${s.remaining} lugares` : 'Completo'}
                        {s.note ? ` · ${s.note}` : ''}
                      </span>
                    </Choice>
                  ))}
                </div>
              ) : (
                <div className="flex flex-wrap gap-2">
                  {daySel.slots.map((s) => (
                    <Choice key={s.start} selected={slot?.start === s.start} onClick={() => setSlot(s)}>
                      {timeInZone(s.start, tz)}
                    </Choice>
                  ))}
                </div>
              )}
            </div>
          )}
        </Step>
      )}

      {offering && picked && (
        <Step n={++n} title="Tus datos" done={false}>
          {mustLogin ? (
            <div className="space-y-3">
              <p className="text-sm text-body">Para reservar en este comercio tenés que iniciar sesión.</p>
              <Button onClick={login} iconLeft={<LogIn size={16} aria-hidden="true" />}>
                Iniciar sesión
              </Button>
            </div>
          ) : (
            <form onSubmit={submit} className="space-y-3">
              <div className="p-3 rounded-[var(--radius-md)] bg-sunken text-sm text-body space-y-1">
                <p className="font-semibold text-ink">{offering.name}</p>
                <p className="capitalize">
                  {longDateCap(slot?.start ?? session!.startsAt, tz)}, {timeInZone(slot?.start ?? session!.startsAt, tz)}
                  {slot ? ` a ${timeInZone(slot.end, tz)}` : ''}
                </p>
                {location && (
                  <p className="text-muted inline-flex items-center gap-1">
                    <MapPin size={12} aria-hidden="true" />
                    {location.name}
                  </p>
                )}
                {party > 1 && (
                  <p className="text-muted inline-flex items-center gap-1 ml-3">
                    <Users size={12} aria-hidden="true" />
                    {party}
                  </p>
                )}
              </div>
              <Input label="Nombre" required value={name} maxLength={120} onChange={(e) => setName(e.target.value)} autoComplete="name" />
              <div className="grid sm:grid-cols-2 gap-3">
                <Input label="Teléfono" type="tel" value={phone} maxLength={40} onChange={(e) => setPhone(e.target.value)} autoComplete="tel" />
                <Input label="Email" type="email" value={email} maxLength={200} onChange={(e) => setEmail(e.target.value)} autoComplete="email" />
              </div>
              <Textarea label="Comentarios (opcional)" value={notes} maxLength={500} rows={2} onChange={(e) => setNotes(e.target.value)} />
              {policy.cancelUntilMin > 0 && (
                <p className="text-xs text-muted">
                  Podés cambiar el horario o cancelar hasta {formatDuration(policy.cancelUntilMin)} antes.
                </p>
              )}
              {submitError && <ErrorNote>{submitError}</ErrorNote>}
              <Button type="submit" loading={submitting} iconLeft={<CalendarCheck size={16} aria-hidden="true" />}>
                {policy.requiresApproval ? `Pedir ${v.booking.toLowerCase()}` : `Confirmar ${v.booking.toLowerCase()}`}
              </Button>
            </form>
          )}
        </Step>
      )}
      {submitError && !picked && <ErrorNote>{submitError}</ErrorNote>}
    </div>
  )
}
