import { NextResponse } from 'next/server'
import { revalidatePath, revalidateTag } from 'next/cache'
import { CONTENT_TAGS } from '@/lib/content-cache'
import { apiKeyMatches, NO_STORE, unauthorized } from '@/lib/api-key'

/**
 * On-demand ISR invalidation, called by the API after it writes a vehicle.
 *
 * Every vehicle fetch uses `next: { revalidate: 60 }`, so an edit could take up
 * to a minute to show up — which is what made image uploads look like they had
 * silently failed, and pushed people into re-uploading and creating duplicates.
 * The API itself is consistent; the delay was always this cache.
 *
 *   curl -X POST https://todomotor.uy/api/revalidate \
 *     -H "x-api-key: $REVALIDATE_SECRET" \
 *     -H "Content-Type: application/json" \
 *     -d '{"slugs":["uy-fiat-pulse-2026-audace"]}'
 *
 * `tags` expires the editorial caches ("blog", "events") — what the API sends
 * when a scheduled post or event goes live with nobody in the panel to do it.
 */
export async function POST(request: Request) {
  if (!apiKeyMatches(request, process.env.REVALIDATE_SECRET)) return unauthorized()

  let body: { slugs?: unknown; paths?: unknown; tags?: unknown }
  try {
    body = await request.json()
  } catch {
    return NextResponse.json({ error: 'Invalid JSON body' }, { status: 400, headers: NO_STORE })
  }

  const slugs = Array.isArray(body.slugs)
    ? body.slugs.filter((s): s is string => typeof s === 'string')
    : []
  const extraPaths = Array.isArray(body.paths)
    ? body.paths.filter((p): p is string => typeof p === 'string')
    : []

  // Only the content tags: this is not a way to flush arbitrary caches.
  const knownTags = new Set<string>(Object.values(CONTENT_TAGS))
  const tags = Array.isArray(body.tags)
    ? body.tags.filter((t): t is string => typeof t === 'string' && knownTags.has(t))
    : []

  for (const tag of tags) revalidateTag(tag, { expire: 0 })
  // A tags-only call is about editorial content; the vehicle pages below
  // have nothing to do with it.
  if (tags.length > 0 && slugs.length === 0 && extraPaths.length === 0) {
    return NextResponse.json({ revalidated: tags.map((t) => `tag:${t}`) }, { headers: NO_STORE })
  }

  const paths = [
    // The home carousel and the inventory listing both change whenever any
    // vehicle does, so they are always refreshed.
    '/',
    ...slugs.map(slug => `/vehiculo/${slug}`),
    ...extraPaths,
  ]

  const revalidated: string[] = []
  const failed: { path: string; error: string }[] = []

  for (const path of paths) {
    try {
      revalidatePath(path)
      revalidated.push(path)
    } catch (error) {
      failed.push({ path, error: error instanceof Error ? error.message : 'unknown' })
    }
  }

  return NextResponse.json(
    { revalidated, ...(failed.length > 0 && { failed }) },
    { status: failed.length > 0 ? 207 : 200, headers: NO_STORE }
  )
}
