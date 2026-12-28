import Link from 'next/link'

export const metadata = { alternates: { canonical: null } }

export default function PropertyNotFound() {
  return (
    <div className="kst-container">
      <h1 className="kst-h1">Propiedad no encontrada.</h1>
      <p>
        <Link href="/propiedades">← Volver</Link>
      </p>
    </div>
  )
}
