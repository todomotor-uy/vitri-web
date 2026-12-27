'use client'

import { useEffect, useMemo, useState } from 'react'
import { Plus } from 'lucide-react'
import { Badge } from '../../../components/ui/Badge'
import { Button } from '../../../components/ui/Button'
import { Input, Textarea } from '../../../components/ui/Input'
import { Select } from '../../../components/ui/Select'
import {
  agree,
  MODE_LABELS,
  RESOURCE_KIND_LABELS,
  addDays,
  bookingErrorMessage,
  createOffering,
  createSession,
  dateInZone,
  deleteOffering,
  fetchLocationAgendas,
  fetchOfferings,
  fetchResources,
  fetchSessions,
  formatDuration,
  formatPrice,
  generateSessions,
  hasProcessingTime,
  offeringTotalDurationMin,
  longDateCap,
  saveProviders,
  timeInZone,
  updateOffering,
  updateSession,
  zonedToIso,
  type BookingMode,
  type BusinessLocation,
  type CapacityUnit,
  type Offering,
  type OfferingInput,
  type Provider,
  type Resource,
  type ResourceKind,
  type Session,
} from '@/lib/erp'
import { DEFAULT_MODALITY, MODALITIES, MODALITY_LABELS, type Modality } from '@/lib/modality'
import { AtOnceField, Card, Checkbox, ExceptionsEditor, HoursEditor, IntervalField, Note, PageTitle, useAction } from '../../ui'
import { useBiz } from '../BizContext'

