'use client'

import { useEffect, useState } from 'react'
import { fetchLocations, type LocationList } from '@/lib/locations'

/** The localidad list, fetched only where the module is on. */
export function useLocations(enabled: boolean): { list: LocationList | null; failed: boolean } {
  const [list, setList] = useState<LocationList | null>(null)
  const [failed, setFailed] = useState(false)
  useEffect(() => {
    if (!enabled) return
    let live = true
    fetchLocations()
      .then((l) => live && setList(l))
      .catch(() => live && setFailed(true))
    return () => {
      live = false
    }
  }, [enabled])
  return { list, failed }
}
