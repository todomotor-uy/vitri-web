/**
 * The bookings module: the public side (a business's offer, its free slots,
 * booking and managing one) and its panel (`/api/orgs/:orgId/bookings/*`).
 *
 * Generic on purpose. The same calls run a hair salon (appointments with a
 * professional), a restaurant (tables by party size), a café (a shared pool of
 * seats) and a tour operator (scheduled sessions with seats). What a screen
 * calls things comes from the business's `vocabulary`, never from here.
 */
import { ApiError } from '../api-error'
import type { Modality } from '../modality'
import type { ServiceCategory } from '../site-settings'
import { BookingApiError, authed, call, callPage, qs, type Paginated } from './http'
import { WEEKDAYS, orgPath, type AvailabilityException, type HoursRule, type OrgLocation, type PublicLocation } from './org'

/** The module's key: its URL segment and its entry in an organization's modules. */
export const BOOKINGS = 'bookings'

// --- Configuration --------------------------------------------------------

export type BookingMode = 'appointment' | 'capacity' | 'session'
export type ResourceKind = 'staff' | 'table' | 'room' | 'equipment' | 'pool'
export type BookingStatus = 'pending' | 'confirmed' | 'cancelled' | 'completed' | 'no_show'
export type BookingSource = 'web' | 'panel' | 'phone' | 'walk_in'
/** Who gets a booking when the customer did not choose. */
export type AssignStrategy = 'least_busy' | 'round_robin' | 'first'
export const ASSIGN_STRATEGY_LABELS: Record<AssignStrategy, string> = {
  least_busy: 'Quien tenga menos ocupado ese día',
  round_robin: 'Por turnos',
  first: 'El primero libre de la lista',
}


/** A partial policy: what one layer (site, business, offering) sets. */
export interface BookingPolicy {
  slotIntervalMin?: number
  minLeadMin?: number
  maxAdvanceDays?: number
  cancelUntilMin?: number
  /** Unset follows cancelUntilMin. */
  rescheduleUntilMin?: number
  assignStrategy?: AssignStrategy
  requiresApproval?: boolean
  allowGuest?: boolean
  allowResourceChoice?: boolean
  maxActivePerCustomer?: number
}

/** The policy in force, every layer applied. */
export type Policy = Required<BookingPolicy>

export interface Vocabulary {
  resource: string
  resources: string
  offering: string
  offerings: string
  booking: string
  bookings: string
  location: string
  locations: string
  party: string
}

export const DEFAULT_VOCABULARY: Vocabulary = {
  resource: 'Profesional',
  resources: 'Profesionales',
  offering: 'Servicio',
  offerings: 'Servicios',
  booking: 'Reserva',
  bookings: 'Reservas',
  location: 'Local',
  locations: 'Locales',
  party: 'Personas',
}

export interface BusinessTemplate {
  key: string
  label: string
  mode: BookingMode
  resourceKind: ResourceKind
  sharedResources: boolean
  policy: BookingPolicy
  vocabulary: Partial<Vocabulary>
  sampleResource: string
  sampleCapacity: number
  sampleOffering: string
  sampleDuration: number
  sampleDurationOptions?: number[]
  partyMax: number
  agendas: AgendaSettings
}

/** How "how much at once" is counted: bookings, or the people in them. */
export type CapacityUnit = 'bookings' | 'people'

/**
 * Where a business keeps its agenda. Each level on has its own hours, closed
 * days and how much it takes at once; a booking must fit in all of them.
 * Without `resources`, bookings are taken on the location's or the
 * business's agenda and nobody is assigned.
 */
export interface AgendaSettings {
  business: boolean
  /** 0: no limit. */
  businessCapacity?: number
  businessUnit?: CapacityUnit
  locations: boolean
  resources: boolean
}

export const CAPACITY_UNIT_LABELS: Record<CapacityUnit, string> = {
  bookings: 'Reservas',
  people: 'Personas',
}

