// @vitest-environment node
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { serverFetch, SERVER_FETCH_TIMEOUT_MS } from './server-fetch'

// React only memoises inside a server render; `memo.on` stands in for one.
const memo = vi.hoisted(() => ({ on: false }))
vi.mock('react', () => ({
  cache: <T>(create: () => T) => {
    let value: T | undefined
    return () => (memo.on ? (value ??= create()) : create())
  },
}))

const URL_ = 'https://api.example.test/api/blog?page=1'
const ok = () => new Response('{"data":1}', { status: 200 })
const status = (code: number) => new Response('nope', { status: code })
const failed = (code: string, message = 'fetch failed') =>
  new TypeError(message, { cause: Object.assign(new Error(code), { code }) })

const fetchMock = vi.fn()

/** Runs the request to its end, skipping the backoff waits. */
async function run<T>(request: Promise<T>): Promise<T> {
  const settled = request.then(
    (value) => ({ value }),
    (error: unknown) => ({ error })
  )
  await vi.runAllTimersAsync()
  const result = await settled
  if ('error' in result) throw result.error
  return result.value
}

const sentInit = (call: number) => fetchMock.mock.calls[call][1]
const retryHeader = (call: number) => new Headers(sentInit(call).headers).get('X-Retry-Attempt')

beforeEach(() => {
  vi.useFakeTimers()
  vi.stubGlobal('fetch', fetchMock)
  vi.spyOn(console, 'warn').mockImplementation(() => {})
})

afterEach(() => {
  memo.on = false
  fetchMock.mockReset()
  vi.useRealTimers()
  vi.unstubAllGlobals()
  vi.restoreAllMocks()
})