function OfferingForm({
  initial,
  locations,
  busy,
  onSave,
  onCancel,
}: {
  initial?: Offering
  locations: BusinessLocation[]
  busy: boolean
  onSave: (o: OfferingInput) => void
  onCancel: () => void
}) {
  const biz = useBiz()
  const v = biz.vocabulary
  const tpl = biz.templates.find((t) => t.key === biz.bookings?.template)
  const [name, setName] = useState(initial?.name ?? '')
  const [description, setDescription] = useState(initial?.description ?? '')
  const [category, setCategory] = useState(initial?.category ?? '')
  const [modality, setModality] = useState<Modality>(initial?.modality ?? DEFAULT_MODALITY)
  const serviceCategories = biz.bookings?.serviceCategories ?? []
  const [mode, setMode] = useState<BookingMode>(initial?.mode ?? tpl?.mode ?? 'appointment')
  const [resourceKind, setResourceKind] = useState<ResourceKind | ''>(initial?.resourceKind ?? tpl?.resourceKind ?? '')
  const [duration, setDuration] = useState(String(initial?.durationMin ?? tpl?.sampleDuration ?? 30))
  const [options, setOptions] = useState((initial?.durationOptions ?? []).join(', '))
  const [step, setStep] = useState<number | null>(initial?.policy?.slotIntervalMin ?? null)
  const [bufferBefore, setBufferBefore] = useState(String(initial?.bufferBeforeMin ?? 0))
  const [bufferAfter, setBufferAfter] = useState(String(initial?.bufferAfterMin ?? 0))
  const [price, setPrice] = useState(initial?.price != null ? String(initial.price) : '')
  const [currency, setCurrency] = useState(initial?.currency ?? 'UYU')
  const [priceFrom, setPriceFrom] = useState(initial?.priceFrom ?? false)
  const [partyMin, setPartyMin] = useState(String(initial?.partyMin ?? 1))
  const [partyMax, setPartyMax] = useState(String(initial?.partyMax ?? tpl?.partyMax ?? 1))
  const [sessionCapacity, setSessionCapacity] = useState(String(initial?.sessionCapacity ?? 10))
  const [autoDays, setAutoDays] = useState(String(initial?.autoSessionDays || ''))
  const [slotCapacity, setSlotCapacity] = useState(initial?.slotCapacity ?? 0)
  const [slotUnit, setSlotUnit] = useState<CapacityUnit>(initial?.slotCapacityUnit ?? 'people')
  const [locationIds, setLocationIds] = useState<string[]>(initial?.locationIds ?? [])
  const [requiresApproval, setRequiresApproval] = useState<boolean | null>(initial?.policy?.requiresApproval ?? null)
  const [active, setActive] = useState(initial?.active ?? true)
  const [pause, setPause] = useState(!!initial && hasProcessingTime(initial))
  const [processingMin, setProcessingMin] = useState(String(initial?.processingMin || ''))
  const [finishMin, setFinishMin] = useState(String(initial?.finishMin || ''))
  const [submitted, setSubmitted] = useState(false)
  const session = mode === 'session'
  const threePart = pause && !session
  const parts = [Number(duration), Number(processingMin), Number(finishMin)]
  const total = parts[0] + parts[1] + parts[2]
  const pauseError = !threePart
    ? null
    : !Number.isInteger(parts[0]) || parts[0] < 5
      ? 'La atención inicial tiene que ser de al menos 5 minutos.'
      : !Number.isInteger(parts[1]) || parts[1] <= 0
        ? 'Poné cuántos minutos dura la pausa.'
        : !Number.isInteger(parts[2]) || parts[2] <= 0
          ? 'Poné cuántos minutos dura el cierre.'
          : total > 1440
            ? 'La duración total no puede pasar de 24 horas (1440 min).'
            : null
  const durationOptions = options
    .split(/[^0-9]+/)
    .map(Number)
    .filter((n) => n >= 5 && n <= 1440 && n !== Number(duration))

  return (
    <form
      className="space-y-4"
      onSubmit={(e) => {
        e.preventDefault()
        setSubmitted(true)
        if (pauseError) return
        const policy = {
          ...(requiresApproval !== null ? { requiresApproval } : {}),
          ...(step ? { slotIntervalMin: step } : {}),
        }
        const input: OfferingInput = {
          name: name.trim(),
          description: description.trim(),
          category: category.trim(),
          modality,
          mode,
          resourceKind: session || !biz.agendas.resources ? '' : resourceKind,
          durationMin: Number(duration) || 30,
          processingMin: threePart ? parts[1] : 0,
          finishMin: threePart ? parts[2] : 0,
          durationOptions: session || threePart ? [] : durationOptions,
          bufferBeforeMin: Number(bufferBefore) || 0,
          bufferAfterMin: Number(bufferAfter) || 0,
          currency,
          priceFrom,
          partyMin: Math.max(1, Number(partyMin) || 1),
          partyMax: Math.max(1, Number(partyMax) || 1),
          sessionCapacity: session ? Math.max(1, Number(sessionCapacity) || 1) : 0,
          autoSessionDays: session ? Math.min(92, Math.max(0, Math.round(Number(autoDays) || 0))) : 0,
          slotCapacity: session ? 0 : slotCapacity,
          slotCapacityUnit: slotUnit,
          locationIds,
          active,
          ...(price.trim() ? { price: Number(price) } : { clearPrice: true }),
          ...(Object.keys(policy).length ? { policy } : { clearPolicy: true }),
        }
        onSave(input)
      }}
    >
      <div className="grid sm:grid-cols-2 gap-2">
        <Input label="Nombre" required value={name} maxLength={120} onChange={(e) => setName(e.target.value)} />
        {serviceCategories.length > 0 ? (
          <Select
            label="Categoría (opcional)"
            aria-label="Categoría (opcional)"
            value={category}
            onChange={(e) => setCategory(e.target.value)}
            options={[
              { value: '', label: 'Sin categoría' },
              ...serviceCategories.map((c) => ({ value: c.label, label: c.label })),
              // One typed before the list existed: the API keeps it as it is.
              ...(initial?.category && !serviceCategories.some((c) => c.label === initial.category)
                ? [{ value: initial.category, label: initial.category }]
                : []),
            ]}
          />
        ) : (
          <Input label="Categoría (opcional)" value={category} maxLength={60} onChange={(e) => setCategory(e.target.value)} />
        )}
        <Select
          label="Modalidad"
          aria-label="Modalidad"
          value={modality}
          onChange={(e) => setModality(e.target.value as Modality)}
          options={MODALITIES.map((m) => ({ value: m, label: MODALITY_LABELS[m] }))}
        />
      </div>
      <Textarea label="Descripción" rows={2} value={description} onChange={(e) => setDescription(e.target.value)} />
      <div className="grid sm:grid-cols-2 gap-2">
        <Select
          label="Cómo se reserva"
          value={mode}
          onChange={(e) => setMode(e.target.value as BookingMode)}
          options={(Object.keys(MODE_LABELS) as BookingMode[]).map((m) => ({ value: m, label: MODE_LABELS[m] }))}
        />
        {!session && biz.agendas.resources && (
          <Select
            label="Lo atiende"
            value={resourceKind}
            onChange={(e) => setResourceKind(e.target.value as ResourceKind | '')}
            options={[
              { value: '', label: `Cualquier ${v.resource.toLowerCase()}` },
              ...(Object.keys(RESOURCE_KIND_LABELS) as ResourceKind[]).map((k) => ({ value: k, label: RESOURCE_KIND_LABELS[k] })),
            ]}
          />
        )}
      </div>

      <fieldset className="rounded-[var(--radius-md)] bg-sunken p-3 space-y-3">
        <legend className="sr-only">Turnos</legend>
        <p className="text-sm font-semibold text-ink">Turnos</p>
        <div className="grid sm:grid-cols-3 gap-2">
          <Input
            label={threePart ? 'Atención inicial (min)' : 'Dura (min)'}
            type="number"
            min={5}
            max={1440}
            value={duration}
            onChange={(e) => setDuration(e.target.value)}
          />
          {threePart && (
            <>
              <Input
                label="Pausa / exposición (min)"
                type="number"
                hint={
                  biz.agendas.resources
                    ? `El cliente espera y ${agree(v.resource, 'la', 'el')} ${v.resource.toLowerCase()} queda libre para otra reserva.`
                    : 'El cliente espera antes del cierre.'
                }
                value={processingMin}
                onChange={(e) => setProcessingMin(e.target.value)}
              />
              <Input label="Cierre / acabado (min)" type="number" value={finishMin} onChange={(e) => setFinishMin(e.target.value)} />
            </>
          )}
          {!session && (
            <>
              <IntervalField value={step} onChange={setStep} inherited={biz.policy.slotIntervalMin} from={biz.agendas.locations ? `${agree(v.location, 'el de la', 'el del')} ${v.location.toLowerCase()} o el del negocio` : 'el del negocio'} />
              <Input
                label="Otras duraciones"
                placeholder="Ej. 90, 120"
                hint={threePart ? 'No se combina con la pausa.' : 'El cliente elige. Vacío: solo la de arriba.'}
                disabled={threePart}
                value={threePart ? '' : options}
                onChange={(e) => setOptions(e.target.value)}
              />
            </>
          )}
        </div>
        {!session && (
          <div className="space-y-1">
            <Checkbox checked={pause} onChange={setPause}>
              Tiempo de exposición / pausa
            </Checkbox>
            {threePart && total > 0 && <p className="text-sm font-semibold text-ink">Duración total: {formatDuration(total)}</p>}
          </div>
        )}
        <div className="grid sm:grid-cols-3 gap-2">
          <Input label={`${v.party} por reserva, mín.`} type="number" min={1} value={partyMin} onChange={(e) => setPartyMin(e.target.value)} />
          <Input label="máx." type="number" min={1} value={partyMax} onChange={(e) => setPartyMax(e.target.value)} />
          {session && (
            <Input label="Lugares por salida" type="number" min={1} value={sessionCapacity} onChange={(e) => setSessionCapacity(e.target.value)} />
          )}
          {session && (
            <Input
              label="Crear salidas solas (días adelante)"
              type="number"
              min={0}
              max={92}
              placeholder="No: las cargo yo"
              value={autoDays}
              onChange={(e) => setAutoDays(e.target.value)}
            />
          )}
        </div>
        {!session && (
          <AtOnceField
            label="Tope por turno"
            capacity={slotCapacity}
            unit={slotUnit}
            onChange={(c, u) => {
              setSlotCapacity(c)
              setSlotUnit(u)
            }}
          />
        )}
      </fieldset>

      <div className="grid grid-cols-3 gap-2 items-end">
        <Input label="Precio (opcional)" type="number" min={0} step="any" value={price} onChange={(e) => setPrice(e.target.value)} />
        <Select label="Moneda" value={currency} onChange={(e) => setCurrency(e.target.value)} options={['UYU', 'USD', 'ARS', 'EUR']} />
        <Checkbox checked={priceFrom} onChange={setPriceFrom}>
          Es “desde”
        </Checkbox>
      </div>

      <details className="rounded-[var(--radius-md)] border border-line p-3 group">
        <summary className="cursor-pointer text-sm font-semibold text-ink">Más opciones</summary>
        <div className="space-y-3 pt-3">
          {!session && (
            <div className="grid grid-cols-2 gap-2">
              <Input
                label="Preparación antes (min)"
                type="number"
                min={0}
                max={240}
                value={bufferBefore}
                onChange={(e) => setBufferBefore(e.target.value)}
              />
              <Input
                label="Margen después (min)"
                type="number"
                min={0}
                max={240}
                value={bufferAfter}
                onChange={(e) => setBufferAfter(e.target.value)}
              />
            </div>
          )}
          {locations.length > 1 && (
            <div>
              <p className="tm-field__label mb-1">{v.locations} donde se ofrece (ninguno marcado = todos)</p>
              <div className="flex flex-wrap gap-x-4 gap-y-1">
                {locations.map((l) => (
                  <Checkbox
                    key={l.id}
                    checked={locationIds.includes(l.id)}
                    onChange={(c) => setLocationIds((ids) => (c ? [...ids, l.id] : ids.filter((x) => x !== l.id)))}
                  >
                    {l.name}
                  </Checkbox>
                ))}
              </div>
            </div>
          )}
          <Select
            label="Confirmación"
            value={requiresApproval === null ? '' : requiresApproval ? 'yes' : 'no'}
            onChange={(e) => setRequiresApproval(e.target.value === '' ? null : e.target.value === 'yes')}
            options={[
              { value: '', label: `Como el resto (${biz.policy.requiresApproval ? 'la confirma el negocio' : 'inmediata'})` },
              { value: 'no', label: 'Inmediata' },
              { value: 'yes', label: 'La confirma el negocio' },
            ]}
          />
        </div>
      </details>

      {submitted && pauseError && <Note>{pauseError}</Note>}
      <Checkbox checked={active} onChange={setActive}>
        Activo (se puede reservar)
      </Checkbox>
      <div className="flex gap-2">
        <Button type="submit" size="sm" loading={busy} disabled={!name.trim()}>
          Guardar
        </Button>
        <Button size="sm" variant="ghost" onClick={onCancel}>
          Cancelar
        </Button>
      </div>
    </form>
  )
}

