'use client'

import { useCallback, useEffect, useState } from 'react'

type Entry<T> = { value?: T; error?: true }

/**
 * A cached GET keyed by URL. `initial` is what the server already rendered, so
 * the first view does not ask again. `previous` is the last value received, for
 * the lists that keep showing it while the next one loads.
 */
export function useGet<T>(url: string | null, initial?: { url: string; value: T }) {
  const [cache, setCache] = useState<Record<string, Entry<T>>>(() => (initial ? { [initial.url]: { value: initial.value } } : {}))
  const [previous, setPrevious] = useState<T | undefined>(initial?.value)
  const entry = url ? cache[url] : undefined

  useEffect(() => {
    if (!url || entry) return
    const controller = new AbortController()
    fetch(url, { signal: controller.signal })
      .then((res) => {
        if (!res.ok) throw new Error(String(res.status))
        return res.json() as Promise<T>
      })
      .then((value) => {
        setCache((c) => ({ ...c, [url]: { value } }))
        setPrevious(value)
      })
      .catch(() => {
        if (!controller.signal.aborted) setCache((c) => ({ ...c, [url]: { error: true } }))
      })
    return () => controller.abort()
  }, [url, entry])

  const refetch = useCallback(() => {
    if (!url) return
    setCache((c) => Object.fromEntries(Object.entries(c).filter(([k]) => k !== url)))
  }, [url])

  return { data: entry?.value, previous, isError: !!entry?.error, isLoading: !!url && !entry, refetch }
}
