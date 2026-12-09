'use client'

import Link from 'next/link'
import type { User } from '@/lib/auth'
import { useAuth } from './AuthProvider'
import { useSiteSettings } from './SiteSettingsProvider'

/** Where a site's sellers apply for their storefront. */
export const JOIN_HREF = '/comercios/solicitar'

/**
 * Whether the account may publish on a verified-sellers site: an approved
 * storefront here, or the site's admins (the API applies the same rule).
 */
export function isVerifiedSeller(user: User | null): boolean {
  if (!user) return false
  return user.dealership?.status === 'approved' || user.role === 'admin' || !!user.superAdmin
}

/**
 * Whether the "publish" buttons should lead to the listing form. On a
 * verified-sellers site (Cuadra) everyone else is sent to apply instead, so
 * no button promises something the site will refuse. Until the session is
 * known it answers no: most visitors are not sellers, and a "Publicar" that
 * turns into "Sumate" a moment later would flash.
 */
export function useCanPublish(): boolean {
  const { verifiedSellersOnly } = useSiteSettings()
  const { user } = useAuth()
  return !verifiedSellersOnly || isVerifiedSeller(user)
}

/**
 * A "publish" link that becomes an invitation to apply for a storefront for
 * whoever may not publish on this site. `children` is what a seller sees,
 * `join` what everyone else sees.
 */
export default function PublishLink({
  className,
  children,
  join,
}: {
  className?: string
  children: React.ReactNode
  join: React.ReactNode
}) {
  const canPublish = useCanPublish()
  return (
    <Link href={canPublish ? '/clasificados/nuevo' : JOIN_HREF} className={className}>
      {canPublish ? children : join}
    </Link>
  )
}
