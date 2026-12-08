'use client'

import { useEffect, useState } from 'react'
import { AlertCircle, CheckCircle, Plus, Trash2 } from 'lucide-react'
import { Button } from '../components/ui/Button'
import { Input } from '../components/ui/Input'
import { Select } from '../components/ui/Select'
import {
  CAPACITY_UNIT_LABELS,
  WEEKDAYS,
  bookingErrorMessage,
  createException,
  deleteException,
  fetchExceptions,
  fetchHours,
  saveHours,
  type AvailabilityException,
  type CapacityUnit,
  type HoursRule,
  type OwnerType,
} from '@/lib/erp'

/** The pieces every panel screen shares. */

export function Card({
  title,
  hint,
  actions,
  children,
}: {
  title?: string
  hint?: React.ReactNode
  actions?: React.ReactNode
  children: React.ReactNode
}) {
  return (
    <section className="bg-surface border border-line rounded-[var(--radius-lg)] p-5 space-y-4">
      {(title || actions) && (
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            {title && <h2 className="font-display text-lg font-bold text-ink">{title}</h2>}
            {hint && <p className="text-xs text-muted mt-1">{hint}</p>}
          </div>
          {actions}
        </div>
      )}
      {children}
    </section>
  )
}

export function Note({ tone = 'error', children }: { tone?: 'error' | 'ok' | 'info'; children: React.ReactNode }) {
  const Icon = tone === 'error' ? AlertCircle : CheckCircle
  return (
    <div
      role={tone === 'error' ? 'alert' : 'status'}
      className={[
        'flex items-start gap-2 p-3 rounded-[var(--radius-md)] text-sm',
        tone === 'error' ? 'bg-danger-soft text-danger-ink' : 'bg-sunken text-body',
      ].join(' ')}
    >
      <Icon size={16} className={`flex-shrink-0 mt-0.5 ${tone === 'ok' ? 'text-accent' : ''}`} aria-hidden="true" />
      <span>{children}</span>
    </div>
  )
}

export function Checkbox({
  checked,
  onChange,
  children,
  disabled,
}: {
  checked: boolean
  onChange: (v: boolean) => void
  children: React.ReactNode
  disabled?: boolean
}) {
  return (
    <label className={`flex items-start gap-2 text-sm text-body ${disabled ? 'opacity-50' : 'cursor-pointer'}`}>
      <input
        type="checkbox"
        checked={checked}
        disabled={disabled}
        onChange={(e) => onChange(e.target.checked)}
        className="w-4 h-4 mt-0.5 accent-[var(--accent)]"
      />
      <span>{children}</span>
    </label>
  )
}

export function PageTitle({ children, sub }: { children: React.ReactNode; sub?: React.ReactNode }) {
  return (
    <div>
      <h1 className="font-display text-2xl font-bold text-ink" style={{ letterSpacing: '-0.025em' }}>
        {children}
      </h1>
      {sub && <p className="text-sm text-muted mt-1">{sub}</p>}
    </div>
  )
}

/** A save handler with its own busy, error and done state. */
export function useAction() {
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [done, setDone] = useState<string | null>(null)
  const run = async (fn: () => Promise<unknown>, ok?: string, fallback = 'No pudimos guardar los cambios.') => {
    setBusy(true)
    setError(null)
    setDone(null)
    try {
      await fn()
      if (ok) setDone(ok)
      return true
    } catch (err) {
      setError(bookingErrorMessage(err, fallback))
      return false
    } finally {
      setBusy(false)
    }
  }
  return { busy, error, done, run, setError, setDone }
}

