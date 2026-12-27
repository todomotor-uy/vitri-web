import { describe, expect, it } from 'vitest'
import { bookingSegments, chosenLength, hasProcessingTime, offeringDurations, offeringTotalDurationMin, type Booking } from './bookings'

const at = (hhmm: string) => `2026-03-02T${hhmm}:00Z`
const row = (resourceId: string, from: string, to: string) => ({ resourceId, startsAt: at(from), endsAt: at(to) })
const booking = (end: string, resources: Booking['resources'], offering?: Partial<NonNullable<Booking['offering']>>) =>
  ({
    startsAt: at('10:00'),
    endsAt: at(end),
    resources,
    offering: { id: 'o', name: 'Color', mode: 'appointment', durationMin: 30, ...offering },
  }) as Booking
const threePart = [row('r1', '09:55', '10:30'), row('r1', '11:15', '11:55')]

describe('offering durations', () => {
  it('takes the API total, or adds the parts up', () => {
    expect(offeringTotalDurationMin({ durationMin: 30 })).toBe(30)
    expect(offeringTotalDurationMin({ durationMin: 30, processingMin: 45, finishMin: 30 })).toBe(105)
    expect(offeringTotalDurationMin({ durationMin: 30, totalDurationMin: 105 })).toBe(105)
    expect(offeringTotalDurationMin({ durationMin: 30, totalDurationMin: 0 })).toBe(30)
  })

  it('needs both parts to count as processing time', () => {
    expect(hasProcessingTime({})).toBe(false)
    expect(hasProcessingTime({ processingMin: 45, finishMin: 0 })).toBe(false)
    expect(hasProcessingTime({ processingMin: 45, finishMin: 30 })).toBe(true)
  })

  it('shows one total length, and the choices of a service in one piece as before', () => {
    expect(offeringDurations({ mode: 'appointment', durationMin: 30, processingMin: 45, finishMin: 30 })).toEqual([105])
    expect(offeringDurations({ mode: 'appointment', durationMin: 60, durationOptions: [90] })).toEqual([60, 90])
  })
})

describe('bookingSegments', () => {
  it('returns the two blocks, without buffers, and the gap', () => {
    expect(bookingSegments(booking('11:45', threePart))).toEqual({
      blocks: [
        { startsAt: at('10:00'), endsAt: at('10:30') },
        { startsAt: at('11:15'), endsAt: at('11:45') },
      ],
      gap: { startsAt: at('10:30'), endsAt: at('11:15') },
    })
  })

  it('is null without a gap on one resource', () => {
    expect(bookingSegments(booking('10:30', []))).toBeNull()
    expect(bookingSegments(booking('10:30', [row('r1', '10:00', '10:30')]))).toBeNull()
    expect(bookingSegments(booking('11:45', [row('r1', '10:00', '10:30'), row('r2', '11:15', '11:45')]))).toBeNull()
    expect(bookingSegments(booking('11:45', threePart), 'r2')).toBeNull()
  })
})

describe('chosenLength', () => {
  it('keeps a picked length', () => {
    expect(chosenLength(booking('11:30', []))).toBe(90)
    expect(chosenLength(booking('10:30', []))).toBeUndefined()
  })

  it('never takes the span of a booking with processing time for a picked length', () => {
    expect(chosenLength(booking('11:45', threePart, { processingMin: 45, finishMin: 30 }))).toBeUndefined()
    // Booked before the service changed, either way.
    expect(chosenLength(booking('11:45', threePart))).toBeUndefined()
    expect(chosenLength(booking('10:30', [], { processingMin: 45, finishMin: 30 }))).toBeUndefined()
  })
})
