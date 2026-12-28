import Link from 'next/link'
import { CATEGORIES } from '@/types/vehicle'
import { Mark } from './components/ui/Logo'
import { ButtonLink } from './components/ui/Button'
import { IS_KASAT, IS_TODOMOTOR, SITE_CONFIG } from '@/lib/tenant'
import { getSiteSettings } from '@/lib/site-settings.server'
import { BrandMark } from './components/portal/BrandLogo'

export default async function NotFound() {
  const settings = await getSiteSettings()
  return (
    <div className="max-w-2xl mx-auto px-4 py-24 text-center">
      <div className="flex justify-center mb-6">
        {IS_TODOMOTOR ? <Mark size={72} /> : <BrandMark size={72} />}
      </div>
      <h1 className="font-mono text-5xl font-medium text-ink tracking-tight mb-4">404</h1>
      <p className="text-lg text-muted mb-8">
        Esta página no existe o fue movida. Volvé al inicio o buscá {SITE_CONFIG.copy.notFoundSearch}.
      </p>

      <ButtonLink href="/" size="lg">Ir al inicio</ButtonLink>

      {/* Kasat has no categories to explore. */}
      {!IS_KASAT && (
        <div className="mt-12 pt-8 border-t border-hairline">
          <p className="text-sm text-muted mb-4">O explorá por categoría:</p>
          <div className="flex flex-wrap justify-center gap-3">
            {!IS_TODOMOTOR
              ? settings.categories.map((cat) => (
                  <Link key={cat.key} href={`/clasificados?category=${cat.key}`} className="tm-chip">
                    {cat.label}
                  </Link>
                ))
              : CATEGORIES.map((cat) => (
                  <Link key={cat.id} href={`/vehiculos?category=${cat.id}`} className="tm-chip">
                    {cat.name}
                  </Link>
                ))}
          </div>
        </div>
      )}
    </div>
  )
}