/** Weekly hours of a location, resource or offering, edited as a whole. */
export function HoursEditor({
  businessId,
  ownerType,
  ownerId,
  readOnly,
  emptyHint,
}: {
  businessId: string
  ownerType: OwnerType
  ownerId: string
  readOnly?: boolean
  emptyHint?: string
}) {
  const [rules, setRules] = useState<HoursRule[] | null>(null)
  const [dirty, setDirty] = useState(false)
  const { busy, error, done, run, setError } = useAction()

  useEffect(() => {
    fetchHours(businessId, ownerType, ownerId)
      .then((r) => {
        setRules(r)
        setDirty(false)
      })
      .catch((err) => setError(bookingErrorMessage(err, 'No pudimos cargar los horarios.')))
  }, [businessId, ownerType, ownerId, setError])

  if (!rules) return error ? <Note>{error}</Note> : <p className="text-sm text-muted">Cargando horarios…</p>

  const change = (next: HoursRule[]) => {
    setRules(next)
    setDirty(true)
  }
  const add = (weekday: number) => {
    const same = rules.filter((r) => r.weekday === weekday)
    const last = same[same.length - 1]
    change([...rules, last ? { weekday, start: last.end, end: '20:00' } : { weekday, start: '09:00', end: '18:00' }])
  }
  const copyMonday = () => {
    const mon = rules.filter((r) => r.weekday === 1)
    const rest = rules.filter((r) => r.weekday === 0 || r.weekday === 1 || r.weekday === 6)
    change([...rest, ...[2, 3, 4, 5].flatMap((wd) => mon.map((m) => ({ ...m, id: undefined, weekday: wd })))])
  }

  return (
    <div className="space-y-3">
      {rules.length === 0 && emptyHint && <p className="text-xs text-muted">{emptyHint}</p>}
      <div className="divide-y divide-line">
        {[1, 2, 3, 4, 5, 6, 0].map((wd) => {
          const own = rules.map((r, i) => ({ r, i })).filter(({ r }) => r.weekday === wd)
          return (
            <div key={wd} className="py-2 grid grid-cols-[90px_1fr] gap-2 items-start">
              <span className="text-sm text-body pt-1.5">{WEEKDAYS[wd]}</span>
              <div className="flex flex-wrap items-center gap-2">
                {own.length === 0 && <span className="text-sm text-muted pt-1.5">Cerrado</span>}
                {own.map(({ r, i }) => (
                  <span key={i} className="inline-flex items-center gap-1">
                    <input
                      type="time"
                      value={r.start}
                      disabled={readOnly}
                      aria-label={`${WEEKDAYS[wd]} desde`}
                      onChange={(e) => change(rules.map((x, j) => (j === i ? { ...x, start: e.target.value } : x)))}
                      className="tm-input tm-input--sm w-[104px]"
                    />
                    <span className="text-muted">–</span>
                    <input
                      type="time"
                      value={r.end === '24:00' ? '23:59' : r.end}
                      disabled={readOnly}
                      aria-label={`${WEEKDAYS[wd]} hasta`}
                      onChange={(e) => change(rules.map((x, j) => (j === i ? { ...x, end: e.target.value } : x)))}
                      className="tm-input tm-input--sm w-[104px]"
                    />
                    {!readOnly && (
                      <Button
                        variant="ghost"
                        size="sm"
                        iconOnly
                        aria-label="Quitar franja"
                        iconLeft={<Trash2 size={14} aria-hidden="true" />}
                        onClick={() => change(rules.filter((_, j) => j !== i))}
                      />
                    )}
                  </span>
                ))}
                {!readOnly && (
                  <Button variant="ghost" size="sm" iconLeft={<Plus size={14} aria-hidden="true" />} onClick={() => add(wd)}>
                    Franja
                  </Button>
                )}
              </div>
            </div>
          )
        })}
      </div>
      {error && <Note>{error}</Note>}
      {done && !dirty && <Note tone="ok">{done}</Note>}
      {!readOnly && (
        <div className="flex flex-wrap gap-2">
          <Button
            size="sm"
            loading={busy}
            disabled={!dirty}
            onClick={() =>
              run(async () => {
                const saved = await saveHours(businessId, ownerType, ownerId, rules)
                setRules(saved)
                setDirty(false)
              }, 'Guardamos los horarios.')
            }
          >
            Guardar horarios
          </Button>
          {rules.some((r) => r.weekday === 1) && (
            <Button size="sm" variant="ghost" onClick={copyMonday}>
              Copiar el lunes a martes–viernes
            </Button>
          )}
        </div>
      )}
    </div>
  )
}

