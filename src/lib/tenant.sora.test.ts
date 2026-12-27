import { afterEach, describe, expect, it, vi } from 'vitest'

async function load(env: Record<string, string>) {
  for (const [k, v] of Object.entries(env)) vi.stubEnv(k, v)
  vi.resetModules()
  return {
    tenant: await import('@/lib/tenant'),
    settings: await import('@/lib/site-settings'),
  }
}

afterEach(() => {
  vi.unstubAllEnvs()
})

describe('sora-uy', () => {
  it('resolves the tenant and sends its header', async () => {
    const { tenant } = await load({ NEXT_PUBLIC_TENANT: 'sora-uy' })
    expect(tenant.SITE_CONFIG).toMatchObject({ id: 'sora-uy', brand: 'sora', name: 'Sora' })
    expect([tenant.IS_SORA, tenant.IS_TODOMOTOR, tenant.IS_NAUTI, tenant.IS_CUADRA]).toEqual([true, false, false, false])
    expect(tenant.tenantHeader()).toEqual({ 'X-Tenant': 'sora-uy' })
  })

  it('assumes no domain', async () => {
    const local = await load({ NEXT_PUBLIC_TENANT: 'sora-uy', NEXT_PUBLIC_SITE_URL: '', VERCEL_PROJECT_PRODUCTION_URL: '' })
    expect(local.tenant.SITE_CONFIG.defaultUrl).toBe('http://localhost:3000')
    const vercel = await load({ VERCEL_PROJECT_PRODUCTION_URL: 'x.vercel.app' })
    expect(vercel.tenant.SITE_CONFIG.defaultUrl).toBe('https://x.vercel.app')
  })

  it('falls back to the directory modules and reads the service categories', async () => {
    const { settings } = await load({ NEXT_PUBLIC_TENANT: 'sora-uy' })
    expect(settings.FALLBACK_SETTINGS.modules).toEqual(['storefronts', 'bookings'])
    expect(settings.siteNav(settings.FALLBACK_SETTINGS).map((l) => l.href)).toEqual([
      '/comercios', '/reservas', '/comercios/solicitar',
    ])
    const serviceCategories = [{ key: 'spa', label: 'Spa' }]
    expect(settings.settingsFromTenant({ moduleSettings: { bookings: { serviceCategories } } }).serviceCategories).toEqual(
      serviceCategories
    )
    expect(settings.settingsFromTenant({})).not.toHaveProperty('serviceCategories')
  })

  it.each(['todomotor-uy', 'nauti-uy', 'cuadra-uy'])('is not %s', async (id) => {
    const { tenant } = await load({ NEXT_PUBLIC_TENANT: id })
    expect(tenant.IS_SORA).toBe(false)
  })
})
