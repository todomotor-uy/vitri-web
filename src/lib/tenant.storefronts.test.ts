import { afterEach, describe, expect, it, vi } from 'vitest'
import type { TenantId } from '@/lib/tenant'

async function load(tenant: TenantId) {
  vi.stubEnv('NEXT_PUBLIC_TENANT', tenant)
  vi.resetModules()
  return import('@/lib/tenant')
}

afterEach(() => vi.unstubAllEnvs())

// The text that was hard-coded in the apply form and the panel before it moved
// into the tenant config. TodoMotor and Cardinal Sur must keep it byte for byte.
const BEFORE = {
  formSectionTitle: 'Datos del negocio',
  hoursPlaceholder: 'Lun a vie de 9 a 18, sáb de 9 a 13',
  pendingReviewTitle: 'Tu solicitud está en revisión',
  pendingReviewBody: 'Te avisamos en cuanto la revisemos.',
  noAccountTitle: 'Todavía no tenés un comercio',
  noAccountBody: 'Registrate y revisamos tu solicitud a mano.',
  noAccountCta: 'Registrá tu comercio',
  panelTitle: 'Mi comercio',
  viewStorefront: 'Ver mi vidriera',
  storefrontUrlLabel: 'Dirección de tu vidriera:',
  coverHint: 'Una foto ancha: tu local, tu flota, tu equipo. Se ve en 3:1.',
  pagePlaceholder: 'Contá quiénes son, qué ofrecen, cómo trabajan… Podés agregar títulos, fotos y videos.',
}

describe.each(['todomotor-uy', 'nauti-uy'] as const)('storefront config of %s', (tenant) => {
  it('keeps the text it had', async () => {
    const { SITE_CONFIG, BIZ } = await load(tenant)
    expect(SITE_CONFIG.copy.storefronts).toMatchObject(BEFORE)
    // The panel's map subject was "tu comercio".
    expect(`tu ${BIZ.account}`).toBe('tu comercio')
  })
})

describe('storefront config of todomotor-uy', () => {
  it('opens the apply form and shows Instagram', async () => {
    const { SITE_CONFIG } = await load('todomotor-uy')
    expect(SITE_CONFIG.features.openStorefrontApply).toBe(true)
    expect(SITE_CONFIG.features.instagram).toBe(true)
  })

  it('has the text both need and promises no email', async () => {
    const { SITE_CONFIG } = await load('todomotor-uy')
    const copy = SITE_CONFIG.copy.storefronts
    expect(copy.receivedTitle).toBe('Recibimos tu solicitud')
    expect(copy.receivedBody).toContain('a mano')
    expect(copy.receivedBody).toContain('/comercios/{slug}')
    expect(copy.receivedBody).not.toMatch(/mail|correo|avisamos/i)
    expect(copy.instagramLabel).toBe('Instagram')
    expect(copy.instagramPlaceholder).toBe('@tuusuario o https://instagram.com/tuusuario')
  })
})

describe('storefront config of nauti-uy', () => {
  it('keeps the apply flow and Instagram off', async () => {
    const { SITE_CONFIG } = await load('nauti-uy')
    expect(SITE_CONFIG.features.openStorefrontApply).toBe(false)
    expect(SITE_CONFIG.features.instagram).toBe(false)
  })
})

describe('storefront config of sora-uy', () => {
  it('opens the apply form and shows Instagram', async () => {
    const { SITE_CONFIG } = await load('sora-uy')
    expect(SITE_CONFIG.features.openStorefrontApply).toBe(true)
    expect(SITE_CONFIG.features.instagram).toBe(true)
  })
})

describe('storefront config of cuadra-uy', () => {
  it('opens the apply form and shows Instagram', async () => {
    const { SITE_CONFIG } = await load('cuadra-uy')
    expect(SITE_CONFIG.features.openStorefrontApply).toBe(true)
    expect(SITE_CONFIG.features.instagram).toBe(true)
  })

  it('speaks of an artist profile and promises no email', async () => {
    const { SITE_CONFIG } = await load('cuadra-uy')
    const copy = SITE_CONFIG.copy.storefronts
    expect(copy.formSectionTitle).toBe('Datos del perfil')
    expect(copy.panelTitle).toBe('Mi perfil')
    expect(copy.receivedTitle).toBe('Recibimos tu solicitud')
    expect(copy.receivedBody).toContain('/comercios/{slug}')
    expect(`${copy.receivedBody} ${copy.pendingReviewBody}`).not.toMatch(/mail|correo|avisamos/i)
  })
})
