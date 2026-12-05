import Link from 'next/link'
import { Plus } from 'lucide-react'
import { getSiteSettings } from '@/lib/site-settings.server'
import { hasModule, siteNav } from '@/lib/site-settings'
import UserMenu from '../UserMenu'
import PublishLink from '../PublishLink'
import { BrandLogo } from './BrandLogo'
import PortalMobileNav from './PortalMobileNav'

/** Header of a site without the catalogue: no vehicle search, compare or saved list. */
export default async function PortalHeader() {
  const settings = await getSiteSettings()
  return (
    <header className="k-header">
      <div className="k-header__in">
        <BrandLogo size={22} className="k-logo" />
        <nav className="k-nav">
          {siteNav(settings).map((l) => (
            <Link key={l.href} href={l.href}>{l.label}</Link>
          ))}
        </nav>
        <div className="k-search" aria-hidden="true" />
        <div className="k-actions">
          {hasModule(settings, 'classifieds') && (
            <PublishLink
              className="k-icbtn k-compare"
              join={<>
                <Plus size={17} aria-hidden="true" />
                <span className="k-icbtn__label">Sumate</span>
              </>}
            >
              <Plus size={17} aria-hidden="true" />
              <span className="k-icbtn__label">Publicar</span>
            </PublishLink>
          )}
          <UserMenu />
          <PortalMobileNav />
        </div>
      </div>
    </header>
  )
}
