import type { DataSource } from '@/lib/kasat/types'

export const H1 = 'Oportunidades de mercado'

// Kasat's legal notice (seo/routes.json). Draft: it still needs legal review.
const LEGAL_NOTICE =
  'Información orientativa. Los valores estimados son estimaciones de un modelo estadístico, no una valuación profesional, y pueden ser incorrectos. Esta página no es una oferta de compra ni de venta, ni una garantía de precio, valor o disponibilidad, ni asesoramiento de inversión. Los precios provienen de avisos públicos al día indicado y pueden haber cambiado, o la propiedad haberse vendido. Kasat no es parte de la publicación original ni garantiza su exactitud. Verificá siempre los datos con el vendedor antes de decidir.'

export function LegalNote() {
  return (
    <p role="note" className="kst-legal">
      <strong>Aviso legal.</strong> {LEGAL_NOTICE}
    </p>
  )
}

/** Shown while what is on screen comes from the bundled snapshots. */
export function SnapshotBanner({ source }: { source: DataSource }) {
  if (source !== 'fixture') return null
  return <p className="kst-banner">Vista previa Step 1 · snapshot de solo lectura (2026-12-27)</p>
}
