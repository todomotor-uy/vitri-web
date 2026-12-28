import Link from 'next/link'
import { KasatLogo } from './KasatLogo'

/** The Step 1 landing page: the brand and the way into /oportunidades. */
export default function KasatHome() {
  return (
    <section className="kst-home">
      <span className="kst-home__badge">Vista previa</span>
      <KasatLogo size={40} />
      <h1>Encontrá la propiedad que buscás.</h1>
      <p>Cada día miramos las publicaciones y marcamos las que están por debajo de su valor estimado.</p>
      <Link href="/oportunidades" className="kst-home__cta">Ver oportunidades</Link>
    </section>
  )
}