/** The rules when no layer decides one (the API's DefaultPolicy). */
export const DEFAULT_POLICY: Policy = {
  slotIntervalMin: 15,
  minLeadMin: 60,
  maxAdvanceDays: 60,
  cancelUntilMin: 120,
  rescheduleUntilMin: 120,
  assignStrategy: 'least_busy',
  requiresApproval: false,
  allowGuest: false,
  allowResourceChoice: true,
  maxActivePerCustomer: 0,
}

export const DEFAULT_AGENDAS: AgendaSettings = { business: false, locations: true, resources: true }

export interface BookingSettings {
  templates?: string[]
  policy?: BookingPolicy
  vocabulary?: Partial<Vocabulary>
  /** The site's taxonomy of services. A save replaces the whole object. */
  serviceCategories?: ServiceCategory[]
}

export interface BookingProfile {
  template?: string
  policy?: BookingPolicy
  vocabulary?: Partial<Vocabulary>
  /** Customers can book (the module being on only puts it in the panel). */
  enabled: boolean
  agendas?: AgendaSettings | null
}

export const RESOURCE_KIND_LABELS: Record<ResourceKind, string> = {
  staff: 'Persona del equipo',
  table: 'Mesa',
  room: 'Sala o espacio',
  equipment: 'Equipo o vehículo',
  pool: 'Cupo compartido',
}

export const MODE_LABELS: Record<BookingMode, string> = {
  appointment: 'Con turno (alguien o algo atiende)',
  capacity: 'Por capacidad (mesas, cupos)',
  session: 'Salidas o clases con horario fijo',
}

export const STATUS_LABELS: Record<BookingStatus, string> = {
  pending: 'A confirmar',
  confirmed: 'Confirmada',
  cancelled: 'Cancelada',
  completed: 'Completada',
  no_show: 'No vino',
}

export const SOURCE_LABELS: Record<BookingSource, string> = {
  web: 'Web',
  panel: 'Panel',
  phone: 'Teléfono',
  walk_in: 'En el local',
}

// --- Shapes ----------------------------------------------------------------

/** A location with what the bookings agenda keeps about it. */
export interface BusinessLocation extends OrgLocation {
  /** How much it takes at once (0 no limit) and in what unit. */
  capacity: number
  capacityUnit: CapacityUnit
  /** Its own grid of start times; null takes the service's or business's. */
  slotIntervalMin?: number | null
}

export interface PublicOffering {
  id: string
  slug: string
  name: string
  description?: string | null
  imageUrl?: string | null
  category?: string | null
  /** Absent from an API older than modalities. */
  modality?: Modality
  mode: BookingMode
  /** The whole appointment, or its first working part with processing time. */
  durationMin: number
  /** Processing time: a gap with the resource free, then more work. Both set or both 0. */
  processingMin?: number
  finishMin?: number
  /** Read-only: durationMin + processingMin + finishMin. */
  totalDurationMin?: number
  /** Other lengths the customer may pick. */
  durationOptions: number[]
  price?: number | null
  priceFrom: boolean
  currency: string
  partyMin: number
  partyMax: number
  locationIds: string[]
  /** Who the customer may pick; empty when the business assigns. */
  resourceIds: string[]
  policy: Policy
}

export interface PublicResource {
  id: string
  kind: ResourceKind
  name: string
  description?: string | null
  imageUrl?: string | null
  locationIds: string[]
}

/** How a booking page shows the business. */
export interface PublicOrg {
  id: string
  slug: string
  name: string
  logoUrl?: string | null
  phone?: string | null
  whatsapp?: string | null
  address?: string | null
  city?: string | null
  department?: string | null
  latitude?: number | null
  longitude?: number | null
}

export interface BookingInfo {
  business: PublicOrg
  locations: PublicLocation[]
  offerings: PublicOffering[]
  resources: PublicResource[]
  vocabulary: Vocabulary
  policy: Policy
  timezone: string
  template?: string
  agendas: AgendaSettings
  /** The business's own hours, when it keeps an agenda of its own. */
  businessHours?: PublicLocation | null
}

export interface Slot {
  start: string
  end: string
  remaining: number
  resourceIds?: string[]
}

