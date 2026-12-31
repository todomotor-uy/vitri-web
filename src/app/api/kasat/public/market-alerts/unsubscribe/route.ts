/**
 * The List-Unsubscribe URL that vitri-api puts in Kasat's mails
 * (internal/kasat/alerts), on the site's own domain. See lib/kasat/proxy.
 */
export const maxDuration = 30

export { kasatUnsubscribe as POST } from '@/lib/kasat/proxy'
