import { describe, expect, it } from 'vitest'
import type { SiteEvent } from '@/types/event'
import { formatEventRange, selectHomeEvents } from './events'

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

describe('selectHomeEvents', () => {
  const today = '2026-12-15'
  const at = (day: string) => `${day}T00:00:00Z`
  // In progress since 1 Dec + n, ending after today.
  const live = (n: number) => ev({ id: `p${n}`, startsAt: at(`2026-12-0${n}`), endsAt: at('2026-12-20') })
  const soon = (n: number) => ev({ id: `u${n}`, startsAt: at(`2026-12-2${n}`) })
  const lives = (count: number) => Array.from({ length: count }, (_, i) => live(i + 1))
  const soons = (count: number) => Array.from({ length: count }, (_, i) => soon(i + 1))
  const ids = (list: SiteEvent[], opts?: Parameters<typeof selectHomeEvents>[2]) =>
    selectHomeEvents(list, today, opts).map((e) => e.id)

  it.each([
    [0, 5, ['u1', 'u2', 'u3']],
    [1, 5, ['p1', 'u1', 'u2']],
    [2, 5, ['p1', 'p2', 'u1']],
    [3, 5, ['p1', 'p2', 'u1']],
    [3, 0, ['p1', 'p2', 'p3']],
    [5, 0, ['p1', 'p2', 'p3']],
    [5, 1, ['p1', 'p2', 'u1']],
    [1, 1, ['p1', 'u1']],
    [1, 0, ['p1']],
  ])('%i in progress and %i upcoming', (p, u, expected) => {
    expect(ids([...soons(u), ...lives(p)].reverse())).toEqual(expected)
  })
  it('returns nothing for empty input', () => {
    expect(ids([])).toEqual([])
  })
  it('counts an event starting today as in progress', () => {
    const starting = ev({ id: 's', startsAt: at(today) })
    expect(ids([...lives(2), starting, soon(1)])).toEqual(['p1', 'p2', 'u1'])
    expect(ids([starting, ...soons(3)])).toEqual(['s', 'u1', 'u2'])
  })
  it('breaks a tie on start by ending soonest', () => {
    const long = ev({ id: 'long', startsAt: at('2026-12-10'), endsAt: at('2026-12-30') })
    const short = ev({ id: 'short', startsAt: at('2026-12-10'), endsAt: at('2026-12-16') })
    expect(ids([long, short, soon(1)], { maxInProgress: 1, limit: 2 })).toEqual(['short', 'u1'])
  })
  it('keeps all-day events ending today, drops ones that ended yesterday', () => {
    const keep = ev({ id: 'k', startsAt: at('2026-12-13'), endsAt: at('2026-12-15') })
    const drop = ev({ id: 'd', startsAt: at('2026-12-13'), endsAt: at('2026-12-14') })
    expect(ids([drop, keep])).toEqual(['k'])
  })
  it('hides a timed event that ended yesterday at 23:30 Montevideo', () => {
    const ended = ev({ id: 'x', allDay: false, startsAt: '2026-12-14T20:00:00-03:00', endsAt: '2026-12-14T23:30:00-03:00' })
    const early = ev({ id: 'y', allDay: false, startsAt: '2026-12-15T00:30:00-03:00', endsAt: null })
    expect(ids([ended, early])).toEqual(['y'])
  })
  it('sorts by start and never exceeds the limit', () => {
    const list = [...soons(5), ...lives(5)].reverse()
    expect(ids(list, { limit: 5 })).toEqual(['p1', 'p2', 'u1', 'u2', 'u3'])
    // Backfilled in-progress events still sort ahead of the upcoming one.
    expect(ids([...lives(4), soon(1)], { limit: 5 })).toEqual(['p1', 'p2', 'p3', 'p4', 'u1'])
    expect(ids(list, { limit: 1 })).toEqual(['p1'])
    expect(ids(list, { limit: 4, maxInProgress: 0 })).toEqual(['u1', 'u2', 'u3', 'u4'])
  })
})
