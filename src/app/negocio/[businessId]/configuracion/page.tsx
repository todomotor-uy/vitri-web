'use client'

import { useEffect, useState } from 'react'
import { Button } from '../../../components/ui/Button'
import { Input } from '../../../components/ui/Input'
import { Select } from '../../../components/ui/Select'
import {
  CAPACITY_UNIT_LABELS,
  MODE_LABELS,
  agree,
  applyTemplate,
  bookingErrorMessage,
  fetchBizSettings,
  updateBizSettings,
  updateOrganization,
  type AgendaSettings,
  type BizSettings,
  type BookingPolicy,
  type CapacityUnit,
  type Vocabulary,
  ASSIGN_STRATEGY_LABELS,
  type AssignStrategy,
} from '@/lib/erp'
import { Card, Checkbox, ExceptionsEditor, HoursEditor, Note, PageTitle, useAction } from '../../ui'
import { useBiz } from '../BizContext'

const VOCAB_FIELDS: { key: keyof Vocabulary; label: string }[] = [
  { key: 'booking', label: 'Una reserva' },
  { key: 'bookings', label: 'Varias reservas' },
  { key: 'offering', label: 'Lo que se reserva' },
  { key: 'offerings', label: 'En plural' },
  { key: 'resource', label: 'Quién o qué atiende' },
  { key: 'resources', label: 'En plural' },
  { key: 'location', label: 'El lugar' },
  { key: 'locations', label: 'En plural' },
  { key: 'party', label: 'La gente' },
]

const NUM_POLICY: { key: keyof BookingPolicy; label: string; hint: string }[] = [
  { key: 'slotIntervalMin', label: 'Cada cuántos minutos hay un horario', hint: '15 ofrece 9:00, 9:15, 9:30…' },
  { key: 'minLeadMin', label: 'Anticipación mínima (min)', hint: 'Nadie reserva para dentro de menos que esto.' },
  { key: 'maxAdvanceDays', label: 'Hasta cuántos días adelante', hint: '' },
  { key: 'cancelUntilMin', label: 'Cancelar hasta (min antes)', hint: 'Después, solo el negocio.' },
  { key: 'rescheduleUntilMin', label: 'Cambiar de horario hasta (min antes)', hint: 'Vacío: lo mismo que cancelar.' },
  { key: 'maxActivePerCustomer', label: 'Reservas activas por cliente', hint: '0 es sin límite.' },
]

const BOOL_POLICY: { key: keyof BookingPolicy; label: string }[] = [
  { key: 'requiresApproval', label: 'El negocio confirma cada reserva' },
  { key: 'allowGuest', label: 'Se puede reservar sin cuenta' },
  { key: 'allowResourceChoice', label: 'El cliente elige quién lo atiende' },
]

