'use client'

import { useEffect, useMemo, useState } from 'react'
import { Mail, Phone, X } from 'lucide-react'
import { Button } from '../../components/ui/Button'
import { Badge } from '../../components/ui/Badge'
import { Input, Textarea } from '../../components/ui/Input'
import { Select } from '../../components/ui/Select'
import {
  SOURCE_LABELS,
  bookingSegments,
  hasProcessingTime,
  createBizBooking,
  dateInZone,
  durationChoices,
  eventLabel,
  fetchBizBooking,
  fetchPanelAvailability,
  formatDuration,
  longDateCap,
  timeInZone,
  updateBizBooking,
  zonedToIso,
  type Availability,
  type Booking,
  type BookingSource,
  type BusinessLocation,
  type Offering,
  type Resource,
  agree,
  statusLabel,
} from '@/lib/erp'
import { STATUS_TONE } from '../../reservas/BookingSummary'
import { Checkbox, Note, useAction } from '../ui'
import { useBiz } from './BizContext'

/** A panel sliding in from the right, for one booking or a new one. */
export function Drawer({ title, onClose, children }: { title: string; onClose: () => void; children: React.ReactNode }) {
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onClose()
    document.addEventListener('keydown', onKey)
    return () => document.removeEventListener('keydown', onKey)
  }, [onClose])
  return (
    <div className="fixed inset-0 z-[100] flex justify-end" role="dialog" aria-modal="true" aria-label={title}>
      <button type="button" className="absolute inset-0" style={{ background: 'rgba(0, 0, 0, 0.3)' }} aria-label="Cerrar" onClick={onClose} />
      <div className="relative w-full max-w-md h-full overflow-y-auto bg-surface border-l border-line p-5 space-y-4 shadow-pop">
        <div className="flex items-center justify-between gap-3">
          <h2 className="font-display text-lg font-bold text-ink">{title}</h2>
          <Button variant="ghost" size="sm" iconOnly aria-label="Cerrar" iconLeft={<X size={16} aria-hidden="true" />} onClick={onClose} />
        </div>
        {children}
      </div>
    </div>
  )
}

/** The working blocks and the pause of a booking with processing time; nothing otherwise. */
export function ProcessingStretches({ booking, tz, className = '' }: { booking: Booking; tz: string; className?: string }) {
  const seg = bookingSegments(booking)
  if (!seg) return null
  const range = (s: { startsAt: string; endsAt: string }) => `${timeInZone(s.startsAt, tz)}–${timeInZone(s.endsAt, tz)}`
  return (
    <span className={`block text-muted ${className}`}>
      <span className="block">
        Atención {range(seg.blocks[0])} y {range(seg.blocks[1])}
      </span>
      <span className="block">Pausa {range(seg.gap)}</span>
    </span>
  )
}

