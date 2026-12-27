import { fetchClassifiedFacets } from '@/lib/classifieds-api'
import { getSiteSettings, requireModule } from '@/lib/site-settings.server'
import { IS_SORA } from '@/lib/tenant'
import NewClassifiedClient from './NewClassifiedClient'

/**
 * A server component purely so the brand and fuel lists are in the HTML.
 * Fetching them from the client would leave the brand select briefly empty,
 * and it is a required field.
 */
export default async function NewClassifiedPage() {
  // Sora runs without classifieds, and may be built before the API knows the
  // site: check before asking for facets, which would fail the build.
  if (IS_SORA) await requireModule('classifieds')
  const [facets, settings] = await Promise.all([fetchClassifiedFacets(), getSiteSettings()])
  return <NewClassifiedClient facets={facets} verifiedSellersOnly={settings.verifiedSellersOnly} />
}
