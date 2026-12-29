import { cache } from 'react'
import { notFound } from 'next/navigation'
import { tenantHeader } from '@/lib/tenant'
import { FALLBACK_SETTINGS, hasModule, settingsFromTenant, type ModuleName, type SiteSettings } from '@/lib/site-settings'
import { serverFetch } from '@/lib/server-fetch'

const API_URL = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:8080'

/**
 * The site's settings from the API.
 *
 * Read by the root layout, so this cache sets the revalidation of every page:
 * an hour, not less, or static pages like /privacidad would regenerate on
 * every visit. Saving in /admin/sitio expires the "site-settings" tag
 * (refreshPublicContent), so a change still shows at once.
 */
export const getSiteSettings = cache(async (): Promise<SiteSettings> => {
  try {
    const res = await serverFetch(`${API_URL}/api/meta/tenant`, {
      headers: tenantHeader(),
      next: { revalidate: 3600, tags: ['site-settings'] },
    })
    if (!res.ok) return FALLBACK_SETTINGS
    const body = (await res.json()) as { data?: unknown }
    return settingsFromTenant(body.data)
  } catch {
    return FALLBACK_SETTINGS
  }
})

/** 404s the page when the site has the module switched off. */
export async function requireModule(module: ModuleName): Promise<SiteSettings> {
  const settings = await getSiteSettings()
  if (!hasModule(settings, module)) notFound()
  return settings
}

const isModuleOff = (error: unknown) => (error as { code?: string } | null)?.code === 'module_disabled'

/**
 * 404s the page when the API answers that the module is off, which covers the
 * cached settings lagging behind that switch. Every other failure (5xx,
 * network, any other 404) is rethrown.
 */
export async function notFoundWhenModuleOff<T>(request: Promise<T>): Promise<T> {
  try {
    return await request
  } catch (error) {
    if (isModuleOff(error)) notFound()
    throw error
  }
}

const moduleOff = () => Response.json({ error: 'Not found' }, { status: 404 })

/** requireModule for route handlers: a JSON 404 instead of a thrown error. */
export async function moduleRoute(module: ModuleName, handler: () => Promise<Response>): Promise<Response> {
  if (!hasModule(await getSiteSettings(), module)) return moduleOff()
  try {
    return await handler()
  } catch (error) {
    if (isModuleOff(error)) return moduleOff()
    throw error
  }
}
