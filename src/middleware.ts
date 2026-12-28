import { NextResponse } from 'next/server'
import type { NextRequest } from 'next/server'
import {
  PREVIEW_COOKIE,
  PREVIEW_COOKIE_MAX_AGE,
  PREVIEW_QUERY_PARAM,
  presentsPreviewToken,
  previewCookieValue,
} from '@/lib/kasat/previewAuth'
import { IS_KASAT } from '@/lib/tenant'
import { VEHICLE_SLUG_REDIRECTS } from '@/lib/vehicle-slug-redirects'

/**
 * Permanent redirects for vehicle slugs normalised on 2026-08-05.
 *
 * These live here rather than in next.config's `redirects()` because the old
 * slugs contain `+`, `(`, `)` and `:` — path-to-regexp reads those as
 * quantifiers and capture groups, so `redirects()` either fails to build or
 * silently matches the wrong paths. An exact map lookup has no such problem.
 */
const REDIRECT_MAP = new Map(
  VEHICLE_SLUG_REDIRECTS.map(({ from, to }) => [`/vehiculo/${from}`, `/vehiculo/${to}`])
)

/**
 * Kasat's preview sign-in. A Server Component cannot set a cookie, so it happens
 * here: a request that carries the token gets the HttpOnly cookie that the
 * panels' own requests to /api/kasat/market send back. ?preview_token= is then
 * redirected away, valid or not, so it never reaches the rendered page.
 */
function kasatPreview(request: NextRequest) {
  const queryToken = request.nextUrl.searchParams.get(PREVIEW_QUERY_PARAM)
  const authorized = presentsPreviewToken(request.headers, queryToken)

  let response = NextResponse.next()
  if (request.nextUrl.searchParams.has(PREVIEW_QUERY_PARAM)) {
    const url = request.nextUrl.clone()
    url.searchParams.delete(PREVIEW_QUERY_PARAM)
    response = NextResponse.redirect(url, 303)
    response.headers.set('Cache-Control', 'no-store')
  }
  const cookie = previewCookieValue()
  if (authorized && cookie) {
    response.cookies.set(PREVIEW_COOKIE, cookie, {
      httpOnly: true,
      secure: true,
      sameSite: 'lax',
      path: '/',
      maxAge: PREVIEW_COOKIE_MAX_AGE,
    })
  }
  return response
}

export function middleware(request: NextRequest) {
  const { pathname } = request.nextUrl

  if (pathname === '/oportunidades') {
    // Other sites fall through to their 404 rewrite.
    return IS_KASAT ? kasatPreview(request) : NextResponse.next()
  }

  // Sections of a module the site has switched off answer 404 from their
  // own layout (requireModule), which reads the live settings; nothing here.

  // Match on the decoded path: a browser percent-encodes parentheses and
  // commas, so the raw pathname would not equal the stored slug.
  let decoded = pathname
  try {
    decoded = decodeURIComponent(pathname)
  } catch {
    // Malformed percent-encoding — fall through to the raw value.
  }

  const target = REDIRECT_MAP.get(decoded) ?? REDIRECT_MAP.get(pathname)
  if (target) {
    const url = request.nextUrl.clone()
    url.pathname = target
    return NextResponse.redirect(url, 301)
  }

  return NextResponse.next()
}

export const config = {
  // node:crypto, and KASAT_PREVIEW_TOKEN read when the request arrives.
  runtime: 'nodejs',
  matcher: ['/vehiculo/:path*', '/oportunidades'],
}
