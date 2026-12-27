import { ButtonLink } from './ui/Button'
import { getSiteSettings } from '@/lib/site-settings.server'
import { hasModule } from '@/lib/site-settings'

/**
 * Where to go next from a spec page or an article. TodoMotor only: the pages
 * that use it decide that. Each link follows its module's switch.
 */
export default async function ContextCtas({ vehicleSlug }: { vehicleSlug?: string }) {
  const settings = await getSiteSettings()
  const compare = hasModule(settings, 'catalog')
  const classifieds = hasModule(settings, 'classifieds')
  const storefronts = hasModule(settings, 'storefronts')
  if (!compare && !classifieds && !storefronts) return null

  return (
    <aside
      aria-label="Seguí en TodoMotor"
      className="flex flex-wrap items-center justify-between gap-3 p-4 bg-surface border border-line rounded-[var(--radius-lg)]"
    >
      <div className="flex flex-wrap gap-3">
        {compare && (
          <ButtonLink
            variant="secondary"
            size="sm"
            href={vehicleSlug ? `/compare?vehicles=${vehicleSlug}` : '/compare'}
          >
            Comparar modelos
          </ButtonLink>
        )}
        {classifieds && (
          <ButtonLink variant="secondary" size="sm" href="/clasificados">
            Ver clasificados
          </ButtonLink>
        )}
      </div>
      {storefronts && (
        <ButtonLink variant="ghost" size="sm" href="/comercios/solicitar">
          ¿Sos automotora? Sumate gratis
        </ButtonLink>
      )}
    </aside>
  )
}
