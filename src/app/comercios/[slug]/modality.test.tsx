import { cleanup, render, screen } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import type { BookingInfo } from '@/lib/erp'
import type { TenantId } from '@/lib/tenant'

const info = {
  vocabulary: { offerings: 'Servicios' },
  policy: { requiresApproval: false },
  agendas: { locations: false },
  locations: [],
  offerings: [
    {
      id: 'o1', name: 'Corte', mode: 'appointment', modality: 'at_home', durationMin: 30, durationOptions: [],
      price: null, priceFrom: false, currency: 'UYU',
    },
  ],
} as unknown as BookingInfo

afterEach(() => {
  cleanup()
  vi.unstubAllEnvs()
})

describe('modality badge on a storefront', () => {
  it.each([
    ['sora-uy', true],
    ['todomotor-uy', false],
    ['cuadra-uy', false],
  ] as [TenantId, boolean][])('on %s: %s', async (tenant, shown) => {
    vi.stubEnv('NEXT_PUBLIC_TENANT', tenant)
    vi.resetModules()
    const { default: BookingSection } = await import('./BookingSection')
    render(<BookingSection slug="x" info={info} />)
    expect(screen.queryByText('A domicilio') !== null).toBe(shown)
  })
})
