/** Kasat's Padrones: the API's shapes and the SEO rules of its pages. */
import { kasatGet, type ApiResult } from './api'
import { barrioIdBySlug } from './barrios'
import { kasatIndexingOn } from './seo'

export type Regime = 'CO' | 'PH'

export interface PadronSearchItem {
  padron: number
  regime: string
  primary_address: string | null
  matched_address: string | null
  barrio_ine: string | null
  barrio_slug: string | null
  land_m2: number | null
  built_m2: number | null
  year_built: number | null
  unit_count: number
  permit_count: number
}

export interface PadronSearchOut {
  query: string
  total_returned: number
  items: PadronSearchItem[]
}

export interface PadronUnit {
  block: string
  epss: string
  unidad: number
  built_m2: number | null
  year_built: number | null
  destino: string | null
  djcu_status: string
  djcu_fecha: string | null
  djcu_vigencia: string | null
}

export interface PadronPermit {
  anio: number | null
  mes: number | null
  tipo_obra: string | null
  destino: string | null
  area_m2: number | null
  expediente: string | null
  address: string | null
}

export interface PadronFicha {
  padron: number
  regime: string
  barrio_ine: string | null
  barrio_slug: string | null
  barrio_page: boolean
  barrio_market: {
    slug: string
    name: string
    as_of: string
    sale_ask_median_m2: number
    sale_count: number
  } | null
  land_m2: number | null
  built_m2: number | null
  year_built: number | null
  djcu_status: string
  djcu_fecha: string | null
  djcu_vigencia: string | null
  centroid_lat: number | null
  centroid_lng: number | null
  primary_address: string | null
  addresses: { full_address: string }[]
  unit_count: number
  units: PadronUnit[]
  permit_count: number
  permits: PadronPermit[]
  sources: { data_vintage: string; items: { name: string; dataset: string; url: string; license: string }[] }
}

export const PADRON_PARAM = /^[0-9]{1,9}$/

function parseFicha(body: unknown): PadronFicha | null {
  const f = body as PadronFicha | null
  if (!f || typeof f.padron !== 'number' || typeof f.regime !== 'string') return null
  return {
    ...f,
    addresses: Array.isArray(f.addresses) ? f.addresses : [],
    units: Array.isArray(f.units) ? f.units : [],
    permits: Array.isArray(f.permits) ? f.permits : [],
    sources: { data_vintage: f.sources?.data_vintage ?? '', items: f.sources?.items ?? [] },
  }
}

export function getPadronFicha(padron: string): Promise<ApiResult<PadronFicha>> {
  return kasatGet(`/api/kasat/public/padrones/montevideo/${Number(padron)}`, { revalidate: 3600, parse: parseFicha })
}

// ---------------------------------------------------------------- names

/** The Wave 1 barrios, by the INE name the data carries (never by slug). */
export const WAVE1_BARRIOS: Record<string, string> = {
  POCITOS: 'Pocitos',
  'PUNTA CARRETAS': 'Punta Carretas',
  CORDON: 'Cordón',
  CENTRO: 'Centro',
  'PQUE BATLLE VILLA DOLORES': 'Parque Batlle',
  BUCEO: 'Buceo',
  MALVIN: 'Malvín',
}

const CONNECTORS = new Set(['de', 'del', 'la', 'las', 'los', 'y', 'e'])

/** "AV LIB 1680 BIS" → "Av Lib 1680 Bis"; "9 DE ABRIL" → "9 de Abril". */
export function titleCase(text: string): string {
  return text
    .trim()
    .toLocaleLowerCase('es')
    .split(/\s+/)
    .map((word, i) => (i > 0 && CONNECTORS.has(word) ? word : word.charAt(0).toLocaleUpperCase('es') + word.slice(1)))
    .join(' ')
}

/** The barrio as shown; '' when the padrón has none. */
export function barrioDisplayName(barrioIne: string | null | undefined): string {
  if (!barrioIne) return ''
  return WAVE1_BARRIOS[barrioIne] ?? titleCase(barrioIne)
}

/** The slug used to prefill /estimar. Parque Batlle's is a display-only mapping: the data has none. */
export function estimarBarrioSlug(barrioIne: string | null, barrioSlug: string | null): string {
  const slug = barrioSlug ?? (barrioIne === 'PQUE BATLLE VILLA DOLORES' ? 'parque-batlle' : '')
  return slug && barrioIdBySlug(slug) ? slug : ''
}

export function estimarHref(f: Pick<PadronFicha, 'barrio_ine' | 'barrio_slug' | 'built_m2' | 'regime'>): string {
  const q = new URLSearchParams()
  const slug = estimarBarrioSlug(f.barrio_ine, f.barrio_slug)
  if (slug) q.set('barrio', slug)
  // A PH's built area is the whole building's, not the apartment's.
  if (f.regime !== 'PH' && f.built_m2 && f.built_m2 > 0) q.set('m2', String(f.built_m2))
  return q.size ? `/estimar?${q}` : '/estimar'
}

// ---------------------------------------------------------------- SEO

export const TITLE_LIMIT = 65

export interface TitleInput {
  padron: number
  barrio_ine: string | null
  primary_address: string | null
}

/** The first rung of the ladder shorter than 65; the last one if none is. */
export function padronTitle(f: TitleInput): { title: string; step: 1 | 2 | 3 | 4 } {
  const barrio = barrioDisplayName(f.barrio_ine)
  const address = f.primary_address?.trim() ? titleCase(f.primary_address) : ''
  const head = `Padrón ${f.padron} Montevideo`
  const ladder: [1 | 2 | 3 | 4, string | null][] = [
    [1, address && barrio ? `${head} — ${address}, ${barrio} | Kasat` : null],
    [2, address ? `${head} — ${address} | Kasat` : null],
    [3, barrio ? `${head} (${barrio}) — Datos, permisos y m² | Kasat` : `${head} — Datos, permisos y m² | Kasat`],
  ]
  for (const [step, title] of ladder) {
    if (title && title.length < TITLE_LIMIT) return { title, step }
  }
  return { title: barrio ? `${head} (${barrio}) | Kasat` : `${head} | Kasat`, step: 4 }
}

export function padronDescription(f: Pick<TitleInput, 'padron' | 'barrio_ine'>): string {
  const barrio = barrioDisplayName(f.barrio_ine)
  const where = barrio ? `${barrio}, Montevideo` : 'Montevideo'
  return `Consultá el padrón ${f.padron} en ${where}: régimen, superficie, año de construcción, unidades PH y permisos de obra aprobados. Datos abiertos DNC e IM.`
}

/** Wave 1: one of the seven barrios, and PH or at least one permit. */
export function isWave1(f: { barrio_ine: string | null; regime: string; permit_count: number }): boolean {
  return !!f.barrio_ine && Object.hasOwn(WAVE1_BARRIOS, f.barrio_ine) && (f.regime === 'PH' || f.permit_count >= 1)
}

export function fichaIndexable(f: Parameters<typeof isWave1>[0]): boolean {
  return kasatIndexingOn() && isWave1(f)
}
