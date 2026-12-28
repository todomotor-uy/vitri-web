/**
 * Server side only: who may see Kasat's signed-in preview views and market data.
 * Never import this from a 'use client' module.
 *
 * KASAT_PREVIEW_TOKEN is the only secret. Unset or blank means nobody is let in.
 * The browser never receives it: after ?preview_token= the middleware leaves an
 * HttpOnly cookie holding an HMAC derived from it, so changing the token also
 * voids the cookies already handed out.
 *
 * Web Crypto only: the middleware runs on the Edge runtime, which has no
 * node:crypto.
 */
export const PREVIEW_QUERY_PARAM = 'preview_token'
export const PREVIEW_HEADER = 'X-Kasat-Preview-Token'
export const PREVIEW_COOKIE = 'kasat_preview'
export const PREVIEW_COOKIE_MAX_AGE = 60 * 60 * 8

export const configuredPreviewToken = () => (process.env.KASAT_PREVIEW_TOKEN ?? '').trim()

const encode = (value: string) => new TextEncoder().encode(value)
const sha256 = async (value: string) => new Uint8Array(await crypto.subtle.digest('SHA-256', encode(value)))

/**
 * Constant time: hashing first makes both sides 32 bytes, and every byte is
 * looked at whether or not an earlier one differed.
 */
async function same(a: string, b: string): Promise<boolean> {
  const [x, y] = await Promise.all([sha256(a), sha256(b)])
  return x.reduce((diff, byte, i) => diff | (byte ^ y[i]), 0) === 0
}

async function cookieFor(token: string): Promise<string> {
  const key = await crypto.subtle.importKey('raw', encode(token), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign'])
  const mac = await crypto.subtle.sign('HMAC', key, encode('kasat-preview-cookie-v1'))
  return Array.from(new Uint8Array(mac), (byte) => byte.toString(16).padStart(2, '0')).join('')
}

/** The cookie to hand to someone already authorised; null when the gate is shut. */
export async function previewCookieValue(): Promise<string | null> {
  const token = configuredPreviewToken()
  return token ? cookieFor(token) : null
}

function cookies(header: string | null): string[] {
  return (header ?? '')
    .split(';')
    .map((part) => part.trim())
    .filter((part) => part.startsWith(`${PREVIEW_COOKIE}=`))
    .map((part) => part.slice(PREVIEW_COOKIE.length + 1))
}

/** Whether the request itself carries the token: a header or ?preview_token=. */
export async function presentsPreviewToken(headers: Headers, queryToken?: string | null): Promise<boolean> {
  const token = configuredPreviewToken()
  if (!token) return false
  const bearer = /^Bearer\s+(.+)$/i.exec(headers.get('authorization') ?? '')?.[1]
  for (const given of [bearer, headers.get(PREVIEW_HEADER), queryToken]) {
    if (given && (await same(given.trim(), token))) return true
  }
  return false
}

export async function isPreviewAuthorized(headers: Headers, queryToken?: string | null): Promise<boolean> {
  const expected = await previewCookieValue()
  if (!expected) return false
  if (await presentsPreviewToken(headers, queryToken)) return true
  for (const value of cookies(headers.get('cookie'))) {
    if (await same(value, expected)) return true
  }
  return false
}