export default function SettingsPage() {
  const biz = useBiz()
  const [s, setS] = useState<BizSettings | null>(null)
  const [vocab, setVocab] = useState<Partial<Vocabulary>>({})
  const [policy, setPolicy] = useState<BookingPolicy>({})
  const [timezone, setTimezone] = useState('')
  const [template, setTemplate] = useState('')
  const [agendas, setAgendas] = useState<AgendaSettings | null>(null)
  const [sample, setSample] = useState(true)
  const { busy, error, done, run, setError } = useAction()

  const apply = (x: BizSettings) => {
    setS(x)
    setVocab(x.profile.vocabulary ?? {})
    setPolicy(x.profile.policy ?? {})
    setTimezone(x.timezone)
    setTemplate(x.profile.template ?? x.templates[0]?.key ?? '')
    setAgendas(x.agendas)
  }
  useEffect(() => {
    fetchBizSettings(biz.id)
      .then(apply)
      .catch((err) => setError(bookingErrorMessage(err, 'No pudimos cargar la configuración.')))
  }, [biz.id, setError])

  if (!s) return error ? <Note>{error}</Note> : <p className="text-sm text-muted">Cargando…</p>

  const v = s.vocabulary
  const save = (input: Parameters<typeof updateBizSettings>[1], ok: string) =>
    run(async () => {
      apply(await updateBizSettings(biz.id, input))
      biz.reload()
    }, ok)

  return (
    <div className="space-y-4 max-w-3xl">
      <PageTitle>Configuración</PageTitle>
      {error && <Note>{error}</Note>}
      {done && <Note tone="ok">{done}</Note>}

      <Card
        title={s.takesBookings ? `Tu página recibe ${v.bookings.toLowerCase()}` : `Tu página no recibe ${v.bookings.toLowerCase()}`}
        hint={s.approved ? undefined : 'El negocio tiene que estar aprobado para recibirlas.'}
      >
        <Button
          variant={s.profile.enabled ? 'secondary' : 'primary'}
          loading={busy}
          onClick={() => save({ enabled: !s.profile.enabled }, s.profile.enabled ? 'Apagamos las reservas.' : 'Prendimos las reservas.')}
        >
          {s.profile.enabled ? 'Dejar de recibir' : 'Empezar a recibir'}
        </Button>
      </Card>

      <Card
        title="Tipo de negocio"
        hint="Una plantilla deja los nombres y las reglas como suelen ser en ese rubro. Lo podés cambiar todo después; no borra nada."
      >
        <div className="grid sm:grid-cols-[1fr_auto] gap-2 items-end">
          <Select
            label="Plantilla"
            value={template}
            onChange={(e) => setTemplate(e.target.value)}
            options={s.templates.map((t) => ({ value: t.key, label: `${t.label} — ${MODE_LABELS[t.mode]}` }))}
          />
          <Button
            variant="secondary"
            loading={busy}
            disabled={!template}
            onClick={() =>
              run(async () => {
                apply(await applyTemplate(biz.id, template, sample))
                biz.reload()
              }, 'Aplicamos la plantilla.')
            }
          >
            Aplicar
          </Button>
        </div>
        <Checkbox checked={sample} onChange={setSample}>
          Si falta, crear un local, horarios de lunes a sábado y un ejemplo de cada cosa para arrancar
        </Checkbox>
        {s.profile.template && <p className="text-xs text-muted">Plantilla actual: {s.templates.find((t) => t.key === s.profile.template)?.label ?? s.profile.template}</p>}
      </Card>

      {agendas && (
        <AgendasCard
          businessId={biz.id}
          v={v}
          value={agendas}
          saved={s.agendas}
          onChange={setAgendas}
          busy={busy}
          onSave={() => save({ agendas }, 'Guardamos cómo se organiza la agenda.')}
        />
      )}

      <Card title="Cómo se llaman las cosas" hint="Vacío usa lo de la plantilla o del sitio, que se ve en gris.">
        <div className="grid sm:grid-cols-3 gap-2">
          {VOCAB_FIELDS.map((f) => (
            <Input
              key={f.key}
              label={f.label}
              size="sm"
              maxLength={30}
              placeholder={v[f.key]}
              value={vocab[f.key] ?? ''}
              onChange={(e) => setVocab((x) => ({ ...x, [f.key]: e.target.value }))}
            />
          ))}
        </div>
        <Button
          size="sm"
          loading={busy}
          onClick={() =>
            save(
              {
                vocabulary: Object.fromEntries(
                  Object.entries(vocab)
                    .map(([k, val]) => [k, (val ?? '').trim()])
                    .filter(([, val]) => val)
                ) as Partial<Vocabulary>,
              },
              'Guardamos los nombres.'
            )
          }
        >
          Guardar nombres
        </Button>
      </Card>

      <Card title="Reglas" hint="Vacío usa la regla del sitio, que se ve en gris.">
        <div className="grid sm:grid-cols-2 gap-2">
          {NUM_POLICY.map((f) => (
            <Input
              key={f.key}
              label={f.label}
              hint={f.hint || undefined}
              size="sm"
              type="number"
              min={0}
              placeholder={String(s.sitePolicy[f.key])}
              value={policy[f.key] === undefined ? '' : String(policy[f.key])}
              onChange={(e) =>
                setPolicy((p) => {
                  const next = { ...p }
                  if (e.target.value === '') delete next[f.key]
                  else (next as Record<string, number>)[f.key] = Number(e.target.value)
                  return next
                })
              }
            />
          ))}
        </div>
        <div className="space-y-2">
          {BOOL_POLICY.map((f) => (
            <Select
              key={f.key}
              label={f.label}
              size="sm"
              value={policy[f.key] === undefined ? '' : policy[f.key] ? 'yes' : 'no'}
              onChange={(e) =>
                setPolicy((p) => {
                  const next = { ...p }
                  if (e.target.value === '') delete next[f.key]
                  else (next as Record<string, boolean>)[f.key] = e.target.value === 'yes'
                  return next
                })
              }
              options={[
                { value: '', label: `Como el sitio (${s.sitePolicy[f.key] ? 'sí' : 'no'})` },
                { value: 'yes', label: 'Sí' },
                { value: 'no', label: 'No' },
              ]}
            />
          ))}
          <Select
            label="Si el cliente no elige, la reserva va a"
            size="sm"
            value={policy.assignStrategy ?? ''}
            onChange={(e) =>
              setPolicy((p) => {
                const next = { ...p }
                if (e.target.value === '') delete next.assignStrategy
                else next.assignStrategy = e.target.value as AssignStrategy
                return next
              })
            }
            options={[
              { value: '', label: `Como el sitio (${ASSIGN_STRATEGY_LABELS[s.sitePolicy.assignStrategy].toLowerCase()})` },
              ...Object.entries(ASSIGN_STRATEGY_LABELS).map(([value, label]) => ({ value, label })),
            ]}
          />
        </div>
        <Button size="sm" loading={busy} onClick={() => save({ policy }, 'Guardamos las reglas.')}>
          Guardar reglas
        </Button>
      </Card>

      <Card title="Zona horaria" hint={`Vacío usa la del sitio (${s.effectiveTimezone}). Solo cambiala si el negocio está en otro país.`}>
        <div className="grid sm:grid-cols-[1fr_auto] gap-2 items-end">
          <Input label="Zona (IANA)" size="sm" placeholder={s.effectiveTimezone} value={timezone} onChange={(e) => setTimezone(e.target.value)} />
          <Button size="sm" variant="secondary" loading={busy} onClick={() =>
              run(async () => {
                // The zone is the organization's (every module reads it), not a booking setting.
                await updateOrganization(biz.id, { timezone: timezone.trim() })
                apply(await fetchBizSettings(biz.id))
                biz.reload()
              }, 'Guardamos la zona horaria.')
            }>
            Guardar
          </Button>
        </div>
      </Card>
    </div>
  )
}