export interface Session {
  id: string
  offeringId: string
  locationId?: string | null
  startsAt: string
  endsAt: string
  capacity: number
  resourceIds: string[]
  status: 'scheduled' | 'cancelled'
  note?: string | null
  booked: number
  remaining: number
}

export interface Availability {
  mode: BookingMode
  timezone: string
  slots: Slot[]
  sessions: Session[]
}

export interface BookingEvent {
  id: string
  actorKind: string
  kind: string
  detail?: string | null
  createdAt: string
}

export interface Booking {
  id: string
  businessId: string
  locationId?: string | null
  offeringId: string
  sessionId?: string | null
  customerUserId?: string | null
  customerName: string
  customerPhone?: string | null
  customerEmail?: string | null
  startsAt: string
  endsAt: string
  partySize: number
  status: BookingStatus
  cancelledBy?: string | null
  cancelledAt?: string | null
  source: BookingSource
  price?: number | null
  currency: string
  notes?: string | null
  /** The time held on each resource, earliest first; two stretches around a processing gap. */
  resources: { id?: string; resourceId: string; startsAt: string; endsAt: string }[]
  createdAt: string
  /** The offering as it is now, not as it was when booked. */
  offering?: {
    id: string
    name: string
    mode: BookingMode
    durationMin: number
    processingMin?: number
    finishMin?: number
    totalDurationMin?: number
  }
  business?: { id: string; slug: string; name: string; phone?: string | null; whatsapp?: string | null; logoUrl?: string | null }
  location?: { id: string; name: string; address?: string | null; city?: string | null }
  assigned: { id: string; name: string; kind: ResourceKind }[]
  timezone: string
  canCancel: boolean
  changeUntil?: string | null
  canReschedule: boolean
  rescheduleUntil?: string | null
  internalNotes?: string | null
  history?: BookingEvent[]
  /** Only in the answer to creating it: the guest's key to manage it. */
  manageToken?: string
}

export interface CreateBookingInput {
  businessSlug: string
  offeringId: string
  locationId?: string
  resourceId?: string | null
  sessionId?: string | null
  start?: string
  partySize: number
  /** One of the offering's durationOptions; omitted is its usual length. */
  durationMin?: number
  name: string
  phone?: string
  email?: string
  notes?: string
}

/** Spanish for the codes the booking endpoints answer with. */
export function bookingErrorMessage(err: unknown, fallback: string): string {
  if (err instanceof BookingApiError && err.code) {
    const byCode: Record<string, string> = {
      slot_unavailable: 'Ese horario se acaba de ocupar. Elegí otro.',
      too_soon: 'Ese horario ya no se puede reservar: es demasiado pronto.',
      too_far: 'Todavía no se puede reservar tan adelante.',
      too_late: 'Ya pasó el plazo para cambiar o cancelar. Comunicate con el comercio.',
      too_many_bookings: 'Ya tenés el máximo de reservas activas en este comercio.',
      session_full: 'No quedan lugares suficientes en ese horario.',
      session_cancelled: 'Esa salida se canceló.',
      session_not_found: 'No encontramos ese horario.',
      party_size: 'La cantidad de personas no es válida para esto.',
      login_required: 'Para reservar acá tenés que iniciar sesión.',
      status_transition: 'La reserva ya no se puede cambiar a ese estado.',
      not_active: 'La reserva ya no está activa.',
    }
    if (byCode[err.code]) return byCode[err.code]
  }
  if (err instanceof ApiError && err.status === 404) return 'No encontramos la reserva o el comercio.'
  if (err instanceof ApiError && err.status === 400) return fallback
  if (err instanceof ApiError && err.status === 409) return 'Alguien más cambió esto. Recargá e intentá de nuevo.'
  if (err instanceof ApiError && err.status === 401) return 'Iniciá sesión para seguir.'
  if (err instanceof ApiError && err.status === 403) return 'No tenés permiso para hacer esto.'
  if (err instanceof ApiError && err.status === 429) return 'Demasiados intentos seguidos. Esperá un momento.'
  if (err instanceof TypeError) return 'No pudimos conectarnos. Revisá tu conexión e intentá otra vez.'
  return fallback
}

