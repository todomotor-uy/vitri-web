import { act, cleanup, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import type { AuthMethod } from '@/lib/site-settings'
import type { TenantId } from '@/lib/tenant'

vi.mock('@/lib/auth', () => ({
  getStoredToken: () => null,
  storeToken: vi.fn(),
  removeToken: vi.fn(),
  fetchCurrentUser: vi.fn(),
  loginWithGoogle: vi.fn(),
}))
vi.mock('next/navigation', () => ({ useRouter: () => ({ push: vi.fn(), back: vi.fn() }) }))
vi.mock('./components/map/MapPicker', () => ({ default: () => null }))

afterEach(() => {
  cleanup()
  vi.unstubAllEnvs()
  document.head.replaceChildren()
})

/** The request form under the real AuthProvider, for a visitor without a session. */
async function visit(tenant: TenantId, authMethods: AuthMethod[]) {
  vi.stubEnv('NEXT_PUBLIC_TENANT', tenant)
  vi.resetModules()
  const { default: AuthProvider } = await import('./components/AuthProvider')
  const { default: SiteSettingsProvider } = await import('./components/SiteSettingsProvider')
  const { FALLBACK_SETTINGS } = await import('@/lib/site-settings')
  const { default: Page } = await import('./comercios/solicitar/page')
  await act(async () => {
    render(
      <SiteSettingsProvider settings={{ ...FALLBACK_SETTINGS, authMethods }}>
        <AuthProvider>
          <Page />
        </AuthProvider>
      </SiteSettingsProvider>,
    )
  })
}

const dismiss = () => act(async () => void fireEvent.click(screen.getByRole('button', { name: 'Cancelar' })))

describe.each([
  ['Google only', ['google'], 'Usá tu cuenta de Google para gestionar tu inmobiliaria'],
  ['email and Google', ['google', 'email'], 'Ingresá a tu cuenta para gestionar tu inmobiliaria'],
] as const)('a logged-out kasat-uy applicant, %s', (_, methods, prompt) => {
  it('is asked to sign in for the inmobiliaria, in the modal and behind it', async () => {
    await visit('kasat-uy', [...methods])
    expect(screen.getByRole('dialog')).toHaveTextContent(prompt)
    expect(document.body.textContent).not.toMatch(/comentar/)

    await dismiss()
    expect(screen.queryByRole('dialog')).toBeNull()
    expect(screen.getByText('Iniciá sesión y volvés justo a esta página.')).toBeInTheDocument()
    expect(document.body.textContent).not.toMatch(/Google/)
  })
})

describe('other sites', () => {
  // nauti-uy is the other site whose form sits behind RequireAuth.
  it('nauti-uy keeps its modal and fallback text', async () => {
    await visit('nauti-uy', ['google', 'email'])
    expect(screen.getByRole('dialog')).toHaveTextContent('Ingresá a tu cuenta para comentar y publicar')
    await dismiss()
    expect(screen.getByText('Iniciá sesión con Google y volvés justo a esta página.')).toBeInTheDocument()
  })
})
