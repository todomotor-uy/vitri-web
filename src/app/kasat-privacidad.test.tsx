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

const VERCEL_DETAILS =
  'Tu navegador envía a Vercel, como proveedor de medición, la página visitada, el sitio desde el que llegaste, tu ubicación aproximada, datos de tu navegador y dispositivo, y métricas de carga; Vercel distingue las visitas con un hash que cambia todos los días.'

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

  it('describes the data collected, other tools and location', async () => {
    as('kasat-uy')
    const body = text(await page())
    for (const fact of [
      'Los datos de tu cuenta: nombre y email. Si creás la cuenta con contraseña, guardamos un hash de esa contraseña, no la contraseña en sí. Si entrás con Google, guardamos también el identificador de tu cuenta de Google y la dirección de tu foto de perfil. Registramos las fechas de creación y de última actividad de tu cuenta.',
      'Los datos de la propiedad que estimás: ubicación por barrio, tipo, metraje total y construido, dormitorios, si querés vender o alquilar y la moneda.',
      'Datos técnicos de uso del sitio (por ejemplo páginas visitadas, pasos del formulario de estimación, botones mostrados y seleccionados, y datos de rendimiento), para que funcione bien y para medir qué mejorar. Usamos la información que envía tu navegador para distinguir visitas automatizadas y de prueba, y guardamos solo esa marca. Si ocurre un error del servidor, su registro puede incluir esa información de tu navegador durante 30 días.',
      'Otras herramientas de medición y almacenamiento',
      'También usamos Vercel Analytics, para contar visitas y páginas vistas, y Vercel Speed Insights, para medir la velocidad de carga real. Ninguna de las dos herramientas usa cookies.',
      'Si iniciás sesión, guardamos en el almacenamiento local de tu navegador un identificador para mantenerla abierta; se borra al cerrar sesión. Ese identificador no se elimina solo borrando las cookies: para borrarlo, cerrá sesión o eliminá los datos del sitio kasat.uy desde tu navegador.',
      'Montevideo, Uruguay',
    ]) {
      expect(body).toContain(fact)
    }
    expect(body).not.toMatch(/tipo de navegador|responsable/i)
    const vercel = screen.getByText(/También usamos Vercel Analytics/)
    expect(vercel.nextElementSibling?.tagName).toBe('P')
    expect(vercel.nextElementSibling?.textContent?.replace(/\s+/g, ' ').trim()).toBe(VERCEL_DETAILS)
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
    expect(body).not.toContain(VERCEL_DETAILS)
  })
})