/** Who provides an offering, each with an optional own duration and price. */
function ProvidersEditor({ offering, resources, onSaved }: { offering: Offering; resources: Resource[]; onSaved: () => void }) {
  const biz = useBiz()
  const v = biz.vocabulary
  const candidates = resources.filter((r) => !offering.resourceKind || r.kind === offering.resourceKind)
  const [rows, setRows] = useState<Record<string, Provider | undefined>>(() =>
    Object.fromEntries(offering.providers.map((p) => [p.resourceId, p]))
  )
  const { busy, error, done, run } = useAction()

  if (candidates.length === 0)
    return <p className="text-sm text-muted">Todavía no hay {v.resources.toLowerCase()} de este tipo.</p>

  return (
    <div className="space-y-2">
      <p className="text-xs text-muted">
        Sin ninguno marcado, lo puede atender cualquiera de este tipo. Duración y precio propios son opcionales; “hasta” sirve para un
        cambio que empieza o termina en una fecha.
      </p>
      {candidates.map((r) => {
        const p = rows[r.id]
        const set = (patch: Partial<Provider> | null) =>
          setRows((all) => ({ ...all, [r.id]: patch === null ? undefined : { ...(all[r.id] ?? { resourceId: r.id }), ...patch } }))
        return (
          <div key={r.id} className="grid grid-cols-[1fr_repeat(4,_minmax(0,110px))] gap-2 items-center">
            <Checkbox checked={!!p} onChange={(c) => set(c ? {} : null)}>
              {r.name}
            </Checkbox>
            <Input size="sm" type="number" placeholder={hasProcessingTime(offering) ? 'Inicial' : 'Duración'} aria-label={`${hasProcessingTime(offering) ? 'Atención inicial' : 'Duración'} de ${r.name}`} disabled={!p} value={p?.durationMin ?? ''} onChange={(e) => set({ durationMin: e.target.value ? Number(e.target.value) : null })} />
            <Input size="sm" type="number" placeholder="Precio" aria-label={`Precio de ${r.name}`} disabled={!p} value={p?.price ?? ''} onChange={(e) => set({ price: e.target.value ? Number(e.target.value) : null })} />
            <Input size="sm" type="date" aria-label={`Desde, ${r.name}`} disabled={!p} value={p?.validFrom ?? ''} onChange={(e) => set({ validFrom: e.target.value || null })} />
            <Input size="sm" type="date" aria-label={`Hasta, ${r.name}`} disabled={!p} value={p?.validUntil ?? ''} onChange={(e) => set({ validUntil: e.target.value || null })} />
          </div>
        )
      })}
      {error && <Note>{error}</Note>}
      {done && <Note tone="ok">{done}</Note>}
      <Button
        size="sm"
        loading={busy}
        onClick={() =>
          run(async () => {
            const list = Object.values(rows).filter((x): x is Provider => !!x)
            await saveProviders(
              biz.id,
              offering.id,
              list.map(({ resourceId, durationMin, price, validFrom, validUntil }) => ({ resourceId, durationMin, price, validFrom, validUntil }))
            )
            onSaved()
          }, 'Guardamos quién lo atiende.')
        }
      >
        Guardar
      </Button>
    </div>
  )
}

