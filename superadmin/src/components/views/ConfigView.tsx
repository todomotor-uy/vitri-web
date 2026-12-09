'use client'

import { useCallback, useEffect, useState } from 'react'
import { ExternalLink } from 'lucide-react'
import { useAuth } from '../AuthProvider'
import { useData } from '../DataProvider'
import { Button } from '../ui/Button'
import { FilterChip } from '../ui/FilterChip'
import { Select } from '../ui/Select'
import { Empty, ErrorNote, PageHeader, Surface } from '../pieces'
import { ApiError, translateApiError } from '@/lib/api'
import { useFetch } from '@/lib/use-fetch'
import { PORTAL_MODULES } from '@/lib/modules'
import {
  type ConfigModule,
  type ConfigSite,
  type PlatformConfig,
  fetchConfig,
  saveModuleRubros,
  saveSiteModules,
} from '@/lib/superadmin-api'

const rubroName = (config: PlatformConfig, key: string) => config.rubros.find((r) => r.key === key)?.name ?? 'Sin rubro'

/** Whether a business module is meant for a site: no rubros means all. */
const applies = (m: ConfigModule, site: ConfigSite) => m.rubros.length === 0 || m.rubros.includes(site.rubro)

function Check({
  checked,
  disabled,
  onChange,
  children,
}: {
  checked: boolean
  disabled?: boolean
  onChange: (v: boolean) => void
  children: React.ReactNode
}) {
  return (
    <label className={`flex items-start gap-3 ${disabled ? 'opacity-50' : 'cursor-pointer'}`}>
      <input
        type="checkbox"
        className="mt-1 w-4 h-4 flex-shrink-0 accent-[var(--accent)]"
        checked={checked}
        disabled={disabled}
        onChange={(e) => onChange(e.target.checked)}
      />
      <span className="min-w-0">{children}</span>
    </label>
  )
}

function useSave(onSaved: () => void) {
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const run = async (action: () => Promise<unknown>) => {
    setBusy(true)
    setError(null)
    try {
      await action()
      onSaved()
    } catch (err) {
      setError(translateApiError(err, 'No pudimos guardar el cambio'))
    } finally {
      setBusy(false)
    }
  }
  return { busy, error, run }
}

// ============================================
// One site
// ============================================

