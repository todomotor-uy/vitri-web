/**
 * The Google-only login modal, pinned to the markup it had before email
 * sign-in existed. The snapshot was recorded from that version.
 */
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import type { TenantId } from '@/lib/tenant'

vi.mock('@/lib/auth', () => ({
  getStoredToken: () => null,
  storeToken: vi.fn(),
  removeToken: vi.fn(),
  fetchCurrentUser: vi.fn(),
  loginWithGoogle: vi.fn(),
}))

afterEach(() => {
  cleanup()
  vi.unstubAllEnvs()
  document.head.replaceChildren()
})

const TENANTS: TenantId[] = ['todomotor-uy', 'nauti-uy', 'cuadra-uy', 'sora-uy']

describe('Google-only login modal', () => {
  it.each(TENANTS)('is unchanged on %s', async (tenant) => {
    vi.stubEnv('NEXT_PUBLIC_TENANT', tenant)
    vi.resetModules()
    const { default: AuthProvider, useAuth } = await import('./components/AuthProvider')
    function Opener() {
      const { login } = useAuth()
      return <button onClick={login}>abrir</button>
    }
    render(<AuthProvider><Opener /></AuthProvider>)
    await act(async () => { fireEvent.click(screen.getByText('abrir')) })

    expect(screen.getByRole('dialog').parentElement!.outerHTML).toMatchSnapshot()
    expect(screen.queryByRole('tab')).toBeNull()
    expect(document.querySelector('input')).toBeNull()
  })
})
