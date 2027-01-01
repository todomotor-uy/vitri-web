/** No measurement tag can read the unsubscribe token on Kasat. */
import { cleanup, render, screen } from '@testing-library/react'
import { act } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { afterEach, describe, expect, it, vi } from 'vitest'
import type { TenantId } from '@/lib/tenant'
import { TAKE_BAJA_TOKEN_EARLY } from './alertas/baja/takeToken'

const OTHERS: TenantId[] = ['todomotor-uy', 'nauti-uy', 'cuadra-uy', 'sora-uy']
let pathname = '/'

vi.mock('next/navigation', async (original) => ({
  ...(await original<typeof import('next/navigation')>()),
  usePathname: () => pathname,
}))
vi.mock('next/font/local', () => ({ default: () => ({ variable: '' }) }))
vi.mock('next/script', () => ({ default: ({ id }: { id: string }) => <i data-testid={id} /> }))
vi.mock('@next/third-parties/google', () => ({ GoogleAnalytics: () => <i data-testid="ga" /> }))
vi.mock('@vercel/analytics/next', () => ({ Analytics: () => null }))
vi.mock('@vercel/speed-insights/next', () => ({ SpeedInsights: () => null }))
vi.mock('./components/ConsentBanner', () => ({ default: () => <i data-testid="banner" /> }))
vi.mock('@/lib/site-settings.server', () => ({ getSiteSettings: async () => ({}) }))

const run = () => new Function(TAKE_BAJA_TOKEN_EARLY)()

afterEach(() => {
  cleanup()
  delete window.__kasatBajaToken
  window.history.replaceState(null, '', '/')
  vi.unstubAllEnvs()
  vi.resetModules()
})

describe('the early script', () => {
  it.each(['/alertas/baja', '/alertas/baja/', '/Alertas/Baja'])('takes the token off %s and keeps it', (path) => {
    window.history.replaceState(null, '', `${path}?utm=1#t=7.sig`)
    run()
    expect(window.location.href).not.toContain('7.sig')
    expect(window.location.pathname + window.location.search).toBe(`${path}?utm=1`)
    expect(window.__kasatBajaToken).toBe('7.sig')
  })

  it.each(['/', '/alertas/baja-otra#t=7.sig', '/oportunidades#alertas', '/alertas/baja'])('leaves %s alone', (url) => {
    window.history.replaceState(null, '', url)
    run()
    expect(window.location.href.endsWith(url)).toBe(true)
    expect(window.__kasatBajaToken).toBeUndefined()
  })

  it('leaves the form able to send it', async () => {
    vi.stubEnv('NEXT_PUBLIC_TENANT', 'kasat-uy')
    const request = vi.fn(async () => Response.json({ ok: true }))
    vi.stubGlobal('fetch', request)
    window.history.replaceState(null, '', '/alertas/baja#t=7.sig')
    run()
    const Page = (await import('./alertas/baja/page')).default
    await act(async () => { render(<Page />) })
    expect(request).not.toHaveBeenCalled()
    await act(async () => { screen.getByRole('button', { name: 'Confirmar la baja' }).click() })
    expect(request).toHaveBeenCalledWith('/api/public/market-alerts/unsubscribe',
      expect.objectContaining({ body: '{"token":"7.sig"}' }))
    expect(window.__kasatBajaToken).toBeUndefined()
    vi.unstubAllGlobals()
  })
})

async function layout(tenant: TenantId) {
  vi.resetModules()
  // Not by NEXT_PUBLIC_TENANT: on Kasat the layout then require()s the tracker,
  // which vitest cannot resolve.
  const actual = await vi.importActual<typeof import('@/lib/tenant')>('@/lib/tenant')
  vi.doMock('@/lib/tenant', () => ({ ...actual, IS_KASAT: tenant === 'kasat-uy' }))
  const RootLayout = (await import('./layout')).default
  // The page's children and providers are not what is looked at.
  const tree = (await RootLayout({ children: null })) as React.ReactElement<{ children: React.ReactNode[] }>
  return [tree.props.children].flat()
}

describe('the layout', () => {
  afterEach(() => vi.doUnmock('@/lib/tenant'))
  const heads = (children: React.ReactNode[]) =>
    children.filter((c): c is React.ReactElement => !!c && (c as React.ReactElement).type === 'head')

  it('puts the script in the head, before the body, on Kasat', async () => {
    const children = await layout('kasat-uy')
    expect(heads(children)).toHaveLength(1)
    expect(renderToStaticMarkup(heads(children)[0])).toContain('__kasatBajaToken')
    const order = children.filter(Boolean).map((c) => (c as React.ReactElement).type)
    expect(order).toEqual(['head', 'body'])
  })

  it.each(OTHERS)('adds nothing on %s', async (tenant) => {
    expect(heads(await layout(tenant))).toHaveLength(0)
  })
})

describe('GA', () => {
  async function analytics(tenant: TenantId, path: string, gaId = 'G-TEST') {
    vi.stubEnv('NEXT_PUBLIC_TENANT', tenant)
    vi.stubEnv('NEXT_PUBLIC_GA_ID', gaId)
    vi.resetModules()
    pathname = path
    const SiteAnalytics = (await import('./components/SiteAnalytics')).default
    render(<SiteAnalytics />)
    return ['ga', 'banner'].filter((id) => screen.queryByTestId(id))
  }

  it('is not loaded on the Kasat unsubscribe page', async () => {
    expect(await analytics('kasat-uy', '/alertas/baja')).toEqual([])
  })

  it('is loaded on other Kasat pages', async () => {
    expect(await analytics('kasat-uy', '/oportunidades')).toEqual(['ga', 'banner'])
  })

  it.each(OTHERS)('is as before on %s', async (tenant) => {
    expect(await analytics(tenant, '/alertas/baja')).toEqual(['ga', 'banner'])
  })

  it('is not loaded anywhere without NEXT_PUBLIC_GA_ID', async () => {
    expect(await analytics('kasat-uy', '/oportunidades', '')).toEqual([])
    expect(screen.queryByTestId('tm-consent-default')).toBeNull()
  })
})