function SiteEditor({ config, site, onSaved }: { config: PlatformConfig; site: ConfigSite; onSaved: () => void }) {
  const [modules, setModules] = useState(site.modules)
  const { busy, error, run } = useSave(onSaved)

  const business = config.modules.filter((m) => m.kind === 'business')
  const portal = config.modules.filter((m) => m.kind === 'portal')
  const on = (key: string) => modules.includes(key)
  const toggle = (key: string, value: boolean) =>
    setModules((prev) => {
      const next = value ? [...prev, key] : prev.filter((k) => k !== key)
      // Business modules are used by the site's businesses.
      return key === 'storefronts' && !value ? next.filter((k) => !business.some((m) => m.key === k)) : next
    })

  const sorted = (list: string[]) => [...list].sort().join()
  const dirty = sorted(modules) !== sorted(site.modules)
  const features = business.filter((m) => applies(m, site))
  // A portal has the ERP when it offers its businesses at least one feature.
  const [erp, setErp] = useState(features.some((m) => site.modules.includes(m.key)))
  const switchErp = (value: boolean) => {
    setErp(value)
    setModules((prev) =>
      value
        ? // The ERP's companies are the portal's businesses: it needs Comercios.
          [...new Set([...prev, 'storefronts', ...features.map((m) => m.key)])]
        : prev.filter((k) => !business.some((m) => m.key === k))
    )
  }

  const save = () => {
    const off = site.modules.filter((k) => !modules.includes(k))
    const warnings = [
      ...off.map((k) => `Se apaga «${PORTAL_MODULES[k]?.label ?? business.find((m) => m.key === k)?.name ?? k}».`),
    ]
    if (warnings.length > 0 && !window.confirm(`${site.name}\n\n${warnings.join('\n')}\n\nNo se borran datos. ¿Guardar?`)) return
    run(() => saveSiteModules(site.id, { modules }))
  }

  return (
    <div className="space-y-4 min-w-0">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="min-w-0">
          <h2 className="font-display text-xl font-bold text-ink">{site.name}</h2>
          <p className="text-xs text-muted">
            Rubro: {rubroName(config, site.rubro)} · <span className="font-mono">{site.id}</span>
            {!site.active && ' · inactivo'}
          </p>
        </div>
        {site.baseUrl && (
          <a href={`${site.baseUrl}/admin/sitio`} target="_blank" rel="noreferrer" className="text-sm text-accent inline-flex items-center gap-1">
            Más ajustes en su admin
            <ExternalLink size={13} aria-hidden="true" />
          </a>
        )}
      </div>

      <Surface className="p-4 space-y-4">
        <div>
          <h3 className="font-semibold text-ink">Gestión de empresas (ERP)</h3>
          <p className="text-xs text-muted">
            Las funciones que este portal puede darles a sus empresas. Después, el admin del portal elige cuáles tiene cada una.
          </p>
        </div>
        {features.length === 0 ? (
          <p className="text-sm text-muted">Ninguna función es para este rubro.</p>
        ) : (
          <>
            <Check checked={erp} onChange={switchErp}>
              <span className="text-sm font-semibold text-ink">ERP habilitado</span>
              <span className="block text-xs text-muted">
                {erp ? 'Sus empresas pueden tener las funciones marcadas abajo.' : 'Apagado: las empresas no tienen panel de gestión.'}
              </span>
            </Check>
            <div className="space-y-3 border-l-2 border-line pl-4">
              {features.map((m) => (
                <Check
                  key={m.key}
                  checked={erp && on(m.key)}
                  disabled={!erp}
                  onChange={(v) => {
                    toggle(m.key, v)
                    if (!v && features.every((f) => f.key === m.key || !on(f.key))) setErp(false)
                  }}
                >
                  <span className="text-sm font-semibold text-ink">{m.name}</span>
                  <span className="block text-xs text-muted">
                    {m.description}
                    {(site.orgsUsing[m.key] ?? 0) > 0 && ` · Empresas que la usan: ${site.orgsUsing[m.key]}`}
                  </span>
                </Check>
              ))}
            </div>
          </>
        )}
      </Surface>

      <Surface className="p-4 space-y-4">
        <div>
          <h3 className="font-semibold text-ink">Secciones del sitio</h3>
          <p className="text-xs text-muted">Una sección apagada desaparece del menú y sus páginas dan 404.</p>
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          {portal.map((m) => (
            <Check
              key={m.key}
              checked={on(m.key)}
              onChange={(v) => {
                toggle(m.key, v)
                if (m.key === 'storefronts' && !v) setErp(false)
              }}
            >
              <span className="text-sm font-semibold text-ink">{PORTAL_MODULES[m.key]?.label ?? m.key}</span>
              <span className="block text-xs text-muted">{PORTAL_MODULES[m.key]?.description}</span>
            </Check>
          ))}
        </div>
      </Surface>

      {error && <ErrorNote message={error} />}
      {dirty && (
        <div className="sticky bottom-3 flex flex-wrap items-center justify-end gap-2 bg-surface border border-line rounded-[var(--radius-lg)] p-3 shadow-pop">
          <span className="text-sm text-muted mr-auto">Cambios sin guardar</span>
          <Button
            size="sm"
            variant="ghost"
            disabled={busy}
            onClick={() => {
              setModules(site.modules)
              setErp(features.some((m) => site.modules.includes(m.key)))
            }}
          >
            Descartar
          </Button>
          <Button size="sm" loading={busy} onClick={save}>
            Guardar
          </Button>
        </div>
      )}
    </div>
  )
}

