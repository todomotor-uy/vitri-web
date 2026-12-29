/**
 * The bookings directory (GET /api/public/bookings/directory): businesses that
 * take bookings, filtered by service, place and modality.
 */
import { ApiError } from '@/lib/api-error'
import { isModality, type Modality } from '@/lib/modality'
import { tenantHeader } from '@/lib/tenant'
import { serverFetch } from '@/lib/server-fetch'

const API_URL = process.env.NEXT_PUBLIC_API_URL || 'https://api.todomotor.uy'
const COUNTRY = process.env.NEXT_PUBLIC_COUNTRY || 'uy'

export const DIRECTORY_PATH = '/comercios'
export const DIRECTORY_PAGE_SIZE = 20

export interface DirectoryBusiness {
  id: string
  slug: string
  name: string
  description?: string
  logoUrl?: string
  coverImage?: string
  department?: string
  city?: string
  locality?: string
  /** All distinct categories and modalities of the active offerings. */
  categories: string[]
  modalities: Modality[]
  offeringCount: number
  minPrice?: number
  currency?: string
}

export interface Directory {
  data: DirectoryBusiness[]
  meta: { total: number; page: number; limit: number; lastPage: number }
}

/** The filters as the page URL holds them; names match the API's. */
export interface DirectoryFilters {
  category: string
  department: string
  locality: string
  modality: Modality | ''
  q: string
  page: number
}

export const EMPTY_FILTERS: DirectoryFilters = {
  category: '',
  department: '',
  locality: '',
  modality: '',
  q: '',
  page: 1,
}

/**
 * Text is kept as typed (the inputs are bound to it); directoryQuery trims.
 * An unknown modality or page is dropped rather than sent: the API rejects it.
 */
export function parseDirectoryFilters(params: { get(name: string): string | null }): DirectoryFilters {
  const modality = params.get('modality')
  const page = Number(params.get('page'))
  return {
    category: params.get('category') ?? '',
    department: params.get('department') ?? '',
    locality: params.get('locality') ?? '',
    modality: isModality(modality) ? modality : '',
    q: params.get('q') ?? '',
    page: Number.isInteger(page) && page > 1 ? page : 1,
  }
}

/** Only what is set; page 1 is left out. `trim` is off for the page URL. */
export function directoryQuery(filters: Partial<DirectoryFilters>, trim = true): URLSearchParams {
  const out = new URLSearchParams()
  for (const key of ['q', 'category', 'department', 'locality', 'modality'] as const) {
    const value = trim ? filters[key]?.trim() : filters[key]
    if (value) out.set(key, value)
  }
  if (filters.page && filters.page > 1) out.set('page', String(filters.page))
  return out
}

export function directoryHref(filters: Partial<DirectoryFilters> = {}): string {
  const query = directoryQuery(filters).toString()
  return query ? `${DIRECTORY_PATH}?${query}` : DIRECTORY_PATH
}

export async function fetchDirectory(
  filters: Partial<DirectoryFilters> = {},
  opts: { revalidate?: number } = {}
): Promise<Directory> {
  const query = directoryQuery(filters)
  query.set('limit', String(DIRECTORY_PAGE_SIZE))
  const response = await serverFetch(`${API_URL}/api/public/bookings/directory?${query}`, {
    headers: { 'X-Country': COUNTRY, ...tenantHeader() },
    ...(opts.revalidate === undefined ? { cache: 'no-store' as const } : { next: { revalidate: opts.revalidate } }),
  })
  if (!response.ok) throw new ApiError(`directory: ${response.status}`, response.status)
  const body = (await response.json()) as Partial<Directory> | null
  if (!Array.isArray(body?.data) || !body.meta) throw new ApiError('directory: unexpected answer', 502)
  return body as Directory
}
