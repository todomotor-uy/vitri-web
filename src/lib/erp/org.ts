/**
 * The ERP's core: the organizations a person works at, their members and
 * invitations, locations and opening hours, and which modules each one has
 * on (`/api/orgs/*`). Modules (bookings…) live in their own files and build
 * on this one; this one knows none of them.
 */
import { authed, call, qs } from './http'

export type MemberRole = 'owner' | 'manager' | 'staff'

export const MEMBER_ROLE_LABELS: Record<MemberRole, string> = {
  owner: 'Dueño',
  manager: 'Encargado',
  staff: 'Equipo',
}

export const WEEKDAYS = ['Domingo', 'Lunes', 'Martes', 'Miércoles', 'Jueves', 'Viernes', 'Sábado']

/** What hours and exceptions belong to: the core's kinds, or one a module adds. */
export type OwnerType = 'business' | 'location' | 'resource' | 'offering'

export interface HoursRule {
  id?: string
  weekday: number
  start: string
  end: string
  validFrom?: string | null
  validUntil?: string | null
  locationId?: string | null
}

export interface AvailabilityException {
  id: string
  ownerType: OwnerType
  ownerId: string
  startDate: string
  endDate: string
  kind: 'closed' | 'open'
  start?: string
  end?: string
  reason?: string
}

export interface OrgLocation {
  id: string
  businessId: string
  name: string
  address?: string | null
  city?: string | null
  department?: string | null
  latitude?: number | null
  longitude?: number | null
  phone?: string | null
  timezone?: string | null
  active: boolean
  orderPosition: number
}

export interface PublicLocation extends OrgLocation {
  timezone: string
  hours: HoursRule[]
  exceptions: AvailabilityException[]
  openNow?: boolean
  /** Today's windows as "HH:MM–HH:MM". */
  today: string[]
}

export interface OrgContact {
  phone?: string | null
  whatsapp?: string | null
  address?: string | null
  city?: string | null
  department?: string | null
  latitude?: number | null
  longitude?: number | null
}

export interface Organization {
  id: string
  tenantId: string
  name: string
  slug: string
  logoUrl?: string | null
  status: 'pending' | 'active' | 'suspended'
  timezone?: string | null
  contact: OrgContact
}

/** An organization in a list, with the caller's role and the modules it has on. */
export interface OrgSummary {
  id: string
  slug: string
  name: string
  logoUrl?: string | null
  status: string
  role: MemberRole
  modules?: string[]
}

/** A module as an organization sees it. */
export interface ModuleState<C = unknown> {
  key: string
  name: string
  description: string
  requires: string[]
  /** The site offers it. */
  offered: boolean
  enabled: boolean
  /** The owner may turn it on: the site's admin has the last word. */
  allowed: boolean
  /** What the module hands its screens, when it is on. */
  context?: C
}

export interface OrgPanel {
  organization: Organization
  role: MemberRole
  memberId?: string | null
  timezone: string
  roles: MemberRole[]
  modules: ModuleState[]
}

export interface Member {
  id: string
  businessId: string
  userId?: string | null
  role: MemberRole
  status: 'invited' | 'active'
  inviteEmail?: string | null
  name?: string
  email?: string
  avatarUrl?: string | null
  acceptedAt?: string | null
  inviteExpiresAt?: string | null
  /** Only right after inviting or renewing: the link's secret, shown once. */
  inviteToken?: string
  /** With the token: the link is also on its way by mail. */
  emailed?: boolean
  expired?: boolean
  createdAt: string
}

export interface Invitation {
  id: string
  role: MemberRole
  organization: OrgSummary
  createdAt: string
  expiresAt?: string | null
}

/** The page someone opens to join with an invitation link. */
export function inviteLinkUrl(token: string): string {
  const origin = typeof window !== 'undefined' ? window.location.origin : process.env.NEXT_PUBLIC_SITE_URL || ''
  return `${origin}/invitacion/${token}`
}

export const orgPath = (id: string, path = '') => `/orgs/${id}${path}`

