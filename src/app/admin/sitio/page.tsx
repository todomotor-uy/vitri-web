'use client'

import { useEffect, useMemo, useState } from 'react'
import { AlertCircle, ArrowDown, ArrowUp, CheckCircle, Plus, Trash2 } from 'lucide-react'
import { fetchSiteSettings, updateSiteSettings, type AdminSiteSettings, type ModulePolicy } from '@/lib/ops-api'
import { MODULES, type CategoryOption, type ModuleName } from '@/lib/site-settings'
import { Select } from '../../components/ui/Select'
import { ASSIGN_STRATEGY_LABELS, MODE_LABELS, type AssignStrategy, type BookingPolicy, type BookingSettings, type Vocabulary } from '@/lib/erp'
import { translateApiError } from '@/lib/api-error'
import { BIZ } from '@/lib/tenant'
import { Button } from '../../components/ui/Button'
import { Input } from '../../components/ui/Input'
import { useAuth } from '../../components/AuthProvider'
import MailCard from './MailCard'

interface CategoryRow extends CategoryOption {
  /** A key already saved: listings may carry it, so it cannot be renamed. */
  saved: boolean
  /** The key was typed by hand; stop deriving it from the label. */
  keyTouched: boolean
  rowId: string
}

/** "Amarres y guarderías" → "amarres_y_guarderias", the API's key format. */
function keyFromLabel(label: string): string {
  const k = label
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '_')
    .replace(/^[^a-z]+/, '')
    .replace(/_+$/, '')
  return k.slice(0, 30)
}

/** Drops empty fields so "nothing set" always looks the same. */
function cleanBookingSettings(b: BookingSettings): BookingSettings {
  const vocabulary = Object.fromEntries(
    Object.entries(b.vocabulary ?? {})
      .map(([k, v]) => [k, (v ?? '').trim()])
      .filter(([, v]) => v)
  )
  const policy = Object.fromEntries(Object.entries(b.policy ?? {}).filter(([, v]) => v !== undefined && v !== null))
  const out: BookingSettings = {}
  if (b.templates && b.templates.length) out.templates = [...b.templates].sort()
  if (Object.keys(policy).length) out.policy = policy
  if (Object.keys(vocabulary).length) out.vocabulary = vocabulary
  // {} rather than null: the API reads null as "leave it", {} as "clear it".
  return out
}

const VOCAB_FIELDS: { key: keyof Vocabulary; label: string }[] = [
  { key: 'booking', label: 'Una reserva' },
  { key: 'bookings', label: 'Varias' },
  { key: 'offering', label: 'Lo que se reserva' },
  { key: 'offerings', label: 'En plural' },
  { key: 'resource', label: 'Quién atiende' },
  { key: 'resources', label: 'En plural' },
  { key: 'location', label: 'El lugar' },
  { key: 'locations', label: 'En plural' },
  { key: 'party', label: 'La gente' },
]

const POLICY_NUM: { key: keyof BookingPolicy; label: string }[] = [
  { key: 'slotIntervalMin', label: 'Minutos entre horarios' },
  { key: 'minLeadMin', label: 'Anticipación mínima (min)' },
  { key: 'maxAdvanceDays', label: 'Días hacia adelante' },
  { key: 'cancelUntilMin', label: 'Cancelar hasta (min antes)' },
  { key: 'rescheduleUntilMin', label: 'Reprogramar hasta (min antes)' },
  { key: 'maxActivePerCustomer', label: 'Activas por cliente (0 = sin límite)' },
]

const POLICY_BOOL: { key: keyof BookingPolicy; label: string }[] = [
  { key: 'requiresApproval', label: 'El negocio confirma cada reserva' },
  { key: 'allowGuest', label: 'Se puede reservar sin cuenta' },
  { key: 'allowResourceChoice', label: 'El cliente elige quién lo atiende' },
]

let nextRow = 0
const rowId = () => `row-${nextRow++}`

