'use client'

import { useState } from 'react'
import Link from 'next/link'
import { Blocks, ExternalLink } from 'lucide-react'
import { fetchOrgModules, setOrgModule, type ModuleSetting, type OrgModuleAccess } from '@/lib/ops-api'
import { translateApiError } from '@/lib/api-error'
import { Badge } from '../../components/ui/Badge'
import { Button } from '../../components/ui/Button'
import { Select } from '../../components/ui/Select'

const BY_DEFAULT = {
  auto: 'activado para todas',
  optional: 'decide el dueño',
  restricted: 'sin acceso',
} as const

/**
 * What one business has of the ERP's modules, for the site's admin: follow the
 * site's default, switch a module on for it, or block it. Also the way into
 * its panel, as its owner would see it.
 */
export default function BusinessModules({ id, name }: { id: string; name: string }) {
  const [modules, setModules] = useState<OrgModuleAccess[] | null>(null)
  const [open, setOpen] = useState(false)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const run = async (action: () => Promise<OrgModuleAccess[]>) => {
    setBusy(true)
    setError(null)
    try {
      setModules(await action())
    } catch (err) {
      setError(translateApiError(err, 'No pudimos cargar los módulos'))
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="border-t border-line pt-3 space-y-3">
      <div className="flex flex-wrap items-center gap-3">
        <Button
          size="sm"
          variant="ghost"
          aria-expanded={open}
          iconLeft={<Blocks size={14} aria-hidden="true" />}
          onClick={() => {
            setOpen(!open)
            if (!open) run(() => fetchOrgModules(id))
          }}
        >
          Módulos
        </Button>
        <Link href={`/negocio/${id}`} className="inline-flex items-center gap-1.5 text-sm text-accent">
          Abrir su panel
          <ExternalLink size={13} aria-hidden="true" />
        </Link>
      </div>

      {error && (
        <p role="alert" className="text-sm text-danger-ink">
          {error}
        </p>
      )}
      {open && modules?.length === 0 && <p className="text-sm text-muted">Este sitio no ofrece módulos a las empresas.</p>}
      {open &&
        modules?.map((m) => (
          <div key={m.key} className="flex flex-wrap items-center justify-between gap-3">
            <div className="min-w-0">
              <p className="text-sm font-semibold text-ink flex items-center gap-2">
                {m.name}
                <Badge tone={m.enabled ? 'positive' : 'neutral'}>{m.enabled ? 'Prendido' : 'Apagado'}</Badge>
              </p>
              <p className="text-xs text-muted">{m.description}</p>
            </div>
            <Select
              size="sm"
              aria-label={`${m.name} para ${name}`}
              value={m.setting}
              disabled={busy}
              onChange={(e) => run(() => setOrgModule(id, m.key, e.target.value as ModuleSetting))}
              options={[
                { value: 'default', label: `Según el portal (${BY_DEFAULT[m.policy]})` },
                { value: 'on', label: 'Activado' },
                { value: 'off', label: 'Bloqueado' },
              ]}
            />
          </div>
        ))}
    </div>
  )
}
