/**
 * What this site runs, as configured in the API (the tenant row) and edited
 * from /admin/sitio: its modules and its listing categories.
 *
 * Safe to import anywhere. The server-side fetch is in site-settings.server.ts;
 * client components read the same object from SiteSettingsProvider.
 *
 * FALLBACK_SETTINGS reproduces what the static site config said before the
 * API owned this, and is used whenever the API is unreachable or predates
 * modules — so a deploy order mistake degrades to the old behaviour, never to
 * a site with nothing switched on.
 */
import { SITE_CONFIG, type NavLink } from '@/lib/tenant'

export type ModuleName =
  | 'news'
  | 'events'
  | 'classifieds'
  | 'storefronts'
  | 'bookings'
  | 'catalog'
  | 'ads'
  | 'listing_attributes'
  | 'seller_location'

export const MODULES: { id: ModuleName; label: string; description: string }[] = [
  { id: 'news', label: 'Novedades', description: 'Notas, etiquetas y RSS.' },
  { id: 'events', label: 'Eventos', description: 'El calendario en /eventos.' },
  { id: 'classifieds', label: 'Clasificados', description: 'Avisos de los usuarios, con renovación.' },
  { id: 'storefronts', label: 'Comercios', description: 'Cuentas de negocio con su propia página.' },
  {
    id: 'bookings',
    label: 'Reservas y agendas',
    description: 'Los comercios reciben turnos o reservas: equipo, horarios, locales y servicios. Necesita Comercios.',
  },
  { id: 'catalog', label: 'Catálogo de vehículos', description: 'Fichas, marcas, comparador, guía de compra y búsqueda.' },
  { id: 'ads', label: 'Publicidad', description: 'Espacios de anuncios del sistema de publicidad.' },
  {
    id: 'listing_attributes',
    label: 'Atributos de avisos',
    description: 'Campos definidos por el sitio, en el formulario, la ficha y los filtros.',
  },
  {
    id: 'seller_location',
    label: 'Ubicación de vendedores',
    description: 'Departamento y localidad obligatorios y filtrables; la dirección y el mapa no se publican.',
  },
]

export interface CategoryOption {
  key: string
  label: string
  neverExpires?: boolean
  vehicleFields?: boolean
}

export type AuthMethod = 'google' | 'email'

export interface SiteSettings {
  modules: ModuleName[]
  categories: CategoryOption[]
  /** Only accounts with an approved storefront may publish (Cuadra). */
  verifiedSellersOnly: boolean
  /**
   * The API's storefrontPublishNeverExpires: an approved storefront's listings
   * do not expire. Absent (false) unless the API reports true, including when
   * it is unreachable, so a deploy-order mistake cannot promise it.
   */
  storefrontPublishNeverExpires?: boolean
  /**
   * moduleSettings.bookings.serviceCategories: the site's taxonomy of bookable
   * services. Absent unless the API sends a non-empty list.
   */
  serviceCategories?: ServiceCategory[]
  /**
   * How people sign in on this site. Absent means Google only; read it through
   * authMethodsOf.
   */
  authMethods?: AuthMethod[]
}

const GOOGLE_ONLY: AuthMethod[] = ['google']

/** The known sign-in methods in a value from the API; Google only if there are none. */
function parseAuthMethods(value: unknown): AuthMethod[] {
  if (!Array.isArray(value)) return GOOGLE_ONLY
  const known = (['google', 'email'] as const).filter((m) => value.includes(m))
  return known.length > 0 ? known : GOOGLE_ONLY
}

export function authMethodsOf(settings: SiteSettings): AuthMethod[] {
  return parseAuthMethods(settings.authMethods)
}

export interface ServiceCategory {
  key: string
  label: string
}

/** The well-formed entries of a serviceCategories value from the API. */
export function parseServiceCategories(value: unknown): ServiceCategory[] {
  if (!Array.isArray(value)) return []
  return (value as ServiceCategory[]).filter((c) => c && typeof c.key === 'string' && typeof c.label === 'string')
}

const AUTOMOTIVE_CATEGORIES: CategoryOption[] = [
  { key: 'cars', label: 'Autos', vehicleFields: true },
  { key: 'motorcycles', label: 'Motos', vehicleFields: true },
  { key: 'trucks', label: 'Camionetas', vehicleFields: true },
  { key: 'parts', label: 'Repuestos' },
  { key: 'accessories', label: 'Accesorios' },
  { key: 'other', label: 'Otros' },
]

const NAUTICAL_CATEGORIES: CategoryOption[] = [
  { key: 'motorboats', label: 'Lanchas y cruceros' },
  { key: 'sailboats', label: 'Veleros' },
  { key: 'jetskis', label: 'Motos de agua' },
  { key: 'small_craft', label: 'Kayaks, SUP y botes' },
  { key: 'engines', label: 'Motores' },
  { key: 'trailers', label: 'Trailers' },
  { key: 'equipment', label: 'Equipamiento' },
  { key: 'moorings', label: 'Amarres y guarderías' },
  { key: 'services', label: 'Servicios', neverExpires: true },
  { key: 'other', label: 'Otros' },
]

/** Mirrors the API's services starter set (models.servicesListingCategories). */
const SERVICES_CATEGORIES: CategoryOption[] = [
  { key: 'products', label: 'Productos' },
  { key: 'services', label: 'Servicios', neverExpires: true },
  { key: 'other', label: 'Otros' },
]

