import { act, cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import type { User } from '@/lib/auth'
import type { TenantId } from '@/lib/tenant'

const mocks = vi.hoisted(() => ({
  auth: { user: null as unknown, loading: false, login: vi.fn() },
  push: vi.fn(),
  apply: vi.fn(),
  update: vi.fn(),
}))

vi.mock('next/navigation', () => ({ useRouter: () => ({ push: mocks.push, back: vi.fn() }) }))
vi.mock('../components/AuthProvider', () => ({ useAuth: () => mocks.auth }))
vi.mock('@/lib/dealerships-api', () => ({
  applyForDealership: mocks.apply,
  updateMyDealership: mocks.update,
  uploadMyDealershipImage: vi.fn(),
}))
vi.mock('../components/map/MapPicker', () => ({ default: ({ subject }: { subject: string }) => <p>mapa: {subject}</p> }))
vi.mock('../components/editor/RichEditor', () => ({ RichEditor: () => null }))
vi.mock('../components/editor/ImageUploadField', () => ({ default: () => null }))

const user = (extra: Partial<User> = {}) =>
  ({ id: 'u1', email: 'a@b.c', name: 'A', avatarUrl: null, createdAt: '', updatedAt: '', ...extra }) as User

// The tenant is read when the module is first imported, so each test loads the
// page again under its own.
async function load(tenant: TenantId, page: 'solicitar' | 'panel') {
  vi.stubEnv('NEXT_PUBLIC_TENANT', tenant)
  vi.resetModules()
  const Page = page === 'solicitar' ? (await import('./solicitar/page')).default : (await import('./panel/page')).default
  const view = render(<Page />)
  return { rerender: () => view.rerender(<Page />) }
}

const field = (label: RegExp) => screen.getByLabelText(label) as HTMLInputElement
const type = (label: RegExp, value: string) => fireEvent.change(field(label), { target: { value } })
const submit = () => fireEvent.click(screen.getByRole('button', { name: /Enviá tu solicitud/ }))

beforeEach(() => {
  mocks.auth.user = null
  mocks.auth.loading = false
  mocks.apply.mockResolvedValue({ slug: 'taller-mar' })
  mocks.update.mockResolvedValue({})
})

afterEach(() => {
  cleanup()
  vi.clearAllMocks()
  vi.unstubAllEnvs()
})

describe('apply page with openStorefrontApply (Cuadra)', () => {
  it('shows the form without a session and does not open the login by itself', async () => {
    await load('cuadra-uy', 'solicitar')
    expect(screen.getByText('Datos del perfil')).toBeInTheDocument()
    expect(field(/^Instagram/)).toBeInTheDocument()
    expect(mocks.auth.login).not.toHaveBeenCalled()
  })

  it('signs in on submit, resumes it once and confirms on the page', async () => {
    const { rerender } = await load('cuadra-uy', 'solicitar')
    type(/^Nombre/, 'Taller Mar')
    type(/^Instagram/, '@taller.mar')
    submit()
    expect(mocks.auth.login).toHaveBeenCalledTimes(1)
    expect(mocks.apply).not.toHaveBeenCalled()

    mocks.auth.user = user()
    await act(async () => rerender())
    await waitFor(() => expect(screen.getByText('Recibimos tu solicitud')).toBeInTheDocument())
    expect(mocks.apply).toHaveBeenCalledTimes(1)
    expect(mocks.apply.mock.calls[0][0]).toMatchObject({ name: 'Taller Mar', instagram: '@taller.mar' })
    expect(screen.getByText(/\/comercios\/taller-mar\./)).toBeInTheDocument()
    expect(mocks.push).not.toHaveBeenCalled()
  })

  it('confirms without redirecting for someone already signed in', async () => {
    mocks.auth.user = user()
    await load('cuadra-uy', 'solicitar')
    type(/^Nombre/, 'Taller Mar')
    submit()
    await waitFor(() => expect(screen.getByText('Recibimos tu solicitud')).toBeInTheDocument())
    expect(mocks.auth.login).not.toHaveBeenCalled()
    expect(mocks.push).not.toHaveBeenCalled()
  })

  it('shows the status instead of applying again when the account already has a request', async () => {
    const { rerender } = await load('cuadra-uy', 'solicitar')
    type(/^Nombre/, 'Taller Mar')
    submit()
    mocks.auth.user = user({ dealership: { status: 'pending' } as User['dealership'] })
    await act(async () => rerender())
    expect(screen.getByText(/Cuando esté aprobada/)).toBeInTheDocument()
    expect(mocks.apply).not.toHaveBeenCalled()
  })

  it('does not send a form edited after the login was dismissed', async () => {
    const { rerender } = await load('cuadra-uy', 'solicitar')
    type(/^Nombre/, 'Taller Mar')
    submit()
    type(/^Nombre/, 'Taller Mar de Fondo')
    mocks.auth.user = user()
    await act(async () => rerender())
    expect(mocks.apply).not.toHaveBeenCalled()
    expect(field(/^Nombre/).value).toBe('Taller Mar de Fondo')
  })

  it('does not ask a visitor to sign in for an incomplete form', async () => {
    await load('cuadra-uy', 'solicitar')
    type(/^Nombre/, 'Taller')
    type(/^Instagram/, 'mi taller')
    submit()
    expect(screen.getByText(/Revisá tu Instagram/)).toBeInTheDocument()
    expect(mocks.auth.login).not.toHaveBeenCalled()
  })

  it('keeps submit disabled while the session is still loading', async () => {
    mocks.auth.loading = true
    await load('cuadra-uy', 'solicitar')
    expect(screen.getByRole('button', { name: /Enviá tu solicitud/ })).toBeDisabled()
  })
})

describe('apply page of todomotor-uy', () => {
  it('shows the form to a visitor, then signs in, sends Instagram and confirms', async () => {
    const { rerender } = await load('todomotor-uy', 'solicitar')
    expect(screen.getByText('Datos del negocio')).toBeInTheDocument()
    expect(mocks.auth.login).not.toHaveBeenCalled()
    type(/^Nombre/, 'Autos del Sur')
    type(/^Instagram/, '@autosdelsur')
    submit()
    expect(mocks.auth.login).toHaveBeenCalledTimes(1)

    mocks.auth.user = user()
    await act(async () => rerender())
    await waitFor(() => expect(screen.getByText('Recibimos tu solicitud')).toBeInTheDocument())
    expect(mocks.apply.mock.calls[0][0]).toMatchObject({ name: 'Autos del Sur', instagram: '@autosdelsur' })
    expect(screen.getByText(/\/comercios\/taller-mar\./)).toBeInTheDocument()
    expect(mocks.push).not.toHaveBeenCalled()
  })
})

describe.each(['nauti-uy'] as const)('apply page of %s', (tenant) => {
  it('stays behind RequireAuth', async () => {
    await load(tenant, 'solicitar')
    expect(screen.getByText('Necesitás una cuenta para seguir')).toBeInTheDocument()
    expect(screen.queryByText('Datos del negocio')).not.toBeInTheDocument()
    expect(mocks.auth.login).toHaveBeenCalled()
  })

  it('has no Instagram and still redirects after applying', async () => {
    mocks.auth.user = user()
    await load(tenant, 'solicitar')
    expect(screen.getByText('Datos del negocio')).toBeInTheDocument()
    expect(screen.queryByLabelText(/Instagram/)).not.toBeInTheDocument()
    type(/^Nombre/, 'Autos del Sur')
    submit()
    await waitFor(() => expect(mocks.push).toHaveBeenCalledWith('/clasificados/mis'))
    expect(mocks.apply.mock.calls[0][0]).not.toHaveProperty('instagram')
    expect(screen.queryByText('Recibimos tu solicitud')).not.toBeInTheDocument()
  })
})

const dealership = {
  id: 'd1', slug: 'x', name: 'X', status: 'approved', countryCode: 'uy', createdAt: '', instagram: 'taller.mar',
} as User['dealership']
const save = () => fireEvent.click(screen.getByRole('button', { name: 'Guardá los cambios' }))

describe('panel', () => {
  it('edits Instagram on Cuadra', async () => {
    mocks.auth.user = user({ dealership })
    await load('cuadra-uy', 'panel')
    expect(screen.getByText('Mi perfil')).toBeInTheDocument()
    expect(screen.getByText('mapa: tu perfil de artista')).toBeInTheDocument()
    expect(field(/^Instagram/).value).toBe('taller.mar')
    type(/^Instagram/, '')
    save()
    await waitFor(() => expect(mocks.update).toHaveBeenCalled())
    expect(mocks.update.mock.calls[0][0]).toMatchObject({ instagram: '' })
  })

  it('edits Instagram on TodoMotor', async () => {
    mocks.auth.user = user({ dealership })
    await load('todomotor-uy', 'panel')
    expect(screen.getByText('Mi comercio')).toBeInTheDocument()
    expect(field(/^Instagram/).value).toBe('taller.mar')
    expect(field(/^Instagram/).placeholder).toBe('@tuusuario o https://instagram.com/tuusuario')
    save()
    await waitFor(() => expect(mocks.update).toHaveBeenCalled())
    expect(mocks.update.mock.calls[0][0]).toMatchObject({ instagram: 'taller.mar' })
  })

  it.each(['nauti-uy'] as const)('neither shows nor sends Instagram on %s', async (tenant) => {
    mocks.auth.user = user({ dealership })
    await load(tenant, 'panel')
    expect(screen.getByText('Mi comercio')).toBeInTheDocument()
    expect(screen.getByText('Ver mi vidriera')).toBeInTheDocument()
    expect(screen.getByText('mapa: tu comercio')).toBeInTheDocument()
    expect(screen.queryByLabelText(/Instagram/)).not.toBeInTheDocument()
    save()
    await waitFor(() => expect(mocks.update).toHaveBeenCalled())
    expect(mocks.update.mock.calls[0][0]).not.toHaveProperty('instagram')
  })
})
