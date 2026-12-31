import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

const reportError = vi.hoisted(() => vi.fn())
vi.mock('@/lib/feedback-api', () => ({ reportError }))

type Diagnostics = typeof import('./dom-diagnostics')
let d: Diagnostics

const FIREFOX = 'Node.removeChild: The node to be removed is not a child of this node'
const domError = (message = FIREFOX) => new DOMException(message, 'NotFoundError')
const html = document.documentElement
const detail = () => JSON.parse(reportError.mock.calls[0][0].detail)

beforeEach(async () => {
  vi.resetModules()
  reportError.mockReset()
  reportError.mockResolvedValue(undefined)
  html.lang = 'es'
  html.className = ''
  window.history.replaceState(null, '', '/vehiculos')
  d = await import('./dom-diagnostics')
})
afterEach(() => vi.restoreAllMocks())

describe('translation', () => {
  it('untranslated page', () => {
    d.reportDomError(domError())
    expect(detail()).toMatchObject({ translated: false, translatedClass: false, langChanged: false, lang: 'es' })
  })

  it.each(['translated-ltr', 'translated-rtl'])('translated page (%s)', (name) => {
    html.className = name
    d.reportDomError(domError())
    expect(detail()).toMatchObject({ translated: true, translatedClass: true })
  })

  it('changed lang, kept as a short code', () => {
    html.lang = 'en-US'
    d.reportDomError(domError())
    expect(detail()).toMatchObject({ translated: true, translatedClass: false, langChanged: true, lang: 'en' })
  })
})

it.each([
  ['Mozilla/5.0 (Macintosh; Intel Mac OS X 10.15; rv:133.0) Gecko/20100101 Firefox/133.0', 'Firefox'],
  ['Mozilla/5.0 (Windows NT 10.0) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0 Safari/537.36', 'Chrome'],
  ['Mozilla/5.0 (Macintosh) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Safari/605.1.15', 'Safari'],
  ['Mozilla/5.0 (Windows NT 10.0) AppleWebKit/537.36 Chrome/131.0 Safari/537.36 Edg/131.0', 'Edge'],
  ['Mozilla/5.0 (Windows NT 10.0) AppleWebKit/537.36 Chrome/131.0 Safari/537.36 OPR/115.0', 'Opera'],
  ['curl/8.0', 'other'],
])('browser family of %s', (ua, family) => {
  expect(d.browserFamily(ua)).toBe(family)
})

describe('privacy', () => {
  it('drops query and hash', () => {
    window.history.replaceState(null, '', '/vehiculos?q=ana@example.com#x')
    d.reportDomError(domError())
    expect(reportError.mock.calls[0][0].page).toBe('/vehiculos')
    expect(detail().route).toBe('/vehiculos')
    expect(d.sanitizeRoute('/a?b=1#c')).toBe('/a')
  })

  it.each([
    ['/clasificados/3f2b8c1e-9a4d-4e2f-8b1a-0c9d8e7f6a5b/editar', '/clasificados/:uuid/editar'],
    ['/invitacion/abc123', '/invitacion/:token'],
    ['/x/eyJhbGciOiJIUzI1NiJ9abcDEF', '/x/:token'],
    ['/x/65a1f0c2b4d3e2a1f0c2b4d3', '/x/:id'],
    ['/x/ana%40example.com', '/x/:email'],
    ['/vehiculo/toyota-corolla-cross-hybrid-2025', '/vehiculo/toyota-corolla-cross-hybrid-2025'],
  ])('route %s', (path, expected) => {
    expect(d.sanitizeRoute(path)).toBe(expected)
  })

  it('redacts URLs, emails and UUIDs in the message', () => {
    d.reportDomError(domError('removeChild https://a.uy/p?t=1 ana@example.com 3f2b8c1e-9a4d-4e2f-8b1a-0c9d8e7f6a5b'))
    expect(reportError.mock.calls[0][0].message).toBe('NotFoundError: removeChild [url] [email] [uuid]')
  })

  it('keeps component names only from the stack', () => {
    const chrome = '\n    at span\n    at VehicleList (https://todomotor.uy/_next/a.js?dpl=1:2:3)\n    at https://todomotor.uy/b.js:1:1'
    expect(d.componentNames(chrome)).toEqual(['span', 'VehicleList'])
    const firefox = 'div@unknown:0:0\nVehicleList@https://todomotor.uy/a.js:2:3\n@https://x/y.js:1:1'
    expect(d.componentNames(firefox)).toEqual(['div', 'VehicleList'])
    expect(d.componentNames('    at div\n'.repeat(40))).toHaveLength(15)
  })
})

describe('gating', () => {
  it('matches removeChild, insertBefore and Safari by its stack', () => {
    expect(d.isDomMutationError(domError("Failed to execute 'insertBefore' on 'Node'"))).toBe(true)
    const safari = { name: 'NotFoundError', message: 'The object can not be found here.', stack: 'removeChild@[native code]' }
    expect(d.isDomMutationError(safari)).toBe(true)
  })

  it('ignores unrelated errors', () => {
    for (const e of [new Error(FIREFOX), new DOMException('Requested device not found', 'NotFoundError'), 'removeChild', null]) {
      expect(d.reportDomError(e)).toBe(false)
    }
    expect(reportError).not.toHaveBeenCalled()
  })

  it('sends each error once and at most three per page load', () => {
    const error = domError()
    expect(d.reportDomError(error)).toBe(true)
    expect(d.reportDomError(error)).toBe(true)
    expect(d.reportDomError(domError())).toBe(true)
    expect(reportError).toHaveBeenCalledTimes(1)
    for (const path of ['/a', '/b', '/c', '/d']) {
      window.history.replaceState(null, '', path)
      d.reportDomError(domError())
    }
    expect(reportError).toHaveBeenCalledTimes(3)
  })

  it('swallows a reporting failure', async () => {
    reportError.mockRejectedValueOnce(new Error('offline'))
    expect(() => d.reportDomError(domError())).not.toThrow()
    await Promise.resolve()

    window.history.replaceState(null, '', '/other')
    reportError.mockImplementationOnce(() => { throw new Error('broken') })
    // Not handled, so the caller's generic report still runs.
    expect(d.reportDomError(domError())).toBe(false)
  })
})
