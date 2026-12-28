/** Sora has no mailbox of its own: it must not borrow TodoMotor's, and nothing may link to an empty one. */
import { cleanup, render, screen } from '@testing-library/react'
import { renderToStaticMarkup } from 'react-dom/server'
import { afterEach, describe, expect, it, vi } from 'vitest'
import type { TenantId } from '@/lib/tenant'

vi.mock('next/navigation', () => ({ useRouter: () => ({ push: vi.fn() }), usePathname: () => '/' }))
vi.mock('@/lib/site-settings.server', () => ({
  getSiteSettings: async () => ({ modules: ['classifieds', 'storefronts', 'events', 'news'], categories: [] }),
}))
vi.mock('@/lib/blog', () => ({ getLatestBlogPosts: async () => [] }))
vi.mock('@/lib/classifieds-api', () => ({ fetchClassifieds: async () => ({ data: [] }) }))
vi.mock('@/lib/dealerships-api', () => ({ fetchDealerships: async () => ({ data: [] }) }))
vi.mock('@/lib/events', async (original) => ({
  ...(await original<typeof import('@/lib/events')>()),
  fetchEvents: async () => [],
}))
vi.mock('@/app/components/PublishLink', () => ({ default: () => null }))
vi.mock('@/app/components/FeedbackButton', () => ({ default: () => null }))
vi.mock('@/app/components/portal/BrandLogo', () => ({ BrandLogo: () => null }))
vi.mock('@/app/components/sora/SoraSearch', () => ({ default: () => null }))
vi.mock('@/app/components/sora/ServiceCard', () => ({ default: () => null }))

const EMAILS: [TenantId, string][] = [
  ['todomotor-uy', 'contacto@todomotor.uy'],
  ['nauti-uy', 'contacto@cardinalsur.uy'],
  ['cuadra-uy', 'contacto@cuadra.uy'],
  ['kasat-uy', 'hola@kasat.uy'],
]

async function as(tenant: TenantId, override = '') {
  vi.stubEnv('NEXT_PUBLIC_TENANT', tenant)
  vi.stubEnv('NEXT_PUBLIC_CONTACT_EMAIL', override)
  vi.resetModules()
  return (await import('@/lib/tenant')).SITE_CONFIG
}

const html = (node: React.ReactNode) => {
  const el = document.createElement('div')
  el.innerHTML = renderToStaticMarkup(node)
  return el
}
const footer = async () => html(await (await import('./components/portal/PortalFooter')).default())
const privacy = async () => html(await (await import('./privacidad/page')).default())
const soraHome = async () => html(await (await import('./components/sora/SoraHome')).default())
const jsonLd = (el: HTMLElement) => JSON.parse(el.querySelector('script[type="application/ld+json"]')!.textContent!)
const text = (el: HTMLElement) => el.textContent!.replace(/\s+/g, ' ')
const mailtos = (el: HTMLElement) => [...el.querySelectorAll('a[href^="mailto:"]')].map((a) => a.getAttribute('href'))

afterEach(() => {
  cleanup()
  vi.unstubAllEnvs()
})

describe('Sora without a contact email', () => {
  it('has none in its config', async () => {
    expect((await as('sora-uy')).contactEmail).toBeUndefined()
  })

  it('leaves the footer link out', async () => {
    await as('sora-uy')
    const el = await footer()
    expect(mailtos(el)).toEqual([])
    expect(text(el)).not.toMatch(/Escribinos|todomotor/i)
  })

  it('words /privacidad around the feedback form', async () => {
    await as('sora-uy')
    const el = await privacy()
    expect(mailtos(el)).toEqual([])
    expect(text(el)).toContain('Consultas sobre datos personales: con «Enviar comentario», al pie de la página.')
    expect(text(el)).toContain(
      'en cualquier momento. Escribinos con «Enviar comentario», al pie de la página, dejando cómo contactarte, y te respondemos dentro de los plazos que fija la ley.',
    )
    expect(el.innerHTML).not.toMatch(/todomotor|undefined|mailto/i)
  })

  it('has no contactPoint in the JSON-LD', async () => {
    await as('sora-uy')
    const el = await soraHome()
    expect(jsonLd(el)).not.toHaveProperty('contactPoint')
    expect(el.innerHTML).not.toMatch(/contacto@|mailto/)
  })

  it('takes the address from NEXT_PUBLIC_CONTACT_EMAIL once there is one', async () => {
    await as('sora-uy', 'hola@example.com')
    expect(mailtos(await footer())).toEqual(['mailto:hola@example.com'])
    expect(mailtos(await privacy())).toEqual(['mailto:hola@example.com', 'mailto:hola@example.com'])
    expect(jsonLd(await soraHome()).contactPoint.email).toBe('hola@example.com')
  })
})

describe('the other sites keep their address', () => {
  it.each(EMAILS)('%s is %s', async (tenant, email) => {
    expect((await as(tenant)).contactEmail).toBe(email)
  })

  it.each(EMAILS.slice(0, 3))('%s shows it in the footer and /privacidad', async (tenant, email) => {
    await as(tenant)
    expect(mailtos(await footer())).toEqual([`mailto:${email}`])
    const el = await privacy()
    expect(mailtos(el)).toEqual([`mailto:${email}`, `mailto:${email}`])
    expect(text(el)).toContain(`Consultas sobre datos personales: ${email}.`)
    expect(text(el)).toContain(
      `en cualquier momento. Escribinos a ${email} y te respondemos dentro de los plazos que fija la ley.`,
    )
  })

  it('kasat-uy shows it in its footer', async () => {
    await as('kasat-uy')
    const { default: KasatFooter } = await import('./components/kasat/KasatFooter')
    render(<KasatFooter />)
    expect(screen.getByRole('link', { name: 'Escribinos' })).toHaveAttribute('href', 'mailto:hola@kasat.uy')
  })
})
