import { describe, expect, it } from 'vitest'
import type { SiteEvent } from '@/types/event'
import { currentAndUpcoming, formatEventRange } from './events'

const ev = (o: Partial<SiteEvent>): SiteEvent => ({
  id: 'e', slug: 'e', title: 'E', startsAt: '2026-12-12T00:00:00Z', allDay: true, tags: [], status: 'published', ...o,
})

describe('formatEventRange', () => {
  it('same month', () => {
    expect(formatEventRange(ev({ endsAt: '2026-12-15T00:00:00Z' }))).toEqual({ text: '12–15 dic', top: '12–15', bottom: 'dic', stacked: false })
  })
  it('cross-month', () => {
    expect(formatEventRange(ev({ startsAt: '2026-11-28T00:00:00Z', endsAt: '2026-12-02T00:00:00Z' }))).toEqual({
      text: '28 nov – 2 dic', top: '28 nov', bottom: '2 dic', stacked: true,
    })
  })
  it('cross-year', () => {
    expect(formatEventRange(ev({ startsAt: '2026-12-28T00:00:00Z', endsAt: '2027-01-02T00:00:00Z' }))).toEqual({
      text: '28 dic 2026 – 2 ene 2027', top: '28 dic', bottom: '2 ene', stacked: true,
    })
  })
  it('all-day uses the UTC date, timed uses Montevideo', () => {
    // 00:00Z Dec 15 is still Dec 14 in Montevideo.
    expect(formatEventRange(ev({ startsAt: '2026-12-12T00:00:00Z', endsAt: '2026-12-15T00:00:00Z' }))?.text).toBe('12–15 dic')
    expect(formatEventRange(ev({ allDay: false, startsAt: '2026-12-12T15:00:00Z', endsAt: '2026-12-15T00:00:00Z' }))?.text).toBe('12–14 dic')
    // Timed event ending 23:30 UYT same day is single-day even though UTC date differs.
    expect(formatEventRange(ev({ allDay: false, startsAt: '2026-12-14T20:00:00-03:00', endsAt: '2026-12-14T23:30:00-03:00' }))).toBeNull()
  })
  it('uses first to last session day', () => {
    const sessions = [
      { id: 'a', startsAt: '2026-12-12T13:00:00Z' },
      { id: 'b', startsAt: '2026-12-19T13:00:00Z' },
    ]
    expect(formatEventRange(ev({ allDay: false, startsAt: '2026-12-12T13:00:00Z', sessions }))?.text).toBe('12–19 dic')
  })
  it('single day returns null', () => {
    expect(formatEventRange(ev({}))).toBeNull()
    expect(formatEventRange(ev({ endsAt: '2026-12-12T00:00:00Z' }))).toBeNull()
  })
})

describe('currentAndUpcoming', () => {
  const today = '2026-12-15'
  it('keeps all-day events ending today, drops ones that ended yesterday', () => {
    const keep = ev({ id: 'k', startsAt: '2026-12-13T00:00:00Z', endsAt: '2026-12-15T00:00:00Z' })
    const drop = ev({ id: 'd', startsAt: '2026-12-13T00:00:00Z', endsAt: '2026-12-14T00:00:00Z' })
    expect(currentAndUpcoming([drop, keep], today).map((e) => e.id)).toEqual(['k'])
  })
  it('hides a timed event that ended yesterday at 23:30 Montevideo', () => {
    const ended = ev({ id: 'x', allDay: false, startsAt: '2026-12-14T20:00:00-03:00', endsAt: '2026-12-14T23:30:00-03:00' })
    const early = ev({ id: 'y', allDay: false, startsAt: '2026-12-15T00:30:00-03:00', endsAt: null })
    expect(currentAndUpcoming([ended, early], today).map((e) => e.id)).toEqual(['y'])
  })
  it('sorts by start ascending and takes the limit', () => {
    const list = [
      ev({ id: 'c', startsAt: '2027-01-03T00:00:00Z' }),
      ev({ id: 'a', startsAt: '2026-12-15T00:00:00Z' }),
      ev({ id: 'b', startsAt: '2026-12-20T00:00:00Z' }),
      ev({ id: 'd', startsAt: '2027-02-01T00:00:00Z' }),
    ]
    expect(currentAndUpcoming(list, today, 3).map((e) => e.id)).toEqual(['a', 'b', 'c'])
  })
})
