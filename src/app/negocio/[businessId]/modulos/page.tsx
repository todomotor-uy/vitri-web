'use client'

import { Badge } from '../../../components/ui/Badge'
import { Button } from '../../../components/ui/Button'
import { setModule, type ModuleState } from '@/lib/erp'
import { SITE_CONFIG } from '@/lib/tenant'
import { Card, Note, PageTitle, useAction } from '../../ui'
import { useBiz } from '../BizContext'

/**
 * What the organization runs: each ERP module the site offers, on or off.
 * Turning one on adds its screens to the panel; its data stays when it is
 * turned off, so turning it back on picks up where it was.
 */
export default function ModulesPage() {
  const biz = useBiz()
  const { busy, error, done, run } = useAction()
  const names = Object.fromEntries(biz.modules.map((m) => [m.key, m.name]))

  const toggle = (m: ModuleState) =>
    run(
      async () => {
        await setModule(biz.id, m.key, !m.enabled)
        biz.reload()
      },
      m.enabled ? `Apagamos ${m.name}.` : `Prendimos ${m.name}.`,
      'No pudimos cambiar el módulo.'
    )

  return (
    <div className="space-y-4 max-w-3xl">
      <PageTitle sub="Las partes del panel que usa tu negocio. Prendé solo lo que necesitás; apagar uno no borra sus datos.">
        Módulos
      </PageTitle>
      {error && <Note>{error}</Note>}
      {done && <Note tone="ok">{done}</Note>}
      {!biz.isOwner && <Note tone="info">Solo un dueño puede prender o apagar módulos.</Note>}
      {biz.modules.length === 0 && <Note tone="info">Este sitio todavía no ofrece módulos.</Note>}

      {biz.modules.map((m) => (
        <Card
          key={m.key}
          title={m.name}
          hint={m.description}
          actions={
            <div className="flex items-center gap-2">
              <Badge tone={m.enabled ? 'positive' : 'neutral'}>{m.enabled ? 'Prendido' : 'Apagado'}</Badge>
              {biz.isOwner && m.offered && m.allowed && (
                <Button
                  size="sm"
                  variant={m.enabled ? 'ghost' : 'primary'}
                  disabled={busy}
                  onClick={() => {
                    if (m.enabled && !window.confirm(`¿Apagar ${m.name}? Sus pantallas salen del panel; los datos quedan guardados.`)) return
                    toggle(m)
                  }}
                >
                  {m.enabled ? 'Apagar' : 'Prender'}
                </Button>
              )}
            </div>
          }
        >
          {m.requires.length > 0 && (
            <p className="text-xs text-muted">Necesita: {m.requires.map((k) => names[k] ?? k).join(', ')}</p>
          )}
          {m.offered && !m.allowed && (
            <p className="text-xs text-muted">No está habilitado para tu empresa. Pedíselo al equipo de {SITE_CONFIG.name}.</p>
          )}
          {!m.offered && <p className="text-xs text-muted">Este sitio ya no lo ofrece. Lo que cargaste queda guardado.</p>}
        </Card>
      ))}
    </div>
  )
}
