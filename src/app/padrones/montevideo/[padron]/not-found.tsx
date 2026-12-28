import Link from 'next/link'
import PadronSearch from '@/app/components/kasat/padrones/PadronSearch'

export const metadata = { alternates: { canonical: null } }

export default function PadronNotFound() {
  return (
    <div className="kst-container">
      <h1 className="kst-h1">Padrón no encontrado</h1>
      <PadronSearch />
      <p>
        <Link href="/padrones">Volver al buscador de padrones</Link>
      </p>
    </div>
  )
}
