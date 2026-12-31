import { reportError } from '@/lib/feedback-api'

/**
 * Extra context for one family of crashes: React failing to remove or insert a
 * DOM node ("NotFoundError ... removeChild"), usually because something else
 * changed the page under it (a translator, an extension). Diagnostics only: it
 * changes nothing on the page. No URL query, user data or DOM text is sent.
 */

/** At most this many diagnostics per page load. */
const MAX_DIAGNOSTICS = 3
/** The lang the root layout (and global-error) renders on the server. */
const SERVER_LANG = 'es'
const MAX_COMPONENTS = 15

const handled = new WeakSet<object>()
const sent = new Set<string>()

type ErrorLike = { name?: unknown; message?: unknown; stack?: unknown }

/** A DOM NotFoundError from removeChild or insertBefore. */
export function isDomMutationError(error: unknown): boolean {
  try {
    if (!error || typeof error !== 'object') return false
    const { name, message, stack } = error as ErrorLike
    if (name !== 'NotFoundError') return false
    const operation = /\b(removeChild|insertBefore)\b/
    if (operation.test(String(message))) return true
    // Safari's message does not name the method; only its stack may.
    return /object can ?not be found here/i.test(String(message)) && operation.test(String(stack))
  } catch {
    return false
  }
}

export function browserFamily(userAgent: string): string {
  if (/SamsungBrowser\//.test(userAgent)) return 'other'
  if (/Edg(e|A|iOS)?\//.test(userAgent)) return 'Edge'
  if (/OPR\/|OPiOS\/|Opera/.test(userAgent)) return 'Opera'
  if (/Firefox\/|FxiOS\//.test(userAgent)) return 'Firefox'
  if (/Chrome\/|CriOS\/|Chromium\//.test(userAgent)) return 'Chrome'
  if (/Safari\//.test(userAgent)) return 'Safari'
  return 'other'
}

/** Primary language subtag only ("en-US" -> "en"). */
function shortLang(lang: string): string {
  if (!lang) return ''
  return /^([a-z]{2,3})(?:[-_]|$)/i.exec(lang)?.[1].toLowerCase() ?? 'other'
}

export function translationState(root: HTMLElement) {
  const translatedClass = root.classList.contains('translated-ltr') || root.classList.contains('translated-rtl')
  const lang = shortLang(root.getAttribute('lang') ?? '')
  const langChanged = lang !== SERVER_LANG
  return { translated: translatedClass || langChanged, translatedClass, langChanged, lang }
}

const UUID = /[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}/gi

function redactSegment(segment: string): string {
  let value = segment
  try {
    value = decodeURIComponent(segment)
  } catch {
    // A malformed escape: judge it as written.
  }
  if (value.includes('@')) return ':email'
  if (value.search(UUID) !== -1) return value.replace(UUID, ':uuid')
  if (/^\d{6,}$/.test(value) || /^[0-9a-f]{16,}$/i.test(value)) return ':id'
  // Long and random-looking. Lowercase hyphenated slugs stay readable.
  if (value.length >= 20 && /\d/.test(value) && (/[A-Z]/.test(value) || !value.includes('-'))) return ':token'
  return segment
}

/** The path alone, with identifiers and tokens replaced. */
export function sanitizeRoute(path: string): string {
  const segments = path.split(/[?#]/)[0].split('/')
  return segments
    .map((segment, i) => (segment && segments[i - 1] === 'invitacion' ? ':token' : redactSegment(segment)))
    .join('/')
    .slice(0, 200)
}

export function sanitizeMessage(message: string): string {
  return message
    .replace(/\b[a-z][a-z0-9+.-]*:\/\/[^\s'"<>)]+/gi, '[url]')
    .replace(/[^\s'"<>()]+@[^\s'"<>()]+\.[a-z]{2,}/gi, '[email]')
    .replace(UUID, '[uuid]')
    .slice(0, 300)
}

/**
 * Component and tag names from React's componentStack, innermost first, without
 * the file locations. Handles "at Name (url)" and "Name@url" frames.
 */
export function componentNames(componentStack: string): string[] {
  const names: string[] = []
  for (const line of componentStack.split('\n')) {
    const match = /^\s*at (?:async )?([^\s(]+)/.exec(line) ?? /^\s*([^\s@(]*)@/.exec(line)
    const name = match?.[1]
    // Anything with a slash or a colon is a location, not a name.
    if (name && /^[A-Za-z_$][\w$.]{0,60}$/.test(name)) names.push(name)
    if (names.length >= MAX_COMPONENTS) break
  }
  return names
}

/**
 * Report the diagnostic for a removeChild / insertBefore error.
 *
 * Returns true when the error is this module's to report (sent now, sent before,
 * or over the limit), so the caller skips its generic report. Returns false for
 * every other error, and if building the diagnostic failed. Never throws.
 */
export function reportDomError(error: unknown, extra: { componentStack?: string | null; digest?: string } = {}): boolean {
  try {
    if (typeof window === 'undefined' || !isDomMutationError(error)) return false
    const target = error as Error
    if (handled.has(target)) return true

    const route = sanitizeRoute(window.location.pathname)
    const message = `${target.name}: ${sanitizeMessage(String(target.message))}`
    const key = `${route} ${message}`
    if (!sent.has(key) && sent.size < MAX_DIAGNOSTICS) {
      const detail = JSON.stringify({
        kind: 'dom-diagnostic',
        errorName: target.name,
        browser: browserFamily(window.navigator.userAgent),
        route,
        ...translationState(document.documentElement),
        components: componentNames(extra.componentStack ?? ''),
      })
      sent.add(key)
      void Promise.resolve(
        reportError({ source: 'web-client', message, detail, page: route, digest: extra.digest }),
      ).catch(() => {})
    }
    handled.add(target)
    return true
  } catch {
    return false
  }
}
