import { cleanup, render, screen } from '@testing-library/react'
import { renderToStaticMarkup } from 'react-dom/server'
import { afterEach, describe, expect, it, vi } from 'vitest'
import type { TenantId } from '@/lib/tenant'

const mocks = vi.hoisted(() => ({ flag: false }))

vi.mock('next/navigation', () => ({
  notFound: () => {
    throw new Error('NEXT_NOT_FOUND')
  },
  useRouter: () => ({ push: vi.fn() }),
  useSearchParams: () => new URLSearchParams(),
}))
vi.mock('@/lib/site-settings.server', () => ({
  getSiteSettings: async () => ({
    modules: ['classifieds', 'storefronts'],
    categories: [],
    verifiedSellersOnly: true,
    ...(mocks.flag ? { storefrontPublishNeverExpires: true } : {}),
  }),
}))
vi.mock('@/lib/classifieds-api', async (original) => ({
  ...(await original<typeof import('@/lib/classifieds-api')>()),
  fetchClassifieds: async () => ({ data: [], meta: { total: 0, page: 1, lastPage: 1 } }),
}))

const TENANTS: TenantId[] = ['todomotor-uy', 'nauti-uy', 'cuadra-uy']

async function as(tenant: TenantId) {
  vi.stubEnv('NEXT_PUBLIC_TENANT', tenant)
  vi.resetModules()
}

afterEach(() => {
  cleanup()
  vi.unstubAllEnvs()
  mocks.flag = false
})

describe('/politica-publicitaria', () => {
  it.each(['cuadra-uy', 'nauti-uy'] as TenantId[])('is not found on %s', async (tenant) => {
    await as(tenant)
    const { default: Page } = await import('./politica-publicitaria/page')
    expect(() => Page()).toThrow('NEXT_NOT_FOUND')
  })

  it('still renders on todomotor-uy', async () => {
    await as('todomotor-uy')
    const { default: Page } = await import('./politica-publicitaria/page')
    const html = renderToStaticMarkup(Page())
    expect(html).toContain('Política publicitaria')
    expect(html).toContain('TodoMotor se financia con publicidad')
  })
})

describe('/privacidad', () => {
  const page = async (tenant: TenantId, flag = false) => {
    mocks.flag = flag
    await as(tenant)
    const { default: Page } = await import('./privacidad/page')
    return renderToStaticMarkup(await Page())
  }

  it.each(['todomotor-uy', 'nauti-uy'] as TenantId[])('keeps the existing text on %s, whatever the flag', async (tenant) => {
    const off = await page(tenant)
    expect(off).toContain('para guardar vehículos, publicar un clasificado o')
    expect(off).toContain('respuestas que diste en la guía de')
    // Only TodoMotor has that page; Cardinal Sur neither links to it nor names TodoMotor.
    if (tenant === 'todomotor-uy') expect(off).toContain('href="/politica-publicitaria"')
    else {
      expect(off).not.toContain('politica-publicitaria')
      expect(off).not.toMatch(/todomotor/i)
      expect(off).toContain('cargan si aceptaste las cookies.')
    }
    expect(off).toContain('Los clasificados vencen a los 30 días y se')
    expect(off).not.toContain('perfil de artista')
    // The flag is Cuadra's: it must not change another site's page.
    expect(await page(tenant, true)).toBe(off)
  })

  it('speaks of artists and works on Cuadra, without vehicles, the buying guide or the ad policy', async () => {
    const html = await page('cuadra-uy')
    expect(html).toContain('para pedir un perfil de artista, publicar una obra o')
    expect(html).toContain('Si publicás una obra')
    expect(html).not.toMatch(/veh[ií]culo/i)
    expect(html).not.toContain('guía de')
    expect(html).not.toContain('/politica-publicitaria')
    expect(html).not.toContain('todomotor')
    expect(html).toContain('<code>tm_consent</code>')
    expect(html).toContain('mailto:contacto@cuadra.uy')
  })

  it('only promises non-expiring works on Cuadra when the flag is on', async () => {
    const OFF = 'Las publicaciones de Servicios no vencen; las demás vencen a los 30 días y se archivan.'
    const ON =
      'Las obras y servicios publicados desde perfiles verificados no vencen: siguen visibles hasta que el vendedor los elimine o Cuadra los dé de baja.'
    const off = await page('cuadra-uy', false)
    expect(off).toContain(OFF)
    expect(off).not.toContain('perfiles verificados no vencen')
    const on = await page('cuadra-uy', true)
    expect(on).toContain(ON)
    expect(on).not.toContain(OFF)
    expect(on).not.toContain('perfil aprobado')
    // The surrounding sentences stay as they were.
    expect(on).toContain(`Los datos de tu cuenta, mientras la cuenta exista. ${ON} Las métricas agregadas de tráfico`)
  })
})