// --- Public: /api/public/orgs/:slug/bookings and /api/bookings ---------------

export function fetchBookingInfo(slug: string, revalidate?: number): Promise<BookingInfo> {
  return call(`/public/orgs/${encodeURIComponent(slug)}/bookings`, { revalidate })
}

export function fetchAvailability(
  slug: string,
  q: { offeringId: string; locationId?: string; resourceId?: string; from: string; to: string; party?: number; durationMin?: number }
): Promise<Availability> {
  return call(`/public/orgs/${encodeURIComponent(slug)}/bookings/availability${qs(q)}`)
}

export function createBooking(input: CreateBookingInput, idempotencyKey: string): Promise<Booking> {
  return call('/bookings', { method: 'POST', body: input, auth: 'optional', extra: { 'Idempotency-Key': idempotencyKey } })
}

export function fetchMyBookings(): Promise<Booking[]> {
  return call('/bookings/mine', { auth: 'required' })
}

const tokenHeader = (token?: string | null): Record<string, string> => (token ? { 'X-Booking-Token': token } : {})

export function fetchBooking(id: string, token?: string | null): Promise<Booking> {
  return call(`/bookings/${id}`, { auth: 'optional', extra: tokenHeader(token) })
}

export function cancelBooking(id: string, token?: string | null, reason?: string): Promise<Booking> {
  return call(`/bookings/${id}/cancel`, { method: 'POST', body: { reason }, auth: 'optional', extra: tokenHeader(token) })
}

export function rescheduleBooking(
  id: string,
  input: { start?: string; resourceId?: string | null; sessionId?: string | null },
  token?: string | null
): Promise<Booking> {
  return call(`/bookings/${id}/reschedule`, { method: 'POST', body: input, auth: 'optional', extra: tokenHeader(token) })
}

// --- The panel: /api/orgs/:orgId/bookings/* ------------------------------------

/** What the bookings module hands the panel (its ModuleState.context). */
export interface BookingsContext {
  ownResourceIds: string[]
  takesBookings: boolean
  timezone: string
  vocabulary: Vocabulary
  policy: Policy
  templates: BusinessTemplate[]
  template?: string
  resourceKinds: ResourceKind[]
  agendas: AgendaSettings
  /** The site's service taxonomy; empty or absent means free-text category. */
  serviceCategories?: ServiceCategory[] | null
}

export interface Resource {
  id: string
  kind: ResourceKind
  name: string
  description?: string | null
  imageUrl?: string | null
  memberId?: string | null
  capacity: number
  shared: boolean
  public: boolean
  locationIds: string[]
  active: boolean
  orderPosition: number
  /** Its own grid of start times; null takes the service's. */
  slotIntervalMin?: number | null
}

export interface Provider {
  resourceId: string
  offeringId?: string
  durationMin?: number | null
  price?: number | null
  validFrom?: string | null
  validUntil?: string | null
}

export interface Offering {
  id: string
  slug: string
  name: string
  description?: string | null
  imageUrl?: string | null
  category?: string | null
  modality?: Modality
  mode: BookingMode
  resourceKind: ResourceKind | ''
  durationMin: number
  processingMin?: number
  finishMin?: number
  /** Read-only: durationMin + processingMin + finishMin. */
  totalDurationMin?: number
  bufferBeforeMin: number
  bufferAfterMin: number
  price?: number | null
  currency: string
  priceFrom: boolean
  partyMin: number
  partyMax: number
  sessionCapacity: number
  /** Session mode: departures kept made this many days ahead; 0 is by hand. */
  autoSessionDays: number
  /** Other lengths the customer may pick. */
  durationOptions: number[] | null
  /** Cap per sitting across the business (per location with location agendas); 0 none. */
  slotCapacity: number
  slotCapacityUnit: CapacityUnit
  locationIds: string[]
  policy?: BookingPolicy | null
  active: boolean
  orderPosition: number
  providers: Provider[]
}

