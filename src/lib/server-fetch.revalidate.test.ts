// @vitest-environment node
/**
 * The revalidation of a stale entry, through the patched fetch of the installed
 * Next (`npm test` applies scripts/patch-next.mjs first). Only the network and
 * the cache store are stand-ins.
 */
import { createRequire } from 'node:module'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { serverFetch, STALE_FETCH_HOOK } from './server-fetch'
import { HOOK } from '../../scripts/patch-next.mjs'

const { createPatchedFetcher } = createRequire(import.meta.url)('next/dist/server/lib/patch-fetch')

const URL_ = 'https://api.example.test/api/vehicles?secret=1'
const tlsDropped = () =>
  new TypeError('fetch failed', {
    cause: Object.assign(new Error('Client network socket disconnected before secure TLS connection was established'), {
      code: 'ECONNRESET',
    }),
  })

const origin = vi.fn()
const cacheSet = vi.fn()
let workStore: { pendingRevalidates?: Record<string, Promise<unknown>>; [key: string]: unknown }

function install({ isStaticGeneration = false } = {}) {
  workStore = {
    route: '/vehiculos',
    isStaticGeneration,
    incrementalCache: {
      generateCacheKey: async (url: string, init: RequestInit) => JSON.stringify([url, init.headers]),
      lock: async () => async () => {},
      get: async () => ({
        isStale: true,
        value: { kind: 'FETCH', data: { body: Buffer.from('stale').toString('base64'), headers: {}, status: 200 } },
      }),
      set: cacheSet,
    },
  }
  vi.stubGlobal(
    'fetch',
    createPatchedFetcher(origin, {
      workAsyncStorage: { getStore: () => workStore },
      workUnitAsyncStorage: { getStore: () => undefined },
    })
  )
}

/** The revalidation and the cache write it leads to. */
async function settle() {
  for (let pending; (pending = Object.values(workStore.pendingRevalidates ?? {})).length > 0; ) {
    await Promise.allSettled(pending)
  }
}

const read = () => serverFetch(URL_, { next: { revalidate: 3600 }, headers: { 'X-Country': 'uy' } })
const lines = () => vi.mocked(console.warn).mock.calls.map(([line]) => line)

beforeEach(() => {
  vi.spyOn(console, 'warn').mockImplementation(() => {})
  vi.spyOn(console, 'error').mockImplementation(() => {})
})

afterEach(() => {
  origin.mockReset()
  cacheSet.mockReset()
  vi.unstubAllGlobals()
  vi.restoreAllMocks()
})

describe('revalidation through the patched Next', () => {
  it('uses the same hook name as the patch', () => {
    expect(STALE_FETCH_HOOK).toBe(HOOK)
  })

  it('serves the stale entry, then retries until it has a fresh one', async () => {
    install()
    origin
      .mockRejectedValueOnce(tlsDropped())
      .mockResolvedValueOnce(new Response('nope', { status: 503 }))
      .mockImplementationOnce(async () => {
        const response = new Response('fresh', { status: 200 })
        Object.defineProperty(response, 'url', { value: URL_ })
        return response
      })

    expect(await (await read()).text()).toBe('stale')
    await settle()

    expect(origin).toHaveBeenCalledTimes(3)
    for (const [, init] of origin.mock.calls) {
      expect(init.headers).toEqual({ 'X-Country': 'uy' })
      expect(init.signal).toBeInstanceOf(AbortSignal)
    }
    expect(new Set(origin.mock.calls.map(([, init]) => init.signal)).size).toBe(3)
    expect(cacheSet).toHaveBeenCalledTimes(1)
    expect(cacheSet.mock.calls[0][1].data).toMatchObject({
      body: Buffer.from('fresh').toString('base64'),
      url: URL_,
    })
    expect(lines()).toEqual([
      '[server-fetch] retrying revalidation of /api/vehicles (ECONNRESET)',
      '[server-fetch] retrying revalidation of /api/vehicles (503)',
    ])
    expect(console.error).not.toHaveBeenCalled()
  })

  it('gives up after three attempts and says so', async () => {
    install()
    origin.mockRejectedValue(tlsDropped())
    expect(await (await read()).text()).toBe('stale')
    await settle()

    expect(origin).toHaveBeenCalledTimes(3)
    expect(cacheSet).not.toHaveBeenCalled()
    expect(lines().at(-1)).toBe('[server-fetch] giving up on revalidation of /api/vehicles (ECONNRESET) after 3 attempts')
  })

  it('makes one attempt with retries: 0', async () => {
    install()
    origin.mockRejectedValue(tlsDropped())
    await serverFetch(URL_, { next: { revalidate: 3600 } }, { retries: 0 })
    await settle()

    expect(origin).toHaveBeenCalledTimes(1)
    expect(lines()).toEqual(['[server-fetch] not retrying revalidation of /api/vehicles (ECONNRESET) after 1 attempt'])
  })

  it('leaves a foreground revalidation to serverFetch: three attempts, not nine', async () => {
    install({ isStaticGeneration: true })
    origin.mockRejectedValue(tlsDropped())
    await expect(read()).rejects.toThrow('fetch failed')
    await settle()

    expect(origin).toHaveBeenCalledTimes(3)
    for (const [, init] of origin.mock.calls) expect(init.signal).toBeInstanceOf(AbortSignal)
    expect(lines().filter((line) => String(line).includes('revalidation'))).toEqual([])
  })

  it('does not touch a fetch made without serverFetch', async () => {
    install()
    origin.mockRejectedValue(tlsDropped())
    await fetch(URL_, { next: { revalidate: 3600 } })
    await settle()
    expect(origin).toHaveBeenCalledTimes(1)
  })
})
