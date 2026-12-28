import { SITE_CONFIG } from './tenant'

export const SITE_URL = process.env.NEXT_PUBLIC_SITE_URL || SITE_CONFIG.defaultUrl

export const SITE_NAME = SITE_CONFIG.name

// Kasat's brand files keep their original names, which have no plain "-mark".
const MARK_FILE = SITE_CONFIG.brand === 'kasat' ? 'kasat-mark-positive' : `${SITE_CONFIG.brand}-mark`

export const SITE_LOGO = `${SITE_URL}/brand/${MARK_FILE}.svg`

export function absoluteUrl(path: string): string {
  return new URL(path, SITE_URL).toString()
}
