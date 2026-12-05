import { cleanup, render, screen } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import type { User } from '@/lib/auth'
import type { SiteSettings } from '@/lib/site-settings'
import SiteSettingsProvider from './SiteSettingsProvider'
import PublishLink from './PublishLink'

let currentUser: User | null = null
vi.mock('./AuthProvider', () => ({ useAuth: () => ({ user: currentUser }) }))

const base: SiteSettings = { modules: ['classifieds'], categories: [], verifiedSellersOnly: false }

function renderLink(settings: SiteSettings) {
  render(
    <SiteSettingsProvider settings={settings}>
      <PublishLink join="Sumate">Publicar</PublishLink>
    </SiteSettingsProvider>,
  )
  return screen.getByRole('link')
}

const user = (extra: Partial<User>): User =>
  ({ id: 'u1', email: 'a@b.c', name: 'A', avatarUrl: null, createdAt: '', updatedAt: '', ...extra }) as User

afterEach(() => {
  cleanup()
  currentUser = null
})

describe('PublishLink', () => {
  it('leads anyone to the form on an open site', () => {
    const link = renderLink(base)
    expect(link.textContent).toBe('Publicar')
    expect(link.getAttribute('href')).toBe('/clasificados/nuevo')
  })

  it('invites visitors to apply on a verified-sellers site', () => {
    const link = renderLink({ ...base, verifiedSellersOnly: true })
    expect(link.textContent).toBe('Sumate')
    expect(link.getAttribute('href')).toBe('/comercios/solicitar')
  })

  it('invites accounts without an approved storefront to apply', () => {
    currentUser = user({ dealership: { status: 'pending' } as User['dealership'] })
    expect(renderLink({ ...base, verifiedSellersOnly: true }).textContent).toBe('Sumate')
  })

  it('lets approved sellers and admins publish', () => {
    currentUser = user({ dealership: { status: 'approved' } as User['dealership'] })
    expect(renderLink({ ...base, verifiedSellersOnly: true }).textContent).toBe('Publicar')
    cleanup()
    currentUser = user({ role: 'admin' })
    expect(renderLink({ ...base, verifiedSellersOnly: true }).textContent).toBe('Publicar')
  })
})
