/** Kasat's formatting rules, ported from its format.ts, formatMoney.ts and lib/. */

/** USD → "U$S 178.000", UYU → "$U 35.000": dot thousands, no decimals. */
export function money(value: number | null | undefined, currency: string): string {
  if (value == null) return '—'
  // Grouped by hand so the result does not depend on the ICU of the browser or of Node.
  const digits = String(Math.round(Math.abs(value))).replace(/\B(?=(\d{3})+(?!\d))/g, '.')
  return `${currency === 'UYU' ? '$U' : 'U$S'} ${value < 0 ? '-' : ''}${digits}`
}

/** "N%" only when the discount, rounded, is strictly positive. */
export function formatDiscountPct(discountPct: number | null | undefined): string | null {
  if (discountPct == null || !Number.isFinite(Number(discountPct))) return null
  const rounded = Math.round(Number(discountPct))
  return rounded > 0 ? `${rounded}%` : null
}

export function discountBelowLabel(discountPct: number | null | undefined): string | null {
  const formatted = formatDiscountPct(discountPct)
  return formatted ? `${formatted} por debajo` : null
}

export function bedroomsLabel(n: number | null | undefined): string | null {
  if (n == null) return null
  return n === 0 ? 'Monoambiente' : `${n} dorm.`
}

// Feminine agreement: "Oportunidad alta".
const LEVEL_ADJECTIVE: Record<string, string> = { excelente: 'excelente', alto: 'alta', medio: 'media', bajo: 'baja' }

export function opportunityBadgeText(level: string | null | undefined): string | null {
  const adjective = level ? LEVEL_ADJECTIVE[level] : undefined
  return adjective ? `Oportunidad ${adjective}` : null
}

/** "YYYY-MM-DD" → "DD/MM/AAAA". */
export function formatSelectionDate(asOf: string): string {
  const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(asOf)
  return m ? `${m[3]}/${m[2]}/${m[1]}` : asOf
}

export const PROPERTY_TYPE_OPTIONS = [
  { value: 'apartment', label: 'Apartamento' },
  { value: 'house', label: 'Casa' },
]

export function propTypeLabel(t: string): string {
  return PROPERTY_TYPE_OPTIONS.find((o) => o.value === t)?.label ?? t
}

// The API does not send the source, so the site's name comes from the URL.
const SITES: [string, string][] = [
  ['mercadolibre.', 'Mercado Libre'],
  ['infocasas.', 'InfoCasas'],
  ['gallito.', 'Gallito'],
  ['properati.', 'Properati'],
  ['chavesnamao.', 'Chaves na Mão'],
  ['argenprop.', 'Argenprop'],
  ['zonaprop.', 'Zonaprop'],
  ['kasat.uy', 'Kasat'],
]

export function sitioDePublicacion(url: string | null | undefined): string | null {
  if (!url) return null
  let host: string
  try {
    host = new URL(url).hostname.toLowerCase()
  } catch {
    return null
  }
  return SITES.find(([key]) => host.includes(key))?.[1] ?? (host.replace(/^www\./, '') || null)
}

/** A listing link only when it is http(s); anything else is not linked. */
export function httpUrl(url: unknown): string | null {
  return typeof url === 'string' && /^https?:\/\//i.test(url) ? url : null
}
