/**
 * Whether this build sends first-party analytics events (POST /api/events).
 * Kasat only, or a build that opts in with NEXT_PUBLIC_ANALYTICS_EVENTS=1.
 * Both are inlined at build time.
 */
export const ANALYTICS_ENABLED =
  process.env.NEXT_PUBLIC_TENANT === 'kasat-uy' || process.env.NEXT_PUBLIC_ANALYTICS_EVENTS === '1'
