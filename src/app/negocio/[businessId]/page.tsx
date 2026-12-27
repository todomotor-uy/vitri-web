'use client'

import Link from 'next/link'
import { useCallback, useEffect, useMemo, useState } from 'react'
import { ChevronLeft, ChevronRight, Plus } from 'lucide-react'
import { Button } from '../../components/ui/Button'
import { Select } from '../../components/ui/Select'
import {
  addDays,
  bookingErrorMessage,
  bookingSegments,
  dateInZone,
  fetchAgenda,
  fetchLocationAgendas,
  fetchOfferings,
  longDateCap,
  minutesInZone,
  shortDay,
  timeInZone,
  type Agenda,
  type Booking,
  type BookingSegments,
  type BusinessLocation,
  type Offering,
  type TimeStretch,
  agree,
  statusLabel,
} from '@/lib/erp'
import { Note } from '../ui'
import { useBiz } from './BizContext'
import { BookingDetail, Drawer, NewBookingForm, ProcessingStretches } from './BookingPanels'

const HOUR_PX = 56

const STATUS_STYLE: Record<string, string> = {
  pending: 'bg-warning-soft border-warning text-warning-ink',
  confirmed: 'bg-accent-soft border-accent text-ink',
  completed: 'bg-sunken border-line text-muted',
  no_show: 'bg-danger-soft border-danger text-danger-ink',
  cancelled: 'bg-sunken border-line text-muted line-through',
}

type Placed = { b: Booking; seg: BookingSegments | null; lane: number; of: number }

/**
 * Side-by-side lanes for overlapping bookings in one column: a shared
 * resource (a café's seats) holds many at once. Only working time collides, so
 * a booking taken inside another's processing gap stays in its lane.
 */
function lanes(list: Booking[], resourceId?: string): Placed[] {
  const sorted = [...list].sort((a, b) => a.startsAt.localeCompare(b.startsAt))
  const out: Placed[] = []
  let group: Placed[] = []
  let groupEnd = ''
  const taken: TimeStretch[][] = []
  const close = () => {
    const n = Math.max(1, ...group.map((g) => g.lane + 1))
    for (const g of group) g.of = n
    out.push(...group)
    group = []
    taken.length = 0
  }
  for (const b of sorted) {
    if (group.length && b.startsAt >= groupEnd) close()
    const seg = bookingSegments(b, resourceId)
    const busy: TimeStretch[] = seg ? seg.blocks : [b]
    const collides = (t: TimeStretch) => busy.some((x) => Date.parse(x.startsAt) < Date.parse(t.endsAt) && Date.parse(t.startsAt) < Date.parse(x.endsAt))
    let lane = taken.findIndex((stretches) => !stretches.some(collides))
    if (lane === -1) lane = taken.length
    taken[lane] = [...(taken[lane] ?? []), ...busy]
    group.push({ b, seg, lane, of: 1 })
    if (b.endsAt > groupEnd) groupEnd = b.endsAt
  }
  if (group.length) close()
  return out
}

function mondayOf(day: string): string {
  const [y, m, d] = day.split('-').map(Number)
  const wd = new Date(Date.UTC(y, m - 1, d)).getUTCDay()
  return addDays(day, -((wd + 6) % 7))
}