/**
 * Where the business keeps its agenda: as a whole, per location, per person
 * (or table, room…). Plain choices up front; the numbers and hours of each
 * level live with it (this card for the business, Locales and the resources
 * tab for the others).
 */
function AgendasCard({
  businessId,
  v,
  value,
  saved,
  onChange,
  busy,
  onSave,
}: {
  businessId: string
  v: Vocabulary
  value: AgendaSettings
  saved: AgendaSettings
  onChange: (a: AgendaSettings) => void
  busy: boolean
  onSave: () => void
}) {
  const none = !value.business && !value.locations && !value.resources
  const dirty = JSON.stringify(value) !== JSON.stringify(saved)
  const set = (patch: Partial<AgendaSettings>) => onChange({ ...value, ...patch })
  // "el horario del negocio, el de cada local y el de cada profesional"
  const levels = [
    value.business && 'del negocio',
    value.locations && `de cada ${v.location.toLowerCase()}`,
    value.resources && `de cada ${v.resource.toLowerCase()}`,
  ]
    .filter(Boolean)
    .map((x, i) => (i === 0 ? `el horario ${x}` : `el ${x}`))

  return (
    <Card
      title="Cómo se organiza tu agenda"
      hint="Prendé solo lo que uses. Cada agenda tiene su horario, sus días cerrados y cuánto toma a la vez."
    >
      <div className="space-y-3">
        <Level
          checked={value.business}
          onChange={(on) => set({ business: on })}
          title="Una agenda para todo el negocio"
          hint={`Para cuando no importa quién atiende ni dónde: un servicio a domicilio, una consulta online. También sirve como tope general arriba de las otras.`}
        >
          <div className="grid sm:grid-cols-[160px_180px] gap-2 items-end">
            <Input
              label="Cuántas a la vez"
              hint="0 es sin límite."
              size="sm"
              type="number"
              min={0}
              value={String(value.businessCapacity ?? 0)}
              onChange={(e) => set({ businessCapacity: Math.max(0, Number(e.target.value) || 0) })}
            />
            <Select
              label="Contando"
              size="sm"
              value={value.businessUnit ?? 'bookings'}
              onChange={(e) => set({ businessUnit: e.target.value as CapacityUnit })}
              options={(['bookings', 'people'] as CapacityUnit[]).map((u) => ({ value: u, label: CAPACITY_UNIT_LABELS[u] }))}
            />
          </div>
        </Level>
        <Level
          checked={value.locations}
          onChange={(on) => set({ locations: on })}
          title={`Una agenda por ${v.location.toLowerCase()}`}
          hint={`Cada ${v.location.toLowerCase()} con su horario y, si querés, un tope de gente a la vez. Se configura en ${v.locations}.`}
        />
        <Level
          checked={value.resources}
          onChange={(on) => set({ resources: on })}
          title={`Una agenda por ${v.resource.toLowerCase()}`}
          hint={`Cada ${v.resource.toLowerCase()} con sus horarios y ${v.bookings.toLowerCase()}; el cliente puede elegir. Se configura en ${v.resources}.`}
        />
      </div>
      {none ? (
        <Note>Prendé al menos una.</Note>
      ) : (
        <p className="text-sm text-body">
          {agree(v.booking, 'Una', 'Un')} {v.booking.toLowerCase()} entra cuando hay lugar en {levels.join(', ').replace(/, ([^,]*)$/, ' y $1')}.
          {!value.resources &&
            ` Nadie queda asignado: ${agree(v.booking, 'la', 'el')} ${v.booking.toLowerCase()} va a la agenda ${
              value.locations ? `${agree(v.location, 'de la', 'del')} ${v.location.toLowerCase()}` : 'del negocio'
            }.`}
        </p>
      )}
      <Button size="sm" loading={busy} disabled={none || !dirty} onClick={onSave}>
        Guardar
      </Button>

      {saved.business && (
        <div className="border-t border-line pt-4 space-y-4">
          <div>
            <h3 className="font-semibold text-ink">Horario del negocio</h3>
            <p className="text-xs text-muted">
              {saved.locations || saved.resources
                ? 'Opcional: sin horario no limita a las otras agendas.'
                : 'Sin horario no se puede reservar.'}
            </p>
          </div>
          <HoursEditor businessId={businessId} ownerType="business" ownerId={businessId} />
          <div>
            <h3 className="font-semibold text-ink">Días especiales del negocio</h3>
          </div>
          <ExceptionsEditor businessId={businessId} ownerType="business" ownerId={businessId} />
        </div>
      )}
    </Card>
  )
}

function Level({
  checked,
  onChange,
  title,
  hint,
  children,
}: {
  checked: boolean
  onChange: (on: boolean) => void
  title: string
  hint: string
  children?: React.ReactNode
}) {
  return (
    <div className={`rounded-[var(--radius-md)] border p-3 space-y-3 ${checked ? 'border-accent bg-accent-soft/40' : 'border-line'}`}>
      <Checkbox checked={checked} onChange={onChange}>
        <span className="font-semibold text-ink">{title}</span>
        <span className="block text-xs text-muted mt-0.5">{hint}</span>
      </Checkbox>
      {checked && children && <div className="pl-6">{children}</div>}
    </div>
  )
}
