/**
 * The Wave 1 sitemap. The API has no endpoint that lists the cohort, so the
 * padrón numbers come from KASAT_PADRONES_W1_SITEMAP_URL (server only). Without
 * it the index is empty: numbers are never made up.
 */
import { kasatUrl } from './seo'

export const SITEMAP_CHUNK_SIZE = 10_000
const TIMEOUT_MS = 10_000

/** A JSON array or {padrones: [...]} → unique padrón numbers, ascending. */
export function parseCohort(body: unknown): number[] {
  const list = Array.isArray(body) ? body : (body as { padrones?: unknown } | null)?.padrones
  if (!Array.isArray(list)) return []
  const valid = list.filter((n): n is number => Number.isInteger(n) && n > 0 && n <= 999_999_999)
  return [...new Set(valid)].sort((a, b) => a - b)
}

export async function loadCohort(): Promise<number[]> {
  const url = process.env.KASAT_PADRONES_W1_SITEMAP_URL?.trim()
  if (!url) return []
  try {
    const res = await fetch(url, { next: { revalidate: 86400 }, signal: AbortSignal.timeout(TIMEOUT_MS) })
    return res.ok ? parseCohort(await res.json()) : []
  } catch {
    return []
  }
}

export function chunkCohort(padrones: number[], size = SITEMAP_CHUNK_SIZE): number[][] {
  const chunks: number[][] = []
  for (let i = 0; i < padrones.length; i += size) chunks.push(padrones.slice(i, i + size))
  return chunks
}

const xml = (root: string, entries: string[]) =>
  `<?xml version="1.0" encoding="UTF-8"?>\n<${root} xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${entries.join('')}</${root}>\n`

export function sitemapIndexXml(chunks: number): string {
  return xml(
    'sitemapindex',
    Array.from({ length: chunks }, (_, i) => `  <sitemap><loc>${kasatUrl(`/sitemap-padrones-w1-${i + 1}.xml`)}</loc></sitemap>\n`),
  )
}

export function urlsetXml(padrones: number[]): string {
  return xml(
    'urlset',
    padrones.map((n) => `  <url><loc>${kasatUrl(`/padrones/montevideo/${n}`)}</loc></url>\n`),
  )
}

export function xmlResponse(body: string, maxAge = 86400): Response {
  return new Response(body, {
    headers: { 'Content-Type': 'application/xml', 'Cache-Control': `public, max-age=${maxAge}` },
  })
}
