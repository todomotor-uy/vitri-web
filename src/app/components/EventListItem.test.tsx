import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it } from 'vitest'
import type { SiteEvent } from '@/types/event'
import EventListItem from './EventListItem'

const base: SiteEvent = {
  id: 'e', slug: 'feria', title: 'Feria', startsAt: '2026-12-12T00:00:00Z', allDay: true, tags: [], status: 'published',
}
const multi: SiteEvent = { ...base, endsAt: '2026-12-15T00:00:00Z' }

// The markup before the `range` prop existed (badge shows the start day only).
const legacy = (e: SiteEvent) =>
  `<a class="ev-item" href="/eventos/${e.slug}"><div class="ev-item__date" aria-hidden="true"><span class="ev-item__day">12</span><span class="ev-item__mon">Dic</span></div>` +
  `<div class="ev-item__body"><h3 class="ev-item__title">Feria</h3><p class="ev-item__meta"><svg`
const metaAfter = (html: string) => html.slice(html.indexOf('</svg>'), html.indexOf('</p>'))

describe('EventListItem range', () => {
  it('range=false (default) renders the legacy badge for single and multi-day events', () => {
    for (const e of [base, multi]) {
      const html = renderToStaticMarkup(<EventListItem event={e} />)
      expect(html.startsWith(legacy(e))).toBe(true)
      expect(renderToStaticMarkup(<EventListItem event={e} range={false} />)).toBe(html)
    }
  })
  it('range=true on a single-day event only adds the same-width class', () => {
    const plain = renderToStaticMarkup(<EventListItem event={base} />)
    const wide = renderToStaticMarkup(<EventListItem event={base} range />)
    expect(plain).not.toContain('ev-item__date--wide')
    expect(wide).toContain('class="ev-item__date ev-item__date--wide"')
    expect(wide.replace(' ev-item__date--wide', '')).toBe(plain)
  })
  it('range=true shows the range on a multi-day event and keeps the full dates in the meta line', () => {
    const html = renderToStaticMarkup(<EventListItem event={multi} range />)
    expect(html).toContain('<span class="ev-item__day">12–15</span><span class="ev-item__mon">dic</span>')
    expect(html).toContain('class="ev-item__date ev-item__date--range"')
    expect(html).not.toContain('ev-item__date--wide')
    expect(html).not.toContain('ev-item__date--stacked')
    expect(metaAfter(html)).toContain('12 dic. – mar, 15 dic.')
  })
  it('stacks a cross-month range', () => {
    const html = renderToStaticMarkup(
      <EventListItem event={{ ...base, startsAt: '2026-12-28T00:00:00Z', endsAt: '2027-01-02T00:00:00Z' }} range />
    )
    expect(html).toContain('ev-item__date--stacked')
    expect(html).toContain('>28 dic<')
    expect(html).toContain('>2 ene<')
  })
})