/** One booking, with what the business can do with it. */
export function BookingDetail({
  booking: initial,
  resources,
  onChanged,
}: {
  booking: Booking
  resources: Resource[]
  onChanged: (b: Booking) => void
}) {
  const biz = useBiz()
  const v = biz.vocabulary
  const [b, setB] = useState(initial)
  const [notes, setNotes] = useState(initial.internalNotes ?? '')
  const [moving, setMoving] = useState(false)
  const tz = b.timezone
  const [day, setDay] = useState(dateInZone(new Date(b.startsAt), tz))
  const [time, setTime] = useState(timeInZone(b.startsAt, tz))
  const [resourceId, setResourceId] = useState(b.resources[0]?.resourceId ?? '')
  const [force, setForce] = useState(false)
  const [reason, setReason] = useState('')
  const { busy, error, done, run } = useAction()
  const [now] = useState(() => Date.now())

  // The list rows carry no history: fetch the whole booking.
  // Parents key this by booking id, so a different booking remounts it.
  useEffect(() => {
    let live = true
    fetchBizBooking(biz.id, initial.id)
      .then((full) => {
        if (!live) return
        setB(full)
        setNotes(full.internalNotes ?? '')
      })
      .catch(() => {})
    return () => {
      live = false
    }
  }, [initial.id, biz.id])

  const apply = (input: Parameters<typeof updateBizBooking>[2], ok: string) =>
    run(async () => {
      const next = await updateBizBooking(biz.id, b.id, input)
      setB(next)
      onChanged(next)
    }, ok)

  const active = b.status === 'pending' || b.status === 'confirmed'
  const past = new Date(b.startsAt).getTime() < now

  return (
    <div className="space-y-4">
      <div className="space-y-1">
        <Badge tone={STATUS_TONE[b.status]} dot>
          {statusLabel(b.status, v.booking)}
        </Badge>
        <p className="font-semibold text-ink text-lg">{b.offering?.name}</p>
        <p className="text-sm text-body">
          {longDateCap(b.startsAt, tz)}, {timeInZone(b.startsAt, tz)}–{timeInZone(b.endsAt, tz)}
        </p>
        <ProcessingStretches booking={b} tz={tz} className="text-sm" />
        {b.location && <p className="text-sm text-muted">{b.location.name}</p>}
        {b.assigned.length > 0 && (
          <p className="text-sm text-muted">
            {v.resource}: {b.assigned.map((a) => a.name).join(', ')}
          </p>
        )}
        {b.partySize > 1 && (
          <p className="text-sm text-muted">
            {v.party}: {b.partySize}
          </p>
        )}
      </div>

      <div className="p-3 rounded-[var(--radius-md)] bg-sunken text-sm space-y-1">
        <p className="font-semibold text-ink">{b.customerName}</p>
        {b.customerPhone && (
          <a href={`tel:${b.customerPhone}`} className="flex items-center gap-1.5 text-body">
            <Phone size={13} aria-hidden="true" /> {b.customerPhone}
          </a>
        )}
        {b.customerEmail && (
          <a href={`mailto:${b.customerEmail}`} className="flex items-center gap-1.5 text-body break-all">
            <Mail size={13} aria-hidden="true" /> {b.customerEmail}
          </a>
        )}
        {b.notes && <p className="text-muted">“{b.notes}”</p>}
        <p className="text-xs text-muted">Origen: {SOURCE_LABELS[b.source] ?? b.source}</p>
      </div>

      {error && <Note>{error}</Note>}
      {done && <Note tone="ok">{done}</Note>}

      {active && (
        <div className="flex flex-wrap gap-2">
          {b.status === 'pending' && (
            <Button size="sm" loading={busy} onClick={() => apply({ status: 'confirmed' }, 'Confirmada.')}>
              Confirmar
            </Button>
          )}
          {past && (
            <>
              <Button size="sm" variant="secondary" disabled={busy} onClick={() => apply({ status: 'completed' }, 'Marcada como completada.')}>
                Vino
              </Button>
              <Button size="sm" variant="secondary" disabled={busy} onClick={() => apply({ status: 'no_show' }, 'Marcada como ausente.')}>
                No vino
              </Button>
            </>
          )}
          {b.offering?.mode !== 'session' && (
            <Button size="sm" variant="ghost" onClick={() => setMoving((m) => !m)}>
              Mover
            </Button>
          )}
        </div>
      )}

      {moving && active && (
        <div className="border border-line rounded-[var(--radius-md)] p-3 space-y-2">
          <div className="grid grid-cols-2 gap-2">
            <Input label="Día" type="date" size="sm" value={day} onChange={(e) => setDay(e.target.value)} />
            <Input label="Hora" type="time" size="sm" value={time} onChange={(e) => setTime(e.target.value)} />
          </div>
          {biz.agendas.resources && resources.length > 0 && (
            <Select
              label={v.resource}
              size="sm"
              value={resourceId}
              onChange={(e) => setResourceId(e.target.value)}
              options={[{ value: '', label: 'Cualquiera libre' }, ...resources.map((r) => ({ value: r.id, label: r.name }))]}
            />
          )}
          <Checkbox checked={force} onChange={setForce}>
            Aunque esté fuera del horario
          </Checkbox>
          <Button
            size="sm"
            loading={busy}
            onClick={() =>
              apply({ start: zonedToIso(day, time, tz), resourceId: resourceId || null, force }, 'La movimos.').then(
                (ok) => ok && setMoving(false)
              )
            }
          >
            Mover a ese horario
          </Button>
        </div>
      )}

      <div className="space-y-2">
        <Textarea
          label="Notas internas"
          hint="Solo las ve el equipo."
          rows={3}
          maxLength={1000}
          value={notes}
          onChange={(e) => setNotes(e.target.value)}
        />
        <Button
          size="sm"
          variant="secondary"
          disabled={busy || notes === (b.internalNotes ?? '')}
          onClick={() => apply({ internalNotes: notes }, 'Guardamos la nota.')}
        >
          Guardar nota
        </Button>
      </div>

      {active && (
        <div className="border-t border-line pt-4 space-y-2">
          <Input label="Motivo (opcional)" size="sm" value={reason} maxLength={200} onChange={(e) => setReason(e.target.value)} />
          <Button size="sm" variant="danger" disabled={busy} onClick={() => apply({ status: 'cancelled', reason }, 'Cancelada.')}>
            Cancelar {v.booking.toLowerCase()}
          </Button>
        </div>
      )}

      {b.history && b.history.length > 0 && (
        <div className="border-t border-line pt-4">
          <p className="text-xs font-semibold text-muted mb-2">Historial</p>
          <ul className="text-xs text-muted space-y-1">
            {b.history.map((h) => (
              <li key={h.id}>
                {new Date(h.createdAt).toLocaleString('es-UY', { timeZone: tz, dateStyle: 'short', timeStyle: 'short' })} ·{' '}
                {eventLabel(h.kind, h.actorKind)}
                {h.detail ? ` · ${h.detail}` : ''}
              </li>
            ))}
          </ul>
        </div>
      )}
    </div>
  )
}

