import type { EventSession, SiteEvent } from '@/types/event'
import { getHeaders } from './api'
import { CONTENT_TAGS } from './content-cache'
import { serverFetch } from '@/lib/server-fetch'

const API_URL = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:8080'

/** Every date on the calendar is shown in Uruguay's time. */
export const EVENTS_TZ = 'America/Montevideo'

interface FetchEventsParams {
  /** YYYY-MM-DD, inclusive. With `to`, a window; without both, upcoming. */
  from?: string
  /** YYYY-MM-DD, exclusive. */
  to?: string
  tags?: string[]
  /** Events linked to this blog post. */
  post?: string
  limit?: number
  /**
   * Ask the API for events in progress or upcoming by the Montevideo calendar
   * day (`current=1`). Only applies without from/to.
   */
  current?: boolean
}

export async function fetchEvents(params: FetchEventsParams = {}): Promise<SiteEvent[]> {
  const search = new URLSearchParams()
  if (params.from && params.to) {
    search.set('from', params.from)
    search.set('to', params.to)
  }
  if (params.tags && params.tags.length > 0) search.set('tags', params.tags.join(','))
  if (params.post) search.set('post', params.post)
  if (params.current && !(params.from && params.to)) search.set('current', '1')
  if (params.limit) search.set('limit', String(params.limit))

  const res = await serverFetch(`${API_URL}/api/events${search.toString() ? `?${search}` : ''}`, {
    next: { revalidate: 300, tags: [CONTENT_TAGS.events] },
    headers: getHeaders(),
  })
  if (!res.ok) throw new Error(`Failed to fetch events: ${res.statusText}`)
  const body: { data: SiteEvent[] } = await res.json()
  return body.data ?? []
}

export async function fetchEventBySlug(slug: string): Promise<SiteEvent | null> {
  const res = await serverFetch(`${API_URL}/api/events/${encodeURIComponent(slug)}`, {
    next: { revalidate: 300, tags: [CONTENT_TAGS.events] },
    headers: getHeaders(),
  })
  if (res.status === 404) return null
  if (!res.ok) throw new Error(`Failed to fetch event: ${res.statusText}`)
  const body: { data: SiteEvent } = await res.json()
  return body.data
}

// ---------- Dates ----------

/** YYYY-MM-DD of an instant in Uruguay, or of the UTC date for all-day. */
export function dayKey(iso: string, allDay: boolean): string {
  const d = new Date(iso)
  if (allDay) return d.toISOString().slice(0, 10)
  return new Intl.DateTimeFormat('en-CA', { timeZone: EVENTS_TZ, year: 'numeric', month: '2-digit', day: '2-digit' }).format(d)
}

/** Every day an event covers, as YYYY-MM-DD, capped at 62 days. */
export function eventDays(e: SiteEvent): string[] {
  // A scheduled event is on the days of its sessions, not every day between.
  if (e.sessions && e.sessions.length > 0) {
    return [...new Set(e.sessions.map((s) => dayKey(s.startsAt, false)))]
  }
  const start = dayKey(e.startsAt, e.allDay)
  const end = e.endsAt ? dayKey(e.endsAt, e.allDay) : start
  const days: string[] = []
  const cursor = new Date(`${start}T00:00:00Z`)
  const last = new Date(`${end}T00:00:00Z`)
  while (cursor <= last && days.length < 62) {
    days.push(cursor.toISOString().slice(0, 10))
    cursor.setUTCDate(cursor.getUTCDate() + 1)
  }
  return days
}

/** Today in Uruguay, YYYY-MM-DD. */
export function todayKey(): string {
  return dayKey(new Date().toISOString(), false)
}

/** "2026-12" for the month a YYYY-MM-DD falls in. */
export function monthOf(day: string): string {
  return day.slice(0, 7)
}

/** Parses ?mes=YYYY-MM, falling back to the current month. */
export function parseMonth(raw: string | undefined): string {
  if (raw && /^\d{4}-(0[1-9]|1[0-2])$/.test(raw)) return raw
  return monthOf(todayKey())
}

export function shiftMonth(month: string, delta: number): string {
  const [y, m] = month.split('-').map(Number)
  const d = new Date(Date.UTC(y, m - 1 + delta, 1))
  return d.toISOString().slice(0, 7)
}

/**
 * The six-week grid a month is drawn on, Monday first: the days before the
 * 1st and after the last belong to the neighbouring months.
 */
export function monthGrid(month: string): string[] {
  const [y, m] = month.split('-').map(Number)
  const first = new Date(Date.UTC(y, m - 1, 1))
  const offset = (first.getUTCDay() + 6) % 7 // Monday = 0
  const start = new Date(first)
  start.setUTCDate(1 - offset)
  return Array.from({ length: 42 }, (_, i) => {
    const d = new Date(start)
    d.setUTCDate(start.getUTCDate() + i)
    return d.toISOString().slice(0, 10)
  })
}

