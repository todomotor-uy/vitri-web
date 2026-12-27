import { describe, expect, it } from 'vitest'
import { linkPublishToJoin } from './blog-links'

const a = (href: string) => `<p><a target="_blank" href="${href}" rel="noopener">Publicá tus obras en Cuadra</a></p>`

describe('linkPublishToJoin', () => {
  it.each([
    ['https://cuadra.uy/clasificados/nuevo', 'https://cuadra.uy/comercios/solicitar'],
    ['https://www.cuadra.uy/clasificados/nuevo/', 'https://www.cuadra.uy/comercios/solicitar'],
    ['/clasificados/nuevo', '/comercios/solicitar'],
    ['/clasificados/nuevo?utm_source=blog&amp;x=1', '/comercios/solicitar?utm_source=blog&amp;x=1'],
    ['/clasificados/nuevo#top', '/comercios/solicitar#top'],
  ])('rewrites %s', (from, to) => {
    expect(linkPublishToJoin(a(from))).toBe(a(to))
  })

  it.each([
    '/clasificados',
    '/clasificados/nuevos',
    '/clasificados/nuevo/otro',
    'https://todomotor.uy/clasificados/nuevo',
    'https://cuadra.uy.example.com/clasificados/nuevo',
    'https://example.com/?to=/clasificados/nuevo',
  ])('leaves %s alone', (href) => {
    expect(linkPublishToJoin(a(href))).toBe(a(href))
  })

  it('leaves text and other attributes alone, and rewrites every link', () => {
    const text = '<p>https://cuadra.uy/clasificados/nuevo <span data-href="/clasificados/nuevo">x</span></p>'
    expect(linkPublishToJoin(text)).toBe(text)
    expect(linkPublishToJoin(a('/clasificados/nuevo') + a('/clasificados/nuevo'))).toBe(
      a('/comercios/solicitar') + a('/comercios/solicitar'),
    )
  })
})
