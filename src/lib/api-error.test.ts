import { describe, expect, it } from 'vitest'
import { ApiError, translateApiError, translateApplicationError } from './api-error'

const CONCURRENCY = 'Alguien más modificó esto mientras trabajabas. Recargá la página.'
const conflict = (message: string, code?: string) => new ApiError(message, 409, code)

describe('translateApiError', () => {
  it('keeps the concurrency message for other 409s', () => {
    expect(translateApiError(conflict('version mismatch'), 'x')).toBe(CONCURRENCY)
    expect(translateApiError(conflict('taken', 'name_taken'), 'x')).toBe(CONCURRENCY)
  })
})

describe('translateApplicationError', () => {
  it.each([
    ['application_pending', /en revisión/],
    ['application_exists', /ya tiene una solicitud/],
    ['name_taken', /nombre ya está en uso/],
    ['slug_taken', /dirección igual/],
  ])('maps the %s code', (code, expected) => {
    expect(translateApplicationError(conflict('backend prose', code), 'x')).toMatch(expected)
  })

  it('recognises the current API messages', () => {
    expect(translateApplicationError(conflict('Ese nombre está reservado, elegí otro'), 'x')).toBe(
      'Ese nombre está reservado. Elegí otro.',
    )
    expect(
      translateApplicationError(conflict('Ya existe una solicitud para esta cuenta, o ese nombre está en uso'), 'x'),
    ).toMatch(/o ese nombre está en uso/)
  })

  it.each([
    ['pq: duplicate key', undefined],
    ['constructor', 'toString'],
  ])('never shows unknown prose (%s)', (message, code) => {
    const shown = translateApplicationError(conflict(message, code), 'x')
    expect(shown).toMatch(/^No pudimos registrar tu solicitud/)
    expect(shown).not.toContain(message)
  })

  it('treats other statuses like translateApiError', () => {
    expect(translateApplicationError(new ApiError('boom', 400), 'x')).toBe('x')
    expect(translateApplicationError(new ApiError('boom', 401), 'x')).toMatch(/sesión/)
  })
})
