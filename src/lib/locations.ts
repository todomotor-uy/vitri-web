/**
 * The seller_location module's localidad list. The API owns it
 * (GET /api/meta/locations, 404 on a site without the module); the web keeps
 * no copy. "Otra", the free-text way out, is added by the form.
 */
import { tenantHeader } from '@/lib/tenant'

const API_URL = process.env.NEXT_PUBLIC_API_URL || 'https://api.todomotor.uy'

export const OTHER_LOCALITY = 'otra'

export interface Locality {
  code: string
  name: string
}

export interface LocationList {
  countryCode: string
  departments: { name: string; localities: Locality[] }[]
}

/** What the departamento + localidad fields hold. */
export interface SellerPlace {
  department: string
  /** An INE code, OTHER_LOCALITY, or '' while nothing is chosen. */
  localityCode: string
  city: string
}

export async function fetchLocations(): Promise<LocationList> {
  const res = await fetch(`${API_URL}/api/meta/locations`, { headers: tenantHeader() })
  if (!res.ok) throw new Error(`locations: ${res.status}`)
  return res.json()
}

export function localitiesOf(list: LocationList | null, department: string): Locality[] {
  return list?.departments.find((d) => d.name === department)?.localities ?? []
}

/**
 * The stored profile as the fields show it: a city without a code was typed
 * by its owner.
 */
export function storedPlace(d?: { department?: string | null; city?: string | null; localityCode?: string | null }): SellerPlace {
  return {
    department: d?.department ?? '',
    localityCode: d?.localityCode ?? (d?.city ? OTHER_LOCALITY : ''),
    city: d?.city ?? '',
  }
}

/**
 * The choice to show and send. A stored code whose name is not the stored
 * city (the city was edited while the module was off) counts as typed text.
 */
export function localityChoice(list: LocationList | null, place: SellerPlace): string {
  const { localityCode, city } = place
  if (!localityCode || localityCode === OTHER_LOCALITY || !list) return localityCode
  const found = localitiesOf(list, place.department).find((l) => l.code === localityCode)
  return found && (!city || found.name === city) ? localityCode : OTHER_LOCALITY
}

/** What is missing from a location, in the words shown to the seller. */
export function sellerPlaceError(list: LocationList | null, place: SellerPlace): string | null {
  if (!place.department) return 'Elegí el departamento.'
  const choice = localityChoice(list, place)
  if (!choice) return 'Elegí la localidad.'
  if (choice === OTHER_LOCALITY && !place.city.trim()) return 'Escribí el nombre de tu localidad.'
  return null
}

/** The location part of a storefront request. */
export function sellerPlacePayload(list: LocationList | null, place: SellerPlace) {
  return {
    department: place.department,
    localityCode: localityChoice(list, place),
    city: place.city.trim(),
  }
}
