/**
 * Plumbing shared by every ERP call: the organization core and each module.
 */
import { ApiError } from '../api-error'
import { getStoredToken } from '../auth'
import { tenantHeader } from '@/lib/tenant'

export const API_URL = process.env.NEXT_PUBLIC_API_URL || 'https://api.todomotor.uy'
const COUNTRY = process.env.NEXT_PUBLIC_COUNTRY || 'uy'

/** An API failure with the machine code the ERP endpoints send. */
export class ErpApiError extends ApiError {
  readonly code?: string
  constructor(message: string, status: number, code?: string) {
    super(message, status)
    this.code = code
  }
}

export async function fail(response: Response): Promise<never> {
  let detail = response.statusText
  let code: string | undefined
  try {
    const text = await response.text()
    try {
      const json = JSON.parse(text)
      detail = json.error || json.message || text
      code = json.code
    } catch {
      detail = text || response.statusText
    }
  } catch {
    // ignore
  }
  throw new ErpApiError(detail, response.status, code)
}

export function headers(opts: { auth?: 'required' | 'optional'; json?: boolean; extra?: Record<string, string> } = {}) {
  const h: Record<string, string> = { 'X-Country': COUNTRY, ...(tenantHeader() as Record<string, string>) }
  const t = typeof window !== 'undefined' ? getStoredToken() : null
  if (opts.auth === 'required' && !t) throw new ErpApiError('Authentication required', 401)
  if (opts.auth && t) h.Authorization = `Bearer ${t}`
  if (opts.json) h['Content-Type'] = 'application/json'
  return { ...h, ...(opts.extra ?? {}) }
}

export async function call<T>(
  path: string,
  init: { method?: string; body?: unknown; auth?: 'required' | 'optional'; extra?: Record<string, string>; revalidate?: number } = {}
): Promise<T> {
  const response = await fetch(`${API_URL}/api${path}`, {
    method: init.method ?? 'GET',
    headers: headers({ auth: init.auth, json: init.body !== undefined, extra: init.extra }),
    body: init.body === undefined ? undefined : JSON.stringify(init.body),
    ...(init.revalidate === undefined ? { cache: 'no-store' as const } : { next: { revalidate: init.revalidate } }),
  })
  if (!response.ok) await fail(response)
  if (response.status === 204) return undefined as T
  return (await response.json()).data as T
}

export const qs = (params: Record<string, string | number | undefined | null>) => {
  const s = new URLSearchParams()
  for (const [k, v] of Object.entries(params)) if (v !== undefined && v !== null && v !== '') s.set(k, String(v))
  const out = s.toString()
  return out ? `?${out}` : ''
}


export const authed = { auth: 'required' as const }

export interface Paginated<T> {
  data: T[]
  meta: { total: number; page: number; limit: number; lastPage: number }
}

/** A paginated list: the answer is {data, meta}, not just data. */
export async function callPage<T>(path: string): Promise<Paginated<T>> {
  const response = await fetch(`${API_URL}/api${path}`, { headers: headers({ auth: 'required' }), cache: 'no-store' })
  if (!response.ok) await fail(response)
  return response.json()
}

/** Kept for the booking screens, which predate the ERP split. */
export const BookingApiError = ErpApiError
export type BookingApiError = ErpApiError
