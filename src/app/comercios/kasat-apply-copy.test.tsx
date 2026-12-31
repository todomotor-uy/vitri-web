import { cleanup, render, screen } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import type { TenantId } from '@/lib/tenant'

const mocks = vi.hoisted(() => ({ auth: { user: null as unknown, loading: false, login: vi.fn() } }))

vi.mock('next/navigation', () => ({ useRouter: () => ({ push: vi.fn(), back: vi.fn() }) }))
vi.mock('../components/AuthProvider', () => ({ useAuth: () => mocks.auth }))
vi.mock('../components/map/MapPicker', () => ({ default: () => null }))
vi.mock('../components/PublishLink', () => ({ useCanPublish: () => false }))
vi.mock('../components/ClassifiedList', () => ({ default: () => null }))
vi.mock('@/lib/classifieds-api', () => ({
  fetchMyClassifieds: vi.fn().mockResolvedValue({ data: [], meta: { total: 0, lastPage: 1 } }),
}))

async function load(tenant: TenantId, page: 'solicitar' | 'mis', status?: string) {
  vi.stubEnv('NEXT_PUBLIC_TENANT', tenant)
  vi.resetModules()
  mocks.auth.user = { id: 'u1', ...(status ? { dealership: { status } } : {}) }
  const Page =
    page === 'solicitar' ? (await import('./solicitar/page')).default : (await import('../clasificados/mis/page')).default
  return render(<Page />)
}

afterEach(() => {
  cleanup()
  vi.unstubAllEnvs()
})

describe('the application of kasat-uy', () => {
  it('speaks to inmobiliarias on the form', async () => {
    const { container } = await load('kasat-uy', 'solicitar')
    expect(screen.getByRole('heading', { name: 'Registrá tu inmobiliaria' })).toBeInTheDocument()
    expect(screen.getByText('Datos de la inmobiliaria')).toBeInTheDocument()
    expect(screen.getByText(/quienes buscan propiedades/)).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'Inicio' })).toHaveAttribute('href', '/')
    expect(container.textContent).not.toMatch(/comercio|negocio|veh[ií]culo|clasificado|compradores|vidriera/i)
  })

  it('agrees in gender for an approved account', async () => {
    await load('kasat-uy', 'solicitar', 'approved')
    expect(screen.getByRole('heading', { name: 'Ya tenés una inmobiliaria' })).toBeInTheDocument()
  })

  it.each([
    ['pending', /La solicitud de tu inmobiliaria está en revisión/],
    ['rejected', /La solicitud de tu inmobiliaria fue rechazada/],
    ['suspended', /La cuenta de tu inmobiliaria está suspendida/],
  ])('names the inmobiliaria in the %s notice after submitting', async (status, notice) => {
    const { container } = await load('kasat-uy', 'mis', status)
    expect(screen.getByText(notice)).toBeInTheDocument()
    expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent('Tu cuenta inmobiliaria')
    expect(container.textContent).not.toMatch(/comercio/i)
  })
})

describe('other sites', () => {
  it.each(['todomotor-uy', 'nauti-uy', 'cuadra-uy', 'sora-uy'] as const)('%s keeps its notice', async (tenant) => {
    await load(tenant, 'mis', 'pending')
    expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent('Mis clasificados')
    expect(
      screen.getByText('Tu solicitud de comercio está en revisión. Te avisamos acá cuando esté resuelta.'),
    ).toBeInTheDocument()
  })
})