/** Scheduled departures of a session offering: generate, add, cancel. */
function SessionsManager({ offering, locations }: { offering: Offering; locations: BusinessLocation[] }) {
  const biz = useBiz()
  const tz = biz.timezone
  const today = dateInZone(new Date(), tz)
  const [sessions, setSessions] = useState<Session[] | null>(null)
  const [genFrom, setGenFrom] = useState(today)
  const [genTo, setGenTo] = useState(addDays(today, 30))
  const [locationId, setLocationId] = useState(offering.locationIds[0] ?? locations[0]?.id ?? '')
  const [oneDay, setOneDay] = useState(today)
  const [oneTime, setOneTime] = useState('10:00')
  const { busy, error, done, run } = useAction()

  const load = () =>
    fetchSessions(biz.id, { offeringId: offering.id, from: today, to: addDays(today, 60) })
      .then(setSessions)
      .catch(() => setSessions([]))
  useEffect(() => {
    load()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [offering.id])

  return (
    <div className="space-y-4">
      <div>
        <p className="font-semibold text-ink text-sm mb-1">Horarios de salida por semana</p>
        <p className="text-xs text-muted mb-2">
          Cada franja se llena de salidas seguidas de {formatDuration(offering.durationMin)}. Para una sola salida a las 10, cargá 10:00 a{' '}
          {timeInZone(new Date(Date.UTC(2000, 0, 1, 10, offering.durationMin)), 'UTC')}.
        </p>
        <HoursEditor businessId={biz.id} ownerType="offering" ownerId={offering.id} />
      </div>
      <div className="border-t border-line pt-4 space-y-2">
        <p className="font-semibold text-ink text-sm">Crear las salidas</p>
        <div className="grid grid-cols-2 sm:grid-cols-[1fr_1fr_1fr_auto] gap-2 items-end">
          <Input label="Desde" type="date" size="sm" value={genFrom} onChange={(e) => setGenFrom(e.target.value)} />
          <Input label="Hasta" type="date" size="sm" value={genTo} onChange={(e) => setGenTo(e.target.value)} />
          {locations.length > 0 ? (
            <Select
              label={biz.vocabulary.location}
              size="sm"
              value={locationId}
              onChange={(e) => setLocationId(e.target.value)}
              options={[{ value: '', label: 'Sin lugar fijo' }, ...locations.map((l) => ({ value: l.id, label: l.name }))]}
            />
          ) : (
            <span />
          )}
          <Button
            size="sm"
            loading={busy}
            onClick={() =>
              run(async () => {
                const r = await generateSessions(biz.id, { offeringId: offering.id, locationId: locationId || undefined, from: genFrom, to: genTo })
                await load()
                return r
              }, 'Listo: creamos las salidas que faltaban.', 'No pudimos crearlas. ¿Cargaste los horarios de salida?')
            }
          >
            Crear
          </Button>
        </div>
        <div className="grid grid-cols-2 sm:grid-cols-[1fr_1fr_auto] gap-2 items-end">
          <Input label="Una salida suelta: día" type="date" size="sm" value={oneDay} onChange={(e) => setOneDay(e.target.value)} />
          <Input label="Hora" type="time" size="sm" value={oneTime} onChange={(e) => setOneTime(e.target.value)} />
          <Button
            size="sm"
            variant="secondary"
            disabled={busy}
            onClick={() =>
              run(async () => {
                await createSession(biz.id, { offeringId: offering.id, locationId: locationId || undefined, startsAt: zonedToIso(oneDay, oneTime, tz) })
                await load()
              }, 'Agregamos la salida.')
            }
          >
            Agregar
          </Button>
        </div>
      </div>
      {error && <Note>{error}</Note>}
      {done && <Note tone="ok">{done}</Note>}
      <div className="border-t border-line pt-4">
        <p className="font-semibold text-ink text-sm mb-2">Próximas salidas</p>
        {sessions && sessions.length === 0 && <p className="text-sm text-muted">No hay salidas en los próximos 60 días.</p>}
        <ul className="divide-y divide-line text-sm max-h-80 overflow-y-auto">
          {(sessions ?? []).map((s) => (
            <li key={s.id} className="py-1.5 flex items-center gap-3">
              <span className="flex-1">
                {longDateCap(s.startsAt, tz)} {timeInZone(s.startsAt, tz)}
              </span>
              {s.status === 'cancelled' ? (
                <Badge size="sm">Cancelada</Badge>
              ) : (
                <>
                  <span className="text-muted">
                    {s.booked}/{s.capacity}
                  </span>
                  <Button
                    size="sm"
                    variant="ghost"
                    disabled={busy}
                    onClick={() => {
                      if (!window.confirm(s.booked > 0 ? `Tiene ${s.booked} reservados: se cancelan también. ¿Seguro?` : '¿Cancelar esta salida?')) return
                      run(async () => {
                        await updateSession(biz.id, s.id, { status: 'cancelled' })
                        await load()
                      })
                    }}
                  >
                    Cancelar
                  </Button>
                </>
              )}
            </li>
          ))}
        </ul>
      </div>
    </div>
  )
}

export default function OfferingsPage() {
  const biz = useBiz()
  const v = biz.vocabulary
  const [list, setList] = useState<Offering[] | null>(null)
  const [resources, setResources] = useState<Resource[]>([])
  const [locations, setLocations] = useState<BusinessLocation[]>([])
  const [open, setOpen] = useState<string | null>(null)
  const [editing, setEditing] = useState<string | null>(null)
  const [adding, setAdding] = useState(false)
  const { busy, error, run, setError } = useAction()

  const load = () =>
    fetchOfferings(biz.id)
      .then(setList)
      .catch((err) => setError(bookingErrorMessage(err, 'No pudimos cargar la lista.')))
  useEffect(() => {
    load()
    fetchResources(biz.id).then(setResources).catch(() => {})
    fetchLocationAgendas(biz.id).then(setLocations).catch(() => {})
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [biz.id])

  const byName = useMemo(() => Object.fromEntries(resources.map((r) => [r.id, r.name])), [resources])

  return (
    <div className="space-y-4 max-w-3xl">
      <PageTitle sub={`Lo que se puede reservar, cuánto dura y cuánto cuesta${biz.agendas.resources ? ', y quién lo atiende' : ''}.`}>{v.offerings}</PageTitle>
      {error && <Note>{error}</Note>}
      {!list && !error && <p className="text-sm text-muted">Cargando…</p>}

      {(list ?? []).map((o) => (
        <Card
          key={o.id}
          title={o.name}
          hint={offeringSummary(o, v.party)}
          actions={
            <div className="flex items-center gap-2">
              {!o.active && <Badge tone="warning">Inactivo</Badge>}
              <Button size="sm" variant="ghost" onClick={() => setOpen(open === o.id ? null : o.id)}>
                {open === o.id ? 'Ocultar' : o.mode === 'session' ? 'Salidas' : biz.agendas.resources ? 'Quién lo atiende' : 'Horarios'}
              </Button>
              <Button size="sm" variant="ghost" onClick={() => setEditing(editing === o.id ? null : o.id)}>
                Editar
              </Button>
            </div>
          }
        >
          {o.mode !== 'session' && o.providers.length > 0 && open !== o.id && (
            <p className="text-sm text-muted">
              {v.resources}: {o.providers.map((p) => byName[p.resourceId]).filter(Boolean).join(', ')}
            </p>
          )}
          {editing === o.id && (
            <div className="border border-line rounded-[var(--radius-md)] p-3 space-y-3">
              <OfferingForm
                initial={o}
                locations={locations}
                busy={busy}
                onCancel={() => setEditing(null)}
                onSave={(input) =>
                  run(async () => {
                    await updateOffering(biz.id, o.id, input)
                    setEditing(null)
                    await load()
                  })
                }
              />
              <Button
                size="sm"
                variant="danger"
                disabled={busy}
                onClick={() => {
                  if (!window.confirm(`¿Borrar ${o.name}?`)) return
                  run(
                    async () => {
                      await deleteOffering(biz.id, o.id)
                      setEditing(null)
                      await load()
                    },
                    undefined,
                    'No se puede borrar: tiene reservas por delante. Desactivalo en vez de borrarlo.'
                  )
                }}
              >
                Borrar
              </Button>
            </div>
          )}
          {open === o.id &&
            (o.mode === 'session' ? (
              <SessionsManager offering={o} locations={locations} />
            ) : (
              <div className="space-y-5">
                {biz.agendas.resources && <ProvidersEditor offering={o} resources={resources} onSaved={load} />}
                <div className={biz.agendas.resources ? 'border-t border-line pt-4' : ''}>
                  <p className="font-semibold text-ink text-sm mb-1">Solo en ciertos horarios (opcional)</p>
                  <HoursEditor
                    businessId={biz.id}
                    ownerType="offering"
                    ownerId={o.id}
                    emptyHint="Sin horarios propios se ofrece en todo el horario de atención."
                  />
                </div>
                <div className="border-t border-line pt-4">
                  <p className="font-semibold text-ink text-sm mb-2">Excepciones</p>
                  <ExceptionsEditor businessId={biz.id} ownerType="offering" ownerId={o.id} />
                </div>
              </div>
            ))}
        </Card>
      ))}

      {adding ? (
        <Card title={`Agregar ${v.offering.toLowerCase()}`}>
          <OfferingForm
            locations={locations}
            busy={busy}
            onCancel={() => setAdding(false)}
            onSave={(input) =>
              run(async () => {
                const o = await createOffering(biz.id, input)
                setAdding(false)
                setOpen(o.id)
                await load()
              })
            }
          />
        </Card>
      ) : (
        <Button variant="secondary" iconLeft={<Plus size={15} aria-hidden="true" />} onClick={() => setAdding(true)}>
          Agregar {v.offering.toLowerCase()}
        </Button>
      )}
    </div>
  )
}

/** One line with the slot setup of a service, for its card. */
function offeringSummary(o: Offering, party: string): string {
  const lengths = [o.durationMin, ...(o.durationOptions ?? [])].sort((a, b) => a - b)
  const parts = [
    hasProcessingTime(o)
      ? `${formatDuration(offeringTotalDurationMin(o))} (${o.durationMin} + ${o.processingMin} pausa + ${o.finishMin})`
      : lengths.map((m) => formatDuration(m)).join(' / '),
    o.policy?.slotIntervalMin ? `cada ${o.policy.slotIntervalMin} min` : '',
    o.partyMax > 1 ? `${o.partyMin === o.partyMax ? o.partyMax : `${o.partyMin}–${o.partyMax}`} ${party.toLowerCase()}` : '',
    o.slotCapacity > 0 ? `tope ${o.slotCapacity} ${o.slotCapacityUnit === 'people' ? 'personas' : 'reservas'} por turno` : '',
    formatPrice(o.price, o.currency, o.priceFrom),
    MODE_LABELS[o.mode],
  ]
  return parts.filter(Boolean).join(' · ')
}
