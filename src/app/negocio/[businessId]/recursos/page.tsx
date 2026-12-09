'use client'

import { useEffect, useState } from 'react'
import { Plus } from 'lucide-react'
import { Badge } from '../../../components/ui/Badge'
import { Button } from '../../../components/ui/Button'
import { Input, Textarea } from '../../../components/ui/Input'
import { Select } from '../../../components/ui/Select'
import {
  agree,
  MEMBER_ROLE_LABELS,
  RESOURCE_KIND_LABELS,
  bookingErrorMessage,
  createResource,
  deleteResource,
  fetchLocationAgendas,
  fetchMembers,
  fetchResources,
  updateResource,
  type BusinessLocation,
  type Member,
  type Resource,
  type ResourceInput,
  type ResourceKind,
} from '@/lib/erp'
import { Card, Checkbox, ExceptionsEditor, HoursEditor, IntervalField, Note, PageTitle, useAction } from '../../ui'
import { useBiz } from '../BizContext'

function ResourceForm({
  initial,
  members,
  locations,
  defaultKind,
  busy,
  onSave,
  onCancel,
}: {
  initial?: Resource
  members: Member[]
  locations: BusinessLocation[]
  defaultKind: ResourceKind
  busy: boolean
  onSave: (r: ResourceInput) => void
  onCancel: () => void
}) {
  const biz = useBiz()
  const v = biz.vocabulary
  const [kind, setKind] = useState<ResourceKind>(initial?.kind ?? defaultKind)
  const [name, setName] = useState(initial?.name ?? '')
  const [description, setDescription] = useState(initial?.description ?? '')
  const [memberId, setMemberId] = useState(initial?.memberId ?? '')
  const [capacity, setCapacity] = useState(String(initial?.capacity ?? 1))
  const [shared, setShared] = useState(initial?.shared ?? kind === 'pool')
  const [isPublic, setPublic] = useState(initial?.public ?? kind === 'staff')
  const [locationIds, setLocationIds] = useState<string[]>(initial?.locationIds ?? [])
  const [active, setActive] = useState(initial?.active ?? true)
  const [step, setStep] = useState<number | null>(initial?.slotIntervalMin ?? null)

  return (
    <form
      className="space-y-3"
      onSubmit={(e) => {
        e.preventDefault()
        onSave({
          kind,
          name: name.trim(),
          description: description.trim(),
          memberId: memberId || '',
          capacity: Math.max(1, Number(capacity) || 1),
          shared,
          public: isPublic,
          locationIds,
          active,
          slotIntervalMin: step ?? 0,
        })
      }}
    >
      <div className="grid sm:grid-cols-2 gap-2">
        <Input label="Nombre" required value={name} maxLength={80} onChange={(e) => setName(e.target.value)} />
        <Select
          label="Qué es"
          value={kind}
          onChange={(e) => setKind(e.target.value as ResourceKind)}
          options={(Object.keys(RESOURCE_KIND_LABELS) as ResourceKind[]).map((k) => ({ value: k, label: RESOURCE_KIND_LABELS[k] }))}
        />
        <Input
          label={kind === 'staff' ? 'Atiende a la vez' : 'Capacidad (personas)'}
          type="number"
          min={1}
          max={1000}
          value={capacity}
          onChange={(e) => setCapacity(e.target.value)}
          hint={kind === 'table' ? 'Una mesa de 4 recibe reservas de hasta 4.' : undefined}
        />
        <IntervalField value={step} onChange={setStep} inherited={biz.policy.slotIntervalMin} from={`${agree(v.offering, 'el de la', 'el del')} ${v.offering.toLowerCase()} o el del negocio`} />
        {kind === 'staff' && (
          <Select
            label="Cuenta en el equipo"
            value={memberId}
            onChange={(e) => setMemberId(e.target.value)}
            options={[
              { value: '', label: 'Ninguna' },
              ...members
                .filter((m) => m.status === 'active')
                .map((m) => ({ value: m.id, label: `${m.name || m.email} (${MEMBER_ROLE_LABELS[m.role]})` })),
            ]}
          />
        )}
      </div>
      {kind === 'staff' && <p className="text-xs text-muted">Con una cuenta asignada, esa persona ve su agenda y carga sus horarios.</p>}
      <Textarea label="Descripción" rows={2} value={description} maxLength={500} onChange={(e) => setDescription(e.target.value)} />
      <div className="space-y-2">
        <Checkbox checked={shared} onChange={setShared}>
          Compartido: varias {v.bookings.toLowerCase()} a la vez hasta llenar la capacidad (barra, cupo de un café)
        </Checkbox>
        <Checkbox checked={isPublic} onChange={setPublic}>
          Se muestra al cliente, que lo puede elegir
        </Checkbox>
        <Checkbox checked={active} onChange={setActive}>
          Activo
        </Checkbox>
      </div>
      {locations.length > 1 && (
        <div>
          <p className="tm-field__label mb-1">{v.locations} donde está (ninguno marcado = todos)</p>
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

export default function ResourcesPage() {
  const biz = useBiz()
  const v = biz.vocabulary
  const [list, setList] = useState<Resource[] | null>(null)
  const [members, setMembers] = useState<Member[]>([])
  const [locations, setLocations] = useState<BusinessLocation[]>([])
  const [open, setOpen] = useState<string | null>(null)
  const [editing, setEditing] = useState<string | null>(null)
  const [adding, setAdding] = useState(false)
  const { busy, error, run, setError } = useAction()

  const load = () =>
    fetchResources(biz.id)
      .then((all) => setList(biz.isManager ? all : all.filter((r) => biz.ownResourceIds.includes(r.id))))
      .catch((err) => setError(bookingErrorMessage(err, 'No pudimos cargar la lista.')))
  useEffect(() => {
    load()
    if (biz.isManager) {
      fetchMembers(biz.id).then(setMembers).catch(() => {})
      fetchLocationAgendas(biz.id).then(setLocations).catch(() => {})
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [biz.id])

  const defaultKind = (biz.templates.find((t) => t.key === biz.bookings?.template)?.resourceKind ?? 'staff') as ResourceKind
  const memberName = (id?: string | null) => {
    const m = members.find((x) => x.id === id)
    return m ? m.name || m.email : null
  }

  return (
    <div className="space-y-4 max-w-3xl">
      <PageTitle
        sub={
          biz.isManager
            ? `Lo que se reserva: personas del equipo, mesas, salas o equipos. Cada uno tiene sus horarios, dentro de los del ${v.location.toLowerCase()}.`
            : 'Tus horarios de atención y tus días libres.'
        }
      >
        {biz.isManager ? v.resources : 'Mis horarios'}
      </PageTitle>
      {error && <Note>{error}</Note>}
      {!list && !error && <p className="text-sm text-muted">Cargando…</p>}
      {list && list.length === 0 && !biz.isManager && (
        <Note tone="info">Todavía no tenés agenda propia. Pedile al encargado que te asigne una.</Note>
      )}

      {(list ?? []).map((r) => (
        <Card
          key={r.id}
          title={r.name}
          hint={[
            RESOURCE_KIND_LABELS[r.kind],
            r.capacity > 1 ? `capacidad ${r.capacity}` : null,
            memberName(r.memberId) ? `cuenta: ${memberName(r.memberId)}` : null,
          ]
            .filter(Boolean)
            .join(' · ')}
          actions={
            <div className="flex items-center gap-2">
              {!r.active && <Badge tone="warning">Inactivo</Badge>}
              {r.shared && <Badge>Compartido</Badge>}
              {!r.public && <Badge>No elegible</Badge>}
              <Button size="sm" variant="ghost" onClick={() => setOpen(open === r.id ? null : r.id)}>
                {open === r.id ? 'Ocultar' : 'Horarios'}
              </Button>
              {biz.isManager && (
                <Button size="sm" variant="ghost" onClick={() => setEditing(editing === r.id ? null : r.id)}>
                  Editar
                </Button>
              )}
            </div>
          }
        >
          {editing === r.id && (
            <div className="border border-line rounded-[var(--radius-md)] p-3 space-y-3">
              <ResourceForm
                initial={r}
                members={members}
                locations={locations}
                defaultKind={defaultKind}
                busy={busy}
                onCancel={() => setEditing(null)}
                onSave={(input) =>
                  run(async () => {
                    await updateResource(biz.id, r.id, input)
                    setEditing(null)
                    await load()
                    biz.reload()
                  })
                }
              />
              <Button
                size="sm"
                variant="danger"
                disabled={busy}
                onClick={() => {
                  if (!window.confirm(`¿Borrar ${r.name}?`)) return
                  run(
                    async () => {
                      await deleteResource(biz.id, r.id)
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
          {open === r.id && (
            <div className="space-y-5">
              <HoursEditor
                businessId={biz.id}
                ownerType="resource"
                ownerId={r.id}
                emptyHint={`Sin horarios propios atiende en todo el horario del ${v.location.toLowerCase()}.`}
              />
              <div className="border-t border-line pt-4">
                <p className="font-semibold text-ink text-sm mb-2">Días libres y excepciones</p>
                <ExceptionsEditor businessId={biz.id} ownerType="resource" ownerId={r.id} />
              </div>
            </div>
          )}
        </Card>
      ))}

      {biz.isManager &&
        (adding ? (
          <Card title={`Agregar ${v.resource.toLowerCase()}`}>
            <ResourceForm
              members={members}
              locations={locations}
              defaultKind={defaultKind}
              busy={busy}
              onCancel={() => setAdding(false)}
              onSave={(input) =>
                run(async () => {
                  const r = await createResource(biz.id, input)
                  setAdding(false)
                  setOpen(r.id)
                  await load()
                })
              }
            />
          </Card>
        ) : (
          <Button variant="secondary" iconLeft={<Plus size={15} aria-hidden="true" />} onClick={() => setAdding(true)}>
            Agregar {v.resource.toLowerCase()}
          </Button>
        ))}
    </div>
  )
}