const monthFmt = new Intl.DateTimeFormat('es-UY', { month: 'long', year: 'numeric', timeZone: 'UTC' })
export function monthLabel(month: string): string {
  const s = monthFmt.format(new Date(`${month}-01T00:00:00Z`))
  return s.charAt(0).toUpperCase() + s.slice(1)
}

const dayFmt = new Intl.DateTimeFormat('es-UY', { weekday: 'short', day: 'numeric', month: 'short', timeZone: 'UTC' })
const timeFmt = new Intl.DateTimeFormat('es-UY', { hour: '2-digit', minute: '2-digit', hourCycle: 'h23', timeZone: EVENTS_TZ })

/** "sáb 5 dic" or "sáb 5 dic – lun 7 dic", with times for timed events. */
export function eventWhen(e: SiteEvent): string {
  if (hasSchedule(e)) {
    const sessions = e.sessions!
    const first = sessionDay(sessions[0])
    const last = sessionDay(sessions[sessions.length - 1])
    const span = first === last ? `${first}, ${sessionTime(sessions[0])}` : `${first} – ${last}`
    return sessions.length > 1 ? `${span} · ${sessions.length} jornadas` : span
  }
  const startDay = dayFmt.format(new Date(`${dayKey(e.startsAt, e.allDay)}T00:00:00Z`))
  const endDayKey = e.endsAt ? dayKey(e.endsAt, e.allDay) : null
  const sameDay = !endDayKey || endDayKey === dayKey(e.startsAt, e.allDay)
  if (e.allDay) {
    return sameDay ? startDay : `${startDay} – ${dayFmt.format(new Date(`${endDayKey}T00:00:00Z`))}`
  }
  const startTime = timeFmt.format(new Date(e.startsAt))
  if (!e.endsAt) return `${startDay}, ${startTime}`
  const endTime = timeFmt.format(new Date(e.endsAt))
  return sameDay
    ? `${startDay}, ${startTime} – ${endTime}`
    : `${startDay} ${startTime} – ${dayFmt.format(new Date(`${endDayKey}T00:00:00Z`))} ${endTime}`
}

const rangeMonthFmt = new Intl.DateTimeFormat('es-UY', { month: 'short', timeZone: 'UTC' })

export interface EventRange {
  /** Compact text: "12–15 dic", "28 dic – 2 ene", "28 dic 2026 – 2 ene 2027". */
  text: string
  /** The date badge, two lines: "12–15" over "dic", or "28 dic" over "2 ene". */
  top: string
  bottom: string
  /** First and last day span two months, so the badge needs the stacked layout. */
  stacked: boolean
}

/**
 * The range of a multi-day event in Montevideo (all-day: the UTC date), or
 * null when it is a single day, so callers render it exactly as before. A
 * scheduled event runs from its first session's day to its last session's.
 */
export function formatEventRange(e: SiteEvent): EventRange | null {
  let start: string
  let end: string
  if (hasSchedule(e)) {
    const days = e.sessions!.map((s) => dayKey(s.startsAt, false)).sort()
    start = days[0]
    end = days[days.length - 1]
  } else {
    start = dayKey(e.startsAt, e.allDay)
    end = e.endsAt ? dayKey(e.endsAt, e.allDay) : start
  }
  if (end <= start) return null
  const mon = (day: string) => rangeMonthFmt.format(new Date(`${day}T00:00:00Z`)).replace('.', '').toLowerCase()
  const num = (day: string) => Number(day.slice(8, 10))
  if (monthOf(start) === monthOf(end)) {
    const top = `${num(start)}–${num(end)}`
    return { text: `${top} ${mon(start)}`, top, bottom: mon(start), stacked: false }
  }
  const a = `${num(start)} ${mon(start)}`
  const b = `${num(end)} ${mon(end)}`
  const text =
    start.slice(0, 4) === end.slice(0, 4) ? `${a} – ${b}` : `${a} ${start.slice(0, 4)} – ${b} ${end.slice(0, 4)}`
  return { text, top: a, bottom: b, stacked: true }
}

/**
 * The events a home shows on `today` (YYYY-MM-DD, Montevideo), at most `limit`.
 * In progress: start day <= today <= last day (end, or start without one;
 * all-day uses the UTC date). Upcoming: starts after today. Ended events are
 * dropped. At most `maxInProgress` in progress (earliest start, then ending
 * soonest), then upcoming; slots upcoming cannot fill go back to in progress.
 * The result is sorted by start.
 */