export interface BizSettings {
  profile: BookingProfile
  timezone: string
  effectiveTimezone: string
  policy: Policy
  sitePolicy: Policy
  vocabulary: Vocabulary
  templates: BusinessTemplate[]
  takesBookings: boolean
  approved: boolean
  agendas: AgendaSettings
}

export interface AgendaResource extends Resource {
  open: { start: string; end: string }[]
}

export interface Agenda {
  from: string
  to: string
  timezone: string
  resources: AgendaResource[]
  /** Open windows of the agenda above the resources (location, business). */
  open: { start: string; end: string }[]
  agendas: AgendaSettings
  bookings: Booking[]
  exceptions: AvailabilityException[]
  sessions: Session[]
}

/** A bookings panel route: /api/orgs/:orgId/bookings/… */
const biz = (id: string, path = '') => orgPath(id, `/bookings${path}`)

export const fetchLocationAgendas = (id: string) => call<BusinessLocation[]>(biz(id, '/locations'), authed)
export const updateLocationAgenda = (
  id: string,
  locationId: string,
  input: { capacity?: number; capacityUnit?: CapacityUnit; slotIntervalMin?: number }
) => call<BusinessLocation>(biz(id, `/locations/${locationId}`), { ...authed, method: 'PUT', body: input })

export type ResourceInput = Partial<Omit<Resource, 'id'>>
export const fetchResources = (id: string) => call<Resource[]>(biz(id, '/resources'), authed)
export const createResource = (id: string, input: ResourceInput) =>
  call<Resource>(biz(id, '/resources'), { ...authed, method: 'POST', body: input })
export const updateResource = (id: string, resourceId: string, input: ResourceInput) =>
  call<Resource>(biz(id, `/resources/${resourceId}`), { ...authed, method: 'PATCH', body: input })
export const deleteResource = (id: string, resourceId: string) =>
  call<void>(biz(id, `/resources/${resourceId}`), { ...authed, method: 'DELETE' })

export type OfferingInput = Partial<Omit<Offering, 'id' | 'providers' | 'policy' | 'price' | 'totalDurationMin'>> & {
  price?: number
  clearPrice?: boolean
  policy?: BookingPolicy
  clearPolicy?: boolean
}
export const fetchOfferings = (id: string) => call<Offering[]>(biz(id, '/offerings'), authed)
export const createOffering = (id: string, input: OfferingInput) =>
  call<Offering>(biz(id, '/offerings'), { ...authed, method: 'POST', body: input })
export const updateOffering = (id: string, offeringId: string, input: OfferingInput) =>
  call<Offering>(biz(id, `/offerings/${offeringId}`), { ...authed, method: 'PATCH', body: input })
export const deleteOffering = (id: string, offeringId: string) =>
  call<void>(biz(id, `/offerings/${offeringId}`), { ...authed, method: 'DELETE' })
export const saveProviders = (id: string, offeringId: string, providers: Provider[]) =>
  call<Provider[]>(biz(id, `/offerings/${offeringId}/providers`), { ...authed, method: 'PUT', body: { providers } })

export const fetchSessions = (id: string, q: { offeringId?: string; from?: string; to?: string } = {}) =>
  call<Session[]>(biz(id, `/sessions${qs(q)}`), authed)
export const createSession = (
  id: string,
  input: { offeringId: string; locationId?: string; startsAt: string; capacity?: number; note?: string }
) => call<Session>(biz(id, '/sessions'), { ...authed, method: 'POST', body: input })
export const updateSession = (id: string, sessionId: string, input: { capacity?: number; note?: string; status?: 'scheduled' | 'cancelled' }) =>
  call<Session>(biz(id, `/sessions/${sessionId}`), { ...authed, method: 'PATCH', body: input })
export const generateSessions = (id: string, input: { offeringId: string; locationId?: string; from: string; to: string }) =>
  call<{ created: number; considered: number }>(biz(id, '/sessions/generate'), { ...authed, method: 'POST', body: input })