export const fetchMyOrganizations = () => call<OrgSummary[]>('/orgs/mine', authed)
export const fetchMyInvitations = () => call<Invitation[]>('/orgs/invitations', authed)
export const acceptInvitation = (id: string) => call<{ organizationId: string; role: MemberRole }>(`/orgs/invitations/${id}/accept`, { ...authed, method: 'POST' })
export const declineInvitation = (id: string) => call<void>(`/orgs/invitations/${id}/decline`, { ...authed, method: 'POST' })
export const previewInviteLink = (token: string) => call<Invitation>(`/orgs/invitations/link/${encodeURIComponent(token)}`, authed)
export const claimInviteLink = (token: string) => call<{ organizationId: string; role: MemberRole }>(`/orgs/invitations/link/${encodeURIComponent(token)}`, { ...authed, method: 'POST' })

export const fetchOrganization = (id: string) => call<OrgPanel>(orgPath(id), authed)
export const updateOrganization = (id: string, input: { timezone?: string }) =>
  call<Organization>(orgPath(id), { ...authed, method: 'PATCH', body: input })
export const fetchModules = (id: string) => call<ModuleState[]>(orgPath(id, '/modules'), authed)
export const setModule = (id: string, key: string, enabled: boolean) =>
  call<ModuleState[]>(orgPath(id, `/modules/${key}`), { ...authed, method: 'PUT', body: { enabled } })

export const fetchMembers = (id: string) => call<Member[]>(orgPath(id, '/members'), authed)
export const inviteMember = (id: string, email: string, role: MemberRole) =>
  call<Member>(orgPath(id, '/members'), { ...authed, method: 'POST', body: { email, role } })
export const renewInviteLink = (id: string, memberId: string) =>
  call<Member>(orgPath(id, `/members/${memberId}/invite-link`), { ...authed, method: 'POST' })
export const updateMember = (id: string, memberId: string, role: MemberRole) =>
  call<Member>(orgPath(id, `/members/${memberId}`), { ...authed, method: 'PATCH', body: { role } })
export const removeMember = (id: string, memberId: string) => call<void>(orgPath(id, `/members/${memberId}`), { ...authed, method: 'DELETE' })

export type LocationInput = Partial<Omit<OrgLocation, 'id' | 'businessId' | 'latitude' | 'longitude'>> & {
  pin?: { lat: number; lng: number } | null
}
export const fetchLocations = (id: string) => call<OrgLocation[]>(orgPath(id, '/locations'), authed)
export const createLocation = (id: string, input: LocationInput) =>
  call<OrgLocation>(orgPath(id, '/locations'), { ...authed, method: 'POST', body: input })
export const updateLocation = (id: string, locationId: string, input: LocationInput) =>
  call<OrgLocation>(orgPath(id, `/locations/${locationId}`), { ...authed, method: 'PATCH', body: input })
export const deleteLocation = (id: string, locationId: string) =>
  call<void>(orgPath(id, `/locations/${locationId}`), { ...authed, method: 'DELETE' })

export const fetchHours = (id: string, ownerType: OwnerType, ownerId: string) =>
  call<HoursRule[]>(orgPath(id, `/hours${qs({ ownerType, ownerId })}`), authed)
export const saveHours = (id: string, ownerType: OwnerType, ownerId: string, rules: HoursRule[]) =>
  call<HoursRule[]>(orgPath(id, '/hours'), { ...authed, method: 'PUT', body: { ownerType, ownerId, rules } })

export const fetchExceptions = (id: string, q: { ownerType?: OwnerType; ownerId?: string; from?: string; to?: string } = {}) =>
  call<AvailabilityException[]>(orgPath(id, `/exceptions${qs(q)}`), authed)
export const createException = (
  id: string,
  input: { ownerType: OwnerType; ownerId: string; startDate: string; endDate: string; kind: 'closed' | 'open'; start?: string; end?: string; reason?: string }
) => call<AvailabilityException>(orgPath(id, '/exceptions'), { ...authed, method: 'POST', body: input })
export const deleteException = (id: string, exceptionId: string) =>
  call<void>(orgPath(id, `/exceptions/${exceptionId}`), { ...authed, method: 'DELETE' })

/** An organization's public opening hours, by location. */
export function fetchPublicHours(slug: string, revalidate?: number): Promise<PublicLocation[]> {
  return call(`/public/orgs/${encodeURIComponent(slug)}/hours`, { revalidate })
}