export function selectHomeEvents(
  events: SiteEvent[],
  today: string,
  { limit = 3, maxInProgress = 2 }: { limit?: number; maxInProgress?: number } = {}
): SiteEvent[] {
  const time = (iso: string) => new Date(iso).getTime()
  const byStart = (a: SiteEvent, b: SiteEvent) =>
    time(a.startsAt) - time(b.startsAt) || time(a.endsAt ?? a.startsAt) - time(b.endsAt ?? b.startsAt)
  const current = events.filter((e) => dayKey(e.endsAt ?? e.startsAt, e.allDay) >= today).sort(byStart)
  const inProgress = current.filter((e) => dayKey(e.startsAt, e.allDay) <= today)
  const upcoming = current.filter((e) => dayKey(e.startsAt, e.allDay) > today)
  const first = inProgress.slice(0, Math.min(maxInProgress, limit))
  const next = upcoming.slice(0, limit - first.length)
  const backfill = inProgress.slice(first.length, limit - next.length)
  return [...first, ...next, ...backfill].sort(byStart)
}

/** A Google Calendar "add event" link for the event. */
export function googleCalendarUrl(e: SiteEvent, pageUrl: string): string {
  const fmt = (iso: string) => new Date(iso).toISOString().replace(/[-:]/g, '').replace(/\.\d{3}/, '')
  let dates: string
  if (e.allDay) {
    const start = dayKey(e.startsAt, true).replace(/-/g, '')
    const endKey = e.endsAt ? dayKey(e.endsAt, true) : dayKey(e.startsAt, true)
    const end = new Date(`${endKey}T00:00:00Z`)
    end.setUTCDate(end.getUTCDate() + 1) // Google's all-day end is exclusive
    dates = `${start}/${end.toISOString().slice(0, 10).replace(/-/g, '')}`
  } else {
    const end = e.endsAt ?? new Date(new Date(e.startsAt).getTime() + 2 * 3600 * 1000).toISOString()
    dates = `${fmt(e.startsAt)}/${fmt(end)}`
  }
  const params = new URLSearchParams({
    action: 'TEMPLATE',
    text: e.title,
    dates,
    details: [e.description ?? '', pageUrl].filter(Boolean).join('\n\n'),
    location: [e.location, e.city].filter(Boolean).join(', '),
  })
  return `https://calendar.google.com/calendar/render?${params}`
}

// ---------- Schedules ----------

export function hasSchedule(e: SiteEvent): boolean {
  return (e.sessions?.length ?? 0) > 0
}

/** "10:00–16:00", or "10:00" for a session without an end. */
export function sessionTime(s: EventSession): string {
  const start = timeFmt.format(new Date(s.startsAt))
  return s.endsAt ? `${start}–${timeFmt.format(new Date(s.endsAt))}` : start
}

/** "vie 12 dic", the day a session is on. */
export function sessionDay(s: EventSession): string {
  return dayFmt.format(new Date(`${dayKey(s.startsAt, false)}T00:00:00Z`))
}

/** What the calendar draws on one day for one event. */
export interface CalendarEntry {
  event: SiteEvent
  /** The session's time on that day; absent for an untimed span. */
  time?: string
  label?: string | null
}

/**
 * Lays events out on days: a scheduled event once per session, on that
 * session's day with that session's time; any other event on every day it
 * covers, with its start time on the first.
 */
export function calendarEntriesByDay(events: SiteEvent[]): Map<string, CalendarEntry[]> {
  const byDay = new Map<string, CalendarEntry[]>()
  const push = (day: string, entry: CalendarEntry) => {
    if (!byDay.has(day)) byDay.set(day, [])
    byDay.get(day)!.push(entry)
  }
  for (const e of events) {
    if (hasSchedule(e)) {
      for (const s of e.sessions!) {
        push(dayKey(s.startsAt, false), { event: e, time: sessionTime(s), label: s.label })
      }
      continue
    }
    const days = eventDays(e)
    days.forEach((day, i) => {
      const time = !e.allDay && i === 0 ? timeFmt.format(new Date(e.startsAt)) : undefined
      push(day, { event: e, time })
    })
  }
  for (const list of byDay.values()) {
    list.sort((a, b) => (a.time ?? '').localeCompare(b.time ?? ''))
  }
  return byDay
}

/** A Google Calendar link for one session of a scheduled event. */
export function googleCalendarSessionUrl(e: SiteEvent, s: EventSession, pageUrl: string): string {
  return googleCalendarUrl(
    {
      ...e,
      title: s.label ? `${e.title} · ${s.label}` : e.title,
      startsAt: s.startsAt,
      endsAt: s.endsAt ?? null,
      allDay: false,
      location: s.location ?? e.location,
      sessions: [],
    },
    pageUrl
  )
}