export const fetchBizSettings = (id: string) => call<BizSettings>(biz(id, '/settings'), authed)
export const updateBizSettings = (
  id: string,
  input: { enabled?: boolean; policy?: BookingPolicy; vocabulary?: Partial<Vocabulary>; agendas?: AgendaSettings }
) => call<BizSettings>(biz(id, '/settings'), { ...authed, method: 'PATCH', body: input })
export const applyTemplate = (id: string, template: string, sample: boolean) =>
  call<BizSettings>(biz(id, '/settings/template'), { ...authed, method: 'POST', body: { template, sample } })

export const fetchPanelAvailability = (
  id: string,
  q: { offeringId: string; locationId?: string; resourceId?: string; from: string; to: string; party?: number; ignoreHours?: 1; durationMin?: number }
) => call<Availability>(biz(id, `/availability${qs(q)}`), authed)

export const fetchAgenda = (id: string, q: { from: string; to: string; locationId?: string; resourceId?: string }) =>
  call<Agenda>(biz(id, `/agenda${qs(q)}`), authed)

export const fetchBizBookings = (
  id: string,
  q: { from?: string; to?: string; status?: string; resourceId?: string; q?: string; page?: number; limit?: number; sort?: 'asc' | 'desc' }
): Promise<Paginated<Booking>> => callPage<Booking>(biz(id, `/bookings${qs(q)}`))

export const fetchBizBooking = (id: string, bookingId: string) => call<Booking>(biz(id, `/bookings/${bookingId}`), authed)

export const createBizBooking = (
  id: string,
  input: Omit<CreateBookingInput, 'businessSlug'> & { internalNotes?: string; source?: BookingSource; force?: boolean }
) => call<Booking>(biz(id, '/bookings'), { ...authed, method: 'POST', body: input })

export const updateBizBooking = (
  id: string,
  bookingId: string,
  input: {
    status?: BookingStatus
    internalNotes?: string
    start?: string
    resourceId?: string | null
    sessionId?: string
    force?: boolean
    reason?: string
  }
) => call<Booking>(biz(id, `/bookings/${bookingId}`), { ...authed, method: 'PATCH', body: input })

// --- Operators -----------------------------------------------------------------

export const fetchOpsBookings = (q: { status?: string; q?: string; business?: string; page?: number; limit?: number }): Promise<Paginated<Booking>> =>
  callPage<Booking>(`/ops/bookings${qs(q)}`)

export const cancelOpsBooking = (bookingId: string, reason: string) =>
  call<Booking>(`/ops/bookings/${bookingId}`, { ...authed, method: 'PATCH', body: { status: 'cancelled', reason } })

// --- Formatting ------------------------------------------------------------------

/** "YYYY-MM-DD" of an instant, in a zone. */
export function dateInZone(d: Date, tz: string): string {
  return new Intl.DateTimeFormat('en-CA', { timeZone: tz, year: 'numeric', month: '2-digit', day: '2-digit' }).format(d)
}

/** "14:30" in a zone. */
export function timeInZone(iso: string | Date, tz: string): string {
  return new Intl.DateTimeFormat('es-UY', { timeZone: tz, hour: '2-digit', minute: '2-digit', hour12: false }).format(
    typeof iso === 'string' ? new Date(iso) : iso
  )
}

/** "martes 3 de diciembre" in a zone. */
export function longDate(iso: string | Date, tz: string): string {
  return new Intl.DateTimeFormat('es-UY', { timeZone: tz, weekday: 'long', day: 'numeric', month: 'long' }).format(
    typeof iso === 'string' ? new Date(iso) : iso
  )
}

/** "mar 3" for a "YYYY-MM-DD" day. */
export function shortDay(day: string): string {
  const [y, m, d] = day.split('-').map(Number)
  return new Intl.DateTimeFormat('es-UY', { timeZone: 'UTC', weekday: 'short', day: 'numeric' }).format(new Date(Date.UTC(y, m - 1, d)))
}

/** The "YYYY-MM-DD" n days after another. */
export function addDays(day: string, n: number): string {
  const [y, m, d] = day.split('-').map(Number)
  const t = new Date(Date.UTC(y, m - 1, d + n))
  return t.toISOString().slice(0, 10)
}

