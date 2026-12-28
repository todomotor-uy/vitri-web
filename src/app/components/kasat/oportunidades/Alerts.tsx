'use client'

import { describeAlert, type AlertDraft } from '@/lib/kasat/panel'
import { Button, Card, Input } from './ui'

/**
 * Kasat's daily email alerts (OportunidadesAlertas), read-only: the preview
 * writes nothing, so the controls are disabled and there are no alerts to list.
 */
export default function Alerts({ draft }: { draft: AlertDraft | { error: string } }) {
  return (
    <Card id="alertas" accent="green" style={{ marginBottom: 'var(--space-5)' }}>
      <h2 className="kst-item__title">Alertas por email</h2>
      <p className="kst-cta__text">
        Guardá los filtros que tenés puestos y te mandamos un resumen diario con las oportunidades nuevas que
        coincidan, una vez que terminó la revisión del día. Siempre dentro de tu alcance. Cada email trae un link
        para darte de baja.
      </p>
      <div style={{ display: 'flex', gap: 'var(--space-3)', alignItems: 'end', flexWrap: 'wrap' }}>
        <div style={{ minWidth: 240 }}>
          <Input label="Nombre (opcional)" maxLength={80} disabled />
        </div>
        <Button disabled>Crear alerta con estos filtros</Button>
      </div>
      {'error' in draft ? (
        <p role="alert" className="kst-alerts__note">{draft.error}</p>
      ) : (
        <p className="kst-alerts__note">Se guardará: {describeAlert(draft)}</p>
      )}
      <p className="kst-alerts__note" style={{ marginTop: 'var(--space-4)' }}>Todavía no creaste alertas.</p>
    </Card>
  )
}