describe('icons', () => {
  it.each(TENANTS)('metadata.icons on %s', async (tenant) => {
    await as(tenant)
    const { SITE_ICONS } = await import('@/lib/brand-icons')
    const { default: manifest } = await import('./manifest')
    const icons = manifest().icons ?? []
    if (tenant === 'cuadra-uy') {
      expect(SITE_ICONS).toEqual({
        icon: '/brand/cuadra-mark.svg',
        shortcut: '/brand/cuadra-mark.svg',
        apple: '/brand/cuadra-mark.svg',
      })
      expect(JSON.stringify(SITE_ICONS)).not.toMatch(/favicon\.ico|icon\.svg"/)
      expect(icons.map((i) => i.src)).toEqual(['/brand/cuadra-mark.svg'])
    } else if (tenant === 'nauti-uy') {
      expect(SITE_ICONS).toEqual({ icon: '/brand/nauti-mark.svg' })
      expect(icons.map((i) => i.src)).toEqual(['/brand/nauti-mark.svg'])
    } else {
      expect(SITE_ICONS).toBeUndefined()
      expect(icons.map((i) => i.src)).toEqual(['/brand/todomotor-mark.svg', '/favicon.ico'])
    }
  })

  it.each(TENANTS)('next.config rewrites /favicon.ico and /icon.svg only on Cuadra (%s)', async (tenant) => {
    await as(tenant)
    const { default: config } = await import('../../next.config')
    const rules = await config.rewrites!()
    if (tenant !== 'cuadra-uy') {
      expect(JSON.stringify(rules)).not.toContain('favicon')
      expect(JSON.stringify(rules)).not.toContain('icon.svg')
      return
    }
    expect(rules).toMatchObject({
      beforeFiles: expect.arrayContaining([
        { source: '/favicon.ico', destination: '/brand/cuadra-mark.svg' },
        { source: '/icon.svg', destination: '/brand/cuadra-mark.svg' },
      ]),
    })
  })
})

describe('storefront search placeholder', () => {
  it.each([
    ['todomotor-uy', 'Buscá dentro de este comercio…'],
    ['nauti-uy', 'Buscá dentro de este comercio…'],
    ['cuadra-uy', 'Buscá entre las obras de este perfil…'],
  ] as [TenantId, string][])('on %s', async (tenant, text) => {
    await as(tenant)
    const { default: Inventory } = await import('./comercios/[slug]/DealershipInventory')
    render(<Inventory slug="x" fallback={null} initial={{ data: [], meta: { total: 0, page: 1, lastPage: 1 } }} />)
    expect(screen.getByPlaceholderText(text)).toBeInTheDocument()
  })
})

describe('publish copy', () => {
  const OLD_OWN = 'Publicar es gratis. Queda activo 30 días y lo podés renovar cuando esté por vencer.'
  const note = async (tenant: TenantId, neverExpires: boolean, businessName?: string) => {
    await as(tenant)
    const { default: PublishNote } = await import('./clasificados/nuevo/PublishNote')
    return renderToStaticMarkup(<PublishNote neverExpires={neverExpires} businessName={businessName} />)
  }

  const CUADRA_OWN = 'Queda activo 30 días y lo podés renovar cuando esté por vencer.'
  const FREE = /gratis|gratuit|sin costo|sin cargo/i

  it.each(TENANTS)('keeps the 30-day business text with the flag off on %s', async (tenant) => {
    expect(await note(tenant, false, 'Taller')).toContain('Queda activo 30 días y se puede renovar.')
  })

  it.each(['todomotor-uy', 'nauti-uy'] as TenantId[])('keeps the exact own-listing markup on %s', async (tenant) => {
    for (const flag of [false, true]) {
      expect(await note(tenant, flag)).toBe(`<p class="text-sm text-muted -mt-3">${OLD_OWN}</p>`)
      expect(await note(tenant, flag, 'Taller')).toBe(
        '<p class="text-sm text-muted -mt-3">Lo publicás como producto de <strong class="text-ink">Taller</strong>: ' +
          'aparece en su página y cualquier encargado lo puede editar. Queda activo 30 días y se puede renovar.</p>'
      )
    }
  })

  it('never says publishing is free on Cuadra', async () => {
    expect(await note('cuadra-uy', false)).toBe(`<p class="text-sm text-muted -mt-3">${CUADRA_OWN}</p>`)
    expect(await note('cuadra-uy', true)).toContain(
      'Si tu perfil todavía no está aprobado, quedan activas 30 días y las podés renovar cuando estén por vencer.'
    )
    for (const flag of [false, true]) {
      expect(await note('cuadra-uy', flag)).not.toMatch(FREE)
      expect(await note('cuadra-uy', flag, 'Taller')).not.toMatch(FREE)
    }
  })

  it.each(['todomotor-uy', 'nauti-uy'] as TenantId[])('ignores the flag on %s', async (tenant) => {
    expect(await note(tenant, true)).toBe(await note(tenant, false))
  })

  it('says approved works do not expire on Cuadra with the flag on', async () => {
    const own = await note('cuadra-uy', true)
    expect(own).toContain('Las obras de un perfil aprobado no vencen, y las de Servicios tampoco.')
    expect(own).not.toContain(CUADRA_OWN)
    expect(await note('cuadra-uy', true, 'Taller')).toContain('Las obras de un perfil aprobado no vencen.')
  })

  it('reads the flag only when the API says true', async () => {
    await as('cuadra-uy')
    const { settingsFromTenant, FALLBACK_SETTINGS } = await import('@/lib/site-settings')
    expect(settingsFromTenant({ storefrontPublishNeverExpires: true }).storefrontPublishNeverExpires).toBe(true)
    expect('storefrontPublishNeverExpires' in settingsFromTenant({})).toBe(false)
    expect('storefrontPublishNeverExpires' in settingsFromTenant({ storefrontPublishNeverExpires: 'yes' })).toBe(false)
    expect('storefrontPublishNeverExpires' in FALLBACK_SETTINGS).toBe(false)
  })
})
