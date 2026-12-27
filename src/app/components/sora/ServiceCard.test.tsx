import { cleanup, render, screen, within } from '@testing-library/react'
import { afterEach, describe, expect, it } from 'vitest'
import ServiceCard from './ServiceCard'
import type { DirectoryBusiness } from '@/lib/sora/directory'

afterEach(cleanup)

const business: DirectoryBusiness = {
  id: '1',
  slug: 'ambar',
  name: 'Ámbar',
  locality: 'Pocitos',
  department: 'Montevideo',
  categories: ['Depilación', 'Estética', 'Masajes', 'Peluquería', 'Uñas'],
  modalities: ['at_home', 'in_person', 'online'],
  offeringCount: 7,
  minPrice: 500,
  currency: 'UYU',
}

const items = (name: string) =>
  within(screen.getByRole('list', { name })).getAllByRole('listitem').map((li) => li.textContent)

describe('ServiceCard', () => {
  it('shows every category and modality, the starting price and both actions', () => {
    render(<ServiceCard business={business} />)
    expect(items('Categorías')).toEqual(business.categories)
    expect(items('Modalidades')).toEqual(['A domicilio', 'En local', 'Online'])
    expect(screen.getByText(/7 servicios/)).toBeTruthy()
    expect(screen.getByText(/^Desde .*500/)).toBeTruthy()
    expect(screen.getByRole('link', { name: 'Ver perfil' }).getAttribute('href')).toBe('/comercios/ambar')
    expect(screen.getByRole('link', { name: 'Reservar' }).getAttribute('href')).toBe('/comercios/ambar/reservar')
  })

  it('shows no price without minPrice', () => {
    render(<ServiceCard business={{ ...business, minPrice: undefined, currency: undefined }} />)
    expect(screen.queryByText(/Desde/)).toBeNull()
  })
})
