import { SITE_CONFIG } from '@/lib/tenant'

export const INSTAGRAM_ERROR = 'Revisá tu Instagram: poné tu usuario o el link a tu perfil.'

// Looser than the API, which has the last word: this only spares the visitor a
// generic error for an obvious slip.
const INPUT = /^(@|(https?:\/\/)?(www\.)?instagram\.com\/)?[a-z0-9._]{1,30}\/?([?#]\S*)?$/i

/** Whether what was typed can be sent. Empty means "none". */
export function looksLikeInstagram(value: string): boolean {
  const v = value.trim()
  return v === '' || INPUT.test(v)
}

/** The handle to show on this site, or null. */
export function visibleInstagram(handle: string | null | undefined): string | null {
  return SITE_CONFIG.features.instagram && handle ? handle : null
}

export function instagramUrl(handle: string): string {
  return `https://instagram.com/${encodeURIComponent(handle)}`
}
