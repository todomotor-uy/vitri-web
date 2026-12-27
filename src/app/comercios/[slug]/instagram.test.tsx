import { cleanup, render, screen } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import type { TenantId } from '@/lib/tenant'

const mocks = vi.hoisted(() => ({ instagram: undefined as string | undefined }))

vi.mock('@/lib/dealerships-api', () => ({
  getAllDealerships: vi.fn(),
  fetchDealershipBySlug: async () => ({
    id: 'd1', slug: 'x', name: 'X', countryCode: 'uy', createdAt: '', instagram: mocks.instagram,
  }),
}))
vi.mock('@/lib/classifieds-api', () => ({
  fetchClassifieds: async () => ({ data: [], meta: { total: 0, page: 1, lastPage: 1 } }),
}))
vi.mock('./DealershipInventory', () => ({ default: () => null }))

async function renderProfile(tenant: TenantId) {
  vi.stubEnv('NEXT_PUBLIC_TENANT', tenant)
  vi.resetModules()
  const { default: Page } = await import('./page')
  render(await Page({ params: Promise.resolve({ slug: 'x' }) }))
}

const link = () => screen.queryByRole('link', { name: /Instagram/ })

afterEach(() => {
  cleanup()
  vi.unstubAllEnvs()
  mocks.instagram = undefined
})

describe('public profile Instagram link', () => {
  it.each(['cuadra-uy', 'todomotor-uy'] as const)('links the handle on %s', async (tenant) => {
    mocks.instagram = 'taller.mar'
    await renderProfile(tenant)
    expect(link()).toHaveAttribute('href', 'https://instagram.com/taller.mar')
  })

  it('is absent without a handle', async () => {
    await renderProfile('cuadra-uy')
    expect(link()).not.toBeInTheDocument()
  })

  it.each(['nauti-uy'] as const)('is absent on %s even with a handle', async (tenant) => {
    mocks.instagram = 'taller.mar'
    await renderProfile(tenant)
    expect(link()).not.toBeInTheDocument()
    expect(screen.queryByText('taller.mar')).not.toBeInTheDocument()
  })
})
