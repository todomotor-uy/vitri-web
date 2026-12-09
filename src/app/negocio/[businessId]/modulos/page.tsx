'use client'

import { Badge } from '../../../components/ui/Badge'
import { SITE_CONFIG } from '@/lib/tenant'
import { Card, Note, PageTitle } from '../../ui'
import { useBiz } from '../BizContext'

/**
 * What the organization has: each ERP module its site offers, and whether
 * the site's team enabled it for this business. Read only: the site's admin
 * assigns modules, owners use them.
 */
export default function ModulesPage() {
  const biz = useBiz()
  const names = Object.fromEntries(biz.modules.map((m) => [m.key, m.name]))

  return (
    <div className="space-y-4 max-w-3xl">
      <PageTitle sub={`Las partes del panel que tiene tu negocio. Las habilita el equipo de ${SITE_CONFIG.name}.`}>Módulos</PageTitle>
      {biz.modules.length === 0 && <Note tone="info">{SITE_CONFIG.name} todavía no ofrece módulos a las empresas.</Note>}

      {biz.modules.map((m) => (
        <Card key={m.key} title={m.name} hint={m.description} actions={<Badge tone={m.enabled ? 'positive' : 'neutral'}>{m.enabled ? 'Habilitado' : 'No habilitado'}</Badge>}>
          {m.requires.length > 0 && <p className="text-xs text-muted">Necesita: {m.requires.map((k) => names[k] ?? k).join(', ')}</p>}
          {m.offered && !m.enabled && (
            <p className="text-xs text-muted">Si lo necesitás, pedíselo al equipo de {SITE_CONFIG.name}.</p>
          )}
          {!m.offered && <p className="text-xs text-muted">{SITE_CONFIG.name} ya no lo ofrece. Lo que cargaste queda guardado.</p>}
        </Card>
      ))}
    </div>
  )
}
