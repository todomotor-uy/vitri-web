/** /privacidad: Kasat's own text on its build, the shared one everywhere else. */
import { cleanup, render, screen } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import type { TenantId } from '@/lib/tenant'

const OTHERS: TenantId[] = ['todomotor-uy', 'nauti-uy', 'cuadra-uy', 'sora-uy']

function as(tenant: TenantId) {
  vi.stubEnv('NEXT_PUBLIC_TENANT', tenant)
  vi.stubGlobal('fetch', vi.fn().mockRejectedValue(new TypeError('offline')))
  vi.resetModules()
}

async function page() {
  const { default: Page } = await import('./privacidad/page')
  return render(await Page()).container
}

const text = (el: HTMLElement) => el.textContent!.replace(/\s+/g, ' ')

afterEach(() => {
  cleanup()
  vi.unstubAllEnvs()
  vi.unstubAllGlobals()
})

describe('/privacidad on Kasat', () => {
  it('discloses the measurement cookie and the contact', async () => {
    as('kasat-uy')
    const body = text(await page())
    for (const fact of [
      'una cookie propia llamada vitri_sid',
      'no se crea solo por visitar páginas',
      'identificador aleatorio',
      'Se vincula a la creación de la cuenta y a los inicios de sesión.',
      'Dura 30 días.',
      'solo un hash con clave del identificador, sin dirección IP',
      'Los eventos de medición se conservan 30 días.',
      'No se usa para publicidad.',
      'eliminá las cookies del sitio kasat.uy',
      'Última actualización: 31 de diciembre de 2026',
    ]) {
      expect(body).toContain(fact)
    }
    for (const link of screen.getAllByRole('link')) expect(link).toHaveAttribute('href', 'mailto:hola@kasat.uy')
  })

  it('carries nothing of the shared text or of features Kasat lacks', async () => {
    as('kasat-uy')
    expect(text(await page())).not.toMatch(
      /TodoMotor|Cuadra|Cardinal|Sora|vehículo|tm_consent|Instagram|alertas|búsquedas guardadas|BAJA|publicás|publicar tus|inmobiliaria|teléfono|\$/i,
    )
  })

  it('is linked from the footer', async () => {
    as('kasat-uy')
    const { default: KasatFooter } = await import('./components/kasat/KasatFooter')
    render(<KasatFooter />)
    expect(screen.getByRole('link', { name: 'Privacidad' })).toHaveAttribute('href', '/privacidad')
  })

  it('is no longer rewritten away, and is in the sitemap', async () => {
    as('kasat-uy')
    const { default: config } = await import('../../next.config')
    const rewrites = (await config.rewrites!()) as { beforeFiles: { source: string }[] }
    expect(rewrites.beforeFiles.map((r) => r.source)).not.toContain('/privacidad')
    const { default: sitemap } = await import('./sitemap')
    expect((await sitemap()).map((e) => e.url)).toContainEqual(expect.stringMatching(/\/privacidad$/))
  })
})

describe('/privacidad on the other sites', () => {
  it.each(OTHERS)('%s keeps the shared text', async (tenant) => {
    as(tenant)
    const body = text(await page())
    expect(body).toContain('Esta política explica qué datos recogemos en')
    expect(body).toContain('tm_consent')
    expect(body).not.toContain('vitri_sid')
    expect(body).not.toContain('kasat')
  })
})
