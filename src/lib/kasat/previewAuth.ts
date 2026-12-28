/**
 * Server side only: who may see Kasat's signed-in preview views and market data.
 * Never import this from a 'use client' module.
 *
 * KASAT_PREVIEW_TOKEN is the only secret. Unset or blank means nobody is let in.
 * The browser never receives it: after ?preview_token= the middleware leaves an
 * HttpOnly cookie holding an HMAC derived from it, so changing the token also
 * voids the cookies already handed out.
 */
import { createHash, createHmac, timingSafeEqual } from 'node:crypto'

export const PREVIEW_QUERY_PARAM = 'preview_token'
export const PREVIEW_HEADER = 'X-Kasat-Preview-Token'
export const PREVIEW_COOKIE = 'kasat_preview'
export const PREVIEW_COOKIE_MAX_AGE = 60 * 60 * 8

export const configuredPreviewToken = () => (process.env.KASAT_PREVIEW_TOKEN ?? '').trim()

/** Hashing first gives timingSafeEqual the equal lengths it demands. */
const sha256 = (value: string) => createHash('sha256').update(value).digest()
const same = (a: string, b: string) => timingSafeEqual(sha256(a), sha256(b))

const cookieFor = (token: string) => createHmac('sha256', token).update('kasat-preview-cookie-v1').digest('hex')

/** The cookie to hand to someone already authorised; null when the gate is shut. */
export function previewCookieValue(): string | null {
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
export function presentsPreviewToken(headers: Headers, queryToken?: string | null): boolean {
  const token = configuredPreviewToken()
  if (!token) return false
  const bearer = /^Bearer\s+(.+)$/i.exec(headers.get('authorization') ?? '')?.[1]
  return [bearer, headers.get(PREVIEW_HEADER), queryToken].some((given) => !!given && same(given.trim(), token))
}

export function isPreviewAuthorized(headers: Headers, queryToken?: string | null): boolean {
  const expected = previewCookieValue()
  if (!expected) return false
  return presentsPreviewToken(headers, queryToken) || cookies(headers.get('cookie')).some((v) => same(v, expected))
}