describe('serverFetch', () => {
  it.each(['ECONNRESET', 'ETIMEDOUT', 'UND_ERR_SOCKET'])('retries %s and then succeeds', async (code) => {
    fetchMock.mockRejectedValueOnce(failed(code)).mockResolvedValueOnce(ok())
    const res = await run(serverFetch(URL_))
    expect(await res.json()).toEqual({ data: 1 })
    expect(fetchMock).toHaveBeenCalledTimes(2)
  })

  it('retries a connection dropped while reading the body', async () => {
    const broken = new Response(new ReadableStream({ start: (c) => c.error(failed('ECONNRESET', 'terminated')) }))
    fetchMock.mockResolvedValueOnce(broken).mockResolvedValueOnce(ok())
    const res = await run(serverFetch(URL_))
    expect(await res.json()).toEqual({ data: 1 })
    expect(fetchMock).toHaveBeenCalledTimes(2)
  })

  it.each([502, 503, 504])('retries %i and then succeeds', async (code) => {
    fetchMock.mockResolvedValueOnce(status(code)).mockResolvedValueOnce(ok())
    expect((await run(serverFetch(URL_))).status).toBe(200)
    expect(fetchMock).toHaveBeenCalledTimes(2)
  })

  it.each([404, 500])('does not retry %i', async (code) => {
    fetchMock.mockResolvedValue(status(code))
    expect((await run(serverFetch(URL_))).status).toBe(code)
    expect(fetchMock).toHaveBeenCalledTimes(1)
  })

  it('does not retry an unlisted error', async () => {
    const error = failed('CERT_HAS_EXPIRED')
    fetchMock.mockRejectedValue(error)
    await expect(run(serverFetch(URL_))).rejects.toBe(error)
    expect(fetchMock).toHaveBeenCalledTimes(1)
  })

  it('leaves POST alone', async () => {
    const init = { method: 'POST', body: '{}' }
    fetchMock.mockRejectedValue(failed('ECONNRESET'))
    await expect(run(serverFetch(URL_, init))).rejects.toThrow('fetch failed')
    expect(fetchMock).toHaveBeenCalledTimes(1)
    expect(sentInit(0)).toBe(init)
  })

  it('gives up after three attempts and throws the last error as it came', async () => {
    const error = failed('ECONNRESET')
    fetchMock.mockRejectedValue(error)
    await expect(run(serverFetch(URL_))).rejects.toBe(error)
    expect(fetchMock).toHaveBeenCalledTimes(3)
  })

  it('returns the last 503 after three attempts, body unread', async () => {
    fetchMock.mockImplementation(async () => status(503))
    const res = await run(serverFetch(URL_))
    expect(res.status).toBe(503)
    expect(await res.text()).toBe('nope')
    expect(fetchMock).toHaveBeenCalledTimes(3)
  })

  it('keeps next and headers on every attempt, tagging only the retries', async () => {
    const next = { revalidate: 3600, tags: ['blog'] }
    fetchMock.mockRejectedValue(failed('ECONNRESET'))
    await expect(run(serverFetch(URL_, { next, headers: { 'X-Country': 'uy' } }))).rejects.toThrow()

    expect(sentInit(0).headers).toEqual({ 'X-Country': 'uy' })
    expect([0, 1, 2].map(retryHeader)).toEqual([null, '2', '3'])
    for (const call of [0, 1, 2]) {
      expect(sentInit(call).next).toEqual(next)
      expect(new Headers(sentInit(call).headers).get('X-Country')).toBe('uy')
      expect(sentInit(call)).not.toHaveProperty('cache')
    }
  })

  it('logs the path only', async () => {
    fetchMock.mockRejectedValueOnce(failed('ECONNRESET')).mockResolvedValueOnce(ok())
    await run(serverFetch(URL_, { headers: { 'X-Api-Secret': 'hush' } }))
    expect(console.warn).toHaveBeenCalledWith('[server-fetch] retrying /api/blog (ECONNRESET)')
  })

  it('times an attempt out and retries it', async () => {
    // AbortSignal.timeout runs on a real timer, so it is swapped for a fake one.
    const timeout = vi.spyOn(AbortSignal, 'timeout').mockImplementation((ms) => {
      const controller = new AbortController()
      setTimeout(() => controller.abort(new DOMException('timed out', 'TimeoutError')), ms)
      return controller.signal
    })
    fetchMock
      .mockImplementationOnce(
        (_url, init) => new Promise((_, reject) => init.signal.addEventListener('abort', () => reject(init.signal.reason)))
      )
      .mockResolvedValueOnce(ok())
    expect((await run(serverFetch(URL_))).status).toBe(200)
    expect(timeout).toHaveBeenCalledWith(SERVER_FETCH_TIMEOUT_MS)
    expect(fetchMock).toHaveBeenCalledTimes(2)
  })

  it('does not retry once the caller has aborted', async () => {
    const controller = new AbortController()
    fetchMock.mockImplementation(async () => {
      controller.abort()
      throw controller.signal.reason
    })
    await expect(run(serverFetch(URL_, { signal: controller.signal }))).rejects.toThrow()
    expect(fetchMock).toHaveBeenCalledTimes(1)
  })

  it('makes a single attempt with retries: 0', async () => {
    fetchMock.mockRejectedValue(failed('ECONNRESET'))
    await expect(run(serverFetch(URL_, {}, { retries: 0 }))).rejects.toThrow()
    expect(fetchMock).toHaveBeenCalledTimes(1)
  })

  it('asks once for identical reads in one render', async () => {
    memo.on = true
    fetchMock.mockImplementation(async () => ok())
    const [a, b] = await run(Promise.all([serverFetch(URL_), serverFetch(URL_)]))
    expect(await a.json()).toEqual({ data: 1 })
    expect(await b.json()).toEqual({ data: 1 })
    await run(serverFetch(URL_, { headers: { 'X-Vehicle-Type': 'cars' } }))
    expect(fetchMock).toHaveBeenCalledTimes(2)
  })

  it('is plain fetch in the browser', async () => {
    vi.stubGlobal('window', {})
    const init = { cache: 'no-store' as const }
    fetchMock.mockRejectedValue(failed('ECONNRESET'))
    await expect(run(serverFetch(URL_, init))).rejects.toThrow()
    expect(fetchMock).toHaveBeenCalledTimes(1)
    expect(sentInit(0)).toBe(init)
  })
})