function Sites({ config, onSaved }: { config: PlatformConfig; onSaved: () => void }) {
  const [id, setId] = useState('')
  const site = config.sites.find((s) => s.id === id) ?? config.sites.find((s) => s.active && s.baseUrl) ?? config.sites[0]
  if (!site) return <Empty>No hay sitios.</Empty>
  return (
    <div className="grid grid-cols-1 md:grid-cols-[220px_1fr] gap-4 items-start">
      <div className="md:hidden">
        <Select
          label="Sitio"
          value={site.id}
          onChange={(e) => setId(e.target.value)}
          options={config.sites.map((s) => ({ value: s.id, label: s.name }))}
        />
      </div>
      <ul className="hidden md:block bg-surface border border-line rounded-[var(--radius-lg)] p-2 max-h-[70vh] overflow-y-auto">
        {config.sites.map((s) => (
          <li key={s.id}>
            <button
              type="button"
              aria-current={s.id === site.id}
              onClick={() => setId(s.id)}
              className={[
                'w-full text-left px-3 py-2 rounded-[var(--radius-md)] cursor-pointer',
                s.id === site.id ? 'bg-accent-soft' : 'hover:bg-sunken',
              ].join(' ')}
            >
              <span className={`block text-sm font-semibold ${s.active ? 'text-ink' : 'text-muted'}`}>{s.name}</span>
              <span className="block text-xs text-muted">
                {rubroName(config, s.rubro)}
                {!s.active ? ' · inactivo' : !s.baseUrl ? ' · sin publicar' : ''}
              </span>
            </button>
          </li>
        ))}
      </ul>
      {/* Keyed on what is stored, so the draft starts over after saving. */}
      <SiteEditor key={`${site.id}:${site.modules.join()}`} config={config} site={site} onSaved={onSaved} />
    </div>
  )
}

// ============================================
// Modules by rubro
// ============================================

function ModuleRubros({ config, module, onSaved }: { config: PlatformConfig; module: ConfigModule; onSaved: () => void }) {
  const [rubros, setRubros] = useState(module.rubros)
  const [all, setAll] = useState(module.rubros.length === 0)
  const { busy, error, run } = useSave(onSaved)

  const next = all ? [] : rubros
  const dirty = [...next].sort().join() !== [...module.rubros].sort().join()
  const using = config.sites.filter((s) => s.modules.includes(module.key))
  const losing = all ? [] : using.filter((s) => !rubros.includes(s.rubro))

  const save = () => {
    if (losing.length > 0 && !window.confirm(`«${module.name}» se apaga en: ${losing.map((s) => s.name).join(', ')}.\n\nNo se borran datos, pero si lo volvés a permitir hay que prenderlo en cada sitio. ¿Guardar?`)) return
    run(() => saveModuleRubros(module.key, next))
  }

  return (
    <Surface className="p-4 space-y-4">
      <div>
        <h3 className="font-semibold text-ink">{module.name}</h3>
        <p className="text-xs text-muted">{module.description}</p>
      </div>

      <fieldset>
        <legend className="tm-eyebrow mb-2">Rubros que lo pueden usar</legend>
        <div className="flex flex-wrap gap-2">
          <FilterChip active={all} onClick={() => setAll(true)}>
            Todos
          </FilterChip>
          {config.rubros.map((r) => {
            const selected = !all && rubros.includes(r.key)
            return (
              <FilterChip
                key={r.key}
                active={selected}
                onClick={() => {
                  // From «Todos», picking one starts a list with just that one.
                  const list = all ? [r.key] : selected ? rubros.filter((k) => k !== r.key) : [...rubros, r.key]
                  setRubros(list)
                  setAll(list.length === 0)
                }}
              >
                {r.name}
              </FilterChip>
            )
          })}
        </div>
      </fieldset>

      <p className="text-xs text-muted">
        {using.length > 0 ? `Prendido en: ${using.map((s) => s.name).join(', ')}.` : 'Ningún sitio lo tiene prendido.'}
      </p>
      {losing.length > 0 && (
        <p role="alert" className="text-xs text-danger-ink">
          Al guardar se apaga en: {losing.map((s) => s.name).join(', ')}.
        </p>
      )}
      {error && <ErrorNote message={error} />}
      {dirty && (
        <div className="flex justify-end gap-2">
          <Button
            size="sm"
            variant="ghost"
            disabled={busy}
            onClick={() => {
              setRubros(module.rubros)
              setAll(module.rubros.length === 0)
            }}
          >
            Descartar
          </Button>
          <Button size="sm" loading={busy} onClick={save}>
            Guardar
          </Button>
        </div>
      )}
    </Surface>
  )
}