export function formatPrice(price: number | null | undefined, currency: string, from = false): string | null {
  if (price === null || price === undefined) return null
  const s = new Intl.NumberFormat('es-UY', { style: 'currency', currency: currency || 'UYU', maximumFractionDigits: 0 }).format(price)
  return from ? `Desde ${s}` : s
}

export function formatDuration(min: number): string {
  if (min < 60) return `${min} min`
  const h = Math.floor(min / 60)
  const m = min % 60
  return m ? `${h} h ${m} min` : `${h} h`
}

/** The lengths a customer may pick for a service: its usual one first, then the others, shortest first. */
export function durationChoices(usual: number, options: number[] | null | undefined): number[] {
  const rest = (options ?? []).filter((m) => m !== usual).sort((x, y) => x - y)
  return rest.length ? [usual, ...rest] : [usual]
}

// --- Processing time -----------------------------------------------------------

type Timed = { durationMin: number; processingMin?: number; finishMin?: number; totalDurationMin?: number }

/** How long the appointment lasts for the customer. */
export function offeringTotalDurationMin(o: Timed): number {
  if (o.totalDurationMin && o.totalDurationMin > 0) return o.totalDurationMin
  return o.durationMin + (o.processingMin ?? 0) + (o.finishMin ?? 0)
}

export function hasProcessingTime(o: { processingMin?: number; finishMin?: number }): boolean {
  return (o.processingMin ?? 0) > 0 && (o.finishMin ?? 0) > 0
}

/** The lengths to show for a service. With processing time there is one: the total. */
export function offeringDurations(o: Timed & { mode: BookingMode; durationOptions?: number[] | null }): number[] {
  if (hasProcessingTime(o)) return [offeringTotalDurationMin(o)]
  return o.mode === 'session' ? [o.durationMin] : durationChoices(o.durationMin, o.durationOptions)
}

export interface TimeStretch {
  startsAt: string
  endsAt: string
}

export interface BookingSegments {
  blocks: [TimeStretch, TimeStretch]
  gap: TimeStretch
}

/**
 * The two working blocks of a booking with processing time and the gap between
 * them, or null for a booking in one piece. Stretches include buffers, so the
 * blocks are clipped to the times the customer sees. With `resourceId`, only
 * that resource's stretches count.
 */
export function bookingSegments(
  b: { startsAt: string; endsAt: string; resources?: Booking['resources'] },
  resourceId?: string
): BookingSegments | null {
  const ms = (iso: string) => new Date(iso).getTime()
  const rows = [...(b.resources ?? [])]
    .filter((r) => !resourceId || r.resourceId === resourceId)
    .sort((x, y) => ms(x.startsAt) - ms(y.startsAt))
  for (const [i, first] of rows.entries()) {
    const second = rows.slice(i + 1).find((r) => r.resourceId === first.resourceId)
    if (!second || ms(second.startsAt) <= ms(first.endsAt)) continue
    return {
      blocks: [
        { startsAt: ms(first.startsAt) < ms(b.startsAt) ? b.startsAt : first.startsAt, endsAt: first.endsAt },
        { startsAt: second.startsAt, endsAt: ms(second.endsAt) > ms(b.endsAt) ? b.endsAt : second.endsAt },
      ],
      gap: { startsAt: first.endsAt, endsAt: second.startsAt },
    }
  }
  return null
}

/**
 * The length the customer picked, when it is not the service's usual one:
 * moving the booking keeps it. A service with processing time has no choice of
 * length, and its span is not its durationMin.
 */
export function chosenLength(b: Booking): number | undefined {
  if (!b.offering || hasProcessingTime(b.offering) || bookingSegments(b)) return undefined
  const min = Math.round((new Date(b.endsAt).getTime() - new Date(b.startsAt).getTime()) / 60000)
  return min !== b.offering.durationMin ? min : undefined
}

