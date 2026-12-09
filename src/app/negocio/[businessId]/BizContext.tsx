'use client'

import { createContext, useContext } from 'react'
import {
  BOOKINGS,
  DEFAULT_AGENDAS,
  DEFAULT_POLICY,
  DEFAULT_VOCABULARY,
  type AgendaSettings,
  type BookingsContext,
  type BusinessTemplate,
  type MemberRole,
  type ModuleState,
  type Organization,
  type OrgPanel,
  type Policy,
  type Vocabulary,
} from '@/lib/erp'

/**
 * The organization the panel is showing: the core (who, which role, which
 * modules) and, for each module that is on, what it handed its screens.
 */
export interface BizCtx {
  id: string
  organization: Organization
  /** The organization's public face; the booking screens call it the business. */
  business: Organization
  role: MemberRole
  memberId?: string | null
  timezone: string
  isManager: boolean
  isOwner: boolean
  modules: ModuleState[]
  /** Whether a module is on (and offered by the site). */
  has: (key: string) => boolean
  reload: () => void

  // The bookings module. Defaults when it is off, so shared screens
  // (locations, team) can still word things.
  bookingsModule: boolean
  bookings: BookingsContext | null
  vocabulary: Vocabulary
  policy: Policy
  templates: BusinessTemplate[]
  agendas: AgendaSettings
  ownResourceIds: string[]
  takesBookings: boolean
}

export function buildBizCtx(id: string, panel: OrgPanel, reload: () => void): BizCtx {
  const on = (key: string) => panel.modules.some((m) => m.key === key && m.enabled)
  const bookings = (panel.modules.find((m) => m.key === BOOKINGS && m.enabled)?.context as BookingsContext | undefined) ?? null
  return {
    id,
    organization: panel.organization,
    business: panel.organization,
    role: panel.role,
    memberId: panel.memberId,
    timezone: panel.timezone,
    isManager: panel.role === 'owner' || panel.role === 'manager',
    isOwner: panel.role === 'owner',
    modules: panel.modules,
    has: on,
    reload,
    bookingsModule: !!bookings,
    bookings,
    vocabulary: bookings?.vocabulary ?? DEFAULT_VOCABULARY,
    policy: bookings?.policy ?? DEFAULT_POLICY,
    templates: bookings?.templates ?? [],
    agendas: bookings?.agendas ?? DEFAULT_AGENDAS,
    ownResourceIds: bookings?.ownResourceIds ?? [],
    takesBookings: bookings?.takesBookings ?? false,
  }
}

export const BizContext = createContext<BizCtx | null>(null)

/** The business the panel is showing, with the caller's role at it. */
export function useBiz(): BizCtx {
  const ctx = useContext(BizContext)
  if (!ctx) throw new Error('useBiz outside the business panel')
  return ctx
}