/** Taking a booking by hand: a phone call or someone at the counter. */
export function NewBookingForm({
  offerings,
  locations,
  resources,
  defaultDay,
  defaultResourceId,
  onCreated,
}: {
  offerings: Offering[]
  locations: BusinessLocation[]
  resources: Resource[]
  defaultDay: string
  defaultResourceId?: string
  onCreated: (b: Booking) => void
}) {
  const biz = useBiz()
  const v = biz.vocabulary
  const tz = biz.timezone
  const active = offerings.filter((o) => o.active)
  const [offeringId, setOfferingId] = useState(active[0]?.id ?? '')
  const offering = active.find((o) => o.id === offeringId)
  const locs = biz.agendas.locations
    ? locations.filter((l) => l.active && (!offering || offering.locationIds.length === 0 || offering.locationIds.includes(l.id)))
    : []
  const [locationId, setLocationId] = useState('')
  const [resourceId, setResourceId] = useState(defaultResourceId ?? '')
  const [party, setParty] = useState(1)
  const [length, setLength] = useState(0)
  const [day, setDay] = useState(defaultDay)
  const [avail, setAvail] = useState<Availability | null>(null)
  const [start, setStart] = useState('')
  const [sessionId, setSessionId] = useState('')
  const [manual, setManual] = useState(false)
  const [manualTime, setManualTime] = useState('10:00')
  const [name, setName] = useState('')
  const [phone, setPhone] = useState('')
  const [email, setEmail] = useState('')
  const [notes, setNotes] = useState('')
  const [source, setSource] = useState<BookingSource>('phone')
  const { busy, error, run, setError } = useAction()

  const loc = locs.find((l) => l.id === locationId) ?? (locs.length === 1 ? locs[0] : undefined)
  const lengths =
    offering && offering.mode !== 'session' && !hasProcessingTime(offering) ? durationChoices(offering.durationMin, offering.durationOptions) : []
  const durationMin = lengths.includes(length) ? length : undefined
  const candidates = useMemo(
    () =>
      (biz.agendas.resources ? resources : []).filter(
        (r) =>
          r.active &&
          (!offering?.resourceKind || r.kind === offering.resourceKind) &&
          (!offering?.providers.length || offering.providers.some((p) => p.resourceId === r.id))
      ),
    [resources, offering, biz.agendas.resources]
  )

  useEffect(() => {
    setStart('')
    setSessionId('')
    if (!offering) return
    if (locs.length > 1 && !loc && offering.mode !== 'session') return
    fetchPanelAvailability(biz.id, {
      offeringId: offering.id,
      locationId: loc?.id,
      resourceId: resourceId || undefined,
      from: day,
      to: day,
      party,
      durationMin,
    })
      .then(setAvail)
      .catch(() => setAvail(null))
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [biz.id, offeringId, loc?.id, resourceId, day, party, durationMin])

  if (active.length === 0) return <Note tone="info">Primero cargá {agree(v.offering, 'una', 'un')} {v.offering.toLowerCase()}.</Note>

  const submit = () => {
    if (!offering) return
    if (!name.trim()) return setError('Falta el nombre.')
    const when = manual ? zonedToIso(day, manualTime, tz) : start
    if (offering.mode === 'session' ? !sessionId : !when) return setError('Elegí un horario.')
    return run(async () => {
      const b = await createBizBooking(biz.id, {
        offeringId: offering.id,
        locationId: loc?.id,
        resourceId: resourceId || null,
        sessionId: sessionId || null,
        start: offering.mode === 'session' ? undefined : when,
        partySize: party,
        durationMin,
        name: name.trim(),
        phone: phone.trim() || undefined,
        email: email.trim() || undefined,
        notes: notes.trim() || undefined,
        source,
        force: manual,
      })
      onCreated(b)
    }, undefined, 'No pudimos tomar la reserva.')
  }

  return (
    <div className="space-y-3">
      <Select
        label={v.offering}
        value={offeringId}
        onChange={(e) => {
          setOfferingId(e.target.value)
          setLength(0)
        }}
        options={active.map((o) => ({ value: o.id, label: o.name }))}
      />
      {offering && lengths.length > 1 && (
        <Select
          label="Duración"
          value={String(durationMin ?? offering.durationMin)}
          onChange={(e) => setLength(Number(e.target.value))}
          options={lengths.map((m) => ({ value: String(m), label: formatDuration(m) }))}
        />
      )}
      {locs.length > 1 && (
        <Select
          label={v.location}
          value={loc?.id ?? ''}
          placeholder="Elegí uno"
          onChange={(e) => setLocationId(e.target.value)}
          options={locs.map((l) => ({ value: l.id, label: l.name }))}
        />
      )}
      <div className="grid grid-cols-2 gap-2">
        {offering && offering.mode !== 'session' && candidates.length > 0 && (
          <Select
            label={v.resource}
            value={resourceId}
            onChange={(e) => setResourceId(e.target.value)}
            options={[{ value: '', label: 'Cualquiera libre' }, ...candidates.map((r) => ({ value: r.id, label: r.name }))]}
          />
        )}
        {offering && offering.partyMax > 1 && (
          <Input
            label={v.party}
            type="number"
            min={offering.partyMin}
            max={offering.partyMax}
            value={party}
            onChange={(e) => setParty(Math.max(1, Number(e.target.value) || 1))}
          />
        )}
      </div>
      <Input label="Día" type="date" value={day} onChange={(e) => setDay(e.target.value)} />

      {offering?.mode === 'session' ? (
        <div className="flex flex-wrap gap-2">
          {(avail?.sessions ?? []).length === 0 && <p className="text-sm text-muted">No hay horarios ese día.</p>}
          {(avail?.sessions ?? []).map((s) => (
            <Button
              key={s.id}
              size="sm"
              variant={sessionId === s.id ? 'primary' : 'secondary'}
              disabled={s.remaining < party}
              onClick={() => setSessionId(s.id)}
            >
              {timeInZone(s.startsAt, tz)} · {s.remaining} lugares
            </Button>
          ))}
        </div>
      ) : (
        <>
          {!manual && (
            <div className="flex flex-wrap gap-1.5 max-h-48 overflow-y-auto">
              {(avail?.slots ?? []).length === 0 && <p className="text-sm text-muted">No hay horarios libres ese día.</p>}
              {(avail?.slots ?? []).map((s) => (
                <Button
                  key={s.start}
                  size="sm"
                  variant={start === s.start ? 'primary' : 'secondary'}
                  onClick={() => setStart(s.start)}
                >
                  {timeInZone(s.start, tz)}
                </Button>
              ))}
            </div>
          )}
          <Checkbox checked={manual} onChange={setManual}>
            Otra hora, aunque esté fuera del horario
          </Checkbox>
          {manual && <Input label="Hora" type="time" value={manualTime} onChange={(e) => setManualTime(e.target.value)} />}
        </>
      )}

      <div className="border-t border-line pt-3 space-y-2">
        <Input label="Nombre" required value={name} maxLength={120} onChange={(e) => setName(e.target.value)} />
        <div className="grid grid-cols-2 gap-2">
          <Input label="Teléfono" type="tel" value={phone} maxLength={40} onChange={(e) => setPhone(e.target.value)} />
          <Input label="Email" type="email" value={email} maxLength={200} onChange={(e) => setEmail(e.target.value)} />
        </div>
        <Textarea label="Comentarios" rows={2} value={notes} maxLength={500} onChange={(e) => setNotes(e.target.value)} />
        <Select
          label="Cómo llegó"
          value={source}
          onChange={(e) => setSource(e.target.value as BookingSource)}
          options={(['phone', 'walk_in', 'panel'] as BookingSource[]).map((s) => ({ value: s, label: SOURCE_LABELS[s] }))}
        />
      </div>
      {error && <Note>{error}</Note>}
      <Button loading={busy} onClick={submit}>
        Tomar {v.booking.toLowerCase()}
      </Button>
    </div>
  )
}
