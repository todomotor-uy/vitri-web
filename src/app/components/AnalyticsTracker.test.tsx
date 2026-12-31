/** page_view on navigation, and what the /estimar form sends. */
import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { StrictMode } from 'react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

let pathname = '/'
vi.mock('next/navigation', () => ({ usePathname: () => pathname }))

const api = vi.fn<(url: string, init?: RequestInit) => Promise<Response>>()

beforeEach(() => {
  vi.stubEnv('NEXT_PUBLIC_TENANT', 'kasat-uy')
  vi.stubEnv('NEXT_PUBLIC_API_URL', 'http://api.test')
  vi.resetModules()
  api.mockReset()
  api.mockImplementation(async () => new Response(null, { status: 204 }))
  vi.stubGlobal('fetch', api)
})

afterEach(() => {
  cleanup()
  document.cookie = 'vitri_sid=; max-age=0'
  vi.unstubAllEnvs()
  vi.unstubAllGlobals()
})

const events = () =>
  api.mock.calls.filter(([url]) => url.endsWith('/api/events')).map(([, init]) => JSON.parse(String(init!.body)))

describe('AnalyticsTracker', () => {
  it('sends once per pathname change, also under StrictMode', async () => {
    const { default: Tracker } = await import('./AnalyticsTracker')
    const tree = () => (
      <StrictMode>
        <Tracker />
      </StrictMode>
    )
    pathname = '/'
    const { rerender } = render(tree())
    const go = (to: string) => {
      pathname = to
      rerender(tree())
    }
    go('/') // a query- or hash-only change keeps the pathname
    go('/estimar')
    go('/padrones')
    go('/estimar')
    expect(events()).toEqual(['/', '/estimar', '/estimar'].map((path) => ({ event: 'page_view', path })))
  })
})

describe('/estimar form', () => {
  async function open() {
    const { default: Form } = await import('./kasat/estimar/EstimarForm')
    render(<Form groups={[]} />)
  }
  const type = (label: string, value: string) => fireEvent.change(screen.getByLabelText(label), { target: { value } })
  const submit = () => fireEvent.click(screen.getByRole('button', { name: 'Ver mi estimación' }))
  const formViewed = { event: 'estimate_step_viewed', step: 1, step_name: 'form', last_field: null }
  const sid = expect.any(String)
  const started = { event: 'estimate_form_started', sid }

  it('reports the form, its first use and a missing area, never values', async () => {
    await open()
    expect(events()).toEqual([formViewed])
    type('Dormitorios', '2')
    type('Dormitorios', '3')
    submit()
    submit()
    expect(events()).toEqual([
      formViewed,
      started,
      { event: 'estimate_validation_error', error_type: 'required', field: 'area_total_m2', step: 1, sid },
    ])
  })

  it('reports a 422 by field name', async () => {
    api.mockImplementation(async (url) =>
      url.endsWith('/api/events')
        ? new Response(null, { status: 204 })
        : Response.json({ detail: [{ loc: ['body', 'bedrooms'], msg: 'Mal.' }] }, { status: 422 }),
    )
    await open()
    type('Superficie', '60')
    submit()
    await screen.findByRole('alert')
    expect(events().at(-1)).toEqual({ event: 'estimate_validation_error', error_type: 'server_422', field: 'bedrooms', step: 1, sid: expect.any(String) })
  })

  it('reports the result with the last field used', async () => {
    api.mockImplementation(async (url) =>
      url.endsWith('/api/events') ? new Response(null, { status: 204 }) : Response.json({ point: null }),
    )
    await open()
    type('Superficie', '60')
    submit()
    await screen.findByRole('heading', { name: 'Tu estimación' })
    expect(events()).toEqual([
      formViewed,
      started,
      { event: 'estimate_form_submitted', sid },
      { event: 'estimate_step_viewed', step: 3, step_name: 'result', last_field: 'area_total_m2', sid },
      { event: 'estimate_result_viewed', sid },
    ])
  })
})
