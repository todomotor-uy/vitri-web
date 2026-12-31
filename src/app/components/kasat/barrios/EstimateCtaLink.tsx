'use client'

/**
 * A barrio page's link to /estimar, counted as the barrio_estimate CTA. Renders
 * a plain Link; without analytics it does nothing else.
 */
import Link from 'next/link'
import { useEffect, useRef } from 'react'
import type { ComponentProps } from 'react'
import { trackCta } from '@/lib/analytics/events'

// Local, not imported: see lib/analytics/events.
const ANALYTICS_ENABLED =
  process.env.NEXT_PUBLIC_TENANT === 'kasat-uy' || process.env.NEXT_PUBLIC_ANALYTICS_EVENTS === '1'

export default function EstimateCtaLink({
  countShown = false,
  ...props
}: ComponentProps<typeof Link> & { href: string; countShown?: boolean }) {
  // Once per destination, also under StrictMode's second effect.
  const shown = useRef<string | null>(null)
  useEffect(() => {
    if (!ANALYTICS_ENABLED || !countShown || shown.current === props.href) return
    shown.current = props.href
    trackCta('cta_shown', 'barrio_estimate')
  }, [countShown, props.href])
  return <Link {...props} onClick={ANALYTICS_ENABLED ? () => trackCta('cta_clicked', 'barrio_estimate') : undefined} />
}