function toRows(categories: CategoryOption[]): CategoryRow[] {
  return categories.map((c) => ({ ...c, saved: true, keyTouched: true, rowId: rowId() }))
}

function Checkbox({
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

function Card({ title, hint, children }: { title: string; hint?: string; children: React.ReactNode }) {
  return (
    <section className="bg-surface border border-line rounded-[var(--radius-lg)] p-6 space-y-4">
      <div>
        <h2 className="font-display text-lg font-bold text-ink">{title}</h2>
        {hint && <p className="text-xs text-muted mt-1">{hint}</p>}
      </div>
      {children}
    </section>
  )
}

export default function SiteSettingsPage() {
  const { user } = useAuth()
  const superAdmin = !!user?.superAdmin
  const [loaded, setLoaded] = useState<AdminSiteSettings | null>(null)
  const [name, setName] = useState('')
  const [hashtag, setHashtag] = useState('')
  const [baseUrl, setBaseUrl] = useState('')
  const [googleClientId, setGoogleClientId] = useState('')
  const [modules, setModules] = useState<ModuleName[]>([])
  const [rows, setRows] = useState<CategoryRow[]>([])
  const [listingDays, setListingDays] = useState('30')
  const [storefrontNeverExpire, setStorefrontNeverExpire] = useState(false)
  const [verifiedOnly, setVerifiedOnly] = useState(false)
  const [timezone, setTimezone] = useState('')
  const [templates, setTemplates] = useState<string[]>([])
  const [vocab, setVocab] = useState<Partial<Vocabulary>>({})
  const [policy, setPolicy] = useState<BookingPolicy>({})
  const [access, setAccess] = useState<Record<string, ModulePolicy>>({})
  const [error, setError] = useState<string | null>(null)
  const [saved, setSaved] = useState(false)
  const [saving, setSaving] = useState(false)

  const apply = (s: AdminSiteSettings) => {
    setLoaded(s)
    setName(s.name)
    setHashtag(s.hashtag)
    setBaseUrl(s.baseUrl)
    setGoogleClientId(s.googleClientId)
    setModules(s.modules)
    setRows(toRows(s.categories))
    setListingDays(String(s.listingDays))
    setStorefrontNeverExpire(s.storefrontListingsNeverExpire)
    setVerifiedOnly(s.verifiedSellersOnly)
    setTimezone(s.timezone ?? '')
    setTemplates(s.moduleSettings.bookings?.templates ?? [])
    setVocab(s.moduleSettings.bookings?.vocabulary ?? {})
    setPolicy(s.moduleSettings.bookings?.policy ?? {})
    setAccess(Object.fromEntries(s.orgModules.map((m) => [m.key, m.policy])))
  }

  useEffect(() => {
    fetchSiteSettings()
      .then(apply)
      .catch((err) => setError(translateApiError(err, 'No pudimos cargar la configuración del sitio')))
  }, [])

  const payload = useMemo(
    () => ({
      name: name.trim(),
      hashtag: hashtag.trim().replace(/^#/, ''),
      // Only a super admin may send these; the API answers 403 otherwise.
      ...(superAdmin ? { baseUrl: baseUrl.trim().replace(/\/+$/, ''), googleClientId: googleClientId.trim() } : {}),
      modules,
      categories: rows.map(({ key, label, neverExpires, vehicleFields }) => ({
        key: key.trim(),
        label: label.trim(),
        ...(neverExpires ? { neverExpires: true } : {}),
        ...(vehicleFields ? { vehicleFields: true } : {}),
      })),
      listingDays: Number(listingDays),
      storefrontListingsNeverExpire: storefrontNeverExpire,
      verifiedSellersOnly: verifiedOnly,
      timezone: timezone.trim(),
      moduleSettings: { bookings: cleanBookingSettings({ templates, vocabulary: vocab, policy }) },
      orgModulePolicies: access,
    }),
    [name, hashtag, baseUrl, googleClientId, superAdmin, modules, rows, listingDays, storefrontNeverExpire, verifiedOnly, timezone, templates, vocab, policy, access]
  )

  const dirty = useMemo(() => {
    if (!loaded) return false
    const before = {
      name: loaded.name,
      hashtag: loaded.hashtag,
      ...(superAdmin ? { baseUrl: loaded.baseUrl, googleClientId: loaded.googleClientId } : {}),
      modules: loaded.modules,
      categories: loaded.categories.map(({ key, label, neverExpires, vehicleFields }) => ({
        key,
        label,
        ...(neverExpires ? { neverExpires: true } : {}),
        ...(vehicleFields ? { vehicleFields: true } : {}),
      })),
      listingDays: loaded.listingDays,
      storefrontListingsNeverExpire: loaded.storefrontListingsNeverExpire,
      verifiedSellersOnly: loaded.verifiedSellersOnly,
      timezone: loaded.timezone ?? '',
      moduleSettings: { bookings: cleanBookingSettings(loaded.moduleSettings.bookings ?? {}) },
      orgModulePolicies: Object.fromEntries(loaded.orgModules.map((m) => [m.key, m.policy])),
    }
    return JSON.stringify(before) !== JSON.stringify(payload)
  }, [loaded, payload, superAdmin])

  if (!loaded) {
    return (
      <div className="max-w-3xl mx-auto px-4 py-8">
        {error ? (
          <div className="flex items-start gap-2 p-4 rounded-[var(--radius-md)] bg-danger-soft text-danger-ink text-sm">
            <AlertCircle size={16} className="flex-shrink-0 mt-0.5" aria-hidden="true" />
            {error}
          </div>
        ) : (
          <p className="text-sm text-muted">Cargando…</p>
        )}
      </div>
    )
  }

  const usage = (key: string) => loaded.categoryUsage[key] ?? 0
  const bookingDefaults = loaded.moduleDefaults.bookings
  const on = (m: ModuleName) => modules.includes(m)
  const toggleModule = (m: ModuleName, value: boolean) =>
    setModules((prev) => (value ? [...prev, m] : prev.filter((x) => x !== m)))
  const updateRow = (id: string, patch: Partial<CategoryRow>) =>
    setRows((prev) => prev.map((r) => (r.rowId === id ? { ...r, ...patch } : r)))
  const move = (index: number, delta: number) =>
    setRows((prev) => {
      const next = [...prev]
      const [row] = next.splice(index, 1)
      next.splice(index + delta, 0, row)
      return next
    })

  const handleSave = async () => {
    setError(null)
    setSaved(false)
    const days = Number(listingDays)
    if (!Number.isInteger(days) || days < 1 || days > 365) {
      setError('La duración de los avisos tiene que ser entre 1 y 365 días.')
      return
    }
    if (!name.trim()) {
      setError('El sitio necesita un nombre.')
      return
    }
    if (rows.length === 0) {
      setError('El sitio necesita al menos un rubro.')
      return
    }
    if (rows.some((r) => !r.label.trim() || !r.key.trim())) {
      setError('Cada rubro necesita un nombre y una clave.')
      return
    }
    setSaving(true)
    try {
      apply(await updateSiteSettings(payload))
      setSaved(true)
    } catch (err) {
      setError(translateApiError(err, 'No pudimos guardar la configuración'))
    } finally {
      setSaving(false)
    }
  }

  return (
    <div className="max-w-3xl mx-auto px-4 py-8 space-y-6">
      <div>
        <h1 className="font-display text-3xl font-bold text-ink" style={{ letterSpacing: '-0.03em' }}>
          {loaded.name}
        </h1>
        <p className="text-sm text-muted mt-1">
          Qué secciones tiene el sitio y cómo funcionan sus clasificados. Los cambios se ven enseguida, sin
          publicar una versión nueva.
        </p>
      </div>

      <Card title="Identidad" hint="El nombre del sitio en la API y en este panel. El de las páginas públicas todavía sale del código.">
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <Input label="Nombre" value={name} maxLength={100} onChange={(e) => setName(e.target.value)} />
          <Input
            label="Hashtag de Instagram"
            value={hashtag}
            maxLength={51}
            onChange={(e) => setHashtag(e.target.value)}
            hint="Una sola palabra, sin espacios."
          />
        </div>
        {superAdmin && (
          <div className="grid grid-cols-1 gap-3 pt-2 border-t border-line">
            <p className="text-xs text-muted pt-2">
              Solo para superadmins. Cambiarlos mal corta el login o la actualización de las páginas.
            </p>
            <Input
              label="Dirección pública"
              value={baseUrl}
              placeholder="https://ejemplo.uy"
              onChange={(e) => setBaseUrl(e.target.value)}
              hint="Adonde la API manda la actualización de cache e IndexNow."
            />
            <Input
              label="Cliente de Google (OAuth)"
              value={googleClientId}
              className="[&_input]:font-mono"
              placeholder="…apps.googleusercontent.com"
              onChange={(e) => setGoogleClientId(e.target.value)}
              hint="Tiene que ser el mismo que usa el front de este sitio. Vacío usa el de la API."
            />
          </div>
        )}
      </Card>

      <Card
        title="Módulos"
        hint="Un módulo apagado desaparece del menú y sus páginas dan 404. No se borra nada: si lo volvés a prender, está todo como estaba."
      >
        <div className="space-y-3">
          {[
            ...MODULES.filter((m) => loaded.availableModules.includes(m.id) && !loaded.orgModules.some((o) => o.key === m.id)),
            // The ERP's modules describe themselves, so a new one needs nothing here.
            ...loaded.orgModules.map((o) => ({ id: o.key, label: o.name, description: `${o.description} Necesita Comercios.` })),
          ].map((m) => (
            <Checkbox key={m.id} checked={on(m.id)} onChange={(v) => toggleModule(m.id, v)}>
              <span className="font-semibold text-ink">{m.label}</span>
              <span className="block text-xs text-muted">{m.description}</span>
            </Checkbox>
          ))}
        </div>
      </Card>

      {loaded.orgModules.some((m) => on(m.key)) && (
        <Card
          title="Módulos para las empresas"
          hint="Lo que tiene cada empresa si no le definís otra cosa. Para una en particular, entrá a Comercios y abrí sus Módulos."
        >
          {loaded.orgModules
            .filter((m) => on(m.key))
            .map((m) => (
              <div key={m.key} className="flex flex-wrap items-center justify-between gap-3">
                {access[m.key] === 'restricted' && m.policy !== 'restricted' && (
                  <p role="alert" className="order-last w-full text-xs text-danger-ink">
                    Al guardar se apaga en las empresas que no habilites en Comercios. Sus datos quedan guardados.
                  </p>
                )}
                <div className="min-w-0">
                  <p className="text-sm font-semibold text-ink">{m.name}</p>
                  <p className="text-xs text-muted">{m.description}</p>
                </div>
                <Select
                  size="sm"
                  aria-label={`${m.name} por defecto`}
                  value={access[m.key] ?? 'optional'}
                  onChange={(e) => setAccess((prev) => ({ ...prev, [m.key]: e.target.value as ModulePolicy }))}
                  options={[
                    { value: 'auto', label: 'Activado para todas' },
                    { value: 'optional', label: 'Cada dueño decide' },
                    { value: 'restricted', label: 'Solo las que habilite el portal' },
                  ]}
                />
              </div>
            ))}
        </Card>
      )}

      <Card
        title="Reservas y horarios"
        hint="La zona horaria vale para todo el sitio. Lo demás es lo que heredan los negocios que reciben reservas; cada uno lo puede cambiar en su panel."
      >
        <div className="max-w-[320px]">
          <Input
            label="Zona horaria (IANA)"
            value={timezone}
            placeholder="America/Montevideo"
            onChange={(e) => setTimezone(e.target.value)}
            hint="Vacío la deduce del país del sitio."
          />
        </div>
        {on('bookings') && bookingDefaults && (
          <>
            <div className="space-y-2">
              <p className="tm-field__label">Tipos de negocio que se ofrecen (ninguno marcado = todos)</p>
              {bookingDefaults.availableTemplates.map((t) => (
                <Checkbox
                  key={t.key}
                  checked={templates.includes(t.key)}
                  onChange={(v) => setTemplates((prev) => (v ? [...prev, t.key] : prev.filter((x) => x !== t.key)))}
                >
                  <span className="font-semibold text-ink">{t.label}</span>
                  <span className="block text-xs text-muted">{MODE_LABELS[t.mode]}</span>
                </Checkbox>
              ))}
            </div>
            <div>
              <p className="tm-field__label mb-2">Cómo se llaman las cosas (vacío usa lo de la plantilla)</p>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                {VOCAB_FIELDS.map((f) => (
                  <Input
                    key={f.key}
                    label={f.label}
                    size="sm"
                    maxLength={30}
                    placeholder={bookingDefaults.vocabulary[f.key]}
                    value={vocab[f.key] ?? ''}
                    onChange={(e) => setVocab((x) => ({ ...x, [f.key]: e.target.value }))}
                  />
                ))}
              </div>
            </div>
            <div>
              <p className="tm-field__label mb-2">Reglas por defecto (vacío usa la del sistema)</p>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                {POLICY_NUM.map((f) => (
                  <Input
                    key={f.key}
                    label={f.label}
                    size="sm"
                    type="number"
                    min={0}
                    placeholder={String(bookingDefaults.policy[f.key])}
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
              <div className="space-y-2 mt-3">
                {POLICY_BOOL.map((f) => (
                  <Checkbox
                    key={f.key}
                    checked={policy[f.key] === undefined ? !!bookingDefaults.policy[f.key] : !!policy[f.key]}
                    onChange={(v) => setPolicy((p) => ({ ...p, [f.key]: v }))}
                  >
                    {f.label}
                  </Checkbox>
                ))}
              </div>
              <div className="mt-3 max-w-sm">
                <Select
                  label="Si el cliente no elige, la reserva va a"
                  size="sm"
                  value={policy.assignStrategy ?? bookingDefaults.policy.assignStrategy}
                  onChange={(e) => setPolicy((p) => ({ ...p, assignStrategy: e.target.value as AssignStrategy }))}
                  options={Object.entries(ASSIGN_STRATEGY_LABELS).map(([value, label]) => ({ value, label }))}
                />
              </div>
            </div>
          </>
        )}
      </Card>

      <Card title="Vencimiento de los avisos">
        <div className="max-w-[200px]">
          <Input
            label="Días que dura un aviso"
            type="number"
            min={1}
            max={365}
            value={listingDays}
            onChange={(e) => setListingDays(e.target.value)}
            hint="También lo que suma una renovación."
          />
        </div>
        <Checkbox checked={storefrontNeverExpire} onChange={setStorefrontNeverExpire} disabled={!on('storefronts')}>
          Los avisos de los comercios aprobados no vencen
        </Checkbox>
        <Checkbox checked={verifiedOnly} onChange={setVerifiedOnly} disabled={!on('storefronts')}>
          Para publicar, la cuenta tiene que estar verificada como {BIZ.one} (aprobada en {BIZ.Many})
        </Checkbox>
      </Card>

      <Card
        title="Rubros"
        hint="Los rubros en los que se publican los clasificados, en el orden en que se muestran. La clave va en la dirección (/clasificados?category=…) y no se puede cambiar una vez guardada."
      >
        <div className="space-y-3">
          {rows.map((r, i) => {
            const n = usage(r.key)
            return (
              <div key={r.rowId} className="border border-line rounded-[var(--radius-md)] p-3 space-y-3">
                <div className="grid grid-cols-1 sm:grid-cols-[1fr_200px_auto] gap-3 items-end">
                  <Input
                    label="Nombre"
                    value={r.label}
                    maxLength={60}
                    onChange={(e) =>
                      updateRow(r.rowId, {
                        label: e.target.value,
                        ...(r.keyTouched ? {} : { key: keyFromLabel(e.target.value) }),
                      })
                    }
                  />
                  {r.saved ? (
                    <div>
                      <p className="tm-field__label mb-2">Clave</p>
                      <p className="font-mono text-sm text-body py-2">{r.key}</p>
                    </div>
                  ) : (
                    <Input
                      label="Clave"
                      value={r.key}
                      maxLength={30}
                      className="[&_input]:font-mono"
                      onChange={(e) => updateRow(r.rowId, { key: e.target.value, keyTouched: true })}
                    />
                  )}
                  <div className="flex gap-1 pb-1">
                    <Button
                      variant="ghost"
                      size="sm"
                      iconOnly
                      iconLeft={<ArrowUp size={15} aria-hidden="true" />}
                      aria-label={`Subir ${r.label}`}
                      disabled={i === 0}
                      onClick={() => move(i, -1)}
                    />
                    <Button
                      variant="ghost"
                      size="sm"
                      iconOnly
                      iconLeft={<ArrowDown size={15} aria-hidden="true" />}
                      aria-label={`Bajar ${r.label}`}
                      disabled={i === rows.length - 1}
                      onClick={() => move(i, 1)}
                    />
                    <Button
                      variant="ghost"
                      size="sm"
                      iconOnly
                      iconLeft={<Trash2 size={15} aria-hidden="true" />}
                      aria-label={`Quitar ${r.label}`}
                      title={n > 0 ? `Tiene ${n} aviso${n === 1 ? '' : 's'}: no se puede quitar` : undefined}
                      disabled={n > 0}
                      onClick={() => setRows((prev) => prev.filter((x) => x.rowId !== r.rowId))}
                    />
                  </div>
                </div>
                <div className="flex flex-wrap gap-x-6 gap-y-2 items-center">
                  <Checkbox checked={!!r.neverExpires} onChange={(v) => updateRow(r.rowId, { neverExpires: v })}>
                    No vence
                  </Checkbox>
                  <Checkbox checked={!!r.vehicleFields} onChange={(v) => updateRow(r.rowId, { vehicleFields: v })}>
                    Pide año, kilómetros, marca y modelo
                  </Checkbox>
                  {n > 0 && <span className="text-xs text-muted">{n} aviso{n === 1 ? '' : 's'}</span>}
                </div>
              </div>
            )
          })}
        </div>
        <Button
          variant="secondary"
          size="sm"
          iconLeft={<Plus size={15} aria-hidden="true" />}
          onClick={() =>
            setRows((prev) => [...prev, { key: '', label: '', saved: false, keyTouched: false, rowId: rowId() }])
          }
        >
          Agregar rubro
        </Button>
        <p className="text-xs text-muted">
          “No vence” y la duración de los avisos se aplican a lo que se publique desde ahora; los avisos que ya
          están publicados mantienen su vencimiento.
        </p>
      </Card>

      {error && (
        <div className="flex items-start gap-2 p-4 rounded-[var(--radius-md)] bg-danger-soft text-danger-ink text-sm">
          <AlertCircle size={16} className="flex-shrink-0 mt-0.5" aria-hidden="true" />
          {error}
        </div>
      )}
      {saved && !dirty && (
        <div className="flex items-start gap-2 p-4 rounded-[var(--radius-md)] bg-sunken text-sm text-body">
          <CheckCircle size={16} className="flex-shrink-0 mt-0.5 text-accent" aria-hidden="true" />
          Guardamos los cambios.
        </div>
      )}

      <Button onClick={handleSave} loading={saving} disabled={!dirty}>
        Guardá los cambios
      </Button>

      {/* Below the page's own button: it is saved apart. */}
      <MailCard />
    </div>
  )
}
