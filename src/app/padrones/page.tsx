import Link from 'next/link'
import { notFound } from 'next/navigation'
import PadronSearch from '@/app/components/kasat/padrones/PadronSearch'
import { kasatMetadata } from '@/lib/kasat/seo'
import { IS_KASAT } from '@/lib/tenant'

export const metadata = kasatMetadata({
  title: 'Buscador de padrones de Montevideo | Kasat',
  description:
    'Buscá un padrón de Montevideo por número o dirección: superficies, año de construcción, unidades y permisos con datos abiertos.',
  path: '/padrones',
  indexable: true,
})

const EXAMPLES = [
  { padron: 7, regime: 'CO' },
  { padron: 2, regime: 'PH' },
  { padron: 434, regime: 'PH' },
]

export default function PadronesPage() {
  if (!IS_KASAT) notFound()
  return (
    <div className="kst-container">
      <h1 className="kst-h1">Buscador de padrones de Montevideo</h1>
      <p className="kst-lead">
        Buscá por número de padrón o por dirección y mirá superficies, año de construcción, unidades y permisos.
      </p>
      <PadronSearch />
      <p className="kst-chips">
        <span>Ejemplos:</span>
        {EXAMPLES.map((e) => (
          <Link key={e.padron} href={`/padrones/montevideo/${e.padron}`} className="kst-chip">
            Padrón {e.padron} [{e.regime}]
          </Link>
        ))}
      </p>

      <section className="kst-section">
        <h2>Qué datos vas a encontrar</h2>
        <ul className="kst-list">
          <li>Régimen (común o propiedad horizontal)</li>
          <li>Superficies de terreno y edificada</li>
          <li>Año de construcción</li>
          <li>Estado de la DJCU</li>
          <li>Direcciones oficiales</li>
          <li>Unidades de propiedad horizontal</li>
          <li>Permisos de construcción aprobados</li>
          <li>Ubicación</li>
        </ul>
        <p>No incluimos datos personales ni valores fiscales.</p>
        <p className="kst-note">
          Fuentes: Dirección Nacional de Catastro (12/2026) e Intendencia de Montevideo — Datos Abiertos, Licencia de
          Datos Abiertos de Uruguay.
        </p>
      </section>

      <section className="kst-section kst-card kst-card__body--md">
        <h2>¿Querés estimar el valor de mercado de una propiedad?</h2>
        <p className="kst-chips">
          <Link href="/estimar" className="kst-cta">
            Estimar gratis
          </Link>
          <Link href="/oportunidades">Ver las oportunidades de hoy</Link>
        </p>
      </section>
    </div>
  )
}