function Matrix({ config }: { config: PlatformConfig }) {
  const business = config.modules.filter((m) => m.kind === 'business')
  return (
    <Surface className="overflow-x-auto">
      <table className="w-full text-sm">
        <thead>
          <tr className="border-b border-line text-left">
            <th className="px-4 py-3 font-semibold text-ink">Sitio</th>
            {business.map((m) => (
              <th key={m.key} className="px-4 py-3 font-semibold text-ink whitespace-nowrap">
                {m.name}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {config.sites.map((s) => (
            <tr key={s.id} className="border-b border-hairline last:border-0">
              <td className="px-4 py-2">
                <span className="text-ink">{s.name}</span>
                <span className="block text-xs text-muted">{rubroName(config, s.rubro)}</span>
              </td>
              {business.map((m) => (
                <td key={m.key} className="px-4 py-2 whitespace-nowrap">
                  {!applies(m, s) ? (
                    <span className="text-muted">No es de su rubro</span>
                  ) : s.modules.includes(m.key) ? (
                    <span className="text-positive-ink font-semibold">Prendido · {s.orgsUsing[m.key] ?? 0} en uso</span>
                  ) : (
                    <span className="text-muted">Apagado</span>
                  )}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </Surface>
  )
}

// ============================================
// Page
// ============================================

const TABS = [
  { value: 'sites', label: 'Sitios' },
  { value: 'modules', label: 'Módulos por rubro' },
] as const

export default function ConfigView() {
  const { logout } = useAuth()
  const { reload: reloadMetrics } = useData()
  const [tab, setTab] = useState<(typeof TABS)[number]['value']>('sites')
  const fetcher = useCallback(() => fetchConfig(), [])
  const res = useFetch<PlatformConfig>(fetcher)
  const config = res.data

  useEffect(() => {
    if (res.error instanceof ApiError && res.error.status === 401) logout()
  }, [res.error, logout])

  // The overview names the modules each site runs, too.
  const onSaved = () => {
    res.reload()
    reloadMetrics()
  }

  return (
    <>
      <PageHeader title="Configuración" sub="Qué tiene cada sitio y para qué rubros es cada módulo. Los cambios se aplican enseguida." />
      <div className="flex gap-6 border-b border-line" role="tablist">
        {TABS.map((t) => (
          <button
            key={t.value}
            type="button"
            role="tab"
            aria-selected={tab === t.value}
            onClick={() => setTab(t.value)}
            className={[
              'pb-2 -mb-px text-sm border-b-2 cursor-pointer',
              tab === t.value ? 'border-accent text-ink font-semibold' : 'border-transparent text-muted hover:text-ink',
            ].join(' ')}
          >
            {t.label}
          </button>
        ))}
      </div>
      {res.error ? <ErrorNote message={translateApiError(res.error, 'No pudimos cargar la configuración')} /> : null}
      {!config && !res.error && <p className="text-sm text-muted">Cargando…</p>}
      {config && tab === 'sites' && <Sites config={config} onSaved={onSaved} />}
      {config && tab === 'modules' && (
        <>
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-3">
            {config.modules
              .filter((m) => m.kind === 'business')
              .map((m) => (
                <ModuleRubros key={`${m.key}:${m.rubros.join()}`} config={config} module={m} onSaved={onSaved} />
              ))}
          </div>
          <Matrix config={config} />
        </>
      )}
    </>
  )
}
