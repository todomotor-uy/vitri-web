/** The x-api-key check of this site's own trigger endpoints. */
import { createHash, timingSafeEqual } from 'node:crypto'

/** Digests are of equal length, which timingSafeEqual requires. */
const digest = (value: string) => createHash('sha256').update(value).digest()

/**
 * False for a wrong key and for an unset or blank secret alike, so callers
 * cannot probe for which it is.
 */
export function apiKeyMatches(request: Request, secret: string | undefined): boolean {
  const expected = secret?.trim()
  const given = request.headers.get('x-api-key') ?? ''
  return !!expected && timingSafeEqual(digest(given), digest(expected))
}

export const NO_STORE = { 'Cache-Control': 'no-store' }

export const unauthorized = () => Response.json({ error: 'Unauthorized' }, { status: 401, headers: NO_STORE })
