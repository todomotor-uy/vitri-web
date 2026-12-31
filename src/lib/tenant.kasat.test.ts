import { readdirSync, readFileSync, statSync } from 'node:fs'
import path from 'node:path'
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
  vi.unstubAllGlobals()
})

describe('kasat-uy', () => {
  it('resolves the tenant and sends its header', async () => {
    const { tenant } = await load({ NEXT_PUBLIC_TENANT: 'kasat-uy', NEXT_PUBLIC_SITE_URL: '' })
    expect(tenant.SITE_CONFIG).toMatchObject({ id: 'kasat-uy', brand: 'kasat', name: 'Kasat', defaultUrl: 'https://kasat.uy' })
    expect([tenant.IS_KASAT, tenant.IS_TODOMOTOR, tenant.IS_NAUTI, tenant.IS_CUADRA, tenant.IS_SORA]).toEqual([
      true, false, false, false, false,
    ])
    expect(tenant.tenantHeader()).toEqual({ 'X-Tenant': 'kasat-uy' })
  })

  it('takes the preview URL from the environment', async () => {
    const { tenant } = await load({ NEXT_PUBLIC_TENANT: 'kasat-uy', NEXT_PUBLIC_SITE_URL: 'https://kasat-uy.vercel.app' })
    expect(tenant.SITE_CONFIG.defaultUrl).toBe('https://kasat-uy.vercel.app')
  })

  it('switches no module on without an answer from the API', async () => {
    const { settings } = await load({ NEXT_PUBLIC_TENANT: 'kasat-uy' })
    expect(settings.FALLBACK_SETTINGS.modules).toEqual([])
    expect(settings.siteNav(settings.FALLBACK_SETTINGS)).toEqual([
      { href: '/oportunidades', label: 'Oportunidades' },
      { href: '/estimar', label: 'Estimar precio' },
      { href: '/padrones', label: 'Buscador de padrones' },
    ])
  })

  it.each(['todomotor-uy', 'nauti-uy', 'cuadra-uy', 'sora-uy'])('is not %s', async (id) => {
    const { tenant, settings } = await load({ NEXT_PUBLIC_TENANT: id })
    expect(tenant.IS_KASAT).toBe(false)
    expect(settings.FALLBACK_SETTINGS.modules.length).toBeGreaterThan(0)
  })

  it('reports no errors to the API, which would be a write', async () => {
    const fetch = vi.fn()
    vi.stubGlobal('fetch', fetch)
    await load({ NEXT_PUBLIC_TENANT: 'kasat-uy' })
    const { reportError } = await import('@/lib/feedback-api')
    await reportError({ source: 'web-client', message: 'x' })
    expect(fetch).not.toHaveBeenCalled()
  })

  it('rewrites its pages away on other sites, and the others’ pages away on it', async () => {
    const rewrites = async (id: string) => {
      vi.stubEnv('NEXT_PUBLIC_TENANT', id)
      vi.resetModules()
      const config = (await import('../../next.config')).default
      const all = (await config.rewrites!()) as { beforeFiles: { source: string }[] }
      return all.beforeFiles.map((r) => r.source)
    }
    for (const id of ['todomotor-uy', 'nauti-uy', 'cuadra-uy', 'sora-uy']) {
      expect(await rewrites(id)).toEqual(expect.arrayContaining(['/oportunidades', '/estimar', '/api/kasat/:path*']))
    }
    const kasat = await rewrites('kasat-uy')
    expect(kasat).toEqual(expect.arrayContaining(['/terminos', '/politica-publicitaria']))
    expect(kasat).not.toContain('/privacidad')
    expect(kasat).not.toContain('/oportunidades')
    expect(kasat).not.toContain('/estimar')
    const pages = [
      '/padrones', '/padrones/:path*', '/barrios', '/barrios/:path*', '/propiedades', '/propiedades/:path*',
      '/inmobiliaria/:path*', '/sitemap-padrones-w1.xml',
    ]
    for (const id of ['todomotor-uy', 'nauti-uy', 'cuadra-uy', 'sora-uy']) {
      expect(await rewrites(id)).toEqual(expect.arrayContaining([...pages, '/sitemap-padrones-w1-:chunk.xml']))
    }
    for (const page of pages.filter((p) => p !== '/sitemap-padrones-w1.xml')) expect(kasat).not.toContain(page)
    // Kasat's one rewrite of a sitemap path serves it; it does not hide it.
    expect(kasat).not.toContain('/sitemap-padrones-w1.xml')
    expect(kasat).toContain('/sitemap-padrones-w1-:chunk.xml')
  })
})

describe('copy guardrails', () => {
  const root = path.resolve(__dirname, '../..')
  const files = (p: string): string[] =>
    statSync(p).isDirectory() ? readdirSync(p).flatMap((f) => files(path.join(p, f))) : [p]
  const kasat = [
    'src/lib/kasat',
    'src/app/components/kasat',
    'src/app/oportunidades',
    'src/app/estimar',
    'src/app/api/kasat',
    'src/app/padrones',
    'src/app/barrios',
    'src/app/propiedades',
    'src/app/inmobiliaria',
    'src/app/sitemap-padrones-w1.xml',
    'src/app/kasat-sitemap-w1',
    'src/app/styles/kasat.css',
    'src/lib/tenant.ts',
    ...readdirSync(path.join(root, 'public/brand'))
      .filter((f) => f.startsWith('kasat'))
      .map((f) => `public/brand/${f}`),
  ].flatMap((p) => files(path.join(root, p)))

  // The brackets keep this file from matching itself.
  it('never misspells the brand nor offers an appraisal', () => {
    expect(kasat.length).toBeGreaterThan(20)
    const bad = /kas[a]k|tas[a]c|tas[a]r|tas[a]d/i
    const hits = kasat.filter((f) => bad.test(path.relative(root, f)) || (!f.endsWith('.woff2') && bad.test(readFileSync(f, 'utf8'))))
    expect(hits).toEqual([])
  })
})
