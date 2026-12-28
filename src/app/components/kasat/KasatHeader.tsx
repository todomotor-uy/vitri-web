import Link from 'next/link'
import { SITE_CONFIG } from '@/lib/tenant'
import PortalMobileNav from '../portal/PortalMobileNav'
import { KasatLogo } from './KasatLogo'

/** Logo and menu. No sign-in or publish actions: the preview has neither. */
export default function KasatHeader() {
  return (
    <header className="k-header">
      <div className="k-header__in">
        <KasatLogo className="k-logo" />
        <nav className="k-nav">
          {SITE_CONFIG.nav.map((l) => (
            <Link key={l.href} href={l.href}>{l.label}</Link>
          ))}
        </nav>
        <div className="k-actions">
          <PortalMobileNav />
        </div>
      </div>
    </header>
  )
}
