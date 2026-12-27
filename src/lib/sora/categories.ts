/** Sora's service categories, as its home and directory offer them. */
import type { ServiceCategory, SiteSettings } from '@/lib/site-settings'

/** Shown while the site has no moduleSettings.bookings.serviceCategories. */
export const SORA_DEFAULT_CATEGORIES: ServiceCategory[] = [
  { key: 'peluqueria', label: 'Peluquería' },
  { key: 'barberia', label: 'Barbería' },
  { key: 'masajes', label: 'Masajes' },
  { key: 'unas', label: 'Uñas' },
  { key: 'estetica', label: 'Estética' },
  { key: 'depilacion', label: 'Depilación' },
  { key: 'cejas_pestanas', label: 'Cejas y pestañas' },
]

export interface CategoryChoice extends ServiceCategory {
  /** What goes in ?category=. */
  value: string
}

/**
 * The API matches a key only when the site configured it, so the defaults are
 * searched by their label (which matches free-text categories too).
 */
export function categoryChoices(settings: SiteSettings): CategoryChoice[] {
  const configured = settings.serviceCategories
  if (configured?.length) return configured.map((c) => ({ ...c, value: c.key }))
  return SORA_DEFAULT_CATEGORIES.map((c) => ({ ...c, value: c.label }))
}
