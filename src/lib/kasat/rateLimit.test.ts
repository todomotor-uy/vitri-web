// @vitest-environment node
import { describe, expect, it } from 'vitest'
import { clientIp, createRateLimiter } from './rateLimit'

describe('createRateLimiter', () => {
  it('lets the limit through per key, then says when to come back', () => {
    const limit = createRateLimiter(2, 60_000)
    expect([limit.retryAfter('a', 0), limit.retryAfter('a', 1), limit.retryAfter('b', 1)]).toEqual([0, 0, 0])
    expect(limit.retryAfter('a', 30_000)).toBe(30)
    expect(limit.retryAfter('a', 59_999)).toBe(1)
    expect(limit.retryAfter('a', 60_000)).toBe(0)
  })

  it('stays bounded under a flood of keys', () => {
    const limit = createRateLimiter(1, 60_000)
    for (let i = 0; i < 10_001; i++) limit.retryAfter(`k${i}`, 0)
    // The oldest was dropped, the newest still counts.
    expect(limit.retryAfter('k10000', 1)).toBe(60)
    expect(limit.retryAfter('k0', 1)).toBe(0)
  })
})

describe('clientIp', () => {
  it('reads what Vercel sets, never X-Forwarded-For', () => {
    expect(clientIp(new Headers({ 'x-real-ip': '1.1.1.1', 'x-vercel-forwarded-for': '2.2.2.2' }))).toBe('1.1.1.1')
    expect(clientIp(new Headers({ 'x-vercel-forwarded-for': '2.2.2.2, 3.3.3.3' }))).toBe('2.2.2.2')
    expect(clientIp(new Headers({ 'x-forwarded-for': '4.4.4.4' }))).toBe('unknown')
  })
})
