'use client'

import { useEffect, useState } from 'react'
import { Plus } from 'lucide-react'
import { Badge } from '../../../components/ui/Badge'
import { Button } from '../../../components/ui/Button'
import { Input } from '../../../components/ui/Input'
import {
  bookingErrorMessage,
  createLocation,
  deleteLocation,
  fetchLocationAgendas,
  fetchLocations,
  updateLocation,
  updateLocationAgenda,
  type BusinessLocation,
  type CapacityUnit,
  type LocationInput,
} from '@/lib/erp'
import { AtOnceField, Card, Checkbox, ExceptionsEditor, HoursEditor, IntervalField, Note, PageTitle, useAction } from '../../ui'
import { useBiz } from '../BizContext'

function LocationForm({
  initial,
  onSave,
  onCancel,
  busy,
  withAgenda,
  inheritedInterval,
}: {
  initial?: BusinessLocation
  onSave: (v: LocationFormValue) => void
  onCancel?: () => void
  busy: boolean
  /** The business keeps an agenda per location: show its numbers. */
  withAgenda: boolean
  inheritedInterval: number
}) {
  const [capacity, setCapacity] = useState(initial?.capacity ?? 0)
  const [unit, setUnit] = useState<CapacityUnit>(initial?.capacityUnit ?? 'bookings')
  const [step, setStep] = useState<number | null>(initial?.slotIntervalMin ?? null)
  const [name, setName] = useState(initial?.name ?? '')
  const [address, setAddress] = useState(initial?.address ?? '')
  const [city, setCity] = useState(initial?.city ?? '')
  const [phone, setPhone] = useState(initial?.phone ?? '')
  const [active, setActive] = useState(initial?.active ?? true)
  return (
    <form
      className="space-y-3"
      onSubmit={(e) => {
        e.preventDefault()
        onSave({
          name: name.trim(),
          address: address.trim(),
          city: city.trim(),
          phone: phone.trim(),
          active,
          ...(withAgenda ? { agenda: { capacity, capacityUnit: unit, slotIntervalMin: step ?? 0 } } : {}),
        })
      }}
    >
      <div className="grid sm:grid-cols-2 gap-2">
        <Input label="Nombre" required value={name} maxLength={80} onChange={(e) => setName(e.target.value)} />
        <Input label="Teléfono" value={phone} maxLength={40} onChange={(e) => setPhone(e.target.value)} />
        <Input label="Dirección" value={address} maxLength={200} onChange={(e) => setAddress(e.target.value)} />
        <Input label="Ciudad" value={city} maxLength={100} onChange={(e) => setCity(e.target.value)} />
      </div>
      {withAgenda && (
        <div className="rounded-[var(--radius-md)] bg-sunken p-3 space-y-2">
          <p className="text-sm font-semibold text-ink">Su agenda</p>
          <div className="flex flex-wrap gap-4 items-start">
            <AtOnceField
              capacity={capacity}
              unit={unit}
              onChange={(c, u) => {
                setCapacity(c)
                setUnit(u)
              }}
            />
            <span className="w-[150px]">
              <IntervalField value={step} onChange={setStep} inherited={inheritedInterval} from="el del negocio" />
            </span>
          </div>
        </div>
      )}
      <Checkbox checked={active} onChange={setActive}>
        Abierto al público (un local apagado no recibe reservas)
      </Checkbox>
      <div className="flex gap-2">
        <Button type="submit" size="sm" loading={busy} disabled={!name.trim()}>
          Guardar
        </Button>
        {onCancel && (
          <Button size="sm" variant="ghost" onClick={onCancel}>
            Cancelar
          </Button>
        )}
      </div>
    </form>
  )
}

/** The form's answer: the location (the core's) and, with location agendas, its bookings numbers. */
type LocationFormValue = LocationInput & { agenda?: { capacity: number; capacityUnit: CapacityUnit; slotIntervalMin: number } }

/** Saves a location where each part lives: the place in the core, its agenda in bookings. */
async function saveLocation(orgId: string, locationId: string | null, { agenda, ...place }: LocationFormValue) {
  const l = locationId ? await updateLocation(orgId, locationId, place) : await createLocation(orgId, place)
  if (agenda) await updateLocationAgenda(orgId, l.id, agenda)
  return l
}

/** Locations with their agenda numbers when bookings is on; plain places otherwise. */
const loadLocations = (orgId: string, bookings: boolean): Promise<BusinessLocation[]> =>
  bookings
    ? fetchLocationAgendas(orgId)
    : fetchLocations(orgId).then((ls) => ls.map((l) => ({ ...l, capacity: 0, capacityUnit: 'bookings' as CapacityUnit })))

