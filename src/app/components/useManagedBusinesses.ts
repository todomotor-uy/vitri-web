'use client'

import { useEffect, useState } from 'react'
import { fetchMyOrganizations, type OrgSummary } from '@/lib/erp'
import { useAuth } from './AuthProvider'

/**
 * The businesses the signed-in user runs as owner or manager: the ones whose
 * products they can publish and edit. null while loading (or signed out).
 */
export function useManagedBusinesses(): OrgSummary[] | null {
  const { user } = useAuth()
  const [list, setList] = useState<{ userId: string; items: OrgSummary[] } | null>(null)

  useEffect(() => {
    if (!user) return
    let cancelled = false
    fetchMyOrganizations()
      .then((all) => {
        if (!cancelled) setList({ userId: user.id, items: all.filter((b) => b.role === 'owner' || b.role === 'manager') })
      })
      .catch(() => {
        if (!cancelled) setList({ userId: user.id, items: [] })
      })
    return () => {
      cancelled = true
    }
  }, [user])

  if (!user || !list || list.userId !== user.id) return null
  return list.items
}

/** Whether the user can edit a listing: its author, or a manager of its business. */
export function canManageListing(
  userId: string | undefined,
  listing: { userId: string; businessId?: string },
  managed: OrgSummary[] | null
): boolean {
  if (!userId) return false
  if (listing.userId === userId) return true
  return !!listing.businessId && !!managed?.some((b) => b.id === listing.businessId)
}
