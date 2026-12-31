/**
 * The anonymous visitor id: a first-party cookie on the site's own origin. The
 * API is called without credentials, so its value travels as `sid` in request
 * bodies and the API stores only a hash of it. Readable by scripts for that
 * reason. Created when the visitor starts the /estimar flow, never before.
 */

// Repeated in each module that needs it, not imported: the bundler folds it,
// and drops the code behind it, only when it is local (see ./events).
const ANALYTICS_ENABLED =
  process.env.NEXT_PUBLIC_TENANT === 'kasat-uy' || process.env.NEXT_PUBLIC_ANALYTICS_EVENTS === '1'
const SID_COOKIE = 'vitri_sid'
const SID_MAX_AGE = 30 * 24 * 60 * 60
/** What the API accepts. */
const SID_PATTERN = /^[A-Za-z0-9._~-]{8,128}$/

/** The id in the cookie, if there is a well-formed one. */
export function readSid(): string | undefined {
  if (!ANALYTICS_ENABLED) return undefined
  try {
    const prefix = `${SID_COOKIE}=`
    const value = document.cookie
      .split('; ')
      .find((c) => c.startsWith(prefix))
      ?.slice(prefix.length)
    return value && SID_PATTERN.test(value) ? value : undefined
  } catch {
    return undefined
  }
}

/** Sets the cookie unless there already is one; an existing id is never replaced or renewed. */
export function ensureSid(): void {
  if (!ANALYTICS_ENABLED) return
  try {
    if (readSid()) return
    const bytes = crypto.getRandomValues(new Uint8Array(24))
    const sid = btoa(String.fromCharCode(...bytes)).replace(/\+/g, '-').replace(/\//g, '_')
    const secure = window.location.protocol === 'https:' ? '; Secure' : ''
    document.cookie = `${SID_COOKIE}=${sid}; Max-Age=${SID_MAX_AGE}; Path=/; SameSite=Lax${secure}`
  } catch {
    // Without a cookie the events are sent anonymous.
  }
}