/** "Lunes a viernes 9:00–18:00" style lines for a set of weekly rules. */
export function hoursLines(rules: HoursRule[]): { day: string; windows: string }[] {
  const order = [1, 2, 3, 4, 5, 6, 0]
  return order.map((wd) => {
    const ws = rules
      .filter((r) => r.weekday === wd)
      .sort((a, b) => a.start.localeCompare(b.start))
      .map((r) => `${r.start}–${r.end}`)
    return { day: WEEKDAYS[wd], windows: ws.length ? ws.join(', ') : 'Cerrado' }
  })
}

export function newIdempotencyKey(): string {
  if (typeof crypto !== 'undefined' && 'randomUUID' in crypto) return crypto.randomUUID()
  return `${Date.now()}-${Math.random().toString(36).slice(2)}`
}

/** Minutes since local midnight of an instant, in a zone. */
export function minutesInZone(iso: string | Date, tz: string): number {
  const parts = new Intl.DateTimeFormat('en-GB', { timeZone: tz, hour: '2-digit', minute: '2-digit', hour12: false }).formatToParts(
    typeof iso === 'string' ? new Date(iso) : iso
  )
  const h = Number(parts.find((p) => p.type === 'hour')?.value ?? 0) % 24
  const m = Number(parts.find((p) => p.type === 'minute')?.value ?? 0)
  return h * 60 + m
}

function offsetMinutes(at: Date, tz: string): number {
  const p = Object.fromEntries(
    new Intl.DateTimeFormat('en-US', {
      timeZone: tz,
      hourCycle: 'h23',
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit',
    })
      .formatToParts(at)
      .map((x) => [x.type, x.value])
  )
  const asUtc = Date.UTC(+p.year, +p.month - 1, +p.day, +p.hour % 24, +p.minute, +p.second)
  return Math.round((asUtc - at.getTime()) / 60000)
}

/** The instant a wall-clock "YYYY-MM-DD" + "HH:MM" names in a zone, as RFC 3339. */
export function zonedToIso(day: string, hhmm: string, tz: string): string {
  const [y, mo, d] = day.split('-').map(Number)
  const [h, mi] = hhmm.split(':').map(Number)
  const wall = Date.UTC(y, mo - 1, d, h, mi)
  let t = wall - offsetMinutes(new Date(wall), tz) * 60000
  t = wall - offsetMinutes(new Date(t), tz) * 60000
  return new Date(t).toISOString().replace('.000Z', 'Z')
}

/** "Martes 3 de diciembre": longDate for the start of a line. */
export function longDateCap(iso: string | Date, tz: string): string {
  const s = longDate(iso, tz)
  return s.charAt(0).toUpperCase() + s.slice(1)
}

/**
 * The word in the right gender for the business's vocabulary: "Turno" takes
 * "confirmado", "Reserva" takes "confirmada". Spanish nouns ending in -a are
 * near enough always feminine for the words a business would pick.
 */
export function agree(noun: string, feminine: string, masculine: string): string {
  return /a$/i.test(noun.trim()) ? feminine : masculine
}

const STATUS_M: Record<BookingStatus, string> = {
  pending: 'A confirmar',
  confirmed: 'Confirmado',
  cancelled: 'Cancelado',
  completed: 'Completado',
  no_show: 'No vino',
}

/** A status label that agrees with what the business calls a booking. */
export function statusLabel(status: BookingStatus, bookingWord = 'Reserva'): string {
  return agree(bookingWord, STATUS_LABELS[status], STATUS_M[status])
}

const EVENT_LABELS: Record<string, string> = {
  created: 'Creada',
  rescheduled: 'Cambio de horario',
  cancelled: 'Cancelada',
  confirmed: 'Confirmada',
  completed: 'Vino',
  no_show: 'No vino',
  pending: 'Vuelve a confirmar',
}

const ACTOR_LABELS: Record<string, string> = {
  customer: 'el cliente',
  guest: 'el cliente (sin cuenta)',
  business: 'el negocio',
  operator: 'el sitio',
  system: 'automático',
}

/** "Cambio de horario, por el negocio" for a history row. */
export function eventLabel(kind: string, actorKind: string): string {
  return `${EVENT_LABELS[kind] ?? kind}, por ${ACTOR_LABELS[actorKind] ?? actorKind}`.replace('por automático', 'automático')
}