/** Mirrors the API's art starter set (models.artListingCategories). */
const ART_CATEGORIES: CategoryOption[] = [
  { key: 'photography', label: 'Fotografía' },
  { key: 'paintings', label: 'Cuadros y pintura' },
  { key: 'prints', label: 'Láminas e ilustración' },
  { key: 'crafts', label: 'Artesanías' },
  { key: 'ceramics', label: 'Cerámica' },
  { key: 'textiles', label: 'Textiles' },
  { key: 'jewelry', label: 'Joyería y accesorios' },
  { key: 'decor', label: 'Decoración' },
  { key: 'services', label: 'Servicios', neverExpires: true },
  { key: 'other', label: 'Otros' },
]

const FALLBACK_CATEGORIES: Record<typeof SITE_CONFIG.brand, CategoryOption[]> = {
  todomotor: AUTOMOTIVE_CATEGORIES,
  nauti: NAUTICAL_CATEGORIES,
  cuadra: ART_CATEGORIES,
  sora: SERVICES_CATEGORIES,
  // Kasat has no listing categories: it runs no classifieds.
  kasat: [],
}

function fallbackModules(): ModuleName[] {
  // Sora is its bookings directory: without an answer from the API it still
  // shows it (and its empty state), with no news or classifieds.
  if (SITE_CONFIG.brand === 'sora') return ['storefronts', 'bookings']
  // Kasat runs no portal module: without a tenant row, /blog, /clasificados and
  // the rest are 404s.
  if (SITE_CONFIG.brand === 'kasat') return []
  const f = SITE_CONFIG.features
  const m: ModuleName[] = ['news']
  if (f.events) m.push('events')
  m.push('classifieds')
  if (f.dealerships) m.push('storefronts')
  if (f.catalog) m.push('catalog')
  if (f.ads) m.push('ads')
  return m
}

export const FALLBACK_SETTINGS: SiteSettings = {
  modules: fallbackModules(),
  categories: FALLBACK_CATEGORIES[SITE_CONFIG.brand],
  // The API's default: on for art sites.
  verifiedSellersOnly: SITE_CONFIG.brand === 'cuadra',
}

const isModule = (v: unknown): v is ModuleName => MODULES.some((m) => m.id === v)

/** Reads the tenant JSON from GET /api/meta/tenant, falling back field by field. */
export function settingsFromTenant(tenant: unknown): SiteSettings {
  const t = (tenant ?? {}) as {
    modules?: unknown
    categories?: unknown
    verifiedSellersOnly?: unknown
    storefrontPublishNeverExpires?: unknown
    authMethods?: unknown
    moduleSettings?: { bookings?: { serviceCategories?: unknown } | null } | null
  }
  const serviceCategories = parseServiceCategories(t.moduleSettings?.bookings?.serviceCategories)
  const authMethods = parseAuthMethods(t.authMethods)
  const modules = Array.isArray(t.modules) ? t.modules.filter(isModule) : null
  const categories = Array.isArray(t.categories)
    ? (t.categories as CategoryOption[]).filter((c) => c && typeof c.key === 'string' && typeof c.label === 'string')
    : []
  return {
    modules: modules ?? FALLBACK_SETTINGS.modules,
    categories: categories.length > 0 ? categories : FALLBACK_SETTINGS.categories,
    verifiedSellersOnly:
      typeof t.verifiedSellersOnly === 'boolean' ? t.verifiedSellersOnly : FALLBACK_SETTINGS.verifiedSellersOnly,
    // Only set when true, so the settings of every other site stay as they were.
    ...(t.storefrontPublishNeverExpires === true ? { storefrontPublishNeverExpires: true } : {}),
    ...(serviceCategories.length > 0 ? { serviceCategories } : {}),
    // Left out on Google-only sites, for the same reason.
    ...(authMethods.includes('email') ? { authMethods } : {}),
  }
}

export function hasModule(settings: SiteSettings, module: ModuleName): boolean {
  return settings.modules.includes(module)
}

/** The module each nav destination belongs to. Anything else is always shown. */
const NAV_MODULE: Record<string, ModuleName> = {
  '/vehiculos': 'catalog',
  '/guia-de-compra': 'catalog',
  '/compare': 'catalog',
  '/blog': 'news',
  '/eventos': 'events',
  '/clasificados': 'classifieds',
  '/comercios': 'storefronts',
  '/comercios/solicitar': 'storefronts',
  '/reservas': 'bookings',
}

/** The site's menu, without the sections whose module is off. */
export function siteNav(settings: SiteSettings): NavLink[] {
  return SITE_CONFIG.nav.filter((l) => {
    const m = NAV_MODULE[l.href]
    return !m || hasModule(settings, m)
  })
}

export function categoryLabel(settings: SiteSettings, key: string): string {
  return settings.categories.find((c) => c.key === key)?.label ?? key
}

export function isCategory(settings: SiteSettings, value: string | undefined): value is string {
  return !!value && settings.categories.some((c) => c.key === value)
}

export function categoryHasVehicleFields(settings: SiteSettings, key: string): boolean {
  return !!settings.categories.find((c) => c.key === key)?.vehicleFields
}
