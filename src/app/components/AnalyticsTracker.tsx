'use client'

/** One page_view on the first load and on every change of pathname. */
import { usePathname } from 'next/navigation'
import { useEffect } from 'react'
import { pageViewPathFor, rememberTestVisit, trackPageView } from '@/lib/analytics/events'

/** Module level, not a ref: StrictMode's second effect must not send again. */
let lastPathname: string | null = null

export default function AnalyticsTracker() {
  const pathname = usePathname()
  useEffect(() => {
    try {
      if (!pathname || pathname === lastPathname) return
      lastPathname = pathname
      // Also on pages that are not counted, so the test mark is not lost.
      rememberTestVisit()
      const path = pageViewPathFor(pathname)
      if (path) trackPageView(path)
    } catch {
      // Analytics must never break the page.
    }
  }, [pathname])
  return null
}
