/** The auth calls carry the analytics id only with analytics on and a cookie present. */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

const api = vi.fn<(url: string, init?: RequestInit) => Promise<Response>>()

beforeEach(() => {
  vi.resetModules()
  api.mockReset()
  api.mockImplementation(async () => Response.json({}))
  vi.stubGlobal('fetch', api)
})

afterEach(() => {
  document.cookie = 'vitri_sid=; max-age=0'
  vi.unstubAllEnvs()
  vi.unstubAllGlobals()
})

async function signInEveryWay(tenant: string) {
  vi.stubEnv('NEXT_PUBLIC_TENANT', tenant)
  vi.stubEnv('NEXT_PUBLIC_ANALYTICS_EVENTS', '')
  const auth = await import('@/lib/auth')
  await auth.registerWithEmail('Ana', 'ana@example.com', 'secret-pass')
  await auth.loginWithEmail('ana@example.com', 'secret-pass')
  await auth.loginWithGoogle('token')
  await auth.requestPasswordReset('ana@example.com')
  return api.mock.calls.map(([, init]) => JSON.parse(String(init!.body)))
}

const PLAIN = [
  { name: 'Ana', email: 'ana@example.com', password: 'secret-pass' },
  { email: 'ana@example.com', password: 'secret-pass' },
  { idToken: 'token' },
  { email: 'ana@example.com' },
]

describe('auth sid', () => {
  it('goes with register, email login and Google', async () => {
    document.cookie = 'vitri_sid=visitor-123'
    const [register, login, google, reset] = PLAIN
    expect(await signInEveryWay('kasat-uy')).toEqual([
      { ...register, sid: 'visitor-123' },
      { ...login, sid: 'visitor-123' },
      { ...google, sid: 'visitor-123' },
      reset,
    ])
  })

  it('is left out without the cookie', async () => {
    expect(await signInEveryWay('kasat-uy')).toEqual(PLAIN)
  })

  it('is left out without analytics, even with a cookie', async () => {
    document.cookie = 'vitri_sid=visitor-123'
    expect(await signInEveryWay('todomotor-uy')).toEqual(PLAIN)
  })
})
