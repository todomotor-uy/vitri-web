import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import type { TenantId } from '@/lib/tenant'

vi.mock('@/lib/site-settings.server', () => ({
  requireModule: async () => {}, getSiteSettings: async () => ({ modules: ['classifieds'], categories: [], verifiedSellersOnly: true }),
}))

const FREE = /gratis|gratuit|sin costo|sin cargo/i

async function as(tenant: TenantId) {
  vi.stubEnv('NEXT_PUBLIC_TENANT', tenant)
  vi.resetModules()
}

afterEach(() => {
  cleanup()
  vi.unstubAllEnvs()
})

async function metadata(tenant: TenantId, params: Record<string, string> = {}) {
  await as(tenant)
  const { generateMetadata } = await import('./clasificados/page')
  return generateMetadata({ searchParams: Promise.resolve(params) })
}

describe('/clasificados metadata', () => {
  it('never says publishing is free on Cuadra', async () => {
    const title = 'Obras en venta: fotografía, cuadros y artesanías'
    const description =
      'Artesanías, cerámica, textiles, fotografía, cuadros y láminas hechos por personas en Uruguay. Publicá tu obra y vendé directo.'
    const meta = await metadata('cuadra-uy')
    expect(meta.title).toBe(title)
    expect(meta.description).toBe(description)
    expect(meta.openGraph).toMatchObject({ title, description })
    expect(meta.twitter).toMatchObject({ title, description })
    expect(JSON.stringify(meta)).not.toMatch(FREE)
    expect(JSON.stringify(await metadata('cuadra-uy', { page: '2' }))).not.toMatch(FREE)
  })

  it.each([
    [
      'todomotor-uy',
      'Clasificados de vehículos, repuestos y accesorios',
      'Avisos entre usuarios en Uruguay: autos, motos, camionetas, repuestos y accesorios. Publicá tu aviso gratis.',
    ],
    [
      'nauti-uy',
      'Clasificados náuticos: lanchas, veleros y motos de agua',
      'Avisos náuticos en Uruguay: lanchas, veleros, motos de agua, motores, equipamiento y amarres. Publicá tu aviso gratis.',
    ],
  ] as [TenantId, string, string][])('is unchanged on %s', async (tenant, title, description) => {
    const meta = await metadata(tenant)
    expect(meta.title).toBe(title)
    expect(meta.description).toBe(description)
    expect(meta.openGraph).toMatchObject({ title, description })
    expect(meta.twitter).toMatchObject({ title, description })
  })
})

describe('login modal', () => {
  const open = async (tenant: TenantId) => {
    await as(tenant)
    const { default: AuthProvider, useAuth } = await import('./components/AuthProvider')
    function Opener() {
      const { login } = useAuth()
      return <button onClick={login}>abrir</button>
    }
    render(
      <AuthProvider>
        <Opener />
      </AuthProvider>
    )
    fireEvent.click(screen.getByText('abrir'))
    return screen.getByRole('dialog')
  }

  it('does not say the account is free on Cuadra', async () => {
    expect((await open('cuadra-uy')).textContent).not.toMatch(FREE)
  })

  it.each(['todomotor-uy', 'nauti-uy'] as TenantId[])('keeps the line on %s', async (tenant) => {
    expect((await open(tenant)).textContent).toContain('Crear tu cuenta es gratis.')
  })
})
