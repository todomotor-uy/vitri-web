/**
 * First-party analytics, with the event names and semantics of Kasat's old
 * frontend. Every export is a no-op unless the build has analytics enabled, and
 * none of them throws. The only identifier is the cookie of ./session, created
 * with estimate_form_started.
 */
import { tenantHeader } from '@/lib/tenant'
import { ensureSid, readSid } from './session'

/**
 * Whether this build sends events: Kasat, or a build that opts in with
 * NEXT_PUBLIC_ANALYTICS_EVENTS=1. Both are inlined at build time. Deliberately
 * not a shared import: across modules the bundler may keep it as a runtime
 * value, and the code behind it then ships to every site.
 */
const ANALYTICS_ENABLED =
  process.env.NEXT_PUBLIC_TENANT === 'kasat-uy' || process.env.NEXT_PUBLIC_ANALYTICS_EVENTS === '1'

export type CtaEvent = 'cta_shown' | 'cta_clicked'
export type Cta =
  | 'publish_estimate'
  | 'publish_empty_search'
  | 'alert_empty_search'
  | 'barrio_estimate'
  | 'barrio_alert'
  | 'first_alert'
  | 'first_alert_skip'
export type EstimateStep = 'form' | 'signup' | 'result'
export type StepNumber = 1 | 2 | 3
export type ErrorType = 'required' | 'out_of_range' | 'invalid_format' | 'server_422'
export type EstimateEvent =
  | 'estimate_form_started'
  | 'estimate_form_submitted'
  | 'estimate_result_viewed'
  | 'signup_viewed'
  | 'estimate_publish_click'

const PAGE_VIEW_PATHS = ['/', '/oportunidades', '/register', '/estimar', '/publicar']
const STEP_NUMBERS: Record<EstimateStep, StepNumber> = { form: 1, signup: 2, result: 3 }
/** A field's name, never its value. */
const SLUG = /^[a-z][a-z0-9_]{0,39}$/
const TEST_KEY = 'vitri_test'

/** The path to report for a pageview, or null when the page is not counted. */
export function pageViewPathFor(pathname: string): string | null {
  const path = pathname.length > 2 && pathname.endsWith('/') ? pathname.slice(0, -1) : pathname
  return PAGE_VIEW_PATHS.includes(path) ? path : null
}

let testVisit = false

/** ?vitri_test=1 marks the rest of this tab's events as tests. */
export function rememberTestVisit(): boolean {
  if (!ANALYTICS_ENABLED) return false
  try {
    if (new URLSearchParams(window.location.search).get(TEST_KEY) === '1') {
      testVisit = true
      window.sessionStorage.setItem(TEST_KEY, '1')
    }
    return testVisit || window.sessionStorage.getItem(TEST_KEY) === '1'
  } catch {
    // Storage can be blocked; the flag then lasts until the next full load.
    return testVisit
  }
}

/**
 * fetch with keepalive, so an event outlives the page. Not sendBeacon: it cannot
 * send X-Tenant. Cross-origin, so the API must allow that header in CORS.
 */
function send(payload: Record<string, unknown>): void {
  try {
    const api = process.env.NEXT_PUBLIC_API_URL?.replace(/\/+$/, '')
    if (!api || typeof window === 'undefined') return
    const url = `${api}/api/events`
    const sid = readSid()
    const init: RequestInit = {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', ...tenantHeader() },
      credentials: 'omit',
      body: JSON.stringify({ ...payload, ...(sid ? { sid } : {}), ...(rememberTestVisit() ? { test: true } : {}) }),
    }
    const ignore = () => {}
    try {
      void fetch(url, { ...init, keepalive: true }).catch(ignore)
    } catch {
      // A browser that refuses keepalive outright.
      void fetch(url, init).catch(ignore)
    }
  } catch {
    // Analytics must never break the page.
  }
}

/** Events already sent in this page load. */
const sent = new Set<string>()

function once(key: string): boolean {
  if (sent.has(key)) return false
  sent.add(key)
  return true
}

export function trackPageView(path: string): void {
  if (!ANALYTICS_ENABLED) return
  send({ event: 'page_view', path })
}

export function trackCta(event: CtaEvent, cta: Cta): void {
  if (!ANALYTICS_ENABLED) return
  send({ event, cta })
}

/**
 * estimate_form_started is sent once per page load and creates the session
 * cookie first, so that it carries the id; the others are sent every time.
 */
export function trackEstimateEvent(event: EstimateEvent): void {
  if (!ANALYTICS_ENABLED) return
  if (event === 'estimate_form_started') {
    if (!once(event)) return
    ensureSid()
  }
  send({ event })
}

export function trackStepViewed(step: EstimateStep, lastField: string | null): void {
  if (!ANALYTICS_ENABLED) return
  if (!once(`step:${step}`)) return
  send({
    event: 'estimate_step_viewed',
    step: STEP_NUMBERS[step],
    step_name: step,
    last_field: lastField && SLUG.test(lastField) ? lastField : null,
  })
}

/** `field` is left out when the error names none. */
export function trackValidationError(errorType: ErrorType, field: string | null, step: StepNumber): void {
  if (!ANALYTICS_ENABLED) return
  const name = field && SLUG.test(field) ? field : undefined
  if (!once(`error:${name ?? ''}:${errorType}`)) return
  send({ event: 'estimate_validation_error', error_type: errorType, field: name, step })
}