export default function LocationsPage() {
  const biz = useBiz()
  const v = biz.vocabulary
  const [list, setList] = useState<BusinessLocation[] | null>(null)
  const [open, setOpen] = useState<string | null>(null)
  const [editing, setEditing] = useState<string | null>(null)
  const [adding, setAdding] = useState(false)
  const { busy, error, run, setError } = useAction()

  const load = () =>
    loadLocations(biz.id, biz.bookingsModule)
      .then((l) => {
        setList(l)
        setOpen((o) => o ?? l[0]?.id ?? null)
      })
      .catch((err) => setError(bookingErrorMessage(err, 'No pudimos cargar los locales.')))
  useEffect(() => {
    load()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [biz.id])

  return (
    <div className="space-y-4 max-w-3xl">
      <PageTitle
        sub={
          biz.agendas.locations
            ? `Dónde atendés: cada uno con su horario y, si querés, un tope a la vez.${biz.agendas.resources ? ` Los horarios de cada ${v.resource.toLowerCase()} van aparte, dentro de estos.` : ''}`
            : 'Dónde estás, para mostrarlo en tu página. Tu agenda no es por local (lo cambiás en Configuración).'
        }
      >
        {v.locations}
      </PageTitle>
      {error && <Note>{error}</Note>}
      {!list && !error && <p className="text-sm text-muted">Cargando…</p>}

      {(list ?? []).map((l) => (
        <Card
          key={l.id}
          title={l.name}
          hint={
            [
              [l.address, l.city].filter(Boolean).join(', '),
              biz.agendas.locations && l.capacity > 0
                ? `Hasta ${l.capacity} ${l.capacityUnit === 'people' ? 'personas' : 'reservas'} a la vez`
                : '',
              biz.agendas.locations && l.slotIntervalMin ? `turnos cada ${l.slotIntervalMin} min` : '',
            ]
              .filter(Boolean)
              .join(' · ') || undefined
          }
          actions={
            <div className="flex items-center gap-2">
              {!l.active && <Badge tone="warning">Cerrado al público</Badge>}
              <Button size="sm" variant="ghost" onClick={() => setOpen(open === l.id ? null : l.id)}>
                {open === l.id ? 'Ocultar' : 'Horarios'}
              </Button>
              <Button size="sm" variant="ghost" onClick={() => setEditing(editing === l.id ? null : l.id)}>
                Editar
              </Button>
            </div>
          }
        >
          {editing === l.id && (
            <div className="border border-line rounded-[var(--radius-md)] p-3 space-y-3">
              <LocationForm
                initial={l}
                withAgenda={biz.agendas.locations}
                inheritedInterval={biz.policy.slotIntervalMin}
                busy={busy}
                onCancel={() => setEditing(null)}
                onSave={(val) =>
                  run(async () => {
                    await saveLocation(biz.id, l.id, val)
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
                  if (!window.confirm(`¿Borrar ${l.name}? Sus horarios se borran con él.`)) return
                  run(
                    async () => {
                      await deleteLocation(biz.id, l.id)
                      setEditing(null)
                      await load()
                    },
                    undefined,
                    'No se puede borrar: tiene reservas por delante. Apagalo en vez de borrarlo.'
                  )
                }}
              >
                Borrar
              </Button>
            </div>
          )}
          {open === l.id && (
            <div className="space-y-5">
              <HoursEditor
                businessId={biz.id}
                ownerType="location"
                ownerId={l.id}
                emptyHint={
                  biz.agendas.locations
                    ? 'Sin horarios cargados el local figura cerrado y no se puede reservar. Cargá al menos un día.'
                    : 'Se muestra en tu página; no limita las reservas.'
                }
              />
              <div className="border-t border-line pt-4">
                <p className="font-semibold text-ink text-sm mb-2">Feriados y días especiales</p>
                <ExceptionsEditor businessId={biz.id} ownerType="location" ownerId={l.id} />
              </div>
            </div>
          )}
        </Card>
      ))}

      {adding ? (
        <Card title={`Agregar ${v.location.toLowerCase()}`}>
          <LocationForm
            withAgenda={biz.agendas.locations}
            inheritedInterval={biz.policy.slotIntervalMin}
            busy={busy}
            onCancel={() => setAdding(false)}
            onSave={(val) =>
              run(async () => {
                const l = await saveLocation(biz.id, null, val)
                setAdding(false)
                setOpen(l.id)
                await load()
              })
            }
          />
        </Card>
      ) : (
        <Button variant="secondary" iconLeft={<Plus size={15} aria-hidden="true" />} onClick={() => setAdding(true)}>
          Agregar {v.location.toLowerCase()}
        </Button>
      )}
    </div>
  )
}
