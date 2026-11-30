import type { MetadataRoute } from 'next'
import { IS_TODOMOTOR, SITE_CONFIG } from '@/lib/tenant'

export default function manifest(): MetadataRoute.Manifest {
  if (!IS_TODOMOTOR) {
    return {
      name: SITE_CONFIG.name,
      short_name: SITE_CONFIG.shortName,
      description: `${SITE_CONFIG.copy.ogDescription}.`,
      start_url: '/',
      display: 'standalone',
      background_color: SITE_CONFIG.theme.background,
      theme_color: SITE_CONFIG.theme.accent,
      icons: SITE_CONFIG.theme.icon ? [{ src: SITE_CONFIG.theme.icon, sizes: 'any', type: 'image/svg+xml' }] : [],
    }
  }
  return {
    name: 'TodoMotor Uruguay',
    short_name: 'TodoMotor',
    description: 'Fichas t\u00e9cnicas de veh\u00edculos en Uruguay. Autos, SUVs, camionetas y motos.',
    start_url: '/',
    display: 'standalone',
    background_color: '#F6F8FB',
    theme_color: '#1F4FE0',
    icons: [
      {
        src: '/brand/todomotor-mark.svg',
        sizes: 'any',
        type: 'image/svg+xml',
      },
      {
        src: '/favicon.ico',
        sizes: 'any',
        type: 'image/x-icon',
      },
    ],
  }
}
