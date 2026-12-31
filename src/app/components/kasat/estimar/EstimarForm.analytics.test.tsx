/** The funnel events of /estimar and the barrio pages' CTA. */
import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { StrictMode } from 'react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

const api = vi.fn<(url: string, init?: RequestInit) => Promise<Response>>()
let preview: () => Response

beforeEach(() => {
  vi.stubEnv('NEXT_PUBLIC_TENANT', 'kasat-uy')
  vi.stubEnv('NEXT_PUBLIC_API_URL', 'http://api.test')
  vi.stubEnv('NEXT_PUBLIC_ANALYTICS_EVENTS', '')
  vi.resetModules()
  preview = () => Response.json({ point: 100, point_label: 'US$ 100' })
  api.mockReset()
  api.mockImplementation(async (url) => (url.startsWith('/api/kasat/') ? preview() : new Response(null, { status: 204 })))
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
const names = () => events().map((b) => b.event)

async function form(initialArea = '') {
  const { default: EstimarForm } = await import('./EstimarForm')
  render(<EstimarForm groups={[]} initialArea={initialArea} />)
}
const submit = () => fireEvent.click(screen.getByRole('button', { name: 'Ver mi estimación' }))

describe('/estimar events', () => {
  it('starts on the first focus, once, and only then has a cookie', async () => {
    await form()
    expect(document.cookie).not.toContain('vitri_sid')
    fireEvent.focus(screen.getByLabelText('Barrio'))
    fireEvent.focus(screen.getByLabelText('Superficie'))
    expect(names().filter((n) => n === 'estimate_form_started')).toHaveLength(1)
    expect(document.cookie).toContain('vitri_sid=')
    expect(events().at(-1).sid).toBeTruthy()
  })

  it('reports the submission and the result shown', async () => {
    await form('50')
    submit()
    await screen.findByText('US$ 100')
    const sid = document.cookie.split('vitri_sid=')[1]
    expect(events().filter((b) => /_(started|submitted|result_viewed)$/.test(b.event))).toEqual([
      { event: 'estimate_form_started', sid },
      { event: 'estimate_form_submitted', sid },
      { event: 'estimate_result_viewed', sid },
    ])
  })

  it('does not report a submission that fails validation', async () => {
    await form()
    submit()
    expect(names()).toContain('estimate_validation_error')
    expect(names()).not.toContain('estimate_form_submitted')
  })

  it('reports no result when the request is refused', async () => {
    preview = () => Response.json({ detail: 'no' }, { status: 422 })
    await form('50')
    submit()
    await screen.findByRole('alert')
    expect(names()).toContain('estimate_form_submitted')
    expect(names()).not.toContain('estimate_result_viewed')
  })
})

describe('barrio_estimate CTA', () => {
  async function links() {
    const { default: EstimateCtaLink } = await import('../barrios/EstimateCtaLink')
    render(
      <StrictMode>
        <EstimateCtaLink href="/estimar?barrio=pocitos" countShown>
          top
        </EstimateCtaLink>
        <EstimateCtaLink href="/estimar?barrio=pocitos">bottom</EstimateCtaLink>
      </StrictMode>,
    )
  }

  it('is shown once per page and counts every click, without a cookie', async () => {
    await links()
    fireEvent.click(screen.getByText('top'))
    fireEvent.click(screen.getByText('bottom'))
    expect(events()).toEqual([
      { event: 'cta_shown', cta: 'barrio_estimate' },
      { event: 'cta_clicked', cta: 'barrio_estimate' },
      { event: 'cta_clicked', cta: 'barrio_estimate' },
    ])
    expect(document.cookie).not.toContain('vitri_sid')
  })

  it('does nothing without analytics', async () => {
    vi.stubEnv('NEXT_PUBLIC_TENANT', 'todomotor-uy')
    await links()
    fireEvent.click(screen.getByText('top'))
    expect(api).not.toHaveBeenCalled()
  })
})