/** Holidays, vacations and one-off openings of an owner. */
export function ExceptionsEditor({
  businessId,
  ownerType,
  ownerId,
}: {
  businessId: string
  ownerType: OwnerType
  ownerId: string
}) {
  const [list, setList] = useState<AvailabilityException[] | null>(null)
  const [startDate, setStartDate] = useState('')
  const [endDate, setEndDate] = useState('')
  const [kind, setKind] = useState<'closed' | 'open'>('closed')
  const [start, setStart] = useState('')
  const [end, setEnd] = useState('')
  const [reason, setReason] = useState('')
  const { busy, error, run } = useAction()

  useEffect(() => {
    const today = new Date().toISOString().slice(0, 10)
    fetchExceptions(businessId, { ownerType, ownerId, from: today })
      .then(setList)
      .catch(() => setList([]))
  }, [businessId, ownerType, ownerId])

  const add = () =>
    run(async () => {
      const e = await createException(businessId, {
        ownerType,
        ownerId,
        startDate,
        endDate: endDate || startDate,
        kind,
        ...(start && end ? { start, end } : {}),
        ...(reason.trim() ? { reason: reason.trim() } : {}),
      })
      setList((l) => [...(l ?? []), e].sort((a, b) => a.startDate.localeCompare(b.startDate)))
      setStartDate('')
      setEndDate('')
      setStart('')
      setEnd('')
      setReason('')
    })

  return (
    <div className="space-y-3">
      {list && list.length === 0 && <p className="text-sm text-muted">No hay días especiales cargados.</p>}
      {list && list.length > 0 && (
        <ul className="divide-y divide-line text-sm">
          {list.map((e) => (
            <li key={e.id} className="py-2 flex items-center gap-3">
              <span className="flex-1">
                <span className="font-semibold text-ink">
                  {e.startDate === e.endDate ? e.startDate : `${e.startDate} al ${e.endDate}`}
                </span>{' '}
                <span className="text-muted">
                  {e.kind === 'closed' ? 'Cerrado' : 'Abierto'}
                  {e.start ? ` ${e.start}–${e.end}` : e.kind === 'closed' ? ' todo el día' : ''}
                  {e.reason ? ` · ${e.reason}` : ''}
                </span>
              </span>
              <Button
                variant="ghost"
                size="sm"
                iconOnly
                aria-label="Quitar"
                iconLeft={<Trash2 size={14} aria-hidden="true" />}
                onClick={() =>
                  run(async () => {
                    await deleteException(businessId, e.id)
                    setList((l) => (l ?? []).filter((x) => x.id !== e.id))
                  })
                }
              />
            </li>
          ))}
        </ul>
      )}
      <div className="grid grid-cols-2 sm:grid-cols-[1fr_1fr_140px] gap-2 items-end">
        <Input label="Desde" type="date" size="sm" value={startDate} onChange={(e) => setStartDate(e.target.value)} />
        <Input label="Hasta" type="date" size="sm" value={endDate} onChange={(e) => setEndDate(e.target.value)} />
        <Select
          label="Qué pasa"
          size="sm"
          value={kind}
          onChange={(e) => setKind(e.target.value as 'closed' | 'open')}
          options={[
            { value: 'closed', label: 'Cerrado' },
            { value: 'open', label: 'Abierto' },
          ]}
        />
        <Input label="De (opcional)" type="time" size="sm" value={start} onChange={(e) => setStart(e.target.value)} />
        <Input label="A (opcional)" type="time" size="sm" value={end} onChange={(e) => setEnd(e.target.value)} />
        <Input label="Motivo" size="sm" value={reason} maxLength={120} onChange={(e) => setReason(e.target.value)} />
      </div>
      <p className="text-xs text-muted">
        Sin horario, “Cerrado” bloquea el día entero. “Abierto” necesita el horario: abre ese día aunque normalmente esté cerrado.
      </p>
      {error && <Note>{error}</Note>}
      <Button size="sm" variant="secondary" loading={busy} disabled={!startDate || (kind === 'open' && !(start && end))} onClick={add}>
        Agregar día especial
      </Button>
    </div>
  )
}

/**
 * "How much at once" of an agenda or a service: a number (0 is no limit)
 * and whether it counts bookings or people.
 */
export function AtOnceField({
  label = 'Cuánto a la vez',
  capacity,
  unit,
  onChange,
}: {
  label?: string
  capacity: number
  unit: CapacityUnit
  onChange: (capacity: number, unit: CapacityUnit) => void
}) {
  return (
    <div className="grid grid-cols-[120px_150px] gap-2 items-end">
      <Input
        label={label}
        size="sm"
        type="number"
        min={0}
        hint="0 es sin límite."
        value={String(capacity)}
        onChange={(e) => onChange(Math.max(0, Number(e.target.value) || 0), unit)}
      />
      <Select
        label="Contando"
        size="sm"
        value={unit}
        onChange={(e) => onChange(capacity, e.target.value as CapacityUnit)}
        options={(['bookings', 'people'] as CapacityUnit[]).map((u) => ({ value: u, label: CAPACITY_UNIT_LABELS[u] }))}
      />
    </div>
  )
}

/** An agenda's own grid of start times; empty inherits (shown greyed). */
export function IntervalField({
  value,
  onChange,
  inherited,
  from,
}: {
  value: number | null | undefined
  onChange: (v: number | null) => void
  inherited?: number
  /** Where an empty value comes from, e.g. "el del negocio". */
  from: string
}) {
  return (
    <Input
      label="Turnos cada (min)"
      size="sm"
      type="number"
      min={5}
      max={240}
      placeholder={inherited ? String(inherited) : 'Como el servicio'}
      hint={`Vacío usa ${from}.`}
      value={value ? String(value) : ''}
      onChange={(e) => onChange(e.target.value === '' ? null : Number(e.target.value))}
    />
  )
}
