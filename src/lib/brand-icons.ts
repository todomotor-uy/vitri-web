import type { Metadata } from 'next'
import { IS_CUADRA, IS_KASAT, IS_SORA, SITE_CONFIG } from '@/lib/tenant'

/**
 * Cuadra's tab, shortcut and home-screen icon (root layout metadata).
 *
 * Next still adds the root app/favicon.ico link on every site: a file
 * convention it always puts first, whatever the metadata says. On Cuadra
 * next.config rewrites /favicon.ico and /icon.svg to this same mark, so
 * neither URL serves TodoMotor's blue square there.
 */
export const CUADRA_ICONS = {
  icon: '/brand/cuadra-mark.svg',
  shortcut: '/brand/cuadra-mark.svg',
  apple: '/brand/cuadra-mark.svg',
}

const SORA_ICONS = {
  icon: '/brand/sora-mark.svg',
  shortcut: '/brand/sora-mark.svg',
  apple: '/brand/sora-mark.svg',
}

const KASAT_ICONS = {
  icon: '/brand/kasat-mark-positive.svg',
  shortcut: '/brand/kasat-mark-positive.svg',
  apple: '/brand/kasat-mark-positive.svg',
}

/**
 * The root layout's metadata.icons. Each portal's own mark; TodoMotor
 * (no theme.icon) keeps the file-based app/icon.svg and gets undefined.
 */
export const SITE_ICONS: Metadata['icons'] | undefined = IS_KASAT
  ? KASAT_ICONS
  : IS_CUADRA
  ? CUADRA_ICONS
  : IS_SORA
    ? SORA_ICONS
    : SITE_CONFIG.theme.icon
    ? { icon: SITE_CONFIG.theme.icon }
    : undefined