export default function AgendaPage() {
  const biz = useBiz()
  const v = biz.vocabulary
  const tz = biz.timezone
  const [day, setDay] = useState(() => dateInZone(new Date(), tz))
  const [view, setView] = useState<'day' | 'week'>('day')
  const [locationId, setLocationId] = useState('')
  const [agenda, setAgenda] = useState<Agenda | null>(null)
  const [locations, setLocations] = useState<BusinessLocation[]>([])
  const [offerings, setOfferings] = useState<Offering[]>([])
  const [error, setError] = useState<string | null>(null)
  const [selected, setSelected] = useState<Booking | null>(null)
  const [creating, setCreating] = useState<{ resourceId?: string } | null>(null)

  const from = view === 'day' ? day : mondayOf(day)
  const to = view === 'day' ? day : addDays(from, 6)

  const load = useCallback(() => {
    fetchAgenda(biz.id, { from, to, locationId: locationId || undefined })
      .then((a) => {
        setAgenda(a)
        setError(null)
      })
      .catch((err) => setError(bookingErrorMessage(err, 'No pudimos cargar la agenda.')))
  }, [biz.id, from, to, locationId])
  useEffect(load, [load])

  useEffect(() => {
    if (!biz.bookingsModule) return
    // Start on the first location: with none picked the grid has no opening
    // hours to grey out the rest of the day with.
    fetchLocationAgendas(biz.id)
      .then((ls) => {
        const active = ls.filter((l) => l.active)
        setLocations(active)
        // Without location agendas there is nothing to pick between.
        if (biz.agendas.locations) setLocationId((cur) => cur || active[0]?.id || '')
      })
      .catch(() => {})
    fetchOfferings(biz.id)
      .then(setOfferings)
      .catch(() => {})
  }, [biz.id, biz.bookingsModule, biz.agendas.locations])

  // The hours the grid spans: the earliest opening to the latest closing,
  // widened to fit any booking outside them.
  const span = useMemo(() => {
    let lo = 24 * 60
    let hi = 0
    const windows = [...(agenda?.resources ?? []).flatMap((r) => r.open), ...(agenda?.resources.length ? [] : (agenda?.open ?? []))]
    for (const w of windows) {
      lo = Math.min(lo, minutesInZone(w.start, tz))
      const e = minutesInZone(w.end, tz)
      hi = Math.max(hi, e === 0 ? 24 * 60 : e)
    }
    for (const b of agenda?.bookings ?? []) {
      lo = Math.min(lo, minutesInZone(b.startsAt, tz))
      const e = minutesInZone(b.endsAt, tz)
      hi = Math.max(hi, e === 0 ? 24 * 60 : e)
    }
    if (hi <= lo) return { lo: 8 * 60, hi: 20 * 60 }
    return { lo: Math.floor(lo / 60) * 60, hi: Math.ceil(hi / 60) * 60 }
  }, [agenda, tz])

  if (!biz.bookingsModule) {
    return (
      <Note tone="info">
        Tu negocio no tiene la agenda prendida. Desde acá manejás tu{' '}
        <Link href={`/negocio/${biz.id}/equipo`} className="underline">
          equipo
        </Link>
        {biz.isManager && (
          <>
            {' '}y los{' '}
            <Link href={`/negocio/${biz.id}/modulos`} className="underline">
              módulos
            </Link>{' '}
            que usa
          </>
        )}
        .
      </Note>
    )
  }

  const today = dateInZone(new Date(), tz)
  const step = view === 'day' ? 1 : 7
  const resources = agenda?.resources ?? []
  const byResource = biz.agendas.resources
  const bookingsOf = (rid: string) => (agenda?.bookings ?? []).filter((b) => b.resources.some((r) => r.resourceId === rid))
  // Without per-resource agendas, one column: the location's or the
  // business's agenda, holding every booking that is not a session seat.
  const columns: {
    id: string
    name: string
    open: { start: string; end: string }[]
    bookings: Booking[]
    resourceId?: string
  }[] = byResource
    ? resources.map((r) => ({
        id: r.id,
        name: r.name,
        open: r.open,
        bookings: bookingsOf(r.id),
        resourceId: r.id,
      }))
    : agenda
      ? [
          {
            id: 'agenda',
            name: locations.find((l) => l.id === locationId)?.name ?? biz.business.name,
            open: agenda.open ?? [],
            bookings: agenda.bookings.filter((b) => !b.sessionId),
          },
        ]
      : []
  const unassigned = byResource ? (agenda?.bookings ?? []).filter((b) => b.resources.length === 0) : []
  const replace = (b: Booking) => {
    setSelected(b)
    load()
  }

  return (
    <div className="space-y-4">
      {!biz.takesBookings && biz.isManager && (
        <Note tone="info">
          Tu página todavía no recibe {v.bookings.toLowerCase()}. Cuando esté todo cargado, prendelas en{' '}
          <Link href={`/negocio/${biz.id}/configuracion`} className="underline">
            Configuración
          </Link>
          .
        </Note>
      )}

      <div className="flex flex-wrap items-center gap-2">
        <Button
          variant="ghost"
          size="sm"
          iconOnly
          aria-label="Anterior"
          iconLeft={<ChevronLeft size={16} aria-hidden="true" />}
          onClick={() => setDay(addDays(day, -step))}
        />
        <Button variant="secondary" size="sm" onClick={() => setDay(today)} disabled={day === today}>
          Hoy
        </Button>
        <Button
          variant="ghost"
          size="sm"
          iconOnly
          aria-label="Siguiente"
          iconLeft={<ChevronRight size={16} aria-hidden="true" />}
          onClick={() => setDay(addDays(day, step))}
        />
        <span className="w-[160px]">
          <input type="date" value={day} onChange={(e) => e.target.value && setDay(e.target.value)} className="tm-input tm-input--sm" aria-label="Día" />
        </span>
        <p className="font-display font-bold text-ink">
          {view === 'day' ? longDateCap(`${day}T12:00:00Z`, 'UTC') : `Semana del ${shortDay(from)} al ${shortDay(to)}`}
        </p>
        <div className="ml-auto flex flex-wrap items-center gap-2">
          {biz.agendas.locations && locations.length > 1 && (
            <Select
              size="sm"
              value={locationId}
              onChange={(e) => setLocationId(e.target.value)}
              options={[
                {
                  value: '',
                  label: `${agree(v.location, 'Todas las', 'Todos los')} ${v.locations.toLowerCase()}`,
                },
                ...locations.map((l) => ({ value: l.id, label: l.name })),
              ]}
            />
          )}
          <Select
            size="sm"
            value={view}
            onChange={(e) => setView(e.target.value as 'day' | 'week')}
            options={[
              { value: 'day', label: 'Día' },
              { value: 'week', label: 'Semana' },
            ]}
          />
          <Button size="sm" iconLeft={<Plus size={15} aria-hidden="true" />} onClick={() => setCreating({})}>
            Tomar {v.booking.toLowerCase()}
          </Button>
        </div>
      </div>

      {error && <Note>{error}</Note>}
      {!agenda && !error && <p className="text-sm text-muted">Cargando…</p>}

      {agenda && view === 'day' && (
        <>
          {byResource && resources.length === 0 && agenda.sessions.length === 0 && (
            <Note tone="info">
              {biz.isManager ? (
                <>
                  No hay {v.resources.toLowerCase()} {agree(v.resource, 'cargadas', 'cargados')}.{' '}
                  <Link href={`/negocio/${biz.id}/recursos`} className="underline">
                    Agregá {agree(v.resource, 'la primera', 'el primero')}
                  </Link>
                  .
                </>
              ) : (
                `No tenés agenda propia todavía. Pedile al encargado que te la asigne.`
              )}
            </Note>
          )}
          {columns.length > 0 && (
            <div className="bg-surface border border-line rounded-[var(--radius-lg)] overflow-x-auto">
              <div className={`flex ${byResource ? 'min-w-max' : ''}`}>
                <div className="w-14 flex-shrink-0 border-r border-line pt-10">
                  {Array.from({ length: (span.hi - span.lo) / 60 }, (_, i) => (
                    <div key={i} className="text-[11px] text-muted text-right pr-2" style={{ height: HOUR_PX }}>
                      {String((span.lo / 60 + i) % 24).padStart(2, '0')}:00
                    </div>
                  ))}
                </div>
                {columns.map((r) => (
                  <div key={r.id} className={`${byResource ? 'w-48' : 'flex-1 min-w-[320px]'} flex-shrink-0 border-r border-line last:border-r-0`}>
                    <button
                      type="button"
                      onClick={() => setCreating(r.resourceId ? { resourceId: r.resourceId } : {})}
                      className="h-10 w-full px-2 text-sm font-semibold text-ink truncate border-b border-line hover:bg-sunken text-left"
                      title={`Tomar ${v.booking.toLowerCase()}${r.resourceId ? ` con ${r.name}` : ''}`}
                    >
                      {r.name}
                    </button>
                    <div className="relative bg-sunken" style={{ height: ((span.hi - span.lo) / 60) * HOUR_PX }}>
                      {r.open.map((w, i) => {
                        const s = minutesInZone(w.start, tz)
                        const e = minutesInZone(w.end, tz) || 24 * 60
                        return (
                          <div
                            key={i}
                            className="absolute inset-x-0 bg-surface"
                            style={{
                              top: ((s - span.lo) / 60) * HOUR_PX,
                              height: ((e - s) / 60) * HOUR_PX,
                            }}
                          />
                        )
                      })}
                      {Array.from({ length: (span.hi - span.lo) / 60 }, (_, i) => (
                        <div key={i} className="absolute inset-x-0 border-t border-hairline" style={{ top: i * HOUR_PX }} />
                      ))}
                      <ColumnBookings
                        placed={lanes(r.bookings, r.resourceId)}
                        from={span.lo}
                        tz={tz}
                        bookingWord={v.booking}
                        onSelect={setSelected}
                      />
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}
          {(agenda.sessions.length > 0 || unassigned.length > 0) && (
            <SessionList agenda={agenda} offerings={offerings} onSelect={setSelected} bookings={unassigned} />
          )}
        </>
      )}

      {agenda && view === 'week' && (
        <div className="grid gap-3 md:grid-cols-7">
          {Array.from({ length: 7 }, (_, i) => addDays(from, i)).map((d) => {
            const list = agenda.bookings.filter((b) => dateInZone(new Date(b.startsAt), tz) === d)
            return (
              <div key={d} className={`bg-surface border rounded-[var(--radius-md)] p-2 space-y-1 ${d === today ? 'border-accent' : 'border-line'}`}>
                <button
                  type="button"
                  className="text-xs font-semibold text-ink capitalize hover:text-accent"
                  onClick={() => {
                    setDay(d)
                    setView('day')
                  }}
                >
                  {shortDay(d)}
                </button>
                {list.length === 0 && <p className="text-xs text-muted">—</p>}
                {list.map((b) => (
                  <button
                    key={b.id}
                    type="button"
                    onClick={() => setSelected(b)}
                    className={`block w-full text-left rounded-[var(--radius-sm)] border-l-4 px-1.5 py-1 text-xs ${STATUS_STYLE[b.status]}`}
                  >
                    <span className="font-semibold">{timeInZone(b.startsAt, tz)}</span> {b.customerName}
                    <span className="block truncate opacity-80">{b.assigned.map((a) => a.name).join(', ') || b.offering?.name}</span>
                    <ProcessingStretches booking={b} tz={tz} />
                  </button>
                ))}
              </div>
            )
          })}
        </div>
      )}

      {selected && (
        <Drawer title={v.booking} onClose={() => setSelected(null)}>
          <BookingDetail key={selected.id} booking={selected} resources={resources} onChanged={replace} />
        </Drawer>
      )}
      {creating && (
        <Drawer title={`Tomar ${v.booking.toLowerCase()}`} onClose={() => setCreating(null)}>
          <NewBookingForm
            offerings={offerings}
            locations={locations}
            resources={resources}
            defaultDay={day < today ? today : day}
            defaultResourceId={creating.resourceId}
            onCreated={(b) => {
              setCreating(null)
              setSelected(b)
              load()
            }}
          />
        </Drawer>
      )}
    </div>
  )
}

/**
 * The bookings of one day column. One with processing time is two blocks with a
 * dashed pause between them; the pauses are drawn first so that whatever is
 * booked inside one sits on top.
 */
function ColumnBookings({
  placed,
  from,
  tz,
  bookingWord,
  onSelect,
}: {
  placed: Placed[]
  /** The minute of the day at the top of the grid. */
  from: number
  tz: string
  bookingWord: string
  onSelect: (b: Booking) => void
}) {
  const box = (t: TimeStretch, lane: number, of: number) => {
    const s = minutesInZone(t.startsAt, tz)
    const e = minutesInZone(t.endsAt, tz) || 24 * 60
    return {
      top: ((s - from) / 60) * HOUR_PX + 1,
      height: Math.max(((e - s) / 60) * HOUR_PX - 2, 18),
      left: `calc(${(lane / of) * 100}% + 2px)`,
      width: `calc(${100 / of}% - 4px)`,
    }
  }
  return (
    <>
      {placed.map(
        ({ b, seg, lane, of }) =>
          seg && (
            <div
              key={`${b.id}-gap`}
              data-testid="processing-gap"
              className="absolute pointer-events-none rounded-[var(--radius-sm)] border border-dashed border-line-strong px-1.5 text-[11px] text-muted overflow-hidden"
              style={box(seg.gap, lane, of)}
            >
              Pausa · Libre
            </div>
          )
      )}
      {placed.flatMap(({ b, seg, lane, of }) =>
        (seg ? seg.blocks : [b]).map((t, i) => (
          <button
            key={`${b.id}-${i}`}
            type="button"
            onClick={() => onSelect(b)}
            className={`absolute rounded-[var(--radius-sm)] border-l-4 px-1.5 py-0.5 text-left text-xs overflow-hidden ${STATUS_STYLE[b.status]}`}
            style={box(t, lane, of)}
            title={`${b.customerName} · ${b.offering?.name ?? ''} · ${statusLabel(b.status, bookingWord)}${i ? ' · cierre' : ''}`}
          >
            <span className="font-semibold">{timeInZone(t.startsAt, tz)}</span> {b.customerName}
            <span className="block truncate opacity-80">
              {i ? 'Cierre · ' : ''}
              {b.offering?.name}
              {b.partySize > 1 ? ` · ${b.partySize}` : ''}
            </span>
          </button>
        ))
      )}
    </>
  )
}

/** Session offerings (tours, classes) and bookings with no resource. */
function SessionList({
  agenda,
  offerings,
  bookings,
  onSelect,
}: {
  agenda: Agenda
  offerings: Offering[]
  bookings: Booking[]
  onSelect: (b: Booking) => void
}) {
  const tz = agenda.timezone
  const name = (id: string) => offerings.find((o) => o.id === id)?.name ?? ''
  return (
    <div className="bg-surface border border-line rounded-[var(--radius-lg)] p-4 space-y-3">
      <h2 className="font-display font-bold text-ink">Horarios fijos</h2>
      {agenda.sessions.map((s) => {
        const list = bookings.filter((b) => b.sessionId === s.id)
        return (
          <div key={s.id} className="border-t border-line pt-2">
            <p className="text-sm">
              <span className="font-semibold text-ink">
                {timeInZone(s.startsAt, tz)}–{timeInZone(s.endsAt, tz)} {name(s.offeringId)}
              </span>{' '}
              <span className="text-muted">{s.status === 'cancelled' ? 'Cancelada' : `${s.booked}/${s.capacity} lugares`}</span>
            </p>
            <div className="flex flex-wrap gap-1 mt-1">
              {list.map((b) => (
                <button
                  key={b.id}
                  type="button"
                  onClick={() => onSelect(b)}
                  className={`rounded-[var(--radius-sm)] border-l-4 px-1.5 py-0.5 text-xs ${STATUS_STYLE[b.status]}`}
                >
                  {b.customerName} · {b.partySize}
                </button>
              ))}
            </div>
          </div>
        )
      })}
      {bookings
        .filter((b) => !b.sessionId)
        .map((b) => (
          <button
            key={b.id}
            type="button"
            onClick={() => onSelect(b)}
            className={`block text-left rounded-[var(--radius-sm)] border-l-4 px-1.5 py-1 text-xs ${STATUS_STYLE[b.status]}`}
          >
            {timeInZone(b.startsAt, tz)} {b.customerName} · {b.offering?.name}
          </button>
        ))}
    </div>
  )
}
