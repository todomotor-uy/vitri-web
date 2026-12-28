import Link from 'next/link'
import FeedbackButton from '../FeedbackButton'
import { BIZ, IS_CUADRA, SITE_CONFIG } from '@/lib/tenant'

/** The site's own name for a section, as its menu says it. */
const navLabel = (href: string, fallback: string) => SITE_CONFIG.nav.find((l) => l.href === href)?.label ?? fallback
import { getSiteSettings } from '@/lib/site-settings.server'
import { hasModule, type CategoryOption } from '@/lib/site-settings'
import { BrandLogo } from './BrandLogo'
import PublishLink from '../PublishLink'

/** Cuadra's footer lists these categories, whatever order the settings have. */
const CUADRA_FOOTER_CATEGORIES = ['crafts', 'ceramics', 'paintings', 'prints', 'photography']

/** A key the site does not have is skipped; with none of them, the first five. */
function footerCategories(categories: CategoryOption[]): CategoryOption[] {
  const picked = IS_CUADRA
    ? CUADRA_FOOTER_CATEGORIES.flatMap((key) => categories.filter((c) => c.key === key))
    : []
  return picked.length > 0 ? picked : categories.slice(0, 5)
}

export default async function PortalFooter() {
  const settings = await getSiteSettings()
  const on = (m: Parameters<typeof hasModule>[1]) => hasModule(settings, m)
  const email = SITE_CONFIG.contactEmail
  return (
    <footer className="k-footer">
      <div className="k-footer__in">
        <div style={{ maxWidth: 280 }}>
          <BrandLogo size={20} inverse />
          <p style={{ color: 'var(--text-inverse-muted)', fontSize: 'var(--text-sm)', lineHeight: 1.6, marginTop: 14 }}>
            {SITE_CONFIG.copy.footerBlurb}
          </p>
        </div>
        <div className="k-footer__cols">
          {on('classifieds') && (
            <div className="k-footer__col">
              <h5>{navLabel('/clasificados', 'Clasificados')}</h5>
              {footerCategories(settings.categories).map((c) => (
                <Link key={c.key} href={`/clasificados?category=${c.key}`}>{c.label}</Link>
              ))}
            </div>
          )}
          <div className="k-footer__col">
            <h5>{SITE_CONFIG.name}</h5>
            {on('news') && <Link href="/blog">{SITE_CONFIG.copy.blog.title}</Link>}
            {on('events') && <Link href="/eventos">{navLabel('/eventos', 'Eventos')}</Link>}
            {on('classifieds') && <Link href="/clasificados">{SITE_CONFIG.copy.classifieds.allLink}</Link>}
            {on('classifieds') && (
              <PublishLink join={`Sumate como ${BIZ.one}`}>{SITE_CONFIG.copy.classifieds.publishCta}</PublishLink>
            )}
            {on('storefronts') && <Link href="/comercios">{BIZ.Many}</Link>}
            {email && <a href={`mailto:${email}`}>Escribinos</a>}
            <FeedbackButton className="k-footer__btn" />
          </div>
          <div className="k-footer__col">
            <h5>Legal</h5>
            <Link href="/privacidad">Privacidad</Link>
            {IS_CUADRA && <Link href="/terminos">Términos y condiciones</Link>}
          </div>
        </div>
      </div>
      <div className="k-footer__bottom">
        <div className="in">
          <span>© {new Date().getFullYear()} {SITE_CONFIG.name} · {SITE_CONFIG.copy.footerTagline}</span>
          <span>Hecho en Montevideo, Uruguay</span>
        </div>
      </div>
    </footer>
  )
}
