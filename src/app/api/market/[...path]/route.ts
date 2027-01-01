/**
 * Kasat's legacy /api/market/*, except the validation routine and the teaser's
 * curation. See lib/kasat/proxy.
 */
import { kasatProxy } from '@/lib/kasat/proxy'

export const maxDuration = 30

const handler = kasatProxy('market', [
  'authorization',
  'x-api-key',
  'x-kasat-preview-token',
  'x-kasat-preview-view',
])

export { handler as GET, handler as POST, handler as PUT, handler as PATCH, handler as DELETE }
