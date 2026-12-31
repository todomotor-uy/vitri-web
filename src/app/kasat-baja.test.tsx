/** /alertas/baja: the unsubscribe page, on Kasat only. */
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react'
import { StrictMode } from 'react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import type { TenantId } from '@/lib/tenant'

const OTHERS: TenantId[] = ['todomotor-uy', 'nauti-uy', 'cuadra-uy', 'sora-uy']
const request = vi.fn()

async function load(tenant: TenantId) {
  vi.stubEnv('NEXT_PUBLIC_TENANT', tenant)
  vi.resetModules()
  return (await import('./alertas/baja/page')).default
}

async function open(url: string) {
  window.history.replaceState(null, '', url)
  const Page = await load('kasat-uy')
  await act(async () => {
    render(<StrictMode><Page /></StrictMode>)
  })
}

const confirm = () => act(async () => { fireEvent.click(screen.getByRole('button')) })
const status = () => screen.getByRole('status').textContent

beforeEach(() => {
  request.mockReset().mockImplementation(async () => Response.json({ ok: true }))
  vi.stubGlobal('fetch', request)
})

afterEach(() => {
  cleanup()
  vi.unstubAllEnvs()
  vi.unstubAllGlobals()
})

describe('/alertas/baja on Kasat', () => {
  it('sends nothing on opening and takes the token out of the address bar', async () => {
    await open('/alertas/baja#t=7.sig')
    expect(screen.getByRole('button', { name: 'Confirmar la baja' })).toBeEnabled()
    expect(window.location.hash).toBe('')
    expect(request).not.toHaveBeenCalled()
  })

  it('POSTs the token once confirmed and says so', async () => {
    await open('/alertas/baja#t=7.sig')
    await confirm()
    expect(request).toHaveBeenCalledTimes(1)
    expect(request).toHaveBeenCalledWith('/api/public/market-alerts/unsubscribe', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: '{"token":"7.sig"}',
    })
    expect(status()).toContain('Listo, registramos tu pedido')
    expect(screen.queryByRole('button')).toBeNull()
  })

  it.each([
    ['a 503', async () => Response.json({ detail: 'x' }, { status: 503 }), 'No pudimos darte de baja'],
    ['a network error', async () => { throw new TypeError('offline') }, 'No pudimos darte de baja'],
    ['an answer that is not ok', async () => new Response('<html>'), 'No pudimos darte de baja'],
    ['a 429', async () => Response.json({}, { status: 429 }), 'demasiadas solicitudes'],
  ])('reports %s and lets the reader retry', async (_name, reply, message) => {
    request.mockImplementationOnce(reply)
    await open('/alertas/baja#t=7.sig')
    await confirm()
    expect(status()).toContain(message)
    await confirm()
    expect(status()).toContain('Listo')
    expect(request).toHaveBeenCalledTimes(2)
  })

  it.each(['/alertas/baja', '/alertas/baja#t=', '/alertas/baja?t=7.sig'])('offers nothing to send for %s', async (url) => {
    await open(url)
    expect(status()).toContain('Este enlace está incompleto')
    expect(screen.queryByRole('button')).toBeNull()
  })
})

describe.each(OTHERS)('/alertas/baja on %s', (tenant) => {
  it('is not found', async () => {
    const Page = await load(tenant)
    expect(() => Page()).toThrow(expect.objectContaining({ digest: expect.stringContaining('404') }))
  })
})
